#!/bin/sh
set -eu

# CI and Linux workstations share a checksum-pinned scanner.
if [ "$(uname -sm)" = "Linux x86_64" ]; then
  cache="${XDG_CACHE_HOME:-$HOME/.cache}/gatewaycw"
  archive="$cache/gitleaks-8.28.0.tar.gz"
  checksum=a65b5253807a68ac0cafa4414031fd740aeb55f54fb7e55f386acb52e6a840eb
  mkdir -p "$cache"
  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  if [ ! -f "$archive" ]; then
    curl --fail --silent --show-error --location --max-time 60 \
      https://github.com/gitleaks/gitleaks/releases/download/v8.28.0/gitleaks_8.28.0_linux_x64.tar.gz \
      -o "$tmp/download"
    mv "$tmp/download" "$archive"
  fi
  printf '%s  %s\n' "$checksum" "$archive" | sha256sum --check --status
  tar -xzf "$archive" -C "$tmp" gitleaks
  scanner="$tmp/gitleaks"
else
  scanner=gitleaks
  command -v gitleaks >/dev/null || { echo 'Install Gitleaks 8.28+ to scan commits.' >&2; exit 1; }
fi

"$scanner" git --redact --no-banner --log-opts=--all
