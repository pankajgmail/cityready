#!/usr/bin/env bash
# Sign-in setup for CityReady (Cognito user pool from infra/cityready.yaml).
#
#   AWS_PROFILE=cityready infra/auth.sh providers        # create/update Google + Apple from SSM, then redeploy the stack
#   AWS_PROFILE=cityready infra/auth.sh google           # prompts for the Google Client ID + secret, saves them, then runs providers
#   AWS_PROFILE=cityready infra/auth.sh admins a@x.org  # set the always-admin email list (comma-separated), then redeploy
#   AWS_PROFILE=cityready infra/auth.sh status
#
# Store the provider credentials in SSM yourself first (they are never passed on a command line here):
#   Google  (Google Cloud console > OAuth client "Web application",
#            authorized redirect URI https://auth.cityready.life/oauth2/idpresponse)
#     /cityready/auth/google-client-id       String
#     /cityready/auth/google-client-secret   SecureString
#   Apple   (developer.apple.com > Services ID with "Sign in with Apple", domain auth.cityready.life,
#            return URL https://auth.cityready.life/oauth2/idpresponse; a Sign in with Apple key)
#     /cityready/auth/apple-services-id      String  (e.g. life.cityready.signin)
#     /cityready/auth/apple-team-id          String
#     /cityready/auth/apple-key-id           String
#     /cityready/auth/apple-private-key      SecureString (contents of the .p8 file)
#   e.g.  aws ssm put-parameter --name /cityready/auth/google-client-secret --type SecureString --value "file://client_secret.txt"
set -euo pipefail

REGION="${AWS_REGION:-us-east-2}"
STACK="${STACK_NAME:-cityready}"
export AWS_REGION="$REGION"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TMP_FILES=()
cleanup() { [[ ${#TMP_FILES[@]} -gt 0 ]] && rm -f "${TMP_FILES[@]}"; return 0; }
trap cleanup EXIT

pool() {
  aws cloudformation describe-stacks --stack-name "$STACK" \
    --query "Stacks[0].Outputs[?OutputKey=='UserPoolId'].OutputValue" --output text
}

has() { aws ssm get-parameter --name "$1" --query Parameter.Name --output text >/dev/null 2>&1; }

# upsert <pool> <provider name> <ssm names...>: secrets go SSM -> pipe -> 0600 temp file -> AWS CLI.
upsert_provider() {
  local pool="$1" name="$2"; shift 2
  local tmp; tmp="$(umask 077; mktemp)"; TMP_FILES+=("$tmp")
  local exists=false
  aws cognito-idp describe-identity-provider --user-pool-id "$pool" --provider-name "$name" >/dev/null 2>&1 && exists=true
  aws ssm get-parameters --with-decryption --names "$@" --output json |
    python3 -c '
import json, sys
pool, name, exists, out = sys.argv[1:5]
v = {p["Name"].rsplit("/", 1)[-1]: p["Value"] for p in json.load(sys.stdin)["Parameters"]}
if name == "Google":
    details = {"client_id": v["google-client-id"], "client_secret": v["google-client-secret"], "authorize_scopes": "openid email profile"}
    mapping = {"email": "email", "email_verified": "email_verified", "name": "name", "given_name": "given_name", "family_name": "family_name", "username": "sub"}
else:
    details = {"client_id": v["apple-services-id"], "team_id": v["apple-team-id"], "key_id": v["apple-key-id"],
               "private_key": v["apple-private-key"].strip(), "authorize_scopes": "email name"}
    mapping = {"email": "email", "email_verified": "email_verified", "given_name": "firstName", "family_name": "lastName", "username": "sub"}
req = {"UserPoolId": pool, "ProviderName": name, "ProviderDetails": details, "AttributeMapping": mapping}
if exists != "true":
    req["ProviderType"] = name
with open(out, "w") as f:
    json.dump(req, f)
' "$pool" "$name" "$exists" "$tmp"
  if $exists; then
    aws cognito-idp update-identity-provider --cli-input-json "file://$tmp" --query IdentityProvider.ProviderName --output text >/dev/null
    echo "Updated $name"
  else
    aws cognito-idp create-identity-provider --cli-input-json "file://$tmp" --query IdentityProvider.ProviderName --output text >/dev/null
    echo "Created $name"
  fi
  rm -f "$tmp"
}

providers() {
  local pool list=""; pool="$(pool)"
  if has /cityready/auth/google-client-id && has /cityready/auth/google-client-secret; then
    upsert_provider "$pool" Google /cityready/auth/google-client-id /cityready/auth/google-client-secret
    list+="${list:+,}Google"
  else echo "Google: credentials not in SSM yet (skipped)"; fi
  if has /cityready/auth/apple-services-id && has /cityready/auth/apple-team-id && has /cityready/auth/apple-key-id && has /cityready/auth/apple-private-key; then
    upsert_provider "$pool" SignInWithApple /cityready/auth/apple-services-id /cityready/auth/apple-team-id /cityready/auth/apple-key-id /cityready/auth/apple-private-key
    list+="${list:+,}SignInWithApple"
  else echo "Apple: credentials not in SSM yet (skipped)"; fi
  [[ -z "$list" ]] && { echo "No providers configured."; exit 1; }
  aws ssm put-parameter --name /cityready/auth/providers --type String --value "$list" --overwrite >/dev/null
  echo "Providers: $list. Redeploying so the app client and API use them..."
  "$ROOT/infra/deploy.sh" stack
}

# google: prompt for the Google OAuth client ID + secret, save them to SSM, then enable providers.
# The secret is read without echo and handed to the AWS CLI through a 0600 temp file (never argv).
google() {
  local id secret tmp
  read -rp "Paste the Google Client ID, then press Enter: " id
  id="$(printf '%s' "$id" | tr -d '[:space:]')"
  [[ "$id" == *.apps.googleusercontent.com ]] || { echo "That doesn't look like a Client ID (should end in .apps.googleusercontent.com)."; exit 1; }
  read -rsp "Paste the Google Client secret (nothing will show), then press Enter: " secret; echo
  secret="$(printf '%s' "$secret" | tr -d '[:space:]')"
  [[ -n "$secret" ]] || { echo "No secret entered."; exit 1; }
  tmp="$(umask 077; mktemp)"; TMP_FILES+=("$tmp")
  ID="$id" SECRET="$secret" python3 - "$tmp" <<'PY'
import json, os, sys
json.dump({"Name": "/cityready/auth/google-client-secret", "Type": "SecureString", "Overwrite": True, "Value": os.environ["SECRET"]}, open(sys.argv[1], "w"))
PY
  unset secret
  aws ssm put-parameter --overwrite --name /cityready/auth/google-client-id --type String --value "$id" >/dev/null
  aws ssm put-parameter --cli-input-json "file://$tmp" >/dev/null
  rm -f "$tmp"
  echo "Saved Google Client ID and secret."
  providers
}

admins() {
  local emails="${1:?usage: $0 admins email[,email...]}"
  aws ssm put-parameter --name /cityready/admin-emails --type String --value "$(printf '%s' "$emails" | tr 'A-Z' 'a-z' | tr -d ' ')" --overwrite >/dev/null
  echo "Admin list saved. Redeploying..."
  "$ROOT/infra/deploy.sh" stack
}

status() {
  local pool; pool="$(pool)"
  echo "User pool: $pool"
  echo "Providers: $(aws cognito-idp list-identity-providers --user-pool-id "$pool" --query 'Providers[].ProviderName' --output text)"
  echo "Enabled on stack: $(aws ssm get-parameter --name /cityready/auth/providers --query Parameter.Value --output text 2>/dev/null || echo none)"
  echo "Admins: $(aws ssm get-parameter --name /cityready/admin-emails --query Parameter.Value --output text 2>/dev/null || echo none)"
  echo "Users: $(aws cognito-idp describe-user-pool --user-pool-id "$pool" --query UserPool.EstimatedNumberOfUsers --output text)"
}

case "${1:-}" in
  providers) providers ;;
  google) google ;;
  admins) admins "${2:-}" ;;
  status) status ;;
  *) echo "usage: usage: $0 providers|admins providers|google|admins <emails>|status"; exit 1 ;;
esac
