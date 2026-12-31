import { GATEWAY_IDS, type GatewayId } from "@/lib/pix-types";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowDownLeft,
  ArrowRightLeft,
  Bitcoin,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  LogOut,
  LoaderCircle,
  Send,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  User,
  UserPlus,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import { FormEvent, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ADMIN_LOCAL_KEY, ADMIN_TOKEN_KEY, logoutAdmin, verifyAdminAccess } from "../lib/admin-auth.functions";
import { adminDepositors, adminFinancialData, adminReferrals, adminTransactions } from "../lib/admin-content";
import { depositOptions } from "../lib/crypto-content";
import { deleteAllPendingRecords, listPendingRecords, processPendingRecord, type PendingRecord } from "../lib/admin-pending.functions";
import { startPaymentListSync } from "../lib/payment-list-sync";
import { getDepositOptionAvailability, setDepositOptionBlocked, setRegistrationAccess, setNewYearThemeEnabled } from "../lib/option-settings.functions";
import { getGatewaySettings, updateGatewaySettings } from "../lib/gateway-settings.functions";
import {
  applyTrade,
  formatBrl,
  formatBtc,
  formatDateTime,
  initialTradingState,
  loadTradingState,
  parseAmount,
  quote,
  saveTradingState,
  type TradeSide,
  type TradingState,
} from "../lib/admin-trading";

export const Route = createFileRoute("/admin/dashboard")({
  head: () => ({
    meta: [
      { title: "Painel administrativo | Crypto" },
      { name: "description", content: "Painel administrativo privado da plataforma Crypto." },
      { property: "og:title", content: "Painel administrativo | Crypto" },
      { property: "og:description", content: "Área administrativa privada da plataforma Crypto." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminPage,
});

type AdminTab = "statement" | "transfer" | "guests" | "profile" | "btc";

const navItems: Array<{ id: AdminTab; label: string; icon: typeof Bitcoin }> = [
  { id: "statement", label: "Extrato", icon: WalletCards },
  { id: "transfer", label: "Transferência", icon: ArrowRightLeft },
  { id: "guests", label: "Convidado", icon: Users },
  { id: "profile", label: "Perfil", icon: User },
  { id: "btc", label: "BTC", icon: Bitcoin },
];

function AdminPage() {
  const [tab, setTab] = useState<AdminTab>("btc");
  const navigate = useNavigate();
  const logout = useServerFn(logoutAdmin);
  const verify = useServerFn(verifyAdminAccess);

  useEffect(() => {
    let active = true;
    const token = window.localStorage.getItem(ADMIN_TOKEN_KEY) ?? undefined;
    void verify({ data: { token } }).then((result) => {
      if (!active) return;
      if (result.authenticated) window.localStorage.setItem(ADMIN_LOCAL_KEY, "1");
      else {
        window.localStorage.removeItem(ADMIN_LOCAL_KEY);
        window.localStorage.removeItem(ADMIN_TOKEN_KEY);
        void navigate({ to: "/admin", replace: true });
      }
    }).catch(() => {
      if (active) void navigate({ to: "/admin", replace: true });
    });
    return () => { active = false; };
  }, [navigate, verify]);

  async function handleLogout() {
    window.localStorage.removeItem(ADMIN_LOCAL_KEY);
    window.localStorage.removeItem(ADMIN_TOKEN_KEY);
    await logout();
    await navigate({ to: "/admin", replace: true });
  }

  return (
    <main className="admin-app">
      <div className="admin-shell">
        <AdminHeader />
        <div className="admin-view" key={tab}>
          {tab === "btc" && <BtcDashboard />}
          {tab === "statement" && <StatementScreen />}
          {tab === "transfer" && <TransferScreen />}
          {tab === "guests" && <GuestsScreen />}
          {tab === "profile" && <ProfileScreen onLogout={handleLogout} />}
        </div>
      </div>
      <nav className="admin-bottom-nav" aria-label="Navegação administrativa">
        <div className="admin-nav-inner">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.id} type="button" aria-current={tab === item.id ? "page" : undefined} className={tab === item.id ? "active" : ""} onClick={() => setTab(item.id)}>
                <Icon aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </main>
  );
}

function AdminHeader() {
  return (
    <header className="admin-header">
      <div className="admin-mini-avatar">B</div>
      <div><span>OLÁ, RUAN</span><strong>B-CRYPTO</strong></div>
      <span className="admin-live"><i /> ONLINE</span>
    </header>
  );
}

function BtcDashboard() {
  const [seconds, setSeconds] = useState(20);
  useEffect(() => {
    const timer = window.setInterval(() => setSeconds((current) => current === 0 ? 20 : current - 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <section className="btc-dashboard" aria-labelledby="btc-balance-title">
      <div className="balance-panel">
        <span className="balance-label">SALDO TOTAL</span>
        <h1 id="btc-balance-title">{adminFinancialData.balance}</h1>
        <p className="btc-holding"><Bitcoin /> {adminFinancialData.bitcoinBalance}</p>
        <div className="btc-rate"><span>1 BTC ≈ {adminFinancialData.bitcoinPrice}</span><strong>BTC {adminFinancialData.bitcoinChange}</strong></div>
      </div>

      <div className="chart-panel">
        <div className="update-countdown"><span>PRÓXIMA ATUALIZAÇÃO</span><strong>00:{String(seconds).padStart(2, "0")}</strong></div>
        <div className="chart-label"><span>BTC / BRL</span><strong>AO VIVO</strong></div>
        <svg className="btc-chart" viewBox="0 0 600 270" role="img" aria-label="Gráfico demonstrativo da cotação do Bitcoin">
          <defs>
            <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity=".55" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient>
            <filter id="chartGlow"><feGaussianBlur stdDeviation="5" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          </defs>
          <g className="chart-grid-lines"><path d="M0 54H600M0 108H600M0 162H600M0 216H600" /><path d="M120 0V270M240 0V270M360 0V270M480 0V270" /></g>
          <path className="chart-area" d="M0 218 L28 204 L57 211 L85 187 L112 194 L143 163 L172 174 L200 142 L231 151 L258 126 L287 137 L316 103 L344 115 L374 88 L403 101 L431 75 L461 91 L490 68 L518 79 L546 61 L575 70 L600 55 L600 270 L0 270 Z" />
          <path className="chart-line-glow" pathLength="1" d="M0 218 L28 204 L57 211 L85 187 L112 194 L143 163 L172 174 L200 142 L231 151 L258 126 L287 137 L316 103 L344 115 L374 88 L403 101 L431 75 L461 91 L490 68 L518 79 L546 61 L575 70 L600 55" />
          <g className="chart-points"><circle cx="565" cy="67" r="5" /><circle cx="581" cy="66" r="7" /><circle cx="600" cy="55" r="9" /></g>
        </svg>
      </div>

      <div className="market-cards">
        <article><span>BTC</span><strong>{adminFinancialData.bitcoinPrice}</strong></article>
        <article><span>ALTA 24H</span><strong>{adminFinancialData.dailyHigh}</strong></article>
      </div>

      <TradingSection />

      <p className="demo-note">Dados demonstrativos da interface administrativa. Negociações simuladas, sem compra ou venda real de criptomoedas.</p>
    </section>
  );
}

function TradingSection() {
  const [state, setState] = useState<TradingState>(initialTradingState);
  const [side, setSide] = useState<TradeSide | null>(null);
  const [input, setInput] = useState("");
  const [feedback, setFeedback] = useState("");
  const price = quote();

  useEffect(() => { setState(loadTradingState()); }, []);

  function openPanel(next: TradeSide) {
    setSide(next);
    setInput("");
    setFeedback("");
  }

  const amount = parseAmount(input);
  const btcPreview = side === "buy" ? amount / price : amount;
  const brlPreview = side === "buy" ? amount : amount * price;
  const currentValue = state.btc * price;
  const result = Math.round((currentValue - state.invested) * 100) / 100;

  function confirm() {
    if (amount <= 0 || !side) return;
    if (side === "sell" && state.btc <= 0) { setFeedback("Sem BTC disponível para venda."); return; }
    const next = applyTrade(state, side, btcPreview, brlPreview);
    setState(next);
    saveTradingState(next);
    setFeedback(side === "buy" ? "Compra simulada registrada." : "Venda simulada registrada.");
    setInput("");
  }

  return (
    <div className="trade-block">
      <div className="trade-head"><span>NEGOCIAR BTC</span></div>
      <div className="trade-actions">
        <button type="button" className={`trade-buy ${side === "buy" ? "active" : ""}`} onClick={() => openPanel("buy")}><TrendingUp /> COMPRAR</button>
        <button type="button" className={`trade-sell ${side === "sell" ? "active" : ""}`} onClick={() => openPanel("sell")}><TrendingDown /> VENDER</button>
      </div>

      {side && (
        <div className="trade-panel" role="dialog" aria-label={side === "buy" ? "Comprar BTC" : "Vender BTC"}>
          <div className="trade-panel-head">
            <strong>{side === "buy" ? "COMPRAR BTC" : "VENDER BTC"}</strong>
            <button type="button" aria-label="Fechar" onClick={() => setSide(null)}><X /></button>
          </div>
          <p className="trade-question">{side === "buy" ? "Quanto você deseja investir?" : "Quanto de BTC você deseja vender?"}</p>
          <input
            inputMode="decimal"
            value={input}
            onChange={(event) => { setInput(event.target.value); setFeedback(""); }}
            placeholder={side === "buy" ? "R$ 100,00" : "0,001 BTC"}
          />
          <dl className="trade-summary">
            <div><dt>{side === "buy" ? "Valor investido" : "BTC vendido"}</dt><dd>{side === "buy" ? formatBrl(brlPreview) : formatBtc(btcPreview)}</dd></div>
            <div><dt>Cotação atual</dt><dd>1 BTC ≈ {formatBrl(price)}</dd></div>
            <div><dt>{side === "buy" ? "BTC recebido" : "Valor aproximado"}</dt><dd className="highlight">{side === "buy" ? formatBtc(btcPreview) : formatBrl(brlPreview)}</dd></div>
          </dl>
          <button type="button" className="trade-confirm" disabled={amount <= 0} onClick={confirm}>
            <Check /> {side === "buy" ? "CONFIRMAR COMPRA" : "CONFIRMAR VENDA"}
          </button>
          {feedback && <p className="trade-feedback">{feedback}</p>}
        </div>
      )}

      <div className="trade-position">
        <span>MINHA POSIÇÃO</span>
        <dl>
          <div><dt>BTC disponível</dt><dd>{formatBtc(state.btc)}</dd></div>
          <div><dt>Valor investido</dt><dd>{formatBrl(state.invested)}</dd></div>
          <div><dt>Valor atual</dt><dd>{formatBrl(currentValue)}</dd></div>
          <div><dt>Resultado</dt><dd className={result >= 0 ? "positive" : "negative"}>{formatBrl(result)}</dd></div>
        </dl>
      </div>

      <div className="trade-history">
        <span>HISTÓRICO DE NEGOCIAÇÕES</span>
        {state.trades.length === 0 ? (
          <p className="trade-empty">Nenhuma negociação registrada.</p>
        ) : (
          state.trades.map((trade) => (
            <article key={trade.id}>
              <b className={trade.side === "buy" ? "positive" : "negative"}>{trade.side === "buy" ? "COMPRA" : "VENDA"}</b>
              <div>
                <strong>{trade.side === "buy" ? "+" : "−"} {formatBtc(trade.btc)}</strong>
                <small>{formatDateTime(trade.at)}</small>
              </div>
              <span>{formatBrl(trade.brl)}</span>
            </article>
          ))
        )}
      </div>
    </div>
  );
}

function ScreenTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return <div className="admin-screen-title"><span>{eyebrow}</span><h1>{title}</h1></div>;
}

function StatementScreen() {
  return (
    <section className="admin-subscreen">
      <ScreenTitle eyebrow="MOVIMENTAÇÕES" title="Extrato" />
      <div className="statement-summary"><span>Saldo disponível</span><strong>{adminFinancialData.balance}</strong></div>
      <div className="transaction-list">
        {adminTransactions.map((transaction) => (
          <article key={`${transaction.label}-${transaction.date}`}>
            <span className={`transaction-icon ${transaction.positive ? "positive" : "negative"}`}>{transaction.positive ? <ArrowDownLeft /> : <Send />}</span>
            <div><strong>{transaction.label}</strong><small>{transaction.date}</small></div>
            <b className={transaction.positive ? "positive" : "negative"}>{transaction.value}</b>
          </article>
        ))}
      </div>
    </section>
  );
}

function TransferScreen() {
  const [sent, setSent] = useState(false);
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setSent(true); }
  return (
    <section className="admin-subscreen">
      <ScreenTitle eyebrow="NOVA OPERAÇÃO" title="Transferência" />
      <form className="transfer-form" onSubmit={submit}>
        <label>Destinatário<input required placeholder="Nome ou chave" /></label>
        <label>Valor<input required inputMode="decimal" placeholder="R$ 0,00" /></label>
        <label>Descrição<input placeholder="Adicionar uma mensagem" /></label>
        <button type="submit"><Send /> Transferir</button>
        {sent && <p className="form-success"><Check /> Transferência demonstrativa registrada.</p>}
      </form>
    </section>
  );
}

const KEY_TYPE_LABEL: Record<string, string> = { CPF: "CPF", TELEFONE: "Telefone", EMAIL: "E-mail", ALEATORIA: "Aleatória" };
function bonusFor(cents: number) {
  return depositOptions.find((o) => o.amountCents === cents)?.returnValue ?? `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;
}
function fmtDate(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function PendingSection({ review }: { review: "PENDENTE" | "PAGO" }) {
  const removeAll = useServerFn(deleteAllPendingRecords);
  const [askDelete, setAskDelete] = useState(false);
  const list = useServerFn(listPendingRecords);
  const process = useServerFn(processPendingRecord);
  const [items, setItems] = useState<PendingRecord[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [offline, setOffline] = useState(false);
  const [selected, setSelected] = useState<PendingRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [isBrowser, setIsBrowser] = useState(false);
  const refreshRef = useRef<(() => Promise<void>) | null>(null);
  async function load() { await refreshRef.current?.(); }
  useEffect(() => {
    let active = true;
    setIsBrowser(true);
    const sync = startPaymentListSync(async () => {
      try {
        const result = await list({ data: { review, token: window.localStorage.getItem(ADMIN_TOKEN_KEY) ?? undefined } });
        if (!active) return;
        // A temporary connection failure must not erase the already displayed list.
        setItems((previous) => result.offline ? previous ?? [] : result.items);
        setOffline(result.offline); setFailed(false);
      } catch {
        if (active) { setFailed(true); setItems((previous) => previous ?? []); }
      }
    // Keep both payment tabs synchronized automatically without a manual reload.
    }, review === "PAGO" ? 3000 : 5000, window, () => document.visibilityState === "visible", true);
    refreshRef.current = sync.refresh;
    return () => { active = false; refreshRef.current = null; sync.stop(); };
  }, [list, review]);

  async function markProcessed() {
    if (!selected) return;
    setBusy(true);
    try { await process({ data: { id: selected.id, token: window.localStorage.getItem(ADMIN_TOKEN_KEY) ?? undefined } }); setSelected(null); await load(); } finally { setBusy(false); }
  }

  async function deleteAll() {
    setBusy(true);
    try { await removeAll({ data: { token: window.localStorage.getItem(ADMIN_TOKEN_KEY) ?? undefined } }); setAskDelete(false); await load(); } finally { setBusy(false); }
  }

  const isPending = review === "PENDENTE";

  return (
    <div className="depositors">
      <span className="depositors-title">{isPending ? "PENDENTES" : "PAGOS — SOLICITAÇÕES REAIS"}</span>
      <p className="depositors-note">Solicitações reais enviadas pelo site. Dados privados.</p>
      {isPending && items && items.length > 0 && (
        <button type="button" className="guest-delete-all" onClick={() => setAskDelete(true)}>APAGAR TODOS OS PENDENTES</button>
      )}
      <div className="depositors-list">
        {items === null && <p className="depositors-note">Carregando...</p>}
        {failed && <p className="depositors-note">Sessão expirada. <button type="button" className="gold" onClick={() => { window.localStorage.removeItem(ADMIN_LOCAL_KEY); window.localStorage.removeItem(ADMIN_TOKEN_KEY); window.location.href = "/admin"; }}>Entrar novamente</button></p>}
        {offline && !failed && <p className="depositors-note">Banco de dados pausado: os depósitos não ficam salvos aqui. Consulte-os no painel da gateway de pagamento.</p>}
        {items && items.length === 0 && !failed && !offline && <p className="depositors-note">{isPending ? "Nenhum pagamento pendente no momento." : "Nenhum pagamento confirmado ainda."}</p>}
        {items?.map((p) => (
          <article key={p.id} className="depositor-card">
            <button type="button" className="depositor-summary" onClick={() => setSelected(p)} aria-haspopup="dialog">
              <strong className="depositor-name">{p.name}</strong>
              <span className="depositor-row">Chave Pix: <b>{p.pixKey}</b></span>
              <span className="depositor-row">Tipo: <b>{KEY_TYPE_LABEL[p.pixKeyType] ?? p.pixKeyType}</b></span>
              <span className="depositor-row">Bônus: <b className="gold">{bonusFor(p.amountCents)}</b></span>
              {!isPending && <span className="depositor-row">Valor pago: <b className="gold">{(p.amountCents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</b></span>}
              {!isPending && <span className="depositor-row">Confirmado em: <b>{p.paidAt ? fmtDate(p.paidAt) : "—"}</b></span>}
              <span className="depositor-row">Status: <b className={isPending ? "gold" : "green"}>{isPending ? "PENDENTE" : "PAGO"}</b></span>
              <ChevronRight className="depositor-chevron" />
            </button>
          </article>
        ))}
      </div>
      {isBrowser && selected && createPortal(
        <div className="guest-detail-overlay" onClick={(e) => { if (e.target === e.currentTarget) setSelected(null); }}>
          <section className="guest-detail-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="guest-detail-close" onClick={() => setSelected(null)} aria-label="Fechar detalhes"><X /></button>
            <span className="guest-detail-kicker">{isPending ? "DETALHES DO PENDENTE" : "DETALHES DO PAGAMENTO"}</span>
            <h2>{selected.name}</h2>
            <dl className="guest-detail-data">
              <div><dt>Nome completo</dt><dd>{selected.name}</dd></div>
              <div><dt>Chave Pix</dt><dd>{selected.pixKey}</dd></div>
              <div><dt>Tipo da chave</dt><dd>{KEY_TYPE_LABEL[selected.pixKeyType] ?? selected.pixKeyType}</dd></div>
              <div><dt>Bônus</dt><dd className="gold">{bonusFor(selected.amountCents)}</dd></div>
              <div><dt>Data/hora</dt><dd>{fmtDate(selected.createdAt)}</dd></div>
              <div><dt>Pagamento PIX</dt><dd>{selected.paymentStatus === "PENDING" ? "Aguardando pagamento" : selected.paymentStatus === "PAID" ? "Confirmado pelo gateway" : selected.paymentStatus}</dd></div>
              <div><dt>CPF</dt><dd>{selected.cpf ?? "Não informado"}</dd></div>
              <div><dt>Valor</dt><dd>{(selected.amountCents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</dd></div>
              <div><dt>Confirmação</dt><dd>{selected.paidAt ? fmtDate(selected.paidAt) : "—"}</dd></div>
              <div><dt>ID da transação</dt><dd>{selected.transactionId ?? "—"}</dd></div>
              <div><dt>Gateway</dt><dd>{selected.gateway}</dd></div>
              <div><dt>Status</dt><dd>{isPending ? "PENDENTE" : "PAGO"}</dd></div>
            </dl>
            {isPending && <button type="button" className="guest-confirm-button" onClick={markProcessed} disabled={busy}>
              {busy ? "PROCESSANDO..." : "MARCAR COMO PAGO"}
            </button>}
          </section>
        </div>,
        document.body,
      )}
      {isBrowser && askDelete && createPortal(
        <div className="guest-detail-overlay" onClick={(e) => { if (e.target === e.currentTarget) setAskDelete(false); }}>
          <section className="guest-detail-modal" role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <span className="guest-detail-kicker">CONFIRMAÇÃO</span>
            <h2>Tem certeza que deseja apagar todos os pagamentos pendentes?</h2>
            <p className="depositors-note">Somente os registros PENDENTES serão apagados. PAGOS não são afetados.</p>
            <div className="guest-delete-actions">
              <button type="button" className="guest-cancel-button" onClick={() => setAskDelete(false)} disabled={busy}>CANCELAR</button>
              <button type="button" className="guest-confirm-button danger" onClick={deleteAll} disabled={busy}>{busy ? "APAGANDO..." : "APAGAR TODOS"}</button>
            </div>
          </section>
        </div>,
        document.body,
      )}
    </div>
  );
}

function GuestsScreen() {
  const [guestTab, setGuestTab] = useState<"pending" | "paid">("pending");
  const [copied, setCopied] = useState(false);
  const [selectedDep, setSelectedDep] = useState<(typeof adminDepositors)[number] | null>(null);
  const [confirmation, setConfirmation] = useState<"idle" | "processing" | "success">("idle");
  const [isBrowser, setIsBrowser] = useState(false);
  const timers = useRef<number[]>([]);

  function clearConfirmationTimers() {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }

  function closeDetails() {
    clearConfirmationTimers();
    setConfirmation("idle");
    setSelectedDep(null);
  }

  function openDetails(dep: (typeof adminDepositors)[number]) {
    clearConfirmationTimers();
    setConfirmation("idle");
    setSelectedDep(dep);
  }

  function confirmPayment() {
    if (confirmation !== "idle") return;
    setConfirmation("processing");
    timers.current.push(window.setTimeout(() => setConfirmation("success"), 1400));
    timers.current.push(window.setTimeout(() => setConfirmation("idle"), 2900));
  }

  useEffect(() => {
    setIsBrowser(true);
    return () => clearConfirmationTimers();
  }, []);

  async function copyCode() { await navigator.clipboard.writeText("BCRYPTO-RUAN"); setCopied(true); }
  return (
    <section className="admin-subscreen">
      <ScreenTitle eyebrow="SUA REDE" title="Convidados" />
      <div className="invite-card"><UserPlus /><span>CÓDIGO DE CONVITE</span><strong>BCRYPTO-RUAN</strong><button type="button" onClick={copyCode}>{copied ? <Check /> : <Copy />} {copied ? "Copiado" : "Copiar código"}</button></div>
      <div className="guest-list">
        {adminReferrals.map((guest) => <article key={guest.name}><span>{guest.initials}</span><div><strong>{guest.name}</strong><small>{guest.status}</small></div><ChevronRight /></article>)}
      </div>

      <div className="guest-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={guestTab === "pending"} className={guestTab === "pending" ? "active" : ""} onClick={() => setGuestTab("pending")}>PENDENTES</button>
        <button type="button" role="tab" aria-selected={guestTab === "paid"} className={guestTab === "paid" ? "active" : ""} onClick={() => setGuestTab("paid")}>PAGOS</button>
      </div>

      {guestTab === "pending" && <PendingSection review="PENDENTE" />}
      {guestTab === "paid" && <PendingSection review="PAGO" />}

      {guestTab === "paid" && <div className="depositors">
        <span className="depositors-title">DEPOSITANTES</span>
        <p className="depositors-note">Registros demonstrativos do painel administrativo.</p>
        <div className="depositors-list">
          {adminDepositors.map((dep) => (
              <article key={dep.name} className="depositor-card">
                <button type="button" className="depositor-summary" onClick={() => openDetails(dep)} aria-haspopup="dialog">
                  <strong className="depositor-name">{dep.name}</strong>
                  <span className="depositor-row">Depósito: <b>{dep.deposit}</b></span>
                  <span className="depositor-row">Bônus: <b className="gold">{dep.bonus}</b></span>
                  <span className="depositor-row">Bônus recebido: <b className="green">{dep.received}</b></span>
                  <ChevronRight className="depositor-chevron" />
                </button>
              </article>
          ))}
        </div>
      </div>}

      {isBrowser && selectedDep && createPortal(
        <div className="guest-detail-overlay" onClick={(event) => { if (event.target === event.currentTarget) closeDetails(); }}>
          <section key={selectedDep.name} className="guest-detail-modal" role="dialog" aria-modal="true" aria-labelledby="guest-detail-title" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="guest-detail-close" onClick={closeDetails} aria-label="Fechar detalhes"><X /></button>
            <span className="guest-detail-kicker">DETALHES DO CONVIDADO</span>
            <h2 id="guest-detail-title">{selectedDep.name}</h2>
            <dl className="guest-detail-data">
              <div><dt>Nome completo</dt><dd>{selectedDep.name}</dd></div>
              <div><dt>Valor do depósito</dt><dd>{selectedDep.deposit}</dd></div>
              <div><dt>Bônus recebido</dt><dd className="gold">{selectedDep.received}</dd></div>
              <div><dt>Status</dt><dd>{selectedDep.status}</dd></div>
            </dl>
            <div className={`guest-confirmation ${confirmation}`} aria-live="polite">
              {confirmation === "processing" && <><LoaderCircle className="guest-confirm-spinner" /><strong>Processando confirmação...</strong></>}
              {confirmation === "success" && <><span className="guest-success-check"><CheckCircle2 /></span><strong>PAGAMENTO CONFIRMADO</strong></>}
            </div>
            <button type="button" className="guest-confirm-button" onClick={confirmPayment} disabled={confirmation !== "idle"} aria-label={`Confirmar pagamento demonstrativo de ${selectedDep.name}`}>
              {confirmation === "idle" ? "CONFIRMAR PAGAMENTO" : confirmation === "processing" ? "PROCESSANDO..." : "CONFIRMADO"}
            </button>
            <small className="guest-demo-disclaimer">Interação demonstrativa. Nenhuma confirmação é salva.</small>
          </section>
        </div>,
        document.body,
      )}
    </section>
  );
}

function ProfileScreen({ onLogout }: { onLogout: () => Promise<void> }) {
  return (
    <section className="admin-subscreen admin-profile-screen">
      <ScreenTitle eyebrow="CONTA ADMINISTRATIVA" title="Perfil" />
      <div className="profile-admin-card"><div className="profile-admin-avatar">R</div><h2>Ruan</h2><p>Administrador principal</p><span><ShieldCheck /> Acesso verificado</span></div>
      <div className="profile-options"><button type="button"><User /> Dados do perfil <ChevronRight /></button><button type="button"><ShieldCheck /> Segurança <ChevronRight /></button></div>
      <NewYearThemeControl />
      <RegistrationAccessControl />
      <Option90Control />
      <GatewaysControl />
      <button type="button" className="admin-logout" onClick={onLogout}><LogOut /> Sair do painel</button>
    </section>
  );
}

type GatewayView = Awaited<ReturnType<typeof getGatewaySettings>>;
const GATEWAY_LABELS = { sigilopay: "SigiloPay", cashinpay: "Cashin Pay", ironpay: "Iron Pay", lynxpay: "LynxPayments", bspay: "BSPay", gladepay: "GladePay", applyfy: "Applyfy", masterfy: "Masterfy", lxpay: "LXPay" } as const;

function GatewaysControl() {
  const load = useServerFn(getGatewaySettings);
  const update = useServerFn(updateGatewaySettings);
  const [view, setView] = useState<GatewayView | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const token = () => window.localStorage.getItem(ADMIN_TOKEN_KEY) ?? undefined;
  const offline = view?.offline === true;

  useEffect(() => {
    load({ data: { token: token() } }).then(setView).catch(() => setFailed(true));
  }, [load]);

  async function save(change: { active?: GatewayId; enable?: { gateway: GatewayId; enabled: boolean } }) {
    if (busy) return;
    setBusy(true);
    try { setView(await update({ data: { token: token(), ...change } })); } finally { setBusy(false); }
  }

  return (
    <>
      <h3 className="option-control-heading">Gateways de Pagamento</h3>
      {offline ? <p className="depositors-note">Banco de dados pausado: o site gera Pix pela {GATEWAY_LABELS[view.active]}, sem opção de troca.</p> : null}
      {failed && !view ? <p className="depositors-note">Não foi possível carregar as gateways.</p> : null}
      <div className="admin-gateway-grid">
      {GATEWAY_IDS.map((id) => {
        const enabled = view?.enabled[id] ?? false;
        const isActive = view?.active === id;
        return (
          <div key={id} className={`option-control-card admin-gateway-card${isActive ? " is-selected" : ""}`}>
            <div className="option-control-info">
              <h3>{GATEWAY_LABELS[id]}{isActive ? " — em uso no site" : ""}</h3>
              <p className={enabled ? "is-active" : "is-blocked"}>
                {!view ? (failed ? "Indisponível" : "Carregando...") : `${enabled ? "ATIVADA" : "DESATIVADA"}${view.configured[id] ? "" : " — chave não configurada"}`}
              </p>
            </div>
            {view && !isActive ? (
              <button type="button" className="option-control-toggle" disabled={busy || offline} onClick={() => save({ active: id })}>USAR</button>
            ) : null}
            <button
              type="button"
              className={`option-control-toggle${enabled ? " is-blocked" : ""}`}
              disabled={!view || busy || offline}
              onClick={() => save({ enable: { gateway: id, enabled: !enabled } })}
            >
              {busy ? "Salvando..." : enabled ? "DESATIVAR" : "ATIVAR"}
            </button>
          </div>
        );
      })}
      </div>
    </>
  );
}

function NewYearThemeControl() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getDepositOptionAvailability()
      .then((settings) => {
        if (!cancelled) {
          setEnabled(settings.newYearThemeEnabled);
          setOffline(settings.themeOffline);
        }
      })
      .catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, []);

  async function toggle() {
    if (enabled === null || busy || offline) return;
    setBusy(true);
    setError(false);
    try {
      const result = await setNewYearThemeEnabled({
        data: { enabled: !enabled, token: window.localStorage.getItem(ADMIN_TOKEN_KEY) ?? undefined },
      });
      setEnabled(result.newYearThemeEnabled);
      window.dispatchEvent(new CustomEvent("bcrypto:newyear-theme-change", { detail: { enabled: result.newYearThemeEnabled } }));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="option-control-card newyear-admin-control">
      <div className="option-control-info">
        <h3>✨ Tema Especial de Ano-Novo</h3>
        <p className={enabled ? "is-active" : "is-blocked"}>
          {enabled === null ? "Carregando..." : offline ? "INDISPONÍVEL — armazenamento persistente não configurado" : enabled ? "ATIVADO — decoração de Ano-Novo visível no site" : "DESATIVADO — tema original"}
        </p>
        {error ? <p className="access-control-error" role="alert">Não foi possível salvar. Verifique sua sessão.</p> : null}
      </div>
      <button
        type="button"
        className={`option-control-toggle${enabled ? " is-blocked" : ""}`}
        onClick={toggle}
        disabled={enabled === null || busy || offline}
      >
        {busy ? "Salvando..." : enabled ? "DESATIVAR" : "ATIVAR"}
      </button>
    </div>
  );
}

function RegistrationAccessControl() {
  const updateAccess = useServerFn(setRegistrationAccess);
  const [locked, setLocked] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      getDepositOptionAvailability()
        .then((r) => { if (!cancelled) { setLocked(r.registrationLocked); setOffline(r.offline); } })
        .catch(() => { /* mantém o estado atual */ });
    };
    load();
    const timer = window.setInterval(load, 10000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, []);

  async function toggle() {
    if (locked === null || busy || offline) return;
    setBusy(true);
    setError(false);
    try {
      const result = await updateAccess({
        data: { locked: !locked, token: window.localStorage.getItem(ADMIN_TOKEN_KEY) ?? undefined },
      });
      setLocked(result.registrationLocked);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="option-control-card registration-access-card">
      <div className="option-control-info">
        <h3>Acesso ao cadastro</h3>
        <p className={locked === null ? "" : locked ? "is-blocked" : "is-active"}>
          {locked === null ? "Carregando..." : offline ? "LIBERADO — banco de dados pausado, sem opção de trancar" : locked ? "TRANCADO — cadastros fechados" : "LIBERADO — cadastros abertos"}
        </p>
        {error ? <p className="access-control-error" role="alert">Não foi possível salvar. Verifique sua sessão.</p> : null}
      </div>
      <button
        type="button"
        className={`option-control-toggle${locked ? " is-blocked" : ""}`}
        onClick={toggle}
        disabled={locked === null || busy || offline}
      >
        {busy ? "Salvando..." : locked ? "Destrancar acesso" : "Trancar acesso"}
      </button>
    </div>
  );
}

function Option90Control() {
  const [blocked, setBlocked] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getDepositOptionAvailability()
      .then((r) => { if (!cancelled) { setBlocked(r.option90Blocked); setOffline(r.offline); } })
      .catch(() => { /* mantém carregando */ });
    return () => { cancelled = true; };
  }, []);

  async function toggle() {
    if (blocked === null || busy || offline) return;
    setBusy(true);
    try {
      const r = await setDepositOptionBlocked({
        data: { blocked: !blocked, token: window.localStorage.getItem(ADMIN_TOKEN_KEY) ?? undefined },
      });
      setBlocked(r.option90Blocked);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="option-control-card">
      <div className="option-control-info">
        <h3>Opção R$ 90,00</h3>
        <p className={blocked ? "is-blocked" : "is-active"}>
          {blocked === null ? "Carregando..." : offline ? "ATIVO — banco de dados pausado, sem opção de bloquear" : blocked ? "BLOQUEADO — indisponível no site" : "ATIVO — disponível no site"}
        </p>
      </div>
      <button
        type="button"
        className={`option-control-toggle${blocked ? " is-blocked" : ""}`}
        onClick={toggle}
        disabled={blocked === null || busy || offline}
      >
        {busy ? "Salvando..." : blocked ? "ATIVAR" : "BLOQUEAR"}
      </button>
    </div>
  );
}