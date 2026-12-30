#![no_std]

//! Charminar Arena online tournament scoring kernel (compile with:
//! `cargo build --target wasm32-unknown-unknown --release`).
//! Matches `public/wasm/scoring.wasm` exports identically.

#[panic_handler]
fn panic(_info: &core::panic::PanicInfo) -> ! {
    loop {}
}

/// Official placement points table + 1 point per elimination.
#[no_mangle]
pub extern "C" fn calc_score(placement: i32, elims: i32) -> i32 {
    let place_pts = match placement {
        1 => 12,
        2 => 9,
        3 => 8,
        4 => 7,
        5 => 6,
        6 => 5,
        7 => 4,
        8 => 3,
        9 => 2,
        10 => 1,
        _ => 0,
    };
    let clean_elims = if elims > 0 { elims } else { 0 };
    place_pts + clean_elims
}

/// Tiebreaker comparator: returns 1 if squad A beats B, -1 if B beats A, 0 if tied.
#[no_mangle]
pub extern "C" fn tiebreak_cmp(
    total_a: i32,
    elims_a: i32,
    total_b: i32,
    elims_b: i32,
) -> i32 {
    if total_a > total_b {
        return 1;
    }
    if total_a < total_b {
        return -1;
    }
    if elims_a > elims_b {
        return 1;
    }
    if elims_a < elims_b {
        return -1;
    }
    0
}

/// Deterministic online custom-room seed mixer for fair heat assignments.
#[no_mangle]
pub extern "C" fn lobby_seed(team_count: i32, round_num: i32) -> i32 {
    let mixed = team_count.wrapping_mul(31).wrapping_add(round_num.wrapping_mul(17));
    (mixed % 9000).abs() + 1000
}
