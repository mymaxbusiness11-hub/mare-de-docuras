/*
 * Componentes da rodada 1 (15 peças, 21/12/2026) — seleção final do Guilherme.
 * Adaptados das bibliotecas MIT shadcn/ui, Magic UI e Spell UI
 * (Copyright (c) shadcn; Copyright (c) Magic UI; Copyright (c) Spell UI —
 * MIT License: uso, cópia, modificação e distribuição permitidos mantendo
 * este aviso). O seletor de status aberta/fechada é recriação visual própria
 * inspirada no OriginKit, sem cópia de código. Cores sempre da loja
 * (--loja-*), nunca tema padrão.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { DayPicker, type DateRange } from "react-day-picker";
import { ptBR } from "date-fns/locale";
import QRCode from "qrcode";
import confetti from "canvas-confetti";
import "react-day-picker/style.css";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/* ---------- 5 · Magic UI Number Ticker (contador animado) ---------- */
export function NumberTicker({ value, format = (v: number) => String(Math.round(v)) }:
  { value: number; format?: (v: number) => string }) {
  const [shown, setShown] = useState(0);
  const fromRef = useRef(0);
  useEffect(() => {
    const from = fromRef.current;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || from === value) {
      setShown(value); fromRef.current = value; return;
    }
    const start = performance.now(); const dur = 900; let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      const cur = from + (value - from) * eased;
      setShown(cur);
      if (p < 1) raf = requestAnimationFrame(tick); else fromRef.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className="tabular-nums">{format(shown)}</span>;
}

/* ---------- 4 · shadcn Card + Badge (KPI com tendência) ---------- */
export function TrendBadge({ current, previous }: { current: number; previous: number }) {
  if (!previous && !current) return <span className="text-[11px] font-bold text-[#9a8a83]">sem base no período anterior</span>;
  if (!previous) return <span className="inline-flex rounded-full px-2 py-0.5 text-[11px] font-extrabold bg-[color-mix(in_srgb,var(--loja-secondary)_16%,white)] text-[var(--loja-secondary)]">novo no período</span>;
  const pct = Math.round(((current - previous) / previous) * 100);
  const up = pct >= 0;
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-extrabold ${up ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600"}`}
      title="Comparado ao período anterior de mesmo tamanho">
      {up ? "▲" : "▼"} {up ? "+" : ""}{pct}% vs. período anterior
    </span>
  );
}

/* ---------- 6 · Magic UI Animated Circular Progress (meta em anel) ---------- */
export function GoalRing({ pct, size = 118 }: { pct: number; size?: number }) {
  const clamped = Math.max(0, Math.min(100, pct));
  const r = 42; const circ = 2 * Math.PI * r;
  const [anim, setAnim] = useState(0);
  useEffect(() => { const t = setTimeout(() => setAnim(clamped), 60); return () => clearTimeout(t); }, [clamped]);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`Meta ${clamped}% alcançada`}>
      <svg viewBox="0 0 100 100" width={size} height={size}>
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--loja-border)" strokeWidth="11" />
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--loja-primary)" strokeWidth="11" strokeLinecap="round"
          strokeDasharray={`${(anim / 100) * circ} ${circ}`} transform="rotate(-90 50 50)"
          style={{ transition: "stroke-dasharray 1s cubic-bezier(.22,1,.36,1)" }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div><p className="text-2xl font-extrabold leading-none">{clamped}%</p>
        <p className="text-[11px] font-bold text-[#9a8a83] mt-1">da meta</p></div>
      </div>
    </div>
  );
}

/* ---------- 11/12 · Spell Fallback Avatar + Magic UI Avatar Circles ---------- */
const GRADIENTS = [
  "linear-gradient(135deg,var(--loja-primary),var(--loja-secondary))",
  "linear-gradient(135deg,var(--loja-secondary),var(--loja-primary))",
  "linear-gradient(135deg,color-mix(in srgb,var(--loja-primary) 65%,#7c2d12),var(--loja-primary))",
  "linear-gradient(135deg,color-mix(in srgb,var(--loja-secondary) 65%,#134e4a),var(--loja-secondary))",
];
function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}
export function GradientAvatar({ name, size = 38 }: { name: string; size?: number }) {
  const hash = [...name].reduce((s, c) => s + c.charCodeAt(0), 0);
  return (
    <span title={name} aria-label={name}
      className="inline-grid place-items-center rounded-full text-white font-extrabold shrink-0 border-2 border-white shadow-sm"
      style={{ width: size, height: size, fontSize: Math.max(11, size * 0.36), background: GRADIENTS[hash % GRADIENTS.length] }}>
      {initials(name)}
    </span>
  );
}
export function AvatarCircles({ names, max = 5 }: { names: string[]; max?: number }) {
  if (!names.length) return null;
  const shown = names.slice(0, max); const extra = names.length - shown.length;
  return (
    <div className="flex items-center" aria-label={`${names.length} cliente(s)`}>
      {shown.map((n, i) => (
        <span key={`${n}-${i}`} style={{ marginLeft: i ? -12 : 0, zIndex: shown.length - i }} className="relative">
          <GradientAvatar name={n} />
        </span>
      ))}
      {extra > 0 && (
        <span className="relative inline-grid place-items-center rounded-full font-extrabold text-[12px] border-2 border-white bg-[var(--loja-soft)] text-[var(--loja-primary)]"
          style={{ width: 38, height: 38, marginLeft: -12 }}>+{extra}</span>
      )}
    </div>
  );
}

/* ---------- 9 · Spell Copy Button ---------- */
export function CopyButton({ text, label = "Copiar", className = "", onCopied, onError }:
  { text: string; label?: string; className?: string; onCopied?: () => void; onError?: () => void }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true); onCopied?.();
      setTimeout(() => setCopied(false), 1800);
    } catch { onError?.(); }
  }
  return (
    <button type="button" onClick={() => void copy()} aria-live="polite"
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition active:scale-[.97] ${copied ? "bg-[var(--loja-secondary)] text-white" : "bg-[var(--loja-primary)] text-white"} ${className}`}>
      {copied ? "✓ Copiado!" : `📋 ${label}`}
    </button>
  );
}

/* ---------- 10 · Spell QR Code arredondado ---------- */
export function RoundedQRCode({ value, size = 132 }: { value: string; size?: number }) {
  const modules = useMemo(() => {
    try {
      const qr = QRCode.create(value, { errorCorrectionLevel: "M" });
      return { count: qr.modules.size, data: qr.modules.data };
    } catch { return null; }
  }, [value]);
  if (!modules) return null;
  const quiet = 2; const total = modules.count + quiet * 2; const cell = 100 / total;
  const rects: ReactNode[] = [];
  for (let y = 0; y < modules.count; y++) for (let x = 0; x < modules.count; x++) {
    if (!modules.data[y * modules.count + x]) continue;
    rects.push(<rect key={`${x}-${y}`} x={(x + quiet) * cell} y={(y + quiet) * cell}
      width={cell * 0.96} height={cell * 0.96} rx={cell * 0.32} fill="#2b211d" />);
  }
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={`QR Code de ${value}`}
      className="rounded-2xl border border-[var(--loja-border)] bg-white p-1 shrink-0">
      <rect width="100" height="100" fill="#fff" />{rects}
    </svg>
  );
}

/* ---------- 8 · Status aberta/fechada (visual recriado, sem código OriginKit) ---------- */
export function StoreStatusSelector({ open, busy, onChange, compact = false }:
  { open: boolean; busy?: boolean; onChange: (open: boolean) => void; compact?: boolean }) {
  return (
    <div role="group" aria-label="Status da loja"
      className={`relative grid grid-cols-2 rounded-full border border-[var(--loja-border)] bg-[var(--loja-soft)] p-1 ${compact ? "w-full min-w-0 sm:w-[196px]" : "w-full max-w-[320px]"}`}>
      <span aria-hidden className="absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-full shadow transition-all duration-300"
        style={{ left: open ? 4 : "calc(50% + 0px)", background: open ? "#16a34a" : "#6b7280" }} />
      {([true, false] as const).map((v) => (
        <button key={String(v)} type="button" disabled={busy || open === v} aria-pressed={open === v}
          onClick={() => onChange(v)}
          className={`relative z-10 min-w-0 truncate rounded-full px-2 ${compact ? "py-1.5 text-xs" : "py-2.5 text-sm"} font-extrabold whitespace-nowrap transition disabled:cursor-default ${open === v ? "text-white" : "text-[#7a6a63]"}`}>
          {v ? "● Aberta" : "Fechada"}
        </button>
      ))}
    </div>
  );
}

/* ---------- 13 · shadcn Tabs (Hoje/Semana/Mês) ---------- */
export function PeriodTabs({ value, onChange }: { value: string; onChange: (v: "hoje" | "semana" | "mes") => void }) {
  return (
    <TabsPrimitive.Root value={value} onValueChange={(v) => onChange(v as "hoje" | "semana" | "mes")}>
      <TabsPrimitive.List aria-label="Período" className="inline-flex rounded-2xl border border-[var(--loja-border)] bg-[var(--loja-soft)] p-1">
        {([["hoje", "Hoje"], ["semana", "Semana"], ["mes", "Mês"]] as const).map(([v, label]) => (
          <TabsPrimitive.Trigger key={v} value={v}
            className="rounded-xl px-4 py-2 text-xs font-extrabold text-[#7a6a63] transition data-[state=active]:bg-[var(--loja-primary)] data-[state=active]:text-white data-[state=active]:shadow">
            {label}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
    </TabsPrimitive.Root>
  );
}

/* ---------- 14 · shadcn Calendar (período inicial → final) ---------- */
export function PeriodCalendar({ from, to, onChange }:
  { from: string; to: string; onChange: (from: string, to: string) => void }) {
  const selected: DateRange | undefined = from
    ? { from: new Date(from + "T12:00:00"), to: to ? new Date(to + "T12:00:00") : undefined }
    : undefined;
  const iso = (d?: Date) => d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : "";
  return (
    <div className="rounded-2xl border border-[var(--loja-border)] bg-white p-3 shadow-sm overflow-x-auto">
      <p className="text-xs font-bold text-[#7a6a63] mb-1">1 · toque no dia inicial &nbsp;→&nbsp; 2 · toque no dia final</p>
      <DayPicker mode="range" locale={ptBR} selected={selected} disabled={{ after: new Date() }}
        onSelect={(range) => onChange(iso(range?.from), iso(range?.to))}
        classNames={{
          root: "text-sm",
          day_button: "h-9 w-9 rounded-xl font-semibold hover:bg-[var(--loja-soft)]",
          selected: "bg-[var(--loja-primary)] text-white rounded-xl",
          range_middle: "bg-[var(--loja-soft)] text-[var(--loja-primary)] rounded-none",
          today: "font-extrabold text-[var(--loja-primary)]",
          disabled: "opacity-30 pointer-events-none",
          caption_label: "font-extrabold capitalize",
          weekday: "text-[11px] font-bold text-[#9a8a83] uppercase",
        }} />
      {from && <p className="text-xs font-bold mt-1">{new Date(from + "T12:00:00").toLocaleDateString("pt-BR")}
        {to ? ` até ${new Date(to + "T12:00:00").toLocaleDateString("pt-BR")}` : " — agora o dia final"}</p>}
    </div>
  );
}

/* ---------- 15 · Magic UI Confetti (meta batida / troca de plano) ---------- */
export function fireLojaConfetti() {
  const root = getComputedStyle(document.documentElement);
  const primary = root.getPropertyValue("--loja-primary").trim() || "#E85E69";
  const secondary = root.getPropertyValue("--loja-secondary").trim() || "#079FA6";
  const colors = [primary, secondary, "#ffffff", "#f6c453"];
  const base = { colors, disableForReducedMotion: true, zIndex: 9999 };
  void confetti({ ...base, particleCount: 90, spread: 75, origin: { y: 0.65 } });
  setTimeout(() => void confetti({ ...base, particleCount: 55, angle: 60, spread: 60, origin: { x: 0, y: 0.8 } }), 180);
  setTimeout(() => void confetti({ ...base, particleCount: 55, angle: 120, spread: 60, origin: { x: 1, y: 0.8 } }), 320);
}
