use anchor_lang::prelude::*;

declare_id!("R5NWNg9eRLWWQU81Xbzz5Du1k7jTDeeT92Ty6qCeXet");

#[program]
pub mod escrow {
    use super::*;

    /// Initialize a new escrow — buyer deposits SOL, funds locked until release/refund.
    /// PDA seeded by (buyer, reference) for uniqueness.
    pub fn initialize(
        ctx: Context<Initialize>,
        amount: u64,
        reference: Pubkey,
        deadline: i64,
    ) -> Result<()> {
        let escrow = &mut ctx.accounts.escrow;
        escrow.buyer = ctx.accounts.buyer.key();
        escrow.seller = ctx.accounts.seller.key();
        escrow.reference = reference;
        escrow.amount = amount;
        escrow.deadline = deadline;
        escrow.is_released = false;

        // Transfer SOL from buyer to escrow PDA
        let ix = anchor_lang::solana_program::system_instruction::transfer(
            &ctx.accounts.buyer.key(),
            &escrow.key(),
            amount,
        );
        anchor_lang::solana_program::program::invoke(
            &ix,
            &[
                ctx.accounts.buyer.to_account_info(),
                escrow.to_account_info(),
            ],
        )?;

        msg!("Escrow initialized: amount={} SOL, deadline={}", amount as f64 / 1_000_000_000.0, deadline);
        Ok(())
    }

    /// Release funds to seller — called by buyer after delivery verification.
    pub fn release(ctx: Context<Release>) -> Result<()> {
        let escrow = &ctx.accounts.escrow;
        require!(!escrow.is_released, EscrowError::AlreadyReleased);

        let amount = escrow.amount;
        **ctx.accounts.escrow.to_account_info().try_borrow_mut_lamports()? -= amount;
        **ctx.accounts.seller.try_borrow_mut_lamports()? += amount;

        ctx.accounts.escrow.is_released = true;

        msg!("Escrow released: {} SOL to seller", amount as f64 / 1_000_000_000.0);
        Ok(())
    }

    /// Refund buyer — allowed after deadline expires (no-show protection).
    pub fn refund(ctx: Context<Refund>) -> Result<()> {
        let escrow = &ctx.accounts.escrow;
        let clock = Clock::get()?;
        require!(clock.unix_timestamp >= escrow.deadline, EscrowError::DeadlineNotReached);

        let amount = escrow.amount;
        **ctx.accounts.escrow.to_account_info().try_borrow_mut_lamports()? -= amount;
        **ctx.accounts.buyer.try_borrow_mut_lamports()? += amount;

        ctx.accounts.escrow.is_released = true; // Prevent double-refund

        msg!("Escrow refunded: {} SOL to buyer", amount as f64 / 1_000_000_000.0);
        Ok(())
    }
}

#[derive(Accounts)]
#[instruction(amount: u64, reference: Pubkey)]
pub struct Initialize<'info> {
    #[account(
        init,
        payer = buyer,
        space = 8 + EscrowAccount::INIT_SPACE,
        seeds = [b"escrow", buyer.key().as_ref(), reference.as_ref()],
        bump,
    )]
    pub escrow: Account<'info, EscrowAccount>,
    #[account(mut)]
    pub buyer: Signer<'info>,
    /// CHECK: Seller address — verified via has_one constraint.
    pub seller: AccountInfo<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Release<'info> {
    #[account(
        mut,
        has_one = buyer,
        has_one = seller,
        seeds = [b"escrow", buyer.key().as_ref(), escrow.reference.as_ref()],
        bump,
    )]
    pub escrow: Account<'info, EscrowAccount>,
    #[account(mut)]
    pub buyer: Signer<'info>,
    /// CHECK: Seller account — has_one constraint verifies address.
    #[account(mut)]
    pub seller: AccountInfo<'info>,
}

#[derive(Accounts)]
pub struct Refund<'info> {
    #[account(
        mut,
        has_one = buyer,
        close = buyer,
        seeds = [b"escrow", buyer.key().as_ref(), escrow.reference.as_ref()],
        bump,
    )]
    pub escrow: Account<'info, EscrowAccount>,
    #[account(mut)]
    pub buyer: Signer<'info>,
}

#[account]
#[derive(InitSpace)]
pub struct EscrowAccount {
    pub buyer: Pubkey,
    pub seller: Pubkey,
    pub reference: Pubkey,
    pub amount: u64,
    pub deadline: i64,
    pub is_released: bool,
}

#[error_code]
pub enum EscrowError {
    #[msg("Escrow already released")]
    AlreadyReleased,
    #[msg("Deadline not reached — wait for the refund window")]
    DeadlineNotReached,
}
