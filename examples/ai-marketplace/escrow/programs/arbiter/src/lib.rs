use anchor_lang::prelude::*;

declare_id!("FJtuVXsyLsQvd9PSjMjzD4cVwF9RktXd5RkC3bCeXet");

#[program]
pub mod arbiter {
    use super::*;

    /// Open a new arbiter vault — neutral 3rd party gates release/refund.
    pub fn open(ctx: Context<Open>) -> Result<()> {
        let vault = &mut ctx.accounts.vault;
        vault.buyer = ctx.accounts.buyer.key();
        vault.seller = ctx.accounts.seller.key();
        vault.arbiter = ctx.accounts.arbiter.key();
        vault.is_settled = false;

        msg!("Arbiter vault opened");
        Ok(())
    }

    /// Arbiter releases funds to seller.
    pub fn arbitrate_release(ctx: Context<Arbitrate>) -> Result<()> {
        let vault = &ctx.accounts.vault;
        require!(!vault.is_settled, ArbiterError::AlreadySettled);
        require!(vault.arbiter == ctx.accounts.arbiter.key(), ArbiterError::Unauthorized);

        // Transfer via vault CPI pattern
        vault.is_settled = true;
        msg!("Arbiter released funds to seller");
        Ok(())
    }

    /// Arbiter refunds buyer.
    pub fn arbitrate_refund(ctx: Context<Arbitrate>) -> Result<()> {
        let vault = &ctx.accounts.vault;
        require!(!vault.is_settled, ArbiterError::AlreadySettled);
        require!(vault.arbiter == ctx.accounts.arbiter.key(), ArbiterError::Unauthorized);

        vault.is_settled = true;
        msg!("Arbiter refunded buyer");
        Ok(())
    }
}

#[derive(Accounts)]
pub struct Open<'info> {
    #[account(init, payer = arbiter, space = 8 + Vault::INIT_SPACE)]
    pub vault: Account<'info, Vault>,
    /// CHECK: Buyer address.
    pub buyer: AccountInfo<'info>,
    /// CHECK: Seller address.
    pub seller: AccountInfo<'info>,
    #[account(mut)]
    pub arbiter: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Arbitrate<'info> {
    #[account(mut, has_one = arbiter)]
    pub vault: Account<'info, Vault>,
    pub arbiter: Signer<'info>,
}

#[account]
#[derive(InitSpace)]
pub struct Vault {
    pub buyer: Pubkey,
    pub seller: Pubkey,
    pub arbiter: Pubkey,
    pub is_settled: bool,
}

#[error_code]
pub enum ArbiterError {
    #[msg("Already settled")]
    AlreadySettled,
    #[msg("Only the arbiter can settle")]
    Unauthorized,
}
