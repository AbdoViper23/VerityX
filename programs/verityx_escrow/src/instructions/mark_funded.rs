use anchor_lang::prelude::*;
use anchor_spl::token_interface::{Mint, TokenAccount, TokenInterface};

use crate::{
    constants::*,
    error::VerityXError,
    events::OrderFunded,
    state::{Order, OrderStatus},
};

#[derive(Accounts)]
pub struct MarkFunded<'info> {
    pub payer: Signer<'info>,
    #[account(
        mut,
        seeds = [ORDER_SEED, order.order_id.as_ref()],
        bump = order.bump
    )]
    pub order: Account<'info, Order>,
    #[account(address = order.mint @ VerityXError::WrongMint)]
    pub mint: InterfaceAccount<'info, Mint>,
    #[account(
        associated_token::mint = mint,
        associated_token::authority = order,
        associated_token::token_program = token_program
    )]
    pub vault: InterfaceAccount<'info, TokenAccount>,
    pub token_program: Interface<'info, TokenInterface>,
}

pub fn handle_mark_funded(ctx: Context<MarkFunded>) -> Result<()> {
    let order = &mut ctx.accounts.order;
    require!(order.status == OrderStatus::Created, VerityXError::InvalidStatus);
    let amount = ctx.accounts.vault.amount;
    require!(amount >= order.total, VerityXError::InsufficientDeposit);

    let now = Clock::get()?.unix_timestamp;
    order.status = OrderStatus::Funded;
    order.funded_at = now;
    emit!(OrderFunded {
        order_id: order.order_id,
        amount,
        timestamp: now,
    });
    Ok(())
}
