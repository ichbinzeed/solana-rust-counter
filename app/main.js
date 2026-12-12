import {
  closeCounter,
  decrementCounter,
  deriveCounterAddress,
  fetchCounter,
  incrementCounter,
  initializeCounter,
} from "./src/program.js";
import {
  connectWallet,
  disconnectWallet,
  getWalletAddress,
  listWallets,
  onWalletsChange,
} from "./src/wallet.js";
import { els, renderConnected, renderCounter, renderWallets, setStatus, setTxSuccess, withLoading } from "./src/ui.js";

const STORAGE_KEY = "counter-address";

function counterAddress() {
  const value = els.counterAddress.value.trim();
  if (!value) throw new Error("Falta la dirección del contador");
  return value;
}

function requireWallet() {
  if (!getWalletAddress()) throw new Error("Conecta tu wallet primero");
}

async function refresh() {
  renderCounter(null);
  const data = await fetchCounter(counterAddress());
  renderCounter(data);
  return data;
}

async function refreshAfterTransaction(message, signature, expectClosed = false) {
  try {
    const data = await refresh();
    if (!data && !expectClosed) throw new Error("La cuenta no aparece en Devnet");
    setTxSuccess(message, signature);
  } catch (error) {
    setTxSuccess(`${message}, pero no se pudo consultar: ${error.message}`, signature, "error");
  }
}

// Ejecuta una transacción y luego refresca el valor mostrado
const runTx = (message, action, expectClosed = false) =>
  withLoading(message, async () => {
    requireWallet();
    const signature = await action(counterAddress());
    await refreshAfterTransaction("Transacción confirmada", signature, expectClosed);
  });

// ---------- Wallet ----------

const loadWallets = () => renderWallets(listWallets());
loadWallets();
onWalletsChange(loadWallets);

els.connect.addEventListener("click", () =>
  withLoading("Conectando...", async () => {
    const wallet = listWallets()[els.walletSelect.value];
    const walletAddress = await connectWallet(wallet);
    renderConnected(walletAddress);
    const addr = await deriveCounterAddress(walletAddress);
    const previous = localStorage.getItem(STORAGE_KEY);
    els.previousAddress.textContent = previous && previous !== addr
      ? `Última dirección guardada: ${previous}`
      : "";
    els.counterAddress.value = addr;
    const data = await refresh();
    setStatus(data ? "Contador consultado" : "Esta wallet aún no tiene contador. Puedes iniciarlo.", "ok");
  }),
);

els.disconnect.addEventListener("click", async () => {
  await disconnectWallet();
  renderConnected(null);
  renderCounter(null);
  els.counterAddress.value = "";
  els.previousAddress.textContent = "";
  setStatus("");
});

// ---------- Contador ----------

els.counterAddress.value = localStorage.getItem(STORAGE_KEY) ?? "";

els.initialize.addEventListener("click", () =>
  withLoading("Iniciando contador...", async () => {
    requireWallet();
    const { counterAddress: addr, signature } = await initializeCounter(els.initialValue.value || 0);
    els.counterAddress.value = addr;
    await refreshAfterTransaction("Contador creado", signature);
  }),
);

els.fetch.addEventListener("click", () =>
  withLoading("Consultando...", async () => {
    const addr = counterAddress();
    localStorage.setItem(STORAGE_KEY, addr);
    if (await refresh()) setStatus("Consultado", "ok");
    else setStatus("La cuenta no existe (¿ya la cerraste?)", "error");
  }),
);

els.increment.addEventListener("click", () => runTx("Incrementando...", incrementCounter));
els.decrement.addEventListener("click", () => runTx("Decrementando...", decrementCounter));
els.close.addEventListener("click", () =>
  runTx("Cerrando cuenta...", async (addr) => {
    const signature = await closeCounter(addr);
    if (localStorage.getItem(STORAGE_KEY) === addr) localStorage.removeItem(STORAGE_KEY);
    return signature;
  }, true),
);
