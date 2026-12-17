//! show-me-love tips: one call pays the creator and the platform fee, and records it under the order reference.
//! The contract never holds funds.
#![no_std]
use soroban_sdk::{contract, contractevent, contractimpl, contracttype, token, Address, Env, String};

const DAY: u32 = 17_280; // ledgers at ~5s
const MAX_FEE_BPS: u32 = 1_000; // 10%

#[contracttype]
enum Key {
    Config,
    Paid(Address, String),
}

#[contracttype]
#[derive(Clone)]
pub struct Config {
    pub token: Address,
    pub treasury: Address,
    pub fee_bps: u32,
}

#[contractevent]
pub struct Tipped {
    #[topic]
    pub creator: Address,
    pub payer: Address,
    pub amount: i128,
    pub fee: i128,
    pub reference: String,
}

#[contract]
pub struct Tips;

#[contractimpl]
impl Tips {
    pub fn __constructor(env: Env, token: Address, treasury: Address, fee_bps: u32) {
        assert!(fee_bps <= MAX_FEE_BPS, "fee too high");
        env.storage().instance().set(&Key::Config, &Config { token, treasury, fee_bps });
    }

    /// `payer` sends `amount`: the fee goes to the treasury, the rest straight to `creator`.
    pub fn tip(env: Env, payer: Address, creator: Address, amount: i128, reference: String) {
        payer.require_auth();
        assert!(amount > 0, "amount must be positive");
        let c = Self::config(env.clone());
        let fee = amount * c.fee_bps as i128 / 10_000;
        let usdc = token::Client::new(&env, &c.token);
        usdc.transfer(&payer, &creator, &(amount - fee));
        if fee > 0 {
            usdc.transfer(&payer, &c.treasury, &fee);
        }

        // Keyed by creator and reference, summed: nobody can block an order by using its reference first.
        let key = Key::Paid(creator.clone(), reference.clone());
        let total: i128 = env.storage().persistent().get(&key).unwrap_or(0) + amount;
        env.storage().persistent().set(&key, &total);
        env.storage().persistent().extend_ttl(&key, 30 * DAY, 90 * DAY);
        env.storage().instance().extend_ttl(30 * DAY, 90 * DAY);

        Tipped { creator, payer, amount, fee, reference }.publish(&env);
    }

    /// Gross amount tipped to `creator` under `reference` (0 if none).
    pub fn paid(env: Env, creator: Address, reference: String) -> i128 {
        env.storage().persistent().get(&Key::Paid(creator, reference)).unwrap_or(0)
    }

    pub fn config(env: Env) -> Config {
        env.storage().instance().get(&Key::Config).unwrap()
    }
}

#[cfg(test)]
mod test;
