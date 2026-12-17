#!/usr/bin/env bash
# Test and build the tips contract. Output: wasm/show_me_love_tips.wasm
set -euo pipefail
cd "$(dirname "$0")"
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-$HOME/.cache/sml-tips-target}"
cargo test
cargo build --release --target wasm32v1-none
mkdir -p wasm
cp "$CARGO_TARGET_DIR/wasm32v1-none/release/show_me_love_tips.wasm" wasm/
ls -la wasm
