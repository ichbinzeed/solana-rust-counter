import { CLUSTER } from "./config.js";

const $ = (id) => document.getElementById(id);

export const els = {
  walletSelect: $("wallet-select"),
  connect: $("btn-connect"),
  disconnect: $("btn-disconnect"),
  walletAddress: $("wallet-address"),
  counterAddress: $("counter-address"),
  previousAddress: $("previous-address"),
  initialValue: $("initial-value"),
  initialize: $("btn-initialize"),
  fetch: $("btn-fetch"),
  value: $("counter-value"),
  authority: $("counter-authority"),
  increment: $("btn-increment"),
  decrement: $("btn-decrement"),
  close: $("btn-close"),
};

const status = $("status");
const txButtons = [els.initialize, els.fetch, els.increment, els.decrement, els.close];

export function setStatus(text, type = "") {
  status.className = `status ${type}`;
  status.textContent = text;
}

export function setTxSuccess(message, signature, type = "ok") {
  setStatus(`${message} · `, type);
  const link = document.createElement("a");
  link.href = `https://explorer.solana.com/tx/${signature}?cluster=${CLUSTER}`;
  link.target = "_blank";
  link.rel = "noreferrer";
  link.textContent = "ver en explorer";
  status.append(link);
}

// Deshabilita los botones mientras se ejecuta una acción
export async function withLoading(message, action) {
  setStatus(message);
  txButtons.forEach((b) => (b.disabled = true));
  try {
    return await action();
  } catch (e) {
    setStatus(e.message ?? String(e), "error");
  } finally {
    txButtons.forEach((b) => (b.disabled = false));
  }
}

export function renderWallets(wallets) {
  els.walletSelect.innerHTML = wallets.length
    ? wallets.map((w, i) => `<option value="${i}">${w.name}</option>`).join("")
    : `<option>No se detectó ninguna wallet</option>`;
  els.connect.disabled = !wallets.length;
}

export function renderConnected(addr) {
  els.walletAddress.textContent = addr ? `Conectada: ${addr}` : "No conectada";
  els.connect.hidden = !!addr;
  els.disconnect.hidden = !addr;
  els.walletSelect.disabled = !!addr;
}

export function renderCounter(data) {
  els.value.textContent = data ? data.counter.toString() : "—";
  els.authority.textContent = data ? `Authority: ${data.authority}` : "";
}
