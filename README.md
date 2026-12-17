# show-me-love

Small treats, real support, settled in USDC on Stellar.

show-me-love lets a Nigerian creator claim a link like `/@ada`, pick a small treat their supporters can buy them (a zobo, a coffee, a custom one), and get paid in dollars. Supporters pay the naira price in **USDC on Stellar**, with Freighter or any Stellar wallet, in about five seconds for a fraction of a cent. The app checks the payment on Stellar and credits the creator. They then withdraw to a USDT wallet or a Nigerian bank account.

Live demo: https://show-me-love.vercel.app

## New during Stellar Hacks: Full Orbit (from 14 December 2026)

show-me-love existed before this hackathon. Treats paid in USDC with a memo, verified on Horizon, were added on 30 November 2026 and are **not** new. Built during the submission period:

- **A Soroban tips contract** ([`contracts/tips`](contracts/tips/src/lib.rs), with tests). One call sends USDC from the supporter straight to the creator's own wallet, takes the platform fee in the same transaction, and records the amount under the order reference. The contract never holds funds.
- **Creator Stellar wallets**: a creator saves their address on the "Your page" screen; the app checks it has a USDC trustline.
- **Server verification against contract state**: the app asks the contract how much reached that creator for that order. It does not trust the browser or a transaction hash.
- **Stellar for goals and group support**, not only treats.
- **Testnet scripts** to deploy the contract and run a tip end to end ([`scripts/stellar`](scripts/stellar)).

## Why Stellar

Small tips only work when the fee is tiny and the payment is fast. A ₦1,500 zobo is about one dollar, so card fees and slow bank transfers eat most of it. A Stellar USDC payment costs a fraction of a cent and settles in one ledger close, so the supporter sees "thank you" almost immediately.

## How the Stellar payment works

**Freighter, creator has a Stellar wallet (the contract path)**

1. The supporter picks a treat or a goal amount. The server stores a pending payment with a 20-character reference.
2. Freighter signs one call to `tip(payer, creator, amount, reference)`.
3. The creator receives the amount less the fee; the fee goes to the platform account.
4. The app calls `POST /api/stellar/confirm` with the reference. The server simulates `paid(creator, reference)` on the contract and marks the order paid only if the amount covers it. The creator's in-app balance is not credited again, because the money is already in their wallet.

**Any wallet, group support, or creators without a wallet (the memo path)**

1. The supporter sends USDC to the platform account with the reference as a text memo, then the app (or the supporter) supplies the transaction hash.
2. The server re-reads the transaction from Horizon and requires success, the matching memo, USDC from the right issuer, the platform destination and a sufficient amount.
3. The creator's ledger is credited once; a group payment is split across its creators.

Code: [`src/lib/stellar.ts`](src/lib/stellar.ts), [`src/components/StellarPay.tsx`](src/components/StellarPay.tsx), [`src/lib/stellarAddress.ts`](src/lib/stellarAddress.ts), [`tests/stellar.test.ts`](tests/stellar.test.ts).

### Testnet deployment and on-chain evidence

| | |
| --- | --- |
| Tips contract | [`CADS4K2ZYGMTMZQ6OADJM7XGNYGSR7OLQDLXN7EK6GRP5MZDKRJO6QID`](https://stellar.expert/explorer/testnet/contract/CADS4K2ZYGMTMZQ6OADJM7XGNYGSR7OLQDLXN7EK6GRP5MZDKRJO6QID) |
| Wasm upload | [`92052…236d4`](https://stellar.expert/explorer/testnet/tx/9205290bd125c4903d3fa5706ae73e5e9fc173ab035dcd4ef3a96faa492236d4) |
| Deploy | [`8deba…d00dc`](https://stellar.expert/explorer/testnet/tx/8debab659cfd22b5dfbb1e9138c2ba8c67076f07a4177c3fbb7f5de1b37d00dc) |
| Tip through the contract (5 USDC, creator received 4.75) | [`44383…d9213`](https://stellar.expert/explorer/testnet/tx/443839d850e9e2cf5135b5135f4f1f4934861178efdd918360cf4576bead9213) |
| Platform account | `GC4GUVPLGL572YUE7HK4VT5PJT5267YX5XAJFANHVLVPNSNSPTHTI5AV` |
| USDC issuer (Circle testnet) | `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5` |
| Memo-path payment (30 November, before the hackathon) | [`34f70660…a056833`](https://stellar.expert/explorer/testnet/tx/34f70660dcc4a68d7d02f9c7e327553613d2288d7ea59db66039babea3056833) |

## Judges: check it in two commands

Node 22+. This creates throwaway testnet accounts, pays 5 USDC through the deployed contract and prints the transaction.

```bash
npm install
STELLAR_CONTRACT_ID=CADS4K2ZYGMTMZQ6OADJM7XGNYGSR7OLQDLXN7EK6GRP5MZDKRJO6QID node scripts/stellar/tip.mjs
```

PowerShell: `$env:STELLAR_CONTRACT_ID="CADS4K2ZYGMTMZQ6OADJM7XGNYGSR7OLQDLXN7EK6GRP5MZDKRJO6QID"; node scripts/stellar/tip.mjs`. If the public RPC times out, set `STELLAR_RPC_URL` to another testnet Soroban RPC.

Contract tests and build (Rust with the `wasm32v1-none` target; Linux, macOS or WSL): `bash contracts/tips/build.sh`.

### Try it in the app

1. Install [Freighter](https://freighter.app) and switch it to **Testnet**.
2. Fund the account with friendbot, add a USDC trustline for the issuer above, and get testnet USDC from [faucet.circle.com](https://faucet.circle.com).
3. Open a creator page, choose a treat, and pick **Stellar USDC**.

### Known limits

- Testnet only. The contract has not been audited.
- Memo-path receipts arrive in the platform's Stellar account. Creator withdrawals from the balance are paid from the Roqqu account, so those receipts need to be settled into it by hand.
- Group support uses the memo path, not the contract.
- Supporters who pay from an exchange that cannot set a memo can't be matched automatically.
- A full Freighter browser session has not been automated; the contract call and the server check are tested on testnet, the wallet popup is not.

## Stack

Next.js 15 (App Router), React 19, TypeScript, Tailwind 3, Postgres (`postgres` driver), `jose` sessions, Stellar (`@stellar/stellar-sdk`, `@stellar/freighter-api`, Horizon) for USDC payments, Roqqu API Service (RAS) for naira payouts and the card/bank checkout fallback, Brevo for email, Vercel Blob for images, Vitest for tests, Playwright for the smoke script.

## Run it locally

You need Node 22+. No accounts or keys are required: practice mode simulates Roqqu.

```bash
npm install
npm run db:local          # keep running: local Postgres (PGlite) on :54330, schema applied
cp .env.example .env.local   # then set SESSION_SECRET, CRON_SECRET and ADMIN_EMAILS
npm run dev                  # http://localhost:3000
```

For Stellar payments also set `STELLAR_RECEIVER` (and `STELLAR_CONTRACT_ID` for the contract path) in `.env.local`. Without an email provider, withdrawal codes and sign-in links are shown on screen, but only when `NODE_ENV` is not `production`, so use `npm run dev` rather than a production build.

## Tests

```bash
npm test            # Vitest, uses its own in-memory database
npm run typecheck
```

## Smoke test

An end-to-end run in a real browser. Tier 1, the money loop: claim a username, sign up, onboard, change the price, buy a treat, simulate the payment, withdraw, approve as admin, see "Paid". Tier 2: create a goal and pay it (the dashboard shows the progress), sign up two more creators and pay a group of them (both see a "group" row), create a sandbox app and API key in Developers, then run the whole Connect flow over HTTP (sessions, Allow, token, connection) and revoke it from Share.

```bash
# server: npm run dev, practice mode, with these set
#   ADMIN_EMAILS=smoke+admin@show-me-love.test   CRON_SECRET=<anything>
CRON_SECRET=<same value> BASE_URL=http://localhost:3000 node scripts/smoke.mjs
```

It exits non-zero and names the failing step if anything breaks. It takes about three minutes, because a send only settles after it has been processing for two minutes; the script calls `/api/cron/expire` every 15 seconds until the row is Paid. You may need `npx playwright install chromium` once. Signups are rate limited to 10 per hour per IP (a run uses four), so restart `db:local` on a clean `.pglite` folder if you rerun it many times.

## Responsive check

`BASE_URL=http://localhost:3000 node scripts/responsive.mjs` opens the key screens at 375 px wide, fails on any horizontal scroll, and saves screenshots to `docs/screenshots/375/`.

## Demo data

```bash
DEMO_PASSWORD='pick-a-password' BASE_URL=http://localhost:3000 node scripts/seed-demo.mjs
```

Creates the creator `demo` (`demo@show-me-love.test`) with a bio and three paid treats with public notes. It goes through the app's practice-mode routes, refuses to run if the app is not in practice mode, and is safe to run twice.

## Roqqu (RAS) modes

| `RAS_MODE` | What happens | Keys |
| --- | --- | --- |
| `practice` | Every call is simulated. `/api/dev/simulate` marks a payment paid. The default when no keys are set. | none |
| `test` | Real calls to Roqqu's staging service. | `RAS_TEST_KEY` |
| `live` | Real money. | `RAS_LIVE_KEY` and `ALLOW_PRODUCTION_EXECUTION=true` |

Live mode refuses to send anything unless `ALLOW_PRODUCTION_EXECUTION` is exactly `true`. Outside production, if `RAS_MODE` is unset the app picks `test` when only a test key exists, `live` for a live key, and `practice` otherwise. In production (`NODE_ENV=production`) `RAS_MODE` must be set explicitly, and `practice` is refused unless `ALLOW_PRACTICE=true`; the server also refuses to start with a missing `PUBLIC_APP_URL`, a `SESSION_SECRET` under 32 characters, or no email provider. The Simulate payment route and buttons exist only in practice mode.

Webhook: register `https://<your-host>/api/ras/webhook` in the RAS dashboard. Events are encrypted with the key for the current mode and are what credit a creator.

Cron: `/api/cron/expire` expires stale pending payments and settles sends. It needs `Authorization: Bearer $CRON_SECRET`. On Vercel Hobby, crons may only run daily, so `vercel.json` schedules it at 03:00 UTC. Pending payments also expire lazily whenever their status is read.

**Cron frequency.** On Vercel Hobby the safety-net cron runs once a day, so a missed `token_sent` webhook can leave a withdrawal showing "Sending" for up to 24 hours. For tighter settling, point an external scheduler (cron-job.org, a VPS crontab, etc.) at the route every 5 minutes:

```
*/5 * * * * curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://<your-host>/api/cron/expire
```

Admin role: addresses in `ADMIN_EMAILS` become admins only after a successful magic-link sign-in (which proves they own the inbox), never at signup or password login.

## Deploy (pending approval)

Demo-readiness checklist (each step waits for approval):

- [ ] Switch the production deployment to `RAS_MODE=test` once `RAS_TEST_KEY` is added.
- [ ] Make one real test-mode payment and one USDT test withdrawal, and record the results here.
- [ ] Run `scripts/seed-demo.mjs` against production for the demo creator (it needs practice mode, so run it before the switch or against a practice deployment).
- [ ] Deploy and update the memory note with the live URLs.


Nothing has been pushed or deployed yet. When approved:

1. Create a Neon Postgres database and run `DATABASE_URL=<neon url> npm run db:migrate`.
2. Push the repo and import it into Vercel.
3. Set these environment variables:

| Variable | Notes |
| --- | --- |
| `DATABASE_URL` | Neon connection string (secret) |
| `SESSION_SECRET` | long random string (secret) |
| `PUBLIC_APP_URL` | the deployed origin, no trailing slash |
| `RAS_MODE` | `test` first |
| `RAS_TEST_KEY` | from the RAS dashboard (secret) |
| `STELLAR_RECEIVER` | public key of the platform's Stellar account (needs a USDC trustline). Unset turns Stellar off |
| `STELLAR_NETWORK` | `testnet` (default) or `mainnet` |
| `STELLAR_CONTRACT_ID` | the deployed tips contract. Unset turns the contract path off |
| `STELLAR_RPC_URL` | optional Soroban RPC override |
| `RAS_LIVE_KEY`, `ALLOW_PRODUCTION_EXECUTION` | only when going live |
| `BREVO_API_KEY`, `BREVO_SENDER` | email for codes and sign-in links (secret) |
| `BLOB_READ_WRITE_TOKEN` | image uploads (secret) |
| `CRON_SECRET` | any long random string (secret) |
| `ADMIN_EMAILS` | comma-separated admin emails |
| `PLATFORM_FEE_BPS`, `NGN_PAYOUT_FEE`, `DAILY_WITHDRAW_USD` | optional, defaults `500`, `50`, `500` |

4. Register `https://<host>/api/ras/webhook` in RAS, then create one test-mode link and pay it. A treat should appear on the creator's overview.
