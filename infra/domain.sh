#!/usr/bin/env bash
# Custom domain for CityReady (domain registered outside AWS).
#   AWS_PROFILE=cityready infra/domain.sh setup   # hosted zone + ACM cert (us-east-1); prints nameservers for your registrar
#   AWS_PROFILE=cityready infra/domain.sh status  # nameserver delegation + certificate status
#   AWS_PROFILE=cityready infra/domain.sh alias   # after the cert is ISSUED and deploy.sh re-ran: point apex + www at CloudFront
#   AWS_PROFILE=cityready infra/domain.sh auth-cert # certificate for auth.<domain> (Cognito sign-in pages)
set -euo pipefail

DOMAIN="${DOMAIN:-cityready.life}"
STACK="${STACK_NAME:-cityready}"
REGION="${AWS_REGION:-us-east-2}"
CF_ZONE=Z2FDTNDATAQYW2 # CloudFront's fixed hosted zone id for alias records

zone_id() {
  aws route53 list-hosted-zones-by-name --dns-name "$DOMAIN" \
    --query "HostedZones[?Name=='$DOMAIN.' && Config.PrivateZone==\`false\`].Id | [0]" --output text | sed 's|/hostedzone/||'
}

upsert() { # upsert <zone> <json change>
  aws route53 change-resource-record-sets --hosted-zone-id "$1" --change-batch "{\"Changes\":[$2]}" --query ChangeInfo.Status --output text
}

cert_arn() { aws ssm get-parameter --region "$REGION" --name /cityready/certificate-arn --query Parameter.Value --output text 2>/dev/null || true; }

setup() {
  local zone; zone="$(zone_id)"
  if [[ "$zone" == "None" || -z "$zone" ]]; then
    zone="$(aws route53 create-hosted-zone --name "$DOMAIN" --caller-reference "cityready-$(date +%s)" \
      --hosted-zone-config Comment="CityReady" --query HostedZone.Id --output text | sed 's|/hostedzone/||')"
    echo "Created hosted zone $zone"
  fi

  local arn; arn="$(cert_arn)"
  if [[ -z "$arn" ]]; then
    arn="$(aws acm request-certificate --region us-east-1 --domain-name "$DOMAIN" \
      --subject-alternative-names "www.$DOMAIN" --validation-method DNS \
      --idempotency-token cityready --tags Key=project,Value=cityready --query CertificateArn --output text)"
    aws ssm put-parameter --region "$REGION" --name /cityready/certificate-arn --type String --value "$arn" --overwrite >/dev/null
    echo "Requested certificate $arn"
  fi

  # Validation records appear a few seconds after the request.
  local recs=""
  for _ in $(seq 1 20); do
    recs="$(aws acm describe-certificate --region us-east-1 --certificate-arn "$arn" \
      --query 'Certificate.DomainValidationOptions[].ResourceRecord.[Name,Value]' --output text)"
    [[ -n "$recs" && "$recs" != "None" ]] && break
    sleep 3
  done
  echo "$recs" | sort -u | while read -r name value; do
    [[ -z "$name" ]] && continue
    upsert "$zone" "{\"Action\":\"UPSERT\",\"ResourceRecordSet\":{\"Name\":\"$name\",\"Type\":\"CNAME\",\"TTL\":300,\"ResourceRecords\":[{\"Value\":\"$value\"}]}}" >/dev/null
    echo "Validation record $name"
  done

  # Basic email hygiene: this domain does not send mail yet, so tell receivers to reject spoofed mail.
  upsert "$zone" "{\"Action\":\"UPSERT\",\"ResourceRecordSet\":{\"Name\":\"_dmarc.$DOMAIN\",\"Type\":\"TXT\",\"TTL\":3600,\"ResourceRecords\":[{\"Value\":\"\\\"v=DMARC1; p=reject;\\\"\"}]}}" >/dev/null

  echo
  echo "Set these nameservers for $DOMAIN at your registrar (replace the existing ones):"
  aws route53 get-hosted-zone --id "$zone" --query DelegationSet.NameServers --output text | tr '\t' '\n' | sed 's/^/  /'
  echo
  echo "The certificate is issued automatically once the nameservers propagate (minutes to a few hours)."
  echo "Then run: infra/deploy.sh stack && infra/domain.sh alias"
}

status() {
  local zone; zone="$(zone_id)"
  echo "Route 53 nameservers:"; aws route53 get-hosted-zone --id "$zone" --query DelegationSet.NameServers --output text | tr '\t' '\n' | sed 's/^/  /'
  echo "Public DNS currently says:"; (dig +short NS "$DOMAIN" @1.1.1.1 || true) | sed 's/^/  /'
  local arn; arn="$(cert_arn)"
  [[ -n "$arn" ]] && echo "Certificate: $(aws acm describe-certificate --region us-east-1 --certificate-arn "$arn" --query Certificate.Status --output text)"
}

alias_records() {
  local zone cdn; zone="$(zone_id)"
  cdn="$(aws cloudformation describe-stacks --region "$REGION" --stack-name "$STACK" \
    --query "Stacks[0].Outputs[?OutputKey=='CdnDomain'].OutputValue" --output text)"
  local changes=""
  for host in "$DOMAIN" "www.$DOMAIN"; do
    for type in A AAAA; do
      changes+="${changes:+,}{\"Action\":\"UPSERT\",\"ResourceRecordSet\":{\"Name\":\"$host\",\"Type\":\"$type\",\"AliasTarget\":{\"HostedZoneId\":\"$CF_ZONE\",\"DNSName\":\"$cdn\",\"EvaluateTargetHealth\":false}}}"
    done
  done
  upsert "$zone" "$changes"
  echo "$DOMAIN and www.$DOMAIN now point at $cdn"
}

auth_cert() {
  local zone arn; zone="$(zone_id)"
  arn="$(aws ssm get-parameter --region "$REGION" --name /cityready/auth-certificate-arn --query Parameter.Value --output text 2>/dev/null || true)"
  if [[ -z "$arn" ]]; then
    arn="$(aws acm request-certificate --region us-east-1 --domain-name "auth.$DOMAIN" --validation-method DNS \
      --idempotency-token cityreadyauth --tags Key=project,Value=cityready --query CertificateArn --output text)"
    aws ssm put-parameter --region "$REGION" --name /cityready/auth-certificate-arn --type String --value "$arn" --overwrite >/dev/null
    echo "Requested certificate $arn"
  fi
  local recs=""
  for _ in $(seq 1 20); do
    recs="$(aws acm describe-certificate --region us-east-1 --certificate-arn "$arn" \
      --query 'Certificate.DomainValidationOptions[].ResourceRecord.[Name,Value]' --output text)"
    [[ -n "$recs" && "$recs" != "None" ]] && break
    sleep 3
  done
  echo "$recs" | sort -u | while read -r name value; do
    [[ -z "$name" ]] && continue
    upsert "$zone" "{\"Action\":\"UPSERT\",\"ResourceRecordSet\":{\"Name\":\"$name\",\"Type\":\"CNAME\",\"TTL\":300,\"ResourceRecords\":[{\"Value\":\"$value\"}]}}" >/dev/null
    echo "Validation record $name"
  done
  echo "Waiting for the certificate to be issued..."
  aws acm wait certificate-validated --region us-east-1 --certificate-arn "$arn" && echo "Certificate ISSUED: $arn"
}

case "${1:-}" in
  setup) setup ;;
  auth-cert) auth_cert ;;
  status) status ;;
  alias) alias_records ;;
  *) echo "usage: $0 setup|status|alias|auth-cert"; exit 1 ;;
esac
