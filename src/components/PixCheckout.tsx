import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, Loader2, QrCode, X } from "lucide-react";
import { FormEvent, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";
import { createPixCharge, getPixChargeStatus } from "@/lib/pix.functions";
import type { PixChargeView, PixKeyType } from "@/lib/pix-types";

type Props = {
  option: { deposit: string; returnValue: string; amountCents: number };
  defaultName: string;
  onClose: () => void;
};

const PIX_KEY_OPTIONS: { value: PixKeyType; label: string; placeholder: string }[] = [
  { value: "CPF", label: "CPF", placeholder: "Digite sua chave Pix (CPF)" },
  { value: "TELEFONE", label: "TELEFONE", placeholder: "Digite sua chave Pix (telefone)" },
  { value: "EMAIL", label: "E-MAIL", placeholder: "Digite sua chave Pix (e-mail)" },
  { value: "ALEATORIA", label: "ALEATÓRIA", placeholder: "Digite sua chave Pix (chave aleatória)" },
];

function validatePixKey(type: PixKeyType, key: string): string {
  const digits = key.replace(/\D/g, "");
  switch (type) {
    case "CPF":
      return digits.length === 11 ? "" : "Digite um CPF válido com 11 números.";
    case "TELEFONE":
      return digits.length >= 10 && digits.length <= 13 ? "" : "Digite um telefone válido com DDD.";
    case "EMAIL":
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(key) ? "" : "Digite um e-mail válido.";
    case "ALEATORIA":
      return key.length >= 8 ? "" : "Digite a chave aleatória completa.";
  }
}

export function PixCheckout({ option, defaultName, onClose }: Props) {
  const createCharge = useServerFn(createPixCharge);
  const checkStatus = useServerFn(getPixChargeStatus);

  const [name, setName] = useState(defaultName);
  const [pixKey, setPixKey] = useState("");
  const [pixKeyType, setPixKeyType] = useState<PixKeyType | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [charge, setCharge] = useState<PixChargeView | null>(null);
  const [paid, setPaid] = useState(false);
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const submissionInFlight = useRef(false);
  const checkoutRequest = useRef<string | null>(null);

  useEffect(() => {
    if (!charge) return;
    QRCode.toDataURL(charge.pixCode, { margin: 1, width: 520, color: { dark: "#0a0a0a", light: "#ffffff" } })
      .then(setQr)
      .catch(() => setQr(""));
  }, [charge]);

  useEffect(() => {
    if (!charge || paid) return;
    const id = setInterval(() => {
      checkStatus({ data: { chargeId: charge.chargeId } })
        .then((result) => {
          if (result.status === "PAID") setPaid(true);
        })
        .catch(() => undefined);
    }, 5000);
    return () => clearInterval(id);
  }, [charge, paid, checkStatus]);

  useEffect(() => () => clearTimeout(copyTimer.current), []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submissionInFlight.current || charge) return;
    setError("");
    if (!pixKeyType) {
      setError("Selecione o tipo da sua chave Pix.");
      return;
    }
    const keyError = validatePixKey(pixKeyType, pixKey.trim());
    if (keyError) {
      setError(keyError);
      return;
    }
    submissionInFlight.current = true;
    checkoutRequest.current ??= crypto.randomUUID();
    setSubmitting(true);
    try {
      const result = await createCharge({
        data: {
          requestId: checkoutRequest.current,
          amountCents: option.amountCents,
          name: name.trim(),
          pixKey: pixKey.trim(),
          pixKeyType,
        },
      });
      setCharge(result);
      setPaid(result.status === "PAID");
    } catch {
      setError("Não foi possível gerar o PIX. Tente novamente mais tarde.");
    } finally {
      submissionInFlight.current = false;
      setSubmitting(false);
    }
  }

  async function handleCopy() {
    if (!charge) return;
    try {
      await navigator.clipboard.writeText(charge.pixCode);
    } catch {
      const field = window.document.createElement("textarea");
      field.value = charge.pixCode;
      window.document.body.appendChild(field);
      field.select();
      window.document.execCommand("copy");
      field.remove();
    }
    setCopied(true);
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(false), 2200);
  }

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="pix-overlay" role="dialog" aria-modal="true" aria-label="Pagamento PIX">
      <div className="pix-panel">
        <button className="pix-close" type="button" onClick={onClose} aria-label="Fechar">
          <X />
        </button>

        {!charge ? (
          <form className="pix-form" onSubmit={handleSubmit}>
            <h2>IDENTIFICAÇÃO</h2>
            <div className="pix-summary">
              <div className="pix-summary-row">
                <span>VALOR A PAGAR</span>
                <strong>{option.deposit}</strong>
              </div>
              <div className="pix-summary-row pix-summary-highlight">
                <span>DEPÓSITO</span>
                <strong>{option.returnValue}</strong>
              </div>
            </div>
            <label htmlFor="pix-name">Nome completo</label>
            <input
              id="pix-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Digite seu nome completo"
              autoComplete="name"
              required
            />
            <span className="pix-key-type-title">TIPO DE CHAVE PIX</span>
            <div className="pix-key-types" role="group" aria-label="Tipo de chave Pix">
              {PIX_KEY_OPTIONS.map((keyOption) => (
                <button
                  key={keyOption.value}
                  type="button"
                  aria-pressed={pixKeyType === keyOption.value}
                  className={`pix-key-type${pixKeyType === keyOption.value ? " pix-key-type-active" : ""}`}
                  onClick={() => { setPixKeyType(keyOption.value); setError(""); }}
                >
                  {keyOption.label}
                </button>
              ))}
            </div>
            <label htmlFor="pix-key">Chave Pix para depósito</label>
            <input
              id="pix-key"
              value={pixKey}
              onChange={(e) => setPixKey(e.target.value)}
              placeholder={PIX_KEY_OPTIONS.find((o) => o.value === pixKeyType)?.placeholder ?? "Digite sua chave Pix"}
              required
            />
            {error ? <p className="pix-error">{error}</p> : null}
            <button className="pix-cta" type="submit" disabled={submitting}>
              {submitting ? <Loader2 className="pix-spin" /> : <QrCode />}
              <span>{submitting ? "GERANDO PIX..." : "CONTINUAR PARA PAGAMENTO"}</span>
            </button>
          </form>
        ) : (
          <div className="pix-result">
            <h2>PIX</h2>
            <p className="pix-amount-line">
              Valor da cobrança: <strong>{option.deposit}</strong>
            </p>
            <div className="pix-qr">
              {qr ? <img src={qr} alt="QR Code do pagamento PIX" /> : <Loader2 className="pix-spin" />}
            </div>
            <span className="pix-label">PIX COPIA E COLA</span>
            <code className="pix-code">{charge.pixCode}</code>
            <button className="pix-cta" type="button" onClick={handleCopy}>
              {copied ? <Check /> : <Copy />}
              <span>{copied ? "PIX copiado!" : "COPIAR PIX"}</span>
            </button>
            <div className={`pix-status${paid ? " pix-status-paid" : ""}`}>
              {paid ? <Check /> : <Loader2 className="pix-spin" />}
              {paid ? "PAGAMENTO CONFIRMADO" : "AGUARDANDO PAGAMENTO"}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
