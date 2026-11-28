use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token_interface::{Mint, TokenAccount, TokenInterface},
};

use crate::{
    constants::*,
    error::VerityXError,
    events::OrderCancelled,
    instructions::refund::refund_vault,
    state::{Config, Order, OrderStatus, SellerProfile},
};

/// Seller-requested cancel, executed by the authority after the backend verifies the
/// seller's session. Refunds the whole vault to the buyer at any time before settlement.
#[derive(Accounts)]
pub struct CancelOrder<'info> {
    /// Must be the configured authority; pays any buyer ATA rent and receives the vault rent.
    #[account(
        mut,
        constraint = authority.key() == config.authority @ VerityXError::Unauthorized
    )]
    pub authority: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    #[account(
        mut,
        seeds = [ORDER_SEED, order.order_id.as_ref()],
        bump = order.bump
    )]
    pub order: Box<Account<'info, Order>>,
    #[account(address = order.mint @ VerityXError::WrongMint)]
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(
        mut,
        associated_token::mint = mint,
        associated_token::authority = order,
        associated_token::token_program = token_program
    )]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,
    /// CHECK: constrained to the recorded buyer.
    #[account(address = order.buyer)]
    pub buyer_owner: UncheckedAccount<'info>,
    #[account(
        init_if_needed,
        payer = authority,
        associated_token::mint = mint,
        associated_token::authority = buyer_owner,
        associated_token::token_program = token_program
    )]
    pub buyer_token: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(
        mut,
        seeds = [SELLER_SEED, order.seller.as_ref()],
        bump = seller_profile.bump
    )]
    pub seller_profile: Box<Account<'info, SellerProfile>>,
    pub token_program: Interface<'info, TokenInterface>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

pub fn handle_cancel_order(ctx: Context<CancelOrder>) -> Result<()> {
    let status = ctx.accounts.order.status;
    require!(
        status == OrderStatus::Created || status == OrderStatus::Funded,
        VerityXError::InvalidStatus
    );

    let amount = refund_vault(
        &ctx.accounts.order,
        &ctx.accounts.vault,
        &ctx.accounts.mint,
        &ctx.accounts.buyer_token,
        &ctx.accounts.authority.to_account_info(),
        &ctx.accounts.token_program.to_account_info(),
    )?;

    let profile = &mut ctx.accounts.seller_profile;
    profile.cancelled_count = profile
        .cancelled_count
        .checked_add(1)
        .ok_or(VerityXError::MathOverflow)?;

    let now = Clock::get()?.unix_timestamp;
    let order = &mut ctx.accounts.order;
    order.status = OrderStatus::Cancelled;
    order.settled_at = now;
    emit!(OrderCancelled {
        order_id: order.order_id,
        buyer: order.buyer,
        amount,
        timestamp: now,
    });
    Ok(())
}
