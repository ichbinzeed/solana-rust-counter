import { getWallets } from "@wallet-standard/app";
import { CHAIN } from "./config.js";

const REQUIRED_FEATURES = ["standard:connect", "solana:signTransaction"];

let connected = null; // { wallet, account }

// Wallets del navegador (Phantom, Solflare, Backpack...) compatibles con Solana
export function listWallets() {
  return getWallets()
    .get()
    .filter((w) => REQUIRED_FEATURES.every((f) => f in w.features));
}

// Avisa cuando se registra una wallet nueva (algunas cargan tarde)
export function onWalletsChange(callback) {
  return getWallets().on("register", callback);
}

export async function connectWallet(wallet) {
  const { accounts } = await wallet.features["standard:connect"].connect();
  connected = { wallet, account: accounts[0] };
  return connected.account.address;
}

export async function disconnectWallet() {
  const feature = connected?.wallet.features["standard:disconnect"];
  if (feature) await feature.disconnect();
  connected = null;
}

export const getWalletAddress = () => connected?.account.address ?? null;

// Recibe los bytes de una transacción y devuelve los bytes firmados por la wallet
export async function signWithWallet(transactionBytes) {
  if (!connected) throw new Error("Conecta tu wallet primero");
  const { wallet, account } = connected;
  const [{ signedTransaction }] = await wallet.features[
    "solana:signTransaction"
  ].signTransaction({ account, transaction: transactionBytes, chain: CHAIN });
  return signedTransaction;
}
