// End-to-end check of the tips contract on testnet with throwaway accounts.
//   STELLAR_CONTRACT_ID=C... node scripts/stellar/tip.mjs
import { Address, Asset, Contract, Operation, nativeToScVal, scValToNative } from "@stellar/stellar-sdk";
import { USDC, fundedAccount, send } from "./common.mjs";

const id = process.env.STELLAR_CONTRACT_ID;
if (!id) { console.error("Set STELLAR_CONTRACT_ID."); process.exit(1); }
const contract = new Contract(id);

const [payer, creator] = [await fundedAccount(), await fundedAccount()];
await send(creator, Operation.changeTrust({ asset: USDC }));
await send(payer, Operation.changeTrust({ asset: USDC }));
await send(payer, Operation.pathPaymentStrictReceive({ sendAsset: Asset.native(), sendMax: "5000", destination: payer.publicKey(), destAsset: USDC, destAmount: "5" }));

const ref = "DEMO" + Date.now().toString(36).toUpperCase();
const paid = await send(payer, contract.call("tip", new Address(payer.publicKey()).toScVal(), new Address(creator.publicKey()).toScVal(), nativeToScVal(50_000_000n, { type: "i128" }), nativeToScVal(ref, { type: "string" })));

const read = await send(payer, contract.call("paid", new Address(creator.publicKey()).toScVal(), nativeToScVal(ref, { type: "string" })));
const balance = async (g) => (await (await fetch(`https://horizon-testnet.stellar.org/accounts/${g}`)).json()).balances.find((b) => b.asset_code === "USDC")?.balance;
console.log("tip tx        ", paid.hash);
console.log("reference     ", ref);
console.log("creator       ", creator.publicKey());
console.log("contract paid ", scValToNative(read.value), "stroops");
console.log("creator got   ", await balance(creator.publicKey()), "USDC (expect 4.75)");
