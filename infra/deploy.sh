#!/usr/bin/env bash
# Deploys CityReady to AWS: backend (Lambda + API + data), config, website and web app.
#   AWS_PROFILE=cityready infra/deploy.sh            # everything
#   AWS_PROFILE=cityready infra/deploy.sh config     # only re-publish config/
#   AWS_PROFILE=cityready infra/deploy.sh site       # only re-upload website + web app
set -euo pipefail

REGION="${AWS_REGION:-us-east-2}"
STACK="${STACK_NAME:-cityready}"
DOMAIN="${DOMAIN:-cityready.life}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
STEP="${1:-all}"
export AWS_REGION="$REGION" AWS_DEFAULT_REGION="$REGION"

ACCOUNT="$(aws sts get-caller-identity --query Account --output text)"
ARTIFACTS="cityready-artifacts-${ACCOUNT}-${REGION}"
log() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }

output() {
  aws cloudformation describe-stacks --stack-name "$STACK" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text
}

secret() { # get-or-create a random SecureString in SSM
  local name="$1" value
  if ! value="$(aws ssm get-parameter --name "$name" --with-decryption --query Parameter.Value --output text 2>/dev/null)"; then
    value="$(openssl rand -hex 32)"
    aws ssm put-parameter --name "$name" --type SecureString --value "$value" >/dev/null
  fi
  printf '%s' "$value"
}

# Plain SSM parameter value, or empty if it doesn't exist.
param() { aws ssm get-parameter --name "$1" --query Parameter.Value --output text 2>/dev/null || true; }

deploy_stack() {
  log "Checking config and tests"
  cd "$ROOT"
  npm run --silent validate:config
  TABLE_NAME=x DATA_BUCKET=x npm test --silent >/dev/null

  log "Building backend"
  npm run --silent build -w @cityready/backend
  local zip="$ROOT/backend/dist/api.zip"
  rm -f "$zip"
  (cd "$ROOT/backend/dist" && zip -q -X "$zip" index.mjs)
  local key="lambda/api-$(shasum -a 256 "$zip" | cut -c1-16).zip"

  if ! aws s3api head-bucket --bucket "$ARTIFACTS" 2>/dev/null; then
    log "Creating artifacts bucket $ARTIFACTS"
    aws s3api create-bucket --bucket "$ARTIFACTS" --create-bucket-configuration LocationConstraint="$REGION" >/dev/null
    aws s3api put-public-access-block --bucket "$ARTIFACTS" --public-access-block-configuration \
      BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
    aws s3api put-bucket-lifecycle-configuration --bucket "$ARTIFACTS" --lifecycle-configuration \
      '{"Rules":[{"ID":"expire-old","Status":"Enabled","Filter":{"Prefix":"lambda/"},"Expiration":{"Days":90}}]}'
  fi
  aws s3 cp "$zip" "s3://$ARTIFACTS/$key" --only-show-errors

  # Use the custom domain once its certificate (see infra/domain.sh) is issued.
  local cert="" aliases=""
  cert="$(aws ssm get-parameter --name /cityready/certificate-arn --query Parameter.Value --output text 2>/dev/null || true)"
  if [[ -n "$cert" ]]; then
    local status
    status="$(aws acm describe-certificate --region us-east-1 --certificate-arn "$cert" --query Certificate.Status --output text)"
    if [[ "$status" == "ISSUED" ]]; then aliases="$DOMAIN,www.$DOMAIN"; else
      echo "Certificate is $status - deploying without the custom domain for now."; cert=""; fi
  fi

  # Sign-in pages on auth.<domain> (infra/domain.sh auth-cert), providers (infra/auth.sh), admins (infra/auth.sh admins).
  local auth_cert="" zone="" providers admins
  if [[ -n "$cert" ]]; then
    auth_cert="$(param /cityready/auth-certificate-arn)"
    if [[ -n "$auth_cert" && "$(aws acm describe-certificate --region us-east-1 --certificate-arn "$auth_cert" --query Certificate.Status --output text)" != "ISSUED" ]]; then
      echo "Auth certificate is not issued yet - skipping auth.$DOMAIN."; auth_cert=""; fi
    zone="$(aws route53 list-hosted-zones-by-name --dns-name "$DOMAIN" \
      --query "HostedZones[?Name=='$DOMAIN.' && Config.PrivateZone==\`false\`].Id | [0]" --output text | sed 's|/hostedzone/||')"
    [[ "$zone" == "None" ]] && zone=""
  fi
  providers="$(param /cityready/auth/providers)"; providers="${providers:-COGNITO}"
  admins="$(param /cityready/admin-emails)"

  log "Deploying stack $STACK ($REGION)"
  aws cloudformation deploy --stack-name "$STACK" \
    --template-file "$ROOT/infra/cityready.yaml" \
    --capabilities CAPABILITY_IAM --no-fail-on-empty-changeset \
    --tags project=cityready \
    --parameter-overrides \
      CodeBucket="$ARTIFACTS" CodeKey="$key" \
      OriginSecret="$(secret /cityready/origin-secret)" IpSalt="$(secret /cityready/ip-salt)" \
      CertificateArn="$cert" DomainAliases="$aliases" \
      AuthCertificateArn="$auth_cert" HostedZoneId="$zone" IdentityProviders="$providers" AdminEmails="$admins"
}

publish_config() {
  log "Publishing config"
  cd "$ROOT"
  npm run --silent validate:config
  TABLE_NAME="$(output TableName)" DATA_BUCKET="$(output DataBucket)" npx tsx infra/seed-config.ts
}

upload_dir() { # upload_dir <localdir> <s3prefix> [exclude]: hashed assets cached 1y, everything else 5 min
  local src="$1" dest="$2" exclude="${3:-}"
  local -a ex=(); [[ -n "$exclude" ]] && ex=(--exclude "$exclude")
  aws s3 sync "$src" "$dest" --delete --only-show-errors ${ex[@]+"${ex[@]}"} \
    --exclude "*" --include "_astro/*" --include "_expo/static/*" --include "assets/*" \
    --cache-control "public,max-age=31536000,immutable"
  aws s3 sync "$src" "$dest" --delete --only-show-errors ${ex[@]+"${ex[@]}"} \
    --exclude "_astro/*" --exclude "_expo/static/*" --exclude "assets/*" \
    --cache-control "public,max-age=300,must-revalidate"
}

publish_site() {
  local bucket; bucket="$(output SiteBucket)"
  if [[ -d "$ROOT/apps/site" ]]; then
    log "Building website"
    (cd "$ROOT/apps/site" && npm ci --silent && npm run --silent build)
    upload_dir "$ROOT/apps/site/dist" "s3://$bucket" "app/*"
  fi
  if [[ -d "$ROOT/apps/mobile" ]]; then
    log "Building web app (/app)"
    (cd "$ROOT/apps/mobile" && EXPO_PUBLIC_API_BASE="https://$DOMAIN" npx expo export --platform web --output-dir dist >/dev/null)
    upload_dir "$ROOT/apps/mobile/dist" "s3://$bucket/app"
  fi
  log "Invalidating CloudFront cache"
  aws cloudfront create-invalidation --distribution-id "$(output CdnId)" --paths "/*" --query Invalidation.Id --output text
}

case "$STEP" in
  all) deploy_stack; publish_config; publish_site ;;
  stack) deploy_stack ;;
  config) publish_config ;;
  site) publish_site ;;
  *) echo "usage: $0 [all|stack|config|site]"; exit 1 ;;
esac

log "Done"
echo "CloudFront: https://$(output CdnDomain)"
echo "API:        $(output ApiUrl)/api/v1/health"
