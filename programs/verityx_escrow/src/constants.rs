use anchor_lang::prelude::*;

#[constant]
pub const CONFIG_SEED: &[u8] = b"config";

#[constant]
pub const ORDER_SEED: &[u8] = b"order";

#[constant]
pub const SELLER_SEED: &[u8] = b"seller";

/// 10% hard cap on the platform fee.
#[constant]
pub const MAX_FEE_BPS: u16 = 1_000;

pub const BPS_DENOMINATOR: u64 = 10_000;

#[constant]
pub const MAX_DEADLINE_SECS: i64 = 30 * 24 * 3600;

/// Demo mode allows 2-minute deadlines. Tests build with `short-deadline` to run fast.
#[cfg(not(feature = "short-deadline"))]
pub const MIN_DEADLINE_SECS: i64 = 60;
#[cfg(feature = "short-deadline")]
pub const MIN_DEADLINE_SECS: i64 = 2;
