use anchor_lang::prelude::*;

#[event]
pub struct OrderCreated {
    pub order_id: [u8; 16],
    pub seller: Pubkey,
    pub buyer: Pubkey,
    pub courier: Pubkey,
    pub price: u64,
    pub courier_fee: u64,
    pub platform_fee: u64,
    pub total: u64,
    pub deadline: i64,
    pub timestamp: i64,
}

#[event]
pub struct OrderFunded {
    pub order_id: [u8; 16],
    pub amount: u64,
    pub timestamp: i64,
}

#[event]
pub struct OrderDelivered {
    pub order_id: [u8; 16],
    pub seller: Pubkey,
    pub courier: Pubkey,
    pub price: u64,
    pub courier_fee: u64,
    pub platform_fee: u64,
    pub excess_refunded: u64,
    pub timestamp: i64,
}

#[event]
pub struct OrderRefunded {
    pub order_id: [u8; 16],
    pub buyer: Pubkey,
    pub amount: u64,
    pub timestamp: i64,
}

#[event]
pub struct OrderCancelled {
    pub order_id: [u8; 16],
    pub buyer: Pubkey,
    pub amount: u64,
    pub timestamp: i64,
}
