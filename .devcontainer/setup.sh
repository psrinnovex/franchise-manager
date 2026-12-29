#!/usr/bin/env bash
# Runs once when the cloud coding environment is created (postCreateCommand in devcontainer.json).
# Installs what the checks in test/ need: the packages, the browsers, PostgREST, and the local service.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO"

# The checks were written on a machine whose checkout was /home/claude: test/fresh.sh, test/shot.py,
# test/gate.mjs, online/build.py and others name it. Point that name at this checkout.
if [ -L /home/claude ] || [ ! -e /home/claude ]; then
  ln -sfn "$REPO" /home/claude
fi

echo "== node packages (playwright, @supabase/supabase-js, pg, ws, http_ece, esbuild, the Anek fonts)"
npm ci --prefix test --no-audit --no-fund

echo "== python packages (playwright, Pillow, openpyxl, numpy, opencv, qrcode)"
python3 -m pip install --break-system-packages --quiet -r test/requirements.txt

echo "== browsers: chromium for playwright (node and python share /opt/pw-browsers)"
(cd test && npx playwright install --with-deps chromium)
python3 -m playwright install chromium
# parts.py, readmetrics.py, outbound.py and losses.py start chromium by this name.
CHROME_BIN="$(ls -d /opt/pw-browsers/chromium-*/chrome-linux*/chrome | head -1)"
ln -sfn "$CHROME_BIN" /opt/pw-browsers/chromium

echo "== PostgREST: the local stand-in for Supabase's API (online/postgrest is not in the repository)"
if [ ! -x online/postgrest ]; then
  V="${POSTGREST_VERSION:-12.2.12}"
  curl -fsSL -o /tmp/postgrest.tar.xz \
    "https://github.com/PostgREST/postgrest/releases/download/v$V/postgrest-v$V-linux-static-x86-64.tar.xz"
  tar -xJf /tmp/postgrest.tar.xz -C online
  rm -f /tmp/postgrest.tar.xz
  chmod +x online/postgrest
fi

echo "== the built app the local service serves (online/dist)"
bash test/again.sh

echo "== this environment has"
node --version
python3 --version
psql --version
online/postgrest --version
google-chrome --version
