#!/bin/sh
# Compila as duas versões (com e sem SIMD) para ../pkg e ../pkg-simd. Precisa de:
#   rustup target add wasm32-unknown-unknown && cargo install wasm-bindgen-cli --version 0.2.100
set -e
cd "$(dirname "$0")"
cargo build --release --target wasm32-unknown-unknown
wasm-bindgen --target web --out-dir ../pkg target/wasm32-unknown-unknown/release/particulas.wasm
RUSTFLAGS="-C target-feature=+simd128" cargo build --release --target wasm32-unknown-unknown --target-dir target-simd
wasm-bindgen --target web --out-dir ../pkg-simd target-simd/wasm32-unknown-unknown/release/particulas.wasm
ls -l ../pkg/*.wasm ../pkg-simd/*.wasm
# embute os .wasm em base64 (um arquivo só, abre até de um link/artifact sem servidor)
node -e "const f=require('fs');f.writeFileSync('../src/wasm64.ts','// gerado por rust/build.sh: não editar\nexport const PLAIN = \''+f.readFileSync('../pkg/particulas_bg.wasm').toString('base64')+'\';\nexport const SIMD = \''+f.readFileSync('../pkg-simd/particulas_bg.wasm').toString('base64')+'\';\n')"
