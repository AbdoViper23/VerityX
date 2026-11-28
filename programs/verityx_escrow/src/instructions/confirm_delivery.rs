use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token_interface::{Mint, TokenAccount, TokenInterface},
};

use crate::{
    constants::*,
    error::VerityXError,
    events::OrderDelivered,
    state::{Config, Order, OrderStatus, SellerProfile},
    utils::{close_vault, vault_transfer},
};

/// The atomic heart: pays treasury, seller and courier, returns any excess to the
/// buyer, closes the vault and bumps the seller's reputation, in one instruction.
/// Every destination token account is the ATA of an owner recorded in `order`/`config`,
/// so the fee payer (relayer) cannot redirect funds.
#[derive(Accounts)]
pub struct ConfirmDelivery<'info> {
    /// Fee payer (relayer); pays rent for any payout ATA that doesn't exist yet.
    #[account(mut)]
    pub payer: Signer<'info>,
    /// Ephemeral key from the buyer's QR code.
    #[account(
        constraint = delivery_signer.key() == order.delivery_key @ VerityXError::WrongDeliveryKey
    )]
    pub delivery_signer: Signer<'info>,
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

    /// CHECK: constrained to the recorded seller.
    #[account(address = order.seller)]
    pub seller_owner: UncheckedAccount<'info>,
    /// CHECK: constrained to the configured treasury.
    #[account(address = config.treasury)]
    pub treasury_owner: UncheckedAccount<'info>,
    /// CHECK: constrained to the recorded buyer.
    #[account(address = order.buyer)]
    pub buyer_owner: UncheckedAccount<'info>,
    /// CHECK: constrained to the recorded courier; must be None when the order has no courier.
    #[account(address = order.courier @ VerityXError::WrongCourier)]
    pub courier_owner: Option<UncheckedAccount<'info>>,

    #[account(
        init_if_needed,
        payer = payer,
        associated_token::mint = mint,
        associated_token::authority = seller_owner,
        associated_token::token_program = token_program
    )]
    pub seller_token: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(
        init_if_needed,
        payer = payer,
        associated_token::mint = mint,
        associated_token::authority = treasury_owner,
        associated_token::token_program = token_program
    )]
    pub treasury_token: Box<InterfaceAccount<'info, TokenAccount>>,
    /// Receives only an overpayment, if any.
    #[account(
        init_if_needed,
        payer = payer,
        associated_token::mint = mint,
        associated_token::authority = buyer_owner,
        associated_token::token_program = token_program
    )]
    pub buyer_token: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(
        init_if_needed,
        payer = payer,
        associated_token::mint = mint,
        associated_token::authority = courier_owner,
        associated_token::token_program = token_program
    )]
    pub courier_token: Option<Box<InterfaceAccount<'info, TokenAccount>>>,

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

pub fn handle_confirm_delivery(ctx: Context<ConfirmDelivery>) -> Result<()> {
    let order = &ctx.accounts.order;
    require!(order.status == OrderStatus::Funded, VerityXError::InvalidStatus);

    let has_courier = order.has_courier();
    let courier_accounts_present =
        ctx.accounts.courier_owner.is_some() && ctx.accounts.courier_token.is_some();
    let courier_accounts_absent =
        ctx.accounts.courier_owner.is_none() && ctx.accounts.courier_token.is_none();
    if has_courier {
        require!(courier_accounts_present, VerityXError::WrongCourier);
    } else {
        require!(courier_accounts_absent, VerityXError::WrongCourier);
    }

    let price = order.price;
    let courier_fee = order.courier_fee;
    let platform_fee = order.platform_fee;
    let mut seller_amount = price
        .checked_sub(platform_fee)
        .ok_or(VerityXError::MathOverflow)?;
    if !has_courier {
        seller_amount = seller_amount
            .checked_add(courier_fee)
            .ok_or(VerityXError::MathOverflow)?;
    }

    let order_id = order.order_id;
    let bump = [order.bump];
    let seeds: &[&[u8]] = &[ORDER_SEED, order_id.as_ref(), &bump];
    let signer = &[seeds];

    let token_program = ctx.accounts.token_program.to_account_info();
    let vault = ctx.accounts.vault.to_account_info();
    let mint = ctx.accounts.mint.to_account_info();
    let order_info = ctx.accounts.order.to_account_info();
    let decimals = ctx.accounts.mint.decimals;

    // 1. platform fee → treasury
    vault_transfer(
        &token_program,
        &vault,
        &mint,
        &ctx.accounts.treasury_token.to_account_info(),
        &order_info,
        signer,
        platform_fee,
        decimals,
    )?;
    // 2. price - fee (+ courier fee when there is no courier) → seller
    vault_transfer(
        &token_program,
        &vault,
        &mint,
        &ctx.accounts.seller_token.to_account_info(),
        &order_info,
        signer,
        seller_amount,
        decimals,
    )?;
    // 3. courier fee → courier
    if has_courier {
        let courier_token = ctx
            .accounts
            .courier_token
            .as_ref()
            .ok_or(VerityXError::WrongCourier)?;
        vault_transfer(
            &token_program,
            &vault,
            &mint,
            &courier_token.to_account_info(),
            &order_info,
            signer,
            courier_fee,
            decimals,
        )?;
    }
    // 4. overpayment → buyer
    ctx.accounts.vault.reload()?;
    let excess = ctx.accounts.vault.amount;
    vault_transfer(
        &token_program,
        &vault,
        &mint,
        &ctx.accounts.buyer_token.to_account_info(),
        &order_info,
        signer,
        excess,
        decimals,
    )?;
    // 5. close vault, rent → authority
    close_vault(
        &token_program,
        &vault,
        &ctx.accounts.authority_receiver.to_account_info(),
        &order_info,
        signer,
    )?;

    // 6. reputation
    let profile = &mut ctx.accounts.seller_profile;
    profile.delivered_count = profile
        .delivered_count
        .checked_add(1)
        .ok_or(VerityXError::MathOverflow)?;
    profile.volume = profile
        .volume
        .checked_add(price)
        .ok_or(VerityXError::MathOverflow)?;

    // 7. status
    let now = Clock::get()?.unix_timestamp;
    let order = &mut ctx.accounts.order;
    order.status = OrderStatus::Delivered;
    order.settled_at = now;

    emit!(OrderDelivered {
        order_id,
        seller: order.seller,
        courier: order.courier,
        price,
        courier_fee,
        platform_fee,
        excess_refunded: excess,
        timestamp: now,
    });
    Ok(())
}
