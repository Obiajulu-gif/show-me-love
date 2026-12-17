use super::*;
use soroban_sdk::{testutils::Address as _, token::StellarAssetClient, Address, Env, String};

fn setup(env: &Env) -> (TipsClient<'static>, token::Client<'static>, Address, Address, Address) {
    env.mock_all_auths();
    let asset = env.register_stellar_asset_contract_v2(Address::generate(env)).address();
    let (payer, creator, treasury) = (Address::generate(env), Address::generate(env), Address::generate(env));
    StellarAssetClient::new(env, &asset).mint(&payer, &1_000_000_000);
    let id = env.register(Tips, (asset.clone(), treasury.clone(), 500u32));
    (TipsClient::new(env, &id), token::Client::new(env, &asset), payer, creator, treasury)
}

#[test]
fn splits_between_creator_and_treasury_and_records_the_reference() {
    let env = Env::default();
    let (tips, usdc, payer, creator, treasury) = setup(&env);
    let r = String::from_str(&env, "ORDER1");

    tips.tip(&payer, &creator, &50_000_000, &r);
    assert_eq!(usdc.balance(&creator), 47_500_000);
    assert_eq!(usdc.balance(&treasury), 2_500_000);
    assert_eq!(usdc.balance(&tips.address), 0);
    assert_eq!(tips.paid(&creator, &r), 50_000_000);

    tips.tip(&payer, &creator, &10_000_000, &r);
    assert_eq!(tips.paid(&creator, &r), 60_000_000);
    assert_eq!(tips.paid(&payer, &r), 0);
}

#[test]
#[should_panic(expected = "amount must be positive")]
fn rejects_zero() {
    let env = Env::default();
    let (tips, _, payer, creator, _) = setup(&env);
    tips.tip(&payer, &creator, &0, &String::from_str(&env, "X"));
}

#[test]
#[should_panic(expected = "fee too high")]
fn rejects_a_high_fee() {
    let env = Env::default();
    env.register(Tips, (Address::generate(&env), Address::generate(&env), 5_000u32));
}
