pub mod constants;
pub mod error;
pub mod events;
pub mod instructions;
pub mod state;
pub mod utils;

use anchor_lang::prelude::*;

pub use constants::*;
pub use instructions::*;
pub use state::*;

declare_id!("GGbf9XpxUfWhyMpqFtiPAmiUiBE4n3x87gorTkr8dQ2e");

#[program]
pub mod verityx_escrow {
    use super::*;

    pub fn initialize_config(ctx: Context<InitializeConfig>, fee_bps: u16) -> Result<()> {
        instructions::initialize_config::handle_initialize_config(ctx, fee_bps)
    }

    pub fn update_config(
        ctx: Context<UpdateConfig>,
        authority: Option<Pubkey>,
        treasury: Option<Pubkey>,
        fee_bps: Option<u16>,
    ) -> Result<()> {
        instructions::update_config::handle_update_config(ctx, authority, treasury, fee_bps)
    }

    pub fn create_order(
        ctx: Context<CreateOrder>,
        order_id: [u8; 16],
        price: u64,
        courier_fee: u64,
        deadline: i64,
        delivery_key: Pubkey,
        courier: Option<Pubkey>,
    ) -> Result<()> {
        instructions::create_order::handle_create_order(
            ctx,
            order_id,
            price,
            courier_fee,
            deadline,
            delivery_key,
            courier,
        )
    }

    pub fn mark_funded(ctx: Context<MarkFunded>) -> Result<()> {
        instructions::mark_funded::handle_mark_funded(ctx)
    }

    pub fn confirm_delivery(ctx: Context<ConfirmDelivery>) -> Result<()> {
        instructions::confirm_delivery::handle_confirm_delivery(ctx)
    }

    pub fn refund(ctx: Context<Refund>) -> Result<()> {
        instructions::refund::handle_refund(ctx)
    }

    pub fn cancel_order(ctx: Context<CancelOrder>) -> Result<()> {
        instructions::cancel_order::handle_cancel_order(ctx)
    }
}
