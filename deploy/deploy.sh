#!/usr/bin/env bash
set -euo pipefail

: "${DEPLOY_HOST:?Set DEPLOY_HOST to the EC2 public IPv4 address}"
image=${1:?Usage: bash deploy/deploy.sh docker.io/library/portfolio:TAG}

if [[ ! "$image" =~ ^docker\.io/library/portfolio:[a-zA-Z0-9_.-]+$ ]]; then
  printf 'Expected an image tagged docker.io/library/portfolio:TAG\n' >&2
  exit 1
fi

target="ubuntu@$DEPLOY_HOST"
ssh_options=(-o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=15)
manifest="$(dirname "$0")/kubernetes/portfolio.yaml"

docker save "$image" | ssh "${ssh_options[@]}" "$target" 'sudo -n k3s ctr images import -'
sed "s|PORTFOLIO_IMAGE|$image|" "$manifest" |
  ssh "${ssh_options[@]}" "$target" 'sudo -n k3s kubectl apply -f -'

ssh "${ssh_options[@]}" "$target" \
  'sudo -n k3s kubectl -n portfolio rollout status deployment/portfolio --timeout=180s'
curl --fail --silent --show-error --retry 5 --retry-all-errors --max-time 10 "http://$DEPLOY_HOST/healthz"
