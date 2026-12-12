import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { test } from "node:test";
import {
  decompileTransactionMessage,
  generateKeyPairSigner,
  getCompiledTransactionMessageDecoder,
  getTransactionDecoder,
  getTransactionEncoder,
  signTransaction,
} from "@solana/kit";
import { deriveCounterAddress, initializeCounter } from "../src/program.js";
import { connectWallet } from "../src/wallet.js";
import { PROGRAM_ID } from "../src/config.js";

globalThis.crypto ??= webcrypto;

test("inicia la PDA con una sola firma y detiene errores antes de pedirla", async () => {
  const signer = await generateKeyPairSigner();
  let signed = 0;
  let simulated;
  let instruction;
  let simulationError = null;
  let existing = null;

  await connectWallet({
    features: {
      "standard:connect": {
        connect: async () => ({ accounts: [{ address: signer.address }] }),
      },
      "solana:signTransaction": {
        signTransaction: async ({ transaction }) => {
          signed++;
          const tx = getTransactionDecoder().decode(transaction);
          const message = decompileTransactionMessage(
            getCompiledTransactionMessageDecoder().decode(tx.messageBytes),
          );
          instruction = message.instructions[0];
          assert.equal(Object.keys(tx.signatures).length, 1);
          return [{ signedTransaction: getTransactionEncoder().encode(await signTransaction([signer.keyPair], tx)) }];
        },
      },
    },
  });

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (_url, options) => {
    const request = JSON.parse(options.body);
    let result;
    switch (request.method) {
      case "getAccountInfo":
        result = { context: { slot: 1 }, value: existing };
        break;
      case "getLatestBlockhash":
        result = { context: { slot: 1 }, value: { blockhash: "11111111111111111111111111111111", lastValidBlockHeight: 1000 } };
        break;
      case "simulateTransaction":
        simulated = request.params[1];
        result = { context: { slot: 1 }, value: { err: simulationError, logs: simulationError ? ["error de prueba"] : [] } };
        break;
      case "sendTransaction":
        result = "1".repeat(64);
        break;
      case "getSignatureStatuses":
        result = { context: { slot: 1 }, value: [{ err: null, confirmationStatus: "confirmed", slot: 1, confirmations: 1 }] };
        break;
      default:
        throw new Error(`RPC inesperado: ${request.method}`);
    }
    return new Response(JSON.stringify({ jsonrpc: "2.0", id: request.id, result }), {
      headers: { "content-type": "application/json" },
    });
  };

  try {
    assert.equal(
      await deriveCounterAddress("11111111111111111111111111111111"),
      "5LzMUv8NLKzgSW9Y1hDdYeqyX2DWqjzzD3zRNQHWszeF",
    );
    const pda = await deriveCounterAddress(signer.address);
    const other = await generateKeyPairSigner();
    assert.notEqual(pda, await deriveCounterAddress(other.address));
    assert.equal(pda, await deriveCounterAddress(signer.address));

    const result = await initializeCounter("7");
    assert.equal(result.counterAddress, pda);
    assert.equal(instruction.programAddress, PROGRAM_ID);
    assert.equal(instruction.accounts[0].address, pda);
    assert.equal(instruction.accounts[1].address, signer.address);
    assert.equal(simulated.sigVerify, false);
    assert.equal(signed, 1);

    simulationError = { InstructionError: [0, "Custom"] };
    await assert.rejects(initializeCounter("7"), /error de prueba/);
    assert.equal(signed, 1);

    const data = Buffer.alloc(48);
    Buffer.from([255, 176, 4, 245, 188, 253, 124, 25]).copy(data);
    existing = { data: [data.toString("base64"), "base64"], owner: PROGRAM_ID, executable: false, lamports: 1, rentEpoch: 0, space: 48 };
    await assert.rejects(initializeCounter("7"), /ya tiene un contador activo/);
    assert.equal(signed, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
