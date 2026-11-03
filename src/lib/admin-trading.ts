import { btcQuoteBrl, initialPosition } from "./admin-content";

export type TradeSide = "buy" | "sell";

export type Trade = {
  id: string;
  side: TradeSide;
  btc: number;
  brl: number;
  at: string;
};

export type TradingState = {
  btc: number;
  invested: number;
  trades: Trade[];
};

export const TRADING_STORAGE_KEY = "crypto-admin-trading";

export const initialTradingState: TradingState = {
  btc: initialPosition.btc,
  invested: initialPosition.invested,
  trades: [],
};

export function formatBrl(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function formatBtc(value: number) {
  return `${value.toLocaleString("pt-BR", { minimumFractionDigits: 8, maximumFractionDigits: 8 })} BTC`;
}

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function parseAmount(input: string) {
  const normalized = input.replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}\b)/g, "").replace(",", ".");
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function quote() {
  return btcQuoteBrl;
}

export function applyTrade(state: TradingState, side: TradeSide, btc: number, brl: number): TradingState {
  const trade: Trade = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, side, btc, brl, at: new Date().toISOString() };
  if (side === "buy") {
    return { btc: state.btc + btc, invested: state.invested + brl, trades: [trade, ...state.trades].slice(0, 20) };
  }
  const soldBtc = Math.min(btc, state.btc);
  const ratio = state.btc > 0 ? soldBtc / state.btc : 0;
  return {
    btc: Math.max(0, state.btc - soldBtc),
    invested: Math.max(0, state.invested - state.invested * ratio),
    trades: [{ ...trade, btc: soldBtc, brl: soldBtc * quote() }, ...state.trades].slice(0, 20),
  };
}

export function loadTradingState(): TradingState {
  try {
    const raw = window.localStorage.getItem(TRADING_STORAGE_KEY);
    if (!raw) return initialTradingState;
    const parsed = JSON.parse(raw) as TradingState;
    return {
      btc: Number(parsed.btc) || 0,
      invested: Number(parsed.invested) || 0,
      trades: Array.isArray(parsed.trades) ? parsed.trades : [],
    };
  } catch {
    return initialTradingState;
  }
}

export function saveTradingState(state: TradingState) {
  try {
    window.localStorage.setItem(TRADING_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignora armazenamento indisponível */
  }
}
