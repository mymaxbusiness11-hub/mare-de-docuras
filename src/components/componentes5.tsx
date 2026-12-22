/*
 * Rodada 2 (5 peças, 21/12/2026 22:11 — ordem do Guilherme).
 * Adaptados das bibliotecas MIT shadcn/ui (Data Table, Alert Dialog, Sheet)
 * e Magic UI (Animated List, Blur Fade) — Copyright (c) shadcn; Copyright
 * (c) Magic UI; MIT License: uso, cópia, modificação e distribuição
 * permitidos mantendo este aviso. Cores sempre da loja (--loja-*), exceto o
 * popup/tela do cuidado, que é a Máximo Menu vendendo (preto/laranja).
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";

/* ---------- Entrada suave dos cards (Magic UI Blur Fade) ---------- */
export function BlurFade({ children, delay = 0, className = "" }:
  { children: ReactNode; delay?: number; className?: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setOn(true); return; }
    const t = setTimeout(() => setOn(true), 40 + delay);
    return () => clearTimeout(t);
  }, [delay]);
  return (
    <div className={className} style={{
      opacity: on ? 1 : 0,
      filter: on ? "blur(0)" : "blur(6px)",
      transform: on ? "none" : "translateY(8px)",
      transition: "opacity .55s ease, filter .55s ease, transform .55s ease",
      minWidth: 0,
    }}>{children}</div>
  );
}

/* ---------- Tabela ordenável (shadcn Data Table, enxuta) ---------- */
export type SortColumn<T> = {
  key: string; label: string; align?: "left" | "right";
  value: (row: T) => string | number;
  render?: (row: T) => ReactNode;
};
export function SortableTable<T>({ columns, rows, rowKey, initialSort }:
  { columns: SortColumn<T>[]; rows: T[]; rowKey: (row: T) => string; initialSort?: string }) {
  const [sortKey, setSortKey] = useState(initialSort ?? columns[0]?.key ?? "");
  const [desc, setDesc] = useState(true);
  const sorted = useMemo(() => {
    const col = columns.find((c) => c.key === sortKey);
    if (!col) return rows;
    return [...rows].sort((a, b) => {
      const va = col.value(a); const vb = col.value(b);
      const cmp = typeof va === "number" && typeof vb === "number"
        ? va - vb : String(va).localeCompare(String(vb), "pt-BR");
      return desc ? -cmp : cmp;
    });
  }, [rows, columns, sortKey, desc]);
  return (
    <div className="overflow-x-auto -mx-1 px-1">
      <table className="w-full text-sm" style={{ minWidth: 340 }}>
        <thead>
          <tr className="border-b border-[var(--loja-border)]">
            {columns.map((c) => (
              <th key={c.key} className={`py-2 pr-2 ${c.align === "right" ? "text-right" : "text-left"}`}>
                <button type="button" aria-label={`Ordenar por ${c.label}`}
                  onClick={() => { if (sortKey === c.key) setDesc(!desc); else { setSortKey(c.key); setDesc(true); } }}
                  className={`text-[11px] font-extrabold uppercase tracking-wide whitespace-nowrap ${sortKey === c.key ? "text-[var(--loja-primary)]" : "text-[#9a8a83]"}`}>
                  {c.label} {sortKey === c.key ? (desc ? "▼" : "▲") : "↕"}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => (
            <tr key={rowKey(row)} className="border-b last:border-0 border-[var(--loja-border)]">
              {columns.map((c) => (
                <td key={c.key} className={`py-2 pr-2 ${c.align === "right" ? "text-right whitespace-nowrap" : ""}`}>
                  {c.render ? c.render(row) : c.value(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- Confirmação de excluir (shadcn Alert Dialog) ---------- */
export function ConfirmDialog({ open, title, description, confirmLabel = "Excluir", onCancel, onConfirm }:
  { open: boolean; title: string; description: string; confirmLabel?: string;
    onCancel: () => void; onConfirm: () => void }) {
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onCancel(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, onCancel]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center p-4" role="alertdialog" aria-modal="true" aria-label={title}>
      <button aria-label="Fechar" className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onCancel} />
      <div className="relative w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl">
        <div className="text-3xl mb-2">⚠️</div>
        <h3 className="text-lg font-extrabold">{title}</h3>
        <p className="text-sm text-[#7a6a63] mt-1">{description}</p>
        <div className="grid grid-cols-2 gap-2 mt-5">
          <button onClick={onCancel} className="rounded-xl border border-[var(--loja-border)] px-4 py-3 text-sm font-extrabold">
            Cancelar
          </button>
          <button onClick={onConfirm} autoFocus
            className="rounded-xl bg-red-600 text-white px-4 py-3 text-sm font-extrabold active:scale-[.98] transition">
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Painel deslizando (shadcn Sheet) ---------- */
export function SlideSheet({ open, title, onClose, children }:
  { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Fechar" className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={onClose} />
      <aside className="absolute right-0 top-0 h-full w-full max-w-md bg-white shadow-2xl overflow-y-auto"
        style={{ animation: "sheet-in .32s cubic-bezier(.22,1,.36,1)" }}>
        <style>{"@keyframes sheet-in{from{transform:translateX(100%)}to{transform:none}}"}</style>
        <div className="sticky top-0 bg-white/95 backdrop-blur border-b border-[var(--loja-border)] px-5 py-4 flex items-center justify-between gap-3">
          <h3 className="text-lg font-extrabold truncate">{title}</h3>
          <button onClick={onClose} aria-label="Fechar detalhe"
            className="shrink-0 h-9 w-9 grid place-items-center rounded-full bg-[var(--loja-soft)] font-extrabold">✕</button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </aside>
    </div>
  );
}

/* ---------- Feed animado (Magic UI Animated List) ---------- */
export function AnimatedFeed<T>({ items, render, itemKey }:
  { items: T[]; render: (item: T) => ReactNode; itemKey: (item: T) => string }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    setShown(0);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(items.length); return; }
    const iv = setInterval(() => setShown((s) => {
      if (s >= items.length) { clearInterval(iv); return s; }
      return s + 1;
    }), 260);
    return () => clearInterval(iv);
  }, [items.length]);
  return (
    <div className="grid gap-2">
      {items.slice(0, shown).map((item) => (
        <div key={itemKey(item)} style={{ animation: "feed-in .45s cubic-bezier(.22,1,.36,1)" }}>
          <style>{"@keyframes feed-in{from{opacity:0;transform:translateY(-10px) scale(.98)}to{opacity:1;transform:none}}"}</style>
          {render(item)}
        </div>
      ))}
    </div>
  );
}

/* ---------- Cuidado: marca Máximo Menu (preto/laranja, Ximo) ---------- */
export const CUIDADO_BENEFICIOS = [
  "Chamada mensal dos clientes sumidos com cupom — quem já comprou, volta",
  "10 artes editáveis por mês, entregues aqui no painel",
  "Revisão mensal da loja: falhas, erros e enquadramento",
  "Fotos dos produtos melhoradas em HD, destacando o que vende",
  "Loja mudando nas épocas sazonais: Páscoa, Natal, Ano Novo, Carnaval",
  "Relatório mensal de vendas de uma página, com o que promover",
  "Domínio, hospedagem/banco maior e suporte inclusos",
];

export function CarePopup({ open, sumidos, onClose, onAssinar }:
  { open: boolean; sumidos: number; onClose: () => void; onAssinar: () => void }) {
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[95] grid place-items-center p-3 sm:p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Cuidado mensal Máximo Menu">
      <button aria-label="Fechar" className="fixed inset-0 bg-black/70 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-[26px] overflow-hidden shadow-2xl my-auto"
        style={{ background: "#111", color: "#fff", animation: "feed-in .4s cubic-bezier(.22,1,.36,1)" }}>
        <style>{"@keyframes feed-in{from{opacity:0;transform:translateY(14px) scale(.98)}to{opacity:1;transform:none}}"}</style>
        <div className="p-5 sm:p-7" style={{ background: "radial-gradient(420px 220px at 100% 0, rgba(249,115,22,.35), transparent 65%)" }}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img src="/maximo-menu-logo.svg" alt="Máximo Menu" className="h-14 w-14 rounded-2xl object-cover shrink-0" />
              <div className="min-w-0">
                <p className="font-extrabold text-lg leading-tight">Máximo Menu</p>
                <p className="text-xs" style={{ color: "#fdba74" }}>cardápios digitais com a sua cara</p>
              </div>
            </div>
            <button onClick={onClose} aria-label="Fechar" className="shrink-0 h-9 w-9 grid place-items-center rounded-full bg-white/10 font-extrabold">✕</button>
          </div>

          {sumidos > 0 ? (
            <>
              <p className="mt-5 text-2xl sm:text-3xl font-extrabold leading-tight">
                <span style={{ color: "#f97316" }}>{sumidos} {sumidos === 1 ? "cliente sumiu" : "clientes sumiram"}</span>
                {" "}e {sumidos === 1 ? "parou" : "pararam"} de comprar na sua loja 😱
              </p>
              <p className="mt-2 text-sm text-white/80">
                São pessoas que já compraram, já conhecem a loja — e estão comprando em outro lugar.
                Com o cuidado, todo mês vocês veem quem sumiu e chamam de volta com mensagem pronta e cupom.
              </p>
            </>
          ) : (
            <>
              <p className="mt-5 text-2xl sm:text-3xl font-extrabold leading-tight">
                A loja cuidada <span style={{ color: "#f97316" }}>todo mês</span>, sem vocês pararem pra isso
              </p>
              <p className="mt-2 text-sm text-white/80">
                Arte, revisão, relatório e chamada de quem sumiu — o Máximo Menu cuida, vocês vendem.
              </p>
            </>
          )}

          <div className="mt-5 rounded-2xl bg-white/[.06] border border-white/10 p-4">
            <p className="text-xs font-extrabold uppercase tracking-wide" style={{ color: "#fdba74" }}>
              Assinando o cuidado, a loja ganha
            </p>
            <ul className="mt-3 space-y-2 text-sm">
              {CUIDADO_BENEFICIOS.map((b) => (
                <li key={b} className="flex gap-2.5">
                  <span className="shrink-0 h-5 w-5 grid place-items-center rounded-full text-[11px] font-extrabold"
                    style={{ background: "#16a34a", color: "#fff" }}>✓</span>
                  <span className="text-white/90">{b}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-5 flex flex-wrap items-end gap-x-3 gap-y-1">
            <p className="text-4xl font-extrabold leading-none">R$ 39<span className="text-base font-bold text-white/70">/mês</span></p>
            <p className="text-sm font-bold" style={{ color: "#4ade80" }}>menos de R$ 1,30 por dia pra não perder cliente</p>
          </div>
          <button onClick={onAssinar}
            className="mt-4 w-full rounded-2xl px-5 py-4 text-base font-extrabold text-white active:scale-[.99] transition"
            style={{ background: "linear-gradient(90deg,#f97316,#ea580c)", boxShadow: "0 14px 30px -12px rgba(249,115,22,.8)" }}>
            Quero o cuidado — R$ 39/mês 🧡
          </button>
          <button onClick={onClose} className="mt-2 w-full rounded-2xl px-5 py-3 text-sm font-bold text-white/70">
            Agora não, vou continuar perdendo esses clientes
          </button>
        </div>
      </div>
    </div>
  );
}
