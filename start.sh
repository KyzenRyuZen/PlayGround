#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_DIR="$PROJECT_DIR/aetheria/public"
BUILD_DIR="$PROJECT_DIR/dist"
PORT="${PORT:-3000}"

[[ "$PORT" =~ ^[0-9]+$ ]] && (( PORT > 0 && PORT < 65536 )) || { echo "PORT must be between 1 and 65535." >&2; exit 1; }
[[ -f "$SOURCE_DIR/index.html" ]] || { echo "Missing static app source: $SOURCE_DIR/index.html" >&2; exit 1; }

# Install the app's declared dependencies before building; lifecycle scripts are
# skipped because static preview does not require the native database addon.
cd "$PROJECT_DIR/aetheria"
/usr/bin/time -p npm install --ignore-scripts --no-audit --no-fund

# Build a self-contained static preview inside the project directory.
/usr/bin/time -p rm -rf "$BUILD_DIR"
/usr/bin/time -p mkdir -p "$BUILD_DIR"
/usr/bin/time -p cp -R "$SOURCE_DIR/." "$BUILD_DIR/"
[[ -s "$BUILD_DIR/index.html" ]] || { echo "Build did not produce dist/index.html." >&2; exit 1; }
/usr/bin/time -p node -e 'const fs=require("node:fs"),crypto=require("node:crypto"); const p=process.argv[1], js=fs.readFileSync(process.argv[2]); const version=crypto.createHash("sha256").update(js).digest("hex").slice(0,12); fs.writeFileSync(p,fs.readFileSync(p,"utf8").replace("src=\"/app.js\"",`src=\"/app.js?v=${version}\"`))' "$BUILD_DIR/index.html" "$BUILD_DIR/app.js"

# Publish the location expected by the preview controller.
WEB_METADATA_DIR="${OPENCODE_WEB_DIR:-${RUNNER_TEMP:-/tmp}/omgithub-web}"
/usr/bin/time -p mkdir -p "$WEB_METADATA_DIR"
PROJECT_DIR="$PROJECT_DIR" /usr/bin/time -p node -e 'const fs=require("node:fs"); const p=process.argv[1]; const d=process.argv[2]; fs.writeFileSync(p, JSON.stringify({project:process.env.PROJECT_DIR,directory:d})+"\n")' "$WEB_METADATA_DIR/deployment-output.json" "$BUILD_DIR"

cd "$PROJECT_DIR"
echo "Serving AETHERIA static build from $BUILD_DIR on port $PORT"
exec /usr/bin/time -p python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$BUILD_DIR"
