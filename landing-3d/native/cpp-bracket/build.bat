@echo off
echo Compiling C++ bracket kernel with Emscripten (requires emcc in PATH)...
emcc bracket_engine.cpp -O3 --no-entry -s STANDALONE_WASM=1 -s EXPORTED_FUNCTIONS="['_calc_score','_tiebreak_cmp','_lobby_seed','_next_match_slot']" -o ..\..\public\wasm\scoring.wasm
if %ERRORLEVEL% NEQ 0 (
  echo emcc not found. Install Emscripten SDK or use Cargo with rust-scoring\Cargo.toml.
  exit /b 1
)
echo Done: ..\..\public\wasm\scoring.wasm
