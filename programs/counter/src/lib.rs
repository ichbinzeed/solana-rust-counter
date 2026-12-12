use anchor_lang::prelude::*;

declare_id!("86bxGLTbxkWvtMkt7JUBhf79APLxvMz4sWStSq2vqweV");


#[program]
pub mod counter {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>, count: u64) -> Result<()> {
        let counter = &mut ctx.accounts.counter;
        counter.authority = ctx.accounts.user.key();
        counter.counter = count;
        msg!("Counter Account Created");
        msg!("Current Count: {}", counter.counter);
        Ok(())
    }

    pub fn increment(ctx: Context<Update>) -> Result<()> {
        let counter = &mut ctx.accounts.counter;
        counter.counter = counter.counter.checked_add(1).ok_or(CounterError::Overflow)?;
        msg!("Counter incremented");
        msg!("Current Count: {}", counter.counter);
        Ok(())
    }

    pub fn decrement(ctx: Context<Update>) -> Result<()> {
        let counter = &mut ctx.accounts.counter;
        counter.counter = counter.counter.checked_sub(1).ok_or(CounterError::Underflow)?;
        msg!("Counter decremented");
        msg!("Current Count: {}", counter.counter);
        Ok(())
    }

    pub fn close(_ctx: Context<Close>) -> Result<()> {
        msg!("Counter Account Closed");
        Ok(())
    }
}

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(
        init,
        payer = user,
        space = 8 + 32 + 8,
        seeds = [b"counter", user.key().as_ref()],
        bump
    )]
    pub counter: Account<'info, Counter>,
    #[account(mut)]
    pub user: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Update<'info> {
    #[account(mut, has_one = authority)]
    pub counter: Account<'info, Counter>,
    pub authority: Signer<'info>,
}

#[derive(Accounts)]
pub struct Close<'info> {
    #[account(mut, close = authority, has_one = authority)]
    pub counter: Account<'info, Counter>,
    #[account(mut)]
    pub authority: Signer<'info>,
}

#[account]
pub struct Counter {
    pub authority: Pubkey,
    pub counter: u64,
}

#[error_code]
pub enum CounterError {
    #[msg("Arithmetic overflow.")]
    Overflow,
    #[msg("Arithmetic underflow: counter cannot be negative.")]
    Underflow,
}