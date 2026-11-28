use anchor_lang::prelude::*;

use crate::{constants::*, error::VerityXError, state::Config};

#[derive(Accounts)]
pub struct UpdateConfig<'info> {
    pub admin: Signer<'info>,
    #[account(
        mut,
        seeds = [CONFIG_SEED],
        bump = config.bump,
        has_one = admin @ VerityXError::Unauthorized
    )]
    pub config: Account<'info, Config>,
}

pub fn handle_update_config(
    ctx: Context<UpdateConfig>,
    authority: Option<Pubkey>,
    treasury: Option<Pubkey>,
    fee_bps: Option<u16>,
) -> Result<()> {
    let config = &mut ctx.accounts.config;
    if let Some(authority) = authority {
        config.authority = authority;
    }
    if let Some(treasury) = treasury {
        config.treasury = treasury;
    }
    if let Some(fee_bps) = fee_bps {
        require!(fee_bps <= MAX_FEE_BPS, VerityXError::FeeTooHigh);
        config.fee_bps = fee_bps;
    }
    Ok(())
}
