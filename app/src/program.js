import {
  AccountRole,
  address,
  appendTransactionMessageInstruction,
  compileTransaction,
  createSolanaRpc,
  getAddressDecoder,
  getAddressEncoder,
  getBase64EncodedWireTransaction,
  getBase64Encoder,
  getProgramDerivedAddress,
  getSignatureFromTransaction,
  getStructDecoder,
  getTransactionDecoder,
  getTransactionEncoder,
  getU64Decoder,
  getU64Encoder,
  pipe,
  createTransactionMessage,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
} from "@solana/kit";
import { DISCRIMINATORS, PROGRAM_ID, RPC_URL, SYSTEM_PROGRAM_ID } from "./config.js";
import { getWalletAddress, signWithWallet } from "./wallet.js";

const rpc = createSolanaRpc(RPC_URL);

// ---------- Instrucciones (una por cada instrucción del programa) ----------

function instruction(name, accounts, args = []) {
  return {
    programAddress: address(PROGRAM_ID),
    accounts,
    data: new Uint8Array([...DISCRIMINATORS[name], ...args]),
  };
}

const initializeIx = (counter, user, count) =>
  instruction(
    "initialize",
    [
      { address: counter, role: AccountRole.WRITABLE },
      { address: user, role: AccountRole.WRITABLE_SIGNER },
      { address: address(SYSTEM_PROGRAM_ID), role: AccountRole.READONLY },
    ],
    getU64Encoder().encode(count),
  );

const updateIx = (name, counter, authority) =>
  instruction(name, [
    { address: counter, role: AccountRole.WRITABLE },
    { address: authority, role: AccountRole.READONLY_SIGNER },
  ]);

const closeIx = (counter, authority) =>
  instruction("close", [
    { address: counter, role: AccountRole.WRITABLE },
    { address: authority, role: AccountRole.WRITABLE_SIGNER },
  ]);

// ---------- Enviar transacciones ----------

async function sendTransaction(ix) {
  const feePayer = address(getWalletAddress());
  const { value: latestBlockhash } = await rpc.getLatestBlockhash({ commitment: "confirmed" }).send();

  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayer(feePayer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(latestBlockhash, m),
    (m) => appendTransactionMessageInstruction(ix, m),
  );

  const tx = compileTransaction(message);
  const { value: simulation } = await rpc.simulateTransaction(
    getBase64EncodedWireTransaction(tx),
    { encoding: "base64", sigVerify: false, commitment: "confirmed" },
  ).send();
  if (simulation.err) {
    const error = JSON.stringify(simulation.err, (_, value) =>
      typeof value === "bigint" ? value.toString() : value,
    );
    const logs = simulation.logs?.join("\n");
    throw new Error(`La simulación falló: ${error}${logs ? `\n${logs}` : ""}`);
  }

  const signedBytes = await signWithWallet(getTransactionEncoder().encode(tx));
  const signedTx = getTransactionDecoder().decode(signedBytes);

  await rpc
    .sendTransaction(getBase64EncodedWireTransaction(signedTx), {
      encoding: "base64",
      preflightCommitment: "confirmed",
      skipPreflight: false,
    })
    .send();

  const signature = getSignatureFromTransaction(signedTx);
  await confirm(signature);
  return signature;
}

async function confirm(signature) {
  for (let i = 0; i < 30; i++) {
    const { value } = await rpc.getSignatureStatuses([signature]).send();
    const status = value[0];
    if (status?.err) throw new Error(`La transacción falló: ${JSON.stringify(status.err, (_, v) => (typeof v === "bigint" ? v.toString() : v))}`);
    if (status?.confirmationStatus === "confirmed" || status?.confirmationStatus === "finalized") return;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("Timeout esperando confirmación");
}

// ---------- API pública ----------

export async function deriveCounterAddress(wallet) {
  const [counter] = await getProgramDerivedAddress({
    programAddress: address(PROGRAM_ID),
    seeds: ["counter", getAddressEncoder().encode(address(wallet))],
  });
  return counter;
}

export async function initializeCounter(initialValue) {
  const user = address(getWalletAddress());
  const counter = await deriveCounterAddress(user);
  if (await fetchCounter(counter)) {
    throw new Error("Esta wallet ya tiene un contador activo. Ciérralo antes de iniciar otro.");
  }
  const signature = await sendTransaction(initializeIx(counter, user, BigInt(initialValue)));
  return { counterAddress: counter, signature };
}

export const incrementCounter = (counter) =>
  sendTransaction(updateIx("increment", address(counter), address(getWalletAddress())));

export const decrementCounter = (counter) =>
  sendTransaction(updateIx("decrement", address(counter), address(getWalletAddress())));

export const closeCounter = (counter) =>
  sendTransaction(closeIx(address(counter), address(getWalletAddress())));

// Layout de la cuenta: 8 bytes discriminador + authority (32) + counter (u64)
const counterDecoder = getStructDecoder([
  ["authority", getAddressDecoder()],
  ["counter", getU64Decoder()],
]);

export async function fetchCounter(counter) {
  const { value } = await rpc
    .getAccountInfo(address(counter), { encoding: "base64", commitment: "confirmed" })
    .send();
  if (!value) return null; // no existe (o ya fue cerrada)
  const bytes = getBase64Encoder().encode(value.data[0]);
  const discriminator = [255, 176, 4, 245, 188, 253, 124, 25];
  if (
    value.owner !== PROGRAM_ID ||
    bytes.length !== 48 ||
    !discriminator.every((byte, index) => bytes[index] === byte)
  ) {
    throw new Error("La dirección no corresponde a una cuenta de este contador. Usa la dirección creada al iniciar, no la del programa ni la wallet.");
  }
  return counterDecoder.decode(bytes.slice(8));
}
