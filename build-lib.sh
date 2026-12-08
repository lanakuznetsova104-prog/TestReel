#!/usr/bin/env bash
# Rebuilds lib/transformers.mjs (transformers.js 4.3.2 bundled for the browser).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
tmp="$(mktemp -d)"
cd "$tmp"
npm init -y >/dev/null
npm i @huggingface/transformers@4.3.2 esbuild --omit=optional >/dev/null
echo "export * from '@huggingface/transformers';" > entry.mjs
mkdir -p "$here/lib"
npx esbuild entry.mjs --bundle --format=esm --platform=browser --outfile="$here/lib/transformers.mjs"
rm -rf "$tmp"
echo "Built $here/lib/transformers.mjs"
