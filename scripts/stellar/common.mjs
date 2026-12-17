import { Asset, BASE_FEE, Keypair, Networks, TransactionBuilder, rpc } from "@stellar/stellar-sdk";

export const USDC = new Asset("USDC", "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5");
export const server = new rpc.Server(process.env.STELLAR_RPC_URL || "https://soroban-testnet.stellar.org");

/** A throwaway testnet account, funded by friendbot. */
export async function fundedAccount() {
  const kp = Keypair.random();
  const r = await fetch("https://friendbot.stellar.org/?addr=" + kp.publicKey());
  if (!r.ok) throw new Error("friendbot " + r.status);
  // The RPC can lag a few ledgers behind friendbot.
  for (let i = 0; ; i++) {
    try { await server.getAccount(kp.publicKey()); return kp; } catch (e) { if (i === 15) throw e; }
    await new Promise((ok) => setTimeout(ok, 2000));
  }
}

/** Builds, (for contract calls) simulates, signs, sends and waits for one operation. */
export async function send(kp, operation) {
  const tx = new TransactionBuilder(await server.getAccount(kp.publicKey()), { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(operation).setTimeout(120).build();
  const ready = tx.operations[0].type === "invokeHostFunction" ? await server.prepareTransaction(tx) : tx;
  ready.sign(kp);
  const sent = await server.sendTransaction(ready);
  if (sent.status === "ERROR") throw new Error(JSON.stringify(sent.errorResult));
  const done = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (done.status !== "SUCCESS") throw new Error(`${sent.hash} ${done.status}`);
  return { hash: sent.hash, value: done.returnValue };
}
