#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
export AWS_REGION="${AWS_REGION:-us-east-2}"
account=$(aws sts get-caller-identity --query Account --output text)
registry="$account.dkr.ecr.$AWS_REGION.amazonaws.com"
repo="$registry/reloop-api"
docker build --platform linux/amd64 --provenance=false --sbom=false -t reloop-api:local .
if ! aws ecr describe-repositories --repository-names reloop-api >/dev/null; then
  aws ecr create-repository --repository-name reloop-api --image-scanning-configuration scanOnPush=true >/dev/null
fi
aws ecr get-login-password | docker login --username AWS --password-stdin "$registry"
tag=$(docker image inspect reloop-api:local --format '{{.Id}}' | cut -c8-23)
docker tag reloop-api:local "$repo:$tag"
docker push "$repo:$tag"
if ! aws secretsmanager describe-secret --secret-id reloop/api/database >/dev/null; then
  NODE_EXTRA_CA_CERTS="$PWD/supabase-ca.crt" node --env-file-if-exists=.env db/aws-reader.mjs
fi
aws cloudformation deploy --template-file lambda.yml --stack-name reloop-api \
  --capabilities CAPABILITY_IAM --parameter-overrides "ImageUri=$repo:$tag" --no-fail-on-empty-changeset
url=$(aws cloudformation describe-stacks --stack-name reloop-api --query 'Stacks[0].Outputs[0].OutputValue' --output text)
echo "$url"
curl -fsS --retry 3 --retry-all-errors --max-time 70 "${url}health"
