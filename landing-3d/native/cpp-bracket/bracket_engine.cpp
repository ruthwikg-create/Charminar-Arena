// Charminar Arena C++ Bracket & Lobby Pairing Kernel
// Build with Emscripten:
//   emcc bracket_engine.cpp -O3 -s STANDALONE_WASM -s EXPORTED_FUNCTIONS="['_calc_score','_tiebreak_cmp','_lobby_seed','_next_match_slot']" -o ../../public/wasm/bracket_cpp.wasm

#include <cstdint>

extern "C" {

int32_t calc_score(int32_t placement, int32_t elims) {
    static const int32_t TABLE[11] = {0, 12, 9, 8, 7, 6, 5, 4, 3, 2, 1};
    int32_t place_pts = (placement >= 1 && placement <= 10) ? TABLE[placement] : 0;
    int32_t clean_elims = (elims > 0) ? elims : 0;
    return place_pts + clean_elims;
}

int32_t tiebreak_cmp(int32_t total_a, int32_t elims_a, int32_t total_b, int32_t elims_b) {
    if (total_a != total_b) return (total_a > total_b) ? 1 : -1;
    if (elims_a != elims_b) return (elims_a > elims_b) ? 1 : -1;
    return 0;
}

int32_t lobby_seed(int32_t team_count, int32_t round_num) {
    int32_t mixed = (team_count * 31) + (round_num * 17);
    if (mixed < 0) mixed = -mixed;
    return (mixed % 9000) + 1000;
}

// Returns next single-elimination bracket slot (1-indexed) for a winning match index.
int32_t next_match_slot(int32_t match_index) {
    return (match_index > 0) ? ((match_index + 1) / 2) : 1;
}

} // extern "C"
