use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token_interface::{Mint, TokenAccount, TokenInterface},
};

use crate::{
    constants::*,
    error::VerityXError,
    events::OrderRefunded,
    state::{Config, Order, OrderStatus, SellerProfile},
    utils::{close_vault, vault_transfer},
};

/// After the deadline, anyone may return the whole vault to the buyer.
#[derive(Accounts)]
pub struct Refund<'info> {
    /// Fee payer (relayer in practice; the buyer needs no SOL).
    #[account(mut)]
    pub payer: Signer<'info>,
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
        payer = payer,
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
    /// CHECK: constrained to the configured authority; receives the vault rent.
    #[account(mut, address = config.authority)]
    pub authority_receiver: UncheckedAccount<'info>,
    pub token_program: Interface<'info, TokenInterface>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

/// Returns the whole vault balance to the buyer and closes the vault.
/// Returns the amount refunded.
pub fn refund_vault<'info>(
    order: &Account<'info, Order>,
    vault: &InterfaceAccount<'info, TokenAccount>,
    mint: &InterfaceAccount<'info, Mint>,
    buyer_token: &InterfaceAccount<'info, TokenAccount>,
    rent_receiver: &AccountInfo<'info>,
    token_program: &AccountInfo<'info>,
) -> Result<u64> {
    let order_id = order.order_id;
    let bump = [order.bump];
    let seeds: &[&[u8]] = &[ORDER_SEED, order_id.as_ref(), &bump];
    let signer = &[seeds];
    let order_info = order.to_account_info();
    let vault_info = vault.to_account_info();
    let amount = vault.amount;

    vault_transfer(
        token_program,
        &vault_info,
        &mint.to_account_info(),
        &buyer_token.to_account_info(),
        &order_info,
        signer,
        amount,
        mint.decimals,
    )?;
    close_vault(token_program, &vault_info, rent_receiver, &order_info, signer)?;
    Ok(amount)
}

pub fn handle_refund(ctx: Context<Refund>) -> Result<()> {
    let status = ctx.accounts.order.status;
    require!(
        status == OrderStatus::Created || status == OrderStatus::Funded,
        VerityXError::InvalidStatus
    );
    let now = Clock::get()?.unix_timestamp;
    require!(now > ctx.accounts.order.deadline, VerityXError::DeadlineNotReached);

    let amount = refund_vault(
        &ctx.accounts.order,
        &ctx.accounts.vault,
        &ctx.accounts.mint,
        &ctx.accounts.buyer_token,
        &ctx.accounts.authority_receiver.to_account_info(),
        &ctx.accounts.token_program.to_account_info(),
    )?;

    if status == OrderStatus::Funded {
        let profile = &mut ctx.accounts.seller_profile;
        profile.refunded_count = profile
            .refunded_count
            .checked_add(1)
            .ok_or(VerityXError::MathOverflow)?;
    }

    let order = &mut ctx.accounts.order;
    order.status = OrderStatus::Refunded;
    order.settled_at = now;
    emit!(OrderRefunded {
        order_id: order.order_id,
        buyer: order.buyer,
        amount,
        timestamp: now,
    });
    Ok(())
}
