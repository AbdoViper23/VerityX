use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token_interface::{Mint, TokenAccount, TokenInterface},
};

use crate::{
    constants::*,
    error::VerityXError,
    events::OrderCreated,
    state::{Config, Order, OrderStatus, SellerProfile},
};

#[derive(Accounts)]
#[instruction(order_id: [u8; 16])]
pub struct CreateOrder<'info> {
    #[account(
        mut,
        constraint = authority.key() == config.authority @ VerityXError::Unauthorized
    )]
    pub authority: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    /// CHECK: payout owner; only its key is recorded.
    pub seller: UncheckedAccount<'info>,
    /// CHECK: refund owner; only its key is recorded.
    pub buyer: UncheckedAccount<'info>,
    #[account(address = config.mint @ VerityXError::WrongMint)]
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(
        init,
        payer = authority,
        space = 8 + Order::INIT_SPACE,
        seeds = [ORDER_SEED, order_id.as_ref()],
        bump
    )]
    pub order: Box<Account<'info, Order>>,
    #[account(
        init,
        payer = authority,
        associated_token::mint = mint,
        associated_token::authority = order,
        associated_token::token_program = token_program
    )]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(
        init_if_needed,
        payer = authority,
        space = 8 + SellerProfile::INIT_SPACE,
        seeds = [SELLER_SEED, seller.key().as_ref()],
        bump
    )]
    pub seller_profile: Box<Account<'info, SellerProfile>>,
    pub token_program: Interface<'info, TokenInterface>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

pub fn handle_create_order(
    ctx: Context<CreateOrder>,
    order_id: [u8; 16],
    price: u64,
    courier_fee: u64,
    deadline: i64,
    delivery_key: Pubkey,
    courier: Option<Pubkey>,
) -> Result<()> {
    let now = Clock::get()?.unix_timestamp;
    let seller = ctx.accounts.seller.key();
    let buyer = ctx.accounts.buyer.key();
    let treasury = ctx.accounts.config.treasury;
    let courier = courier.unwrap_or_default();

    require!(price > 0, VerityXError::InvalidAmount);
    let min = now.checked_add(MIN_DEADLINE_SECS).ok_or(VerityXError::MathOverflow)?;
    let max = now.checked_add(MAX_DEADLINE_SECS).ok_or(VerityXError::MathOverflow)?;
    require!(deadline >= min && deadline <= max, VerityXError::InvalidDeadline);
    require!(delivery_key != Pubkey::default(), VerityXError::InvalidDeliveryKey);
    require_keys_neq!(seller, buyer, VerityXError::SameBuyerSeller);
    // Payout token accounts are mutable in confirm_delivery; Anchor rejects duplicates,
    // so every participant must be distinct or the order could never settle.
    require!(
        seller != treasury && buyer != treasury,
        VerityXError::DuplicateParticipant
    );
    if courier != Pubkey::default() {
        require!(
            courier != seller && courier != buyer && courier != treasury,
            VerityXError::DuplicateParticipant
        );
    }

    let platform_fee = u64::try_from(
        (price as u128)
            .checked_mul(ctx.accounts.config.fee_bps as u128)
            .ok_or(VerityXError::MathOverflow)?
            / BPS_DENOMINATOR as u128,
    )
    .map_err(|_| VerityXError::MathOverflow)?;
    let total = price.checked_add(courier_fee).ok_or(VerityXError::MathOverflow)?;

    let order = &mut ctx.accounts.order;
    order.order_id = order_id;
    order.seller = seller;
    order.buyer = buyer;
    order.courier = courier;
    order.mint = ctx.accounts.mint.key();
    order.price = price;
    order.courier_fee = courier_fee;
    order.platform_fee = platform_fee;
    order.total = total;
    order.delivery_key = delivery_key;
    order.created_at = now;
    order.deadline = deadline;
    order.funded_at = 0;
    order.settled_at = 0;
    order.status = OrderStatus::Created;
    order.bump = ctx.bumps.order;

    let profile = &mut ctx.accounts.seller_profile;
    if profile.seller == Pubkey::default() {
        profile.seller = seller;
        profile.bump = ctx.bumps.seller_profile;
    }

    emit!(OrderCreated {
        order_id,
        seller,
        buyer,
        courier,
        price,
        courier_fee,
        platform_fee,
        total,
        deadline,
        timestamp: now,
    });
    Ok(())
}
