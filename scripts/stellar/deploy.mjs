// Uploads and deploys the tips contract to Stellar testnet.
//   STELLAR_RECEIVER=G... node scripts/stellar/deploy.mjs
import { Address, Networks, Operation, nativeToScVal, scValToNative, StrKey } from "@stellar/stellar-sdk";
import { readFileSync } from "node:fs";
import { USDC, fundedAccount, send } from "./common.mjs";

const treasury = process.env.STELLAR_RECEIVER;
if (!treasury || !StrKey.isValidEd25519PublicKey(treasury)) { console.error("Set STELLAR_RECEIVER (platform account with a USDC trustline)."); process.exit(1); }
const feeBps = Number(process.env.PLATFORM_FEE_BPS || 500);

const wasm = readFileSync(new URL("../../contracts/tips/wasm/show_me_love_tips.wasm", import.meta.url));
const kp = await fundedAccount();
const uploaded = await send(kp, Operation.uploadContractWasm({ wasm }));
console.log("upload tx", uploaded.hash);
const created = await send(kp, Operation.createCustomContract({
  address: new Address(kp.publicKey()),
  wasmHash: scValToNative(uploaded.value),
  constructorArgs: [new Address(USDC.contractId(Networks.TESTNET)).toScVal(), new Address(treasury).toScVal(), nativeToScVal(feeBps, { type: "u32" })],
}));
console.log("deploy tx", created.hash);
console.log("STELLAR_CONTRACT_ID=" + scValToNative(created.value));
