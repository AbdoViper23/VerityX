use anchor_lang::prelude::*;

#[error_code]
pub enum VerityXError {
    #[msg("Fee exceeds the maximum allowed")]
    FeeTooHigh,
    #[msg("Amount must be greater than zero")]
    InvalidAmount,
    #[msg("Deadline is out of the allowed range")]
    InvalidDeadline,
    #[msg("Delivery key must be set")]
    InvalidDeliveryKey,
    #[msg("Buyer and seller must be different")]
    SameBuyerSeller,
    #[msg("Signer is not the configured authority")]
    Unauthorized,
    #[msg("Order is not in a valid status for this action")]
    InvalidStatus,
    #[msg("Vault holds less than the order total")]
    InsufficientDeposit,
    #[msg("Transaction is not signed by the order's delivery key")]
    WrongDeliveryKey,
    #[msg("Refund is only possible after the deadline")]
    DeadlineNotReached,
    #[msg("Courier accounts do not match the order")]
    WrongCourier,
    #[msg("Arithmetic overflow")]
    MathOverflow,
    #[msg("Mint does not match the configured mint")]
    WrongMint,
    #[msg("Seller, buyer, courier and treasury must be distinct")]
    DuplicateParticipant,
}
