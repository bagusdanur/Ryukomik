#!/usr/bin/env bash
# Simpan kredensial akun R2 ketiga (ryuucdn.my.id) ke .env.local.
# Prompt membaca dari /dev/tty supaya aman walau seluruh blok di-paste sekaligus.
set -euo pipefail

ENV_FILE="${ENV_FILE:-/home/ryukomik/ryukomik/.env.local}"
[ -f "$ENV_FILE" ] || { echo "ENV_FILE tidak ditemukan: $ENV_FILE" >&2; exit 1; }

ask() { # ask <prompt> [default]
  local prompt="$1" def="${2:-}" ans=""
  if [ -n "$def" ]; then
    read -rp "$prompt [$def]: " ans < /dev/tty
    printf '%s' "${ans:-$def}"
  else
    read -rp "$prompt: " ans < /dev/tty
    printf '%s' "$ans"
  fi
}
asks() { # secret prompt (tanpa echo)
  local prompt="$1" ans=""
  read -rsp "$prompt: " ans < /dev/tty
  echo >&2
  printf '%s' "$ans"
}

ACC="$(ask 'Cloudflare Account ID akun 3 (32 hex)')"
while ! [[ "$ACC" =~ ^[0-9a-fA-F]{32}$ ]]; do
  echo "  Account ID harus 32 karakter hex." >&2
  ACC="$(ask 'Cloudflare Account ID akun 3 (32 hex)')"
done
ACC="$(printf '%s' "$ACC" | tr 'A-F' 'a-f')"

BUCKET="$(ask 'Nama bucket R2' 'project3')"
BASE="$(ask 'Public base URL' 'https://ryuucdn.my.id')"
BASE="${BASE%/}"
AK="$(ask 'R2 Access Key ID')"
[ -n "$AK" ] || { echo "Access Key ID kosong — dibatalkan." >&2; exit 1; }
SK="$(asks 'R2 Secret Access Key (tidak tampil)')"
[ -n "$SK" ] || { echo "Secret kosong — dibatalkan." >&2; exit 1; }

cp -a "$ENV_FILE" "${ENV_FILE}.bak-$(date +%Y%m%d-%H%M%S)"

python3 - "$ENV_FILE" "$ACC" "$BUCKET" "$BASE" "$AK" "$SK" <<'PY'
import sys
path, acc, bucket, base, ak, sk = sys.argv[1:7]
lines = open(path, encoding="utf-8").read().splitlines()
vals = {
    "R2_THIRD_ACCOUNT_ID": acc,
    "R2_THIRD_BUCKET_NAME": bucket,
    "R2_THIRD_PUBLIC_BASE": base,
    "R2_THIRD_ACCESS_KEY_ID": ak,
    "R2_THIRD_SECRET_ACCESS_KEY": sk,
    "NEXT_PUBLIC_THIRD_STORAGE_BASE": f'"{base}"',
}
out = [l for l in lines if l.split("=", 1)[0].strip() not in vals]
out += [f"{k}={v}" for k, v in vals.items()]
open(path, "w", encoding="utf-8").write("\n".join(out) + "\n")
PY

chmod 600 "$ENV_FILE"

echo
echo "  Tersimpan di $ENV_FILE:"
grep -E '^R2_THIRD_(ACCOUNT_ID|BUCKET_NAME|PUBLIC_BASE|ACCESS_KEY_ID)=' "$ENV_FILE" | sed 's/^/    /'
grep -qE '^R2_THIRD_SECRET_ACCESS_KEY=.+' "$ENV_FILE" && echo "    R2_THIRD_SECRET_ACCESS_KEY=<tersimpan>"
grep -E '^NEXT_PUBLIC_THIRD_STORAGE_BASE=' "$ENV_FILE" | sed 's/^/    /'
echo "  Selesai. Balas 'sudah' ke agent untuk build + deploy."
