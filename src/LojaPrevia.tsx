import { useRef, useState } from "react";
import { StorageImage, StorageFileButton } from "./StorageImage";

// Telas da loja (Básico) refeitas igualzinhas à prévia aprovada, dentro do
// painel Intermediário/Premium: mesma estrutura dark, roupa da loja por cima,
// dados e ações reais — nada fingido.

const brl = (v: number) => `R$ ${Number(v || 0).toFixed(2).replace(".", ",")}`;
const dt = (d: string) => new Date(d).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const wa = (phone: string, text: string) => `https://wa.me/${phone.replace(/\D/g, "").replace(/^(?!55)/, "55")}?text=${encodeURIComponent(text)}`;

export function PreviaHeader({ title, sub, action }: { title: string; sub: string; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl sm:text-[32px] font-extrabold">{title}</h1>
        <p className="text-sm text-[#7a6a63] mt-1">{sub}</p>
      </div>
      {action}
    </div>
  );
}

/* ================= PEDIDOS — pipeline arrastável da prévia ================= */

type Stage = { key: string; label: string; icon: string; statuses: string[]; target: string; msg: (o: any, store: string) => string };
const STAGES: Stage[] = [
  { key: "novo", label: "Novo", icon: "🆕", statuses: ["new", "paid"], target: "new",
    msg: (o, s) => `Oi ${o.customer_name}! Recebemos seu pedido #${o.id} na ${s}. Já já começamos a preparar. 💛` },
  { key: "preparo", label: "Em preparo", icon: "👩‍🍳", statuses: ["production"], target: "production",
    msg: (o, s) => `Oi ${o.customer_name}! Seu pedido #${o.id} entrou em preparo na ${s}. 👩‍🍳` },
  { key: "saiu", label: "Saiu pra entrega", icon: "🛵", statuses: ["ready"], target: "ready",
    msg: (o, s) => `Oi ${o.customer_name}! Seu pedido #${o.id} saiu para entrega. Já já chega aí! 🛵` },
  { key: "entregue", label: "Entregue", icon: "✅", statuses: ["completed"], target: "completed",
    msg: (o, s) => `Oi ${o.customer_name}! Pedido #${o.id} entregue. Obrigado pela preferência na ${s}! 💛` },
];

export function OrdersPipeline({ orders, storeName, onStatus, onDelete, onPrint, printingId }: {
  orders: any[]; storeName: string;
  onStatus: (order: any, status: string) => void | Promise<boolean>;
  onDelete: (order: any) => void;
  onPrint: (id: number) => void; printingId: number | null;
}) {
  // Arrastar de verdade (auditoria 21/12): Pointer Events únicos pra mouse e
  // toque. O HTML5 draggable antigo não arrastava no celular (Safari/Chrome
  // mobile não têm drag HTML5) e o card não seguia o dedo — parecia morto.
  // Agora: fantasma segue o dedo/mouse, coluna acende na cor da loja,
  // rolagem automática nas bordas (colunas empilhadas no celular) e o status
  // grava ao soltar, com volta visual se o banco recusar.
  const [drag, setDrag] = useState<{ id: number; x: number; y: number } | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const [notice, setNotice] = useState("");
  const [override, setOverride] = useState<Record<number, string>>({});
  const dragRef = useRef<{ id: number; pointerId: number; startX: number; startY: number; active: boolean; overKey: string | null } | null>(null);

  const effective = orders.map((o) => override[o.id] ? { ...o, status: override[o.id] } : o);
  const visible = search.trim() ? effective.filter((o) => String(o.id).includes(search.trim()) || (o.customer_name || "").toLowerCase().includes(search.trim().toLowerCase())) : effective;
  const cancelled = visible.filter((o) => o.status === "cancelled");
  const dragOrder = drag ? effective.find((o) => o.id === drag.id) : null;

  async function move(order: any, stage: Stage) {
    if (stage.statuses.includes(order.status)) return;
    setOverride((cur) => ({ ...cur, [order.id]: stage.target }));
    setNotice(`Pedido #${order.id} movido para “${stage.label}”.`);
    const ok = await onStatus(order, stage.target);
    if (ok === false) {
      setOverride((cur) => { const n = { ...cur }; delete n[order.id]; return n; });
      setNotice(`Não consegui mover o pedido #${order.id}. Tente de novo.`);
    }
  }

  function stageAt(x: number, y: number): string | null {
    const el = document.elementFromPoint(x, y)?.closest("[data-stage]") as HTMLElement | null;
    return el?.dataset.stage ?? null;
  }
  function onPointerDown(e: React.PointerEvent, order: any) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const target = e.target as HTMLElement;
    const handle = target.closest("[data-drag-handle]");
    // Toque: só pela alça (o resto do card rola a página). Mouse: card todo,
    // menos botões/links/select.
    if (!handle && (e.pointerType !== "mouse" || target.closest("button,a,select,input,textarea,label"))) return;
    dragRef.current = { id: order.id, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, active: false, overKey: null };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    if (!d.active && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 7) return;
    if (!d.active) { d.active = true; setNotice(""); }
    e.preventDefault();
    d.overKey = stageAt(e.clientX, e.clientY);
    setOver(d.overKey);
    setDrag({ id: d.id, x: e.clientX, y: e.clientY });
    // Colunas empilhadas no celular: encostou na borda, a página rola junto.
    if (e.clientY < 90) window.scrollBy(0, -18);
    else if (e.clientY > window.innerHeight - 90) window.scrollBy(0, 18);
  }
  function onPointerUp(e: React.PointerEvent) {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    const wasActive = d.active;
    const key = d.overKey ?? stageAt(e.clientX, e.clientY);
    setDrag(null); setOver(null);
    if (!wasActive) return;
    const order = effective.find((o) => o.id === d.id);
    const stage = STAGES.find((x) => x.key === key);
    if (order && stage && !stage.statuses.includes(order.status)) void move(order, stage);
    else if (order) setNotice(`Pedido #${order.id} voltou — solte em cima de outra etapa pra mover.`);
  }
  function onPointerCancel() { dragRef.current = null; setDrag(null); setOver(null); }

  const stageDot = ["color-mix(in srgb, var(--loja-primary) 45%, white)", "var(--loja-primary)", "var(--loja-secondary)", "color-mix(in srgb, var(--loja-secondary) 55%, black)"];

  return (
    <div className="mb-6">
      <PreviaHeader title="Pedidos" sub="Arraste o card de etapa em etapa — ou use o botão. O cliente recebe o aviso pronto no WhatsApp."
        action={<input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar nº ou nome…" className="pv-input !w-52" />} />
      <div className="pv-card !py-3.5 mb-4 text-[13px] text-[#7a6a63]">⠿ <b className="text-[#3f3530]">Como arrastar:</b> no computador, segure o card e puxe pra outra coluna. No celular, segure pela alça “arrastar” do card e puxe até a etapa certa — a tela rola junto nas bordas.</div>
      {notice && <div aria-live="polite" className="mb-4 rounded-xl bg-[var(--loja-soft)] border border-[var(--loja-border)] text-[#3f3530] px-4 py-3 text-sm font-bold">{notice}</div>}
      <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-4 2xl:gap-5">
        {STAGES.map((stage, stageIdx) => {
          const col = visible.filter((o) => stage.statuses.includes(o.status));
          const isOver = over === stage.key && drag != null;
          return (
            <section key={stage.key} data-stage={stage.key} aria-label={`Etapa ${stage.label}`}
              className={`rounded-[18px] border p-3 min-h-[180px] transition ${isOver ? "border-[var(--loja-primary)] bg-[var(--loja-soft)] ring-2 ring-[var(--loja-primary)]" : "border-[var(--loja-border)] bg-white"}`}>
              <header className="flex items-center justify-between px-1 pb-3">
                <h3 className="font-extrabold text-sm flex items-center gap-2"><span className="h-[9px] w-[9px] rounded-full" style={{ background: stageDot[stageIdx] }} />{stage.label}{isOver && <span className="text-[11px] text-[var(--loja-primary)]">· solte aqui</span>}</h3>
                <span className="pv-pill bg-[var(--loja-soft)] border border-[var(--loja-border)] text-[#7a6a63]">{col.length}</span>
              </header>
              <div className="space-y-3">
                {col.map((o) => (
                  <article key={o.id} data-order-card={o.id}
                    onPointerDown={(e) => onPointerDown(e, o)} onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp} onPointerCancel={onPointerCancel}
                    className={`pv-card !p-4 select-none ${drag?.id === o.id ? "opacity-40 ring-2 ring-[var(--loja-primary)]" : ""}`}>
                    <button type="button" data-drag-handle aria-label={`Arrastar pedido ${o.id} de etapa`}
                      className="w-full cursor-grab active:cursor-grabbing touch-none whitespace-nowrap text-[var(--loja-primary)] text-[11px] uppercase tracking-wide font-extrabold border border-dashed border-[var(--loja-border)] bg-[var(--loja-soft)] rounded-lg px-2 py-2 mb-3">⠿ segure e arraste</button>
                    <div className="min-w-0">
                      <p className="font-extrabold truncate">#{o.id} · {o.customer_name}</p>
                      {o.scheduled_for && <p className="text-xs font-extrabold text-[var(--loja-primary)]">🗓️ Agendado: {dt(o.scheduled_for)}</p>}
                      <p className="text-[11px] text-[#76716a] whitespace-nowrap">{dt(o.created_at)} · {o.order_type === "delivery" ? "🛵 Entrega" : "🏪 Retirada"}</p>
                    </div>
                    <ul className="text-[13px] text-[#7a6a63] mt-2 space-y-0.5">
                      {(o.order_items || []).slice(0, 4).map((i: any) => (
                        <li key={i.id} className="truncate">{i.quantity}× {i.product_name}{i.options ? ` (${i.options})` : ""}</li>
                      ))}
                      {(o.order_items || []).length > 4 && <li>+{(o.order_items || []).length - 4} itens…</li>}
                    </ul>
                    <div className="flex gap-1 mt-3" aria-hidden>{STAGES.map((s2, i) => (<span key={s2.key} className={`h-[5px] flex-1 rounded-full ${i <= stageIdx ? "bg-[var(--loja-primary)]" : "bg-[color-mix(in_srgb,var(--loja-primary)_25%,white)]"}`} />))}</div>
                    <div className="flex flex-wrap items-center gap-2 mt-3 border-t border-dashed border-[var(--loja-border)] pt-3">
                      <b className="text-[15px]">{brl(o.total)}</b>
                      {o.payment_status === "paid"
                        ? <span className="pv-pill bg-[color-mix(in_srgb,var(--loja-secondary)_14%,white)] text-[var(--loja-secondary)] border border-[color-mix(in_srgb,var(--loja-secondary)_40%,white)]">Pago</span>
                        : <span className="pv-pill bg-[var(--loja-soft)] border border-[var(--loja-border)] text-[#7a6a63]">{o.payment_method || "A pagar"}</span>}
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-3">
                      {o.customer_phone
                        ? <a href={wa(o.customer_phone, stage.msg(o, storeName))} target="_blank" rel="noreferrer"
                            className="text-center rounded-xl bg-green-600 text-white px-2 py-2 text-xs font-extrabold">💬 Avisar no WhatsApp</a>
                        : <span className="text-center rounded-xl bg-[var(--loja-soft)] border border-[var(--loja-border)] text-[#76716a] px-2 py-2 text-xs font-bold">Sem WhatsApp</span>}
                      {stage.key !== "entregue"
                        ? <button onClick={() => { const n = STAGES[stageIdx + 1]; if (n) void move(o, n); }} className="pv-btn !py-2 !px-2 text-xs">{{ novo: "Aceitar e preparar", preparo: "Saiu pra entrega", saiu: "Entregue" }[stage.key]}</button>
                        : <span className="text-center pv-pill bg-[color-mix(in_srgb,var(--loja-secondary)_14%,white)] text-[var(--loja-secondary)] border border-[color-mix(in_srgb,var(--loja-secondary)_40%,white)] !py-2">concluído</span>}
                      <select aria-label="Mover de etapa" value={stage.key}
                        onChange={(e) => { const s2 = STAGES.find((x) => x.key === e.target.value); if (s2) void move(o, s2); }}
                        className="col-span-2 w-full rounded-xl bg-[var(--loja-soft)] border border-[var(--loja-border)] px-2 py-2 text-xs font-bold text-[#3f3530]">
                        {STAGES.map((s2) => <option key={s2.key} value={s2.key}>{s2.label}</option>)}
                      </select>
                    </div>
                    {o.receipt_path && <StorageFileButton bucket="order-receipts" path={o.receipt_path}
                      label="🧾 Ver comprovante do Pix" className="w-full pv-ghost !py-2 text-xs mt-2" />}
                    <div className="flex gap-2 mt-2">
                      <button onClick={() => onPrint(o.id)} className="flex-1 pv-ghost !py-2 text-xs">{printingId === o.id ? "Abrindo…" : "🖨️ Imprimir"}</button>
                      {o.status !== "completed" && <button onClick={() => void onStatus(o, "cancelled")} className="flex-1 pv-ghost !py-2 text-xs">Cancelar</button>}
                      <button onClick={() => onDelete(o)} className="pv-ghost !py-2 text-xs" aria-label="Excluir pedido">🗑️</button>
                    </div>
                  </article>
                ))}
                {!col.length && <p className="text-center text-[13px] text-[#76716a] py-8 border border-dashed border-[var(--loja-border)] rounded-[14px]">Nenhum pedido aqui.<br />Arraste um card pra cá.</p>}
              </div>
            </section>
          );
        })}
      </div>
      {drag && dragOrder && (
        <div aria-hidden className="fixed z-50 pointer-events-none w-[min(300px,78vw)] rounded-[18px] border-2 border-[var(--loja-primary)] bg-white shadow-2xl px-4 py-3"
          style={{ left: drag.x, top: drag.y, transform: "translate(-50%,-115%) rotate(-1.5deg)" }}>
          <p className="font-extrabold truncate text-[#3f3530]">#{dragOrder.id} · {dragOrder.customer_name}</p>
          <p className="text-xs text-[#7a6a63]">{brl(dragOrder.total)} · solte na etapa certa</p>
        </div>
      )}
      <div className="pv-card !py-3.5 mt-4 text-[13px] text-[#7a6a63]">💬 <b className="text-[#3f3530]">Aviso por etapa:</b> ao mover, o painel monta a mensagem (“Seu pedido saiu pra entrega”) pronta pra enviar — sem digitar nada na correria.</div>
      <button onClick={() => setShowHistory(!showHistory)} className="pv-ghost mt-3">
        {showHistory ? "Esconder cancelados" : `Cancelados (${cancelled.length})`}
      </button>
      {showHistory && (
        <div className="pv-card mt-3">
          {cancelled.map((o) => (
            <div key={o.id} className="flex flex-wrap justify-between gap-2 py-2 border-b border-[var(--loja-border)] last:border-0 text-sm">
              <span>#{o.id} · {o.customer_name} <span className="text-[#76716a] whitespace-nowrap">{dt(o.created_at)}</span></span>
              <span className="whitespace-nowrap">{brl(o.total)}</span>
              <button className="text-xs underline" onClick={() => void onStatus(o, "new")}>reabrir</button>
            </div>
          ))}
          {!cancelled.length && <p className="text-sm text-[#7a6a63]">Nenhum pedido cancelado.</p>}
        </div>
      )}
    </div>
  );
}

/* ================= PRODUTOS — cards da prévia ================= */

export function ProductsPrevia({ products, loading, onCreate, onEdit, onDelete, onToggleSoldOut }: {
  products: any[]; loading: boolean;
  onCreate: () => void; onEdit: (p: any) => void; onDelete: (p: any) => void;
  onToggleSoldOut: (p: any) => void;
}) {
  const [cat, setCat] = useState("Todas");
  const [search, setSearch] = useState("");
  const cats = ["Todas", ...Array.from(new Set(products.map((p) => p.category || "Sem categoria")))];
  const visible = products.filter((p) =>
    (cat === "Todas" || (p.category || "Sem categoria") === cat) &&
    p.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <div className="mb-6">
      <PreviaHeader title="Produtos" sub="Cardápio da loja: foto, preço e disponibilidade em um toque."
        action={<button onClick={onCreate} className="pv-btn">+ Novo produto</button>} />
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {cats.map((c) => (
          <button key={c} onClick={() => setCat(c)}
            className={`rounded-xl px-4 py-2 text-xs font-extrabold ${cat === c ? "bg-[var(--loja-primary)] text-white" : "bg-[var(--loja-soft)] text-[#7a6a63] border border-[var(--loja-border)]"}`}>{c}</button>
        ))}
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar no cardápio… (ex.: bolo, brigadeiro)" className="pv-input flex-1 min-w-[200px]" />
      </div>
      {loading ? <p className="text-sm text-[#7a6a63] py-10 text-center">Carregando produtos…</p>
      : !visible.length ? <div className="pv-card text-center py-10"><p className="font-bold">Nenhum produto aqui ainda.</p><p className="text-sm text-[#7a6a63] mt-1">Cadastre o primeiro com foto e preço certinhos.</p></div>
      : (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:gap-5">
          {visible.map((p) => (
            <article key={p.id} className={`pv-card !p-0 overflow-hidden ${p.sold_out ? "opacity-70" : ""}`}>
              <div className="relative h-[132px] bg-[var(--loja-soft)]">
                {p.image_url
                  ? <img src={p.image_url} alt={p.name} className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
                  : <div className="absolute inset-0 grid place-items-center text-white text-[52px] font-extrabold" style={{background:"linear-gradient(135deg,var(--loja-primary),var(--loja-secondary))"}}>{p.name[0]}</div>}
                <span className="absolute top-2 left-2 pv-pill bg-black/70 backdrop-blur text-white">{p.category || "Sem categoria"}</span><div className="absolute top-2 right-2 flex flex-wrap gap-1 justify-end">
                  {p.promo_active && <span className="pv-pill bg-[var(--loja-primary)] text-white">🔥 Promoção</span>}
                  {p.featured && <span className="pv-pill bg-[var(--loja-secondary)] text-white">⭐ Mais pedido</span>}
                  {p.is_new && <span className="pv-pill bg-[var(--loja-secondary)] text-white">Novo</span>}
                  
                </div>
                {p.sold_out && <span className="absolute inset-0 grid place-items-center bg-black/60 text-white text-xs font-extrabold uppercase tracking-widest">Fora do cardápio</span>}
              </div>
              <div className="p-4">
                <p className="text-[11px] uppercase tracking-wide font-bold text-[#76716a] truncate">{p.category || "Sem categoria"}</p>
                <h3 className="font-extrabold leading-snug mt-0.5">{p.name}</h3>
                {p.description && <p className="text-[13px] text-[#7a6a63] mt-1 line-clamp-2">{p.description}</p>}
                <p className="mt-2">
                  {p.promo_active && p.promo_price
                    ? <><s className="text-[#76716a] text-sm mr-2">{brl(p.price)}</s><b className="text-lg text-[var(--loja-primary)]">{brl(p.promo_price)}</b></>
                    : <b className="text-lg">{brl(p.price)}</b>}
                </p>
                <div className="grid grid-cols-2 gap-2 mt-3">
                  <button onClick={() => onEdit(p)} className="pv-ghost !py-2 text-xs">✏️ Editar</button>
                  <button onClick={() => onToggleSoldOut(p)} aria-label={p.sold_out?"Voltar pro cardápio":"Tirar do cardápio"} className={`relative h-[31px] w-[52px] rounded-full transition justify-self-end ${p.sold_out?"bg-[color-mix(in_srgb,var(--loja-primary)_25%,white)]":"bg-[var(--loja-primary)]"}`}><span className={`absolute top-[3px] h-[25px] w-[25px] rounded-full bg-white transition-all ${p.sold_out?"left-[3px]":"left-[24px]"}`} /></button>
                </div>
                <button onClick={() => onDelete(p)} className="w-full text-center text-xs text-[#76716a] underline mt-2.5">Excluir produto</button>
              </div>
            </article>
          ))}
        </div>
      )}
      <div className="pv-card !py-3.5 mt-4 text-[13px] text-[#7a6a63]">📦 Desligou o interruptor, o produto some do cardápio na hora — acabou o morango, ninguém pede o que não tem.</div>
      <p className="text-xs text-[#76716a] mt-3">{products.length} produto(s) cadastrado(s) · mostrando {visible.length}</p>
    </div>
  );
}

/* ================= BOLOS — cards da prévia ================= */

const CAKE_STATUS: [string, string][] = [["pending", "🆕 Nova"], ["contacted", "💬 Conversando"], ["approved", "✅ Aprovada"], ["rejected", "❌ Recusada"], ["completed", "🎉 Entregue"]];

export function CakesPrevia({ requests, loading, onStatus, onDelete, onReload }: {
  requests: any[]; loading: boolean;
  onStatus: (r: any, s: string) => void; onDelete: (r: any) => void; onReload: () => void;
}) {
  const [fichaId, setFichaId] = useState<number | null>(null);
  return (
    <div className="mb-6">
      <PreviaHeader title="Bolos personalizados" sub="Encomenda montada pelo cliente, organizada pra produção."
        action={<span className="pv-pill bg-[var(--loja-soft)] text-[var(--loja-primary)] border border-[var(--loja-primary)]">Módulo só doceria / confeitaria</span>} />
      <div className="pv-card !py-3.5 mb-4 text-[13px] text-[#7a6a63]">🎂 Este módulo é só para docerias e confeitarias. Pizzaria, hamburgueria, açaí e outros segmentos não veem esta tela — o painel deles mostra só o que faz sentido pro negócio deles. <button onClick={onReload} className="underline font-bold text-[#3f3530]">↻ Atualizar</button></div>
      {loading ? <p className="text-sm text-[#7a6a63] py-10 text-center">Carregando solicitações…</p>
      : !requests.length ? <div className="pv-card text-center py-10"><p className="font-bold">Nenhuma solicitação de bolo ainda.</p><p className="text-sm text-[#7a6a63] mt-1">Quando os clientes pedirem um bolo personalizado, cai aqui.</p></div>
      : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3 xl:gap-4">
          {requests.map((r) => (
            <article key={r.id} className="pv-card">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-extrabold truncate">{r.customer_name}</h3>
                  <p className="text-[12px] text-[#76716a] whitespace-nowrap">{dt(r.created_at)} · entrega {new Date(`${r.desired_date}T12:00:00`).toLocaleDateString("pt-BR")}</p>
                </div>
                <b className="whitespace-nowrap">{brl(r.base_price)}</b>
              </div>
              {r.reference_image_url && <StorageImage bucket="cake-references" value={r.reference_image_url} alt={`Referência do bolo de ${r.customer_name}`} className="mt-3 h-36 w-full rounded-xl object-cover" />}
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[13px] mt-3">
                <div><dt className="text-[#76716a]">Tamanho</dt><dd className="font-bold">{r.size}{r.servings ? ` · ${r.servings}` : ""}</dd></div>
                <div><dt className="text-[#76716a]">Massa</dt><dd className="font-bold">{r.flavor}</dd></div>
                <div><dt className="text-[#76716a]">Recheio</dt><dd className="font-bold">{r.filling}</dd></div>
                <div><dt className="text-[#76716a]">Adicionais</dt><dd className="font-bold">{(r.add_ons || []).join(", ") || "—"}</dd></div>
              </dl>
              {r.decoration && <p className="text-[13px] text-[#7a6a63] mt-2">🎨 {r.decoration}</p>}
              {r.notes && <p className="text-[13px] text-[#7a6a63] mt-1">📝 {r.notes}</p>}
              <button onClick={() => setFichaId(fichaId === r.id ? null : r.id)} aria-expanded={fichaId === r.id}
                className="pv-ghost w-full !py-2.5 text-xs mt-4">
                {fichaId === r.id ? "Fechar ficha" : "🧾 Ver ficha"}
              </button>
              {fichaId === r.id && (
                <div className="mt-3 rounded-xl border border-dashed border-[var(--loja-border)] bg-[var(--loja-soft)] p-4">
                  <p className="font-extrabold text-sm mb-2">🧾 Ficha da encomenda #{r.id}</p>
                  <dl className="grid gap-y-1.5 text-[13px]">
                    {([
                      ["Cliente", r.customer_name],
                      ["WhatsApp", r.customer_phone],
                      ["Pediu em", dt(r.created_at)],
                      ["Entrega desejada", new Date(`${r.desired_date}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long", year: "numeric" })],
                      ["Tamanho", `${r.size}${r.servings ? ` · ${r.servings}` : ""}`],
                      ["Massa", r.flavor],
                      ["Recheio", r.filling],
                      ["Adicionais", (r.add_ons || []).join(", ") || "Nenhum"],
                      ["Decoração / tema", r.decoration || "—"],
                      ["Observações", r.notes || "—"],
                      ["Valor base", brl(r.base_price)],
                      ["Status", CAKE_STATUS.find(([v]) => v === r.status)?.[1] ?? r.status],
                    ] as [string, string][]).map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-3">
                        <dt className="text-[#76716a] shrink-0">{k}</dt>
                        <dd className="font-bold text-right min-w-0">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  {r.reference_image_url
                    ? <StorageImage bucket="cake-references" value={r.reference_image_url} alt={`Foto de referência do bolo de ${r.customer_name}`} className="mt-3 w-full rounded-xl object-cover max-h-72" />
                    : <p className="text-xs text-[#76716a] mt-3">Sem foto de referência enviada.</p>}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2 mt-4">
                <a href={wa(r.customer_phone, `Oi ${r.customer_name}! Vi sua solicitação de bolo personalizado. Vamos fechar os detalhes? 🎂`)}
                  target="_blank" rel="noreferrer" className="text-center rounded-xl bg-green-600 text-white px-2 py-2.5 text-xs font-extrabold">💬 Chamar no WhatsApp</a>
                <select aria-label="Status da solicitação" value={r.status} onChange={(e) => onStatus(r, e.target.value)}
                  className="rounded-xl bg-[var(--loja-soft)] border border-[var(--loja-border)] px-2 py-2.5 text-xs font-bold text-[#3f3530]">
                  {CAKE_STATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <button onClick={() => onDelete(r)} className="w-full text-center text-xs text-[#76716a] underline mt-2.5">Excluir solicitação</button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
