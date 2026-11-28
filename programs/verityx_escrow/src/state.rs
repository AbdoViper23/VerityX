use anchor_lang::prelude::*;

#[account]
#[derive(InitSpace)]
pub struct Config {
    /// Can update the config.
    pub admin: Pubkey,
    /// Relayer: may create and cancel orders.
    pub authority: Pubkey,
    /// Wallet owner of the fee token account.
    pub treasury: Pubkey,
    /// Accepted mint (USDC).
    pub mint: Pubkey,
    pub fee_bps: u16,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace, Debug)]
pub enum OrderStatus {
    Created,
    Funded,
    Delivered,
    Refunded,
    Cancelled,
}

#[account]
#[derive(InitSpace)]
pub struct Order {
    pub order_id: [u8; 16],
    pub seller: Pubkey,
    pub buyer: Pubkey,
    /// `Pubkey::default()` = no courier (courier fee goes to the seller).
    pub courier: Pubkey,
    pub mint: Pubkey,
    pub price: u64,
    pub courier_fee: u64,
    pub platform_fee: u64,
    /// price + courier_fee: what the buyer must deposit.
    pub total: u64,
    /// Ephemeral key generated in the buyer's browser; must sign confirm_delivery.
    pub delivery_key: Pubkey,
    pub created_at: i64,
    pub deadline: i64,
    pub funded_at: i64,
    pub settled_at: i64,
    pub status: OrderStatus,
    pub bump: u8,
}

impl Order {
    pub fn has_courier(&self) -> bool {
        self.courier != Pubkey::default()
    }
}

#[account]
#[derive(InitSpace)]
pub struct SellerProfile {
    pub seller: Pubkey,
    pub delivered_count: u32,
    /// Orders that expired after being funded.
    pub refunded_count: u32,
    pub cancelled_count: u32,
    /// Sum of `price` of delivered orders.
    pub volume: u64,
    pub bump: u8,
}
