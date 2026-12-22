import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabase";
import { ComandaPreview, type ComandaOrder } from "./Comanda";
import CareArtworks from "./CareArtworks";
import { queroImpressoraUrl } from "./lib/contato";
import { toast } from "sonner";
import {
  AvatarCircles, CopyButton, GoalRing, GradientAvatar, NumberTicker,
  PeriodCalendar, PeriodTabs, RoundedQRCode, StoreStatusSelector, TrendBadge,
  fireLojaConfetti,
} from "./components/componentes15";
import { BestSellersBarChart, PaymentDonutChart, SalesAreaChart } from "./components/graficos";
import {
  AnimatedFeed, BlurFade, CarePopup, ConfirmDialog, SlideSheet, SortableTable,
  CUIDADO_BENEFICIOS,
} from "./components/componentes5";

export type StoreInfo = { id: string; name: string; slug: string; plan: string; care_active: boolean;
  logo_url?: string | null; primary_color?: string | null; secondary_color?: string | null;
  background_color?: string | null; font_family?: string | null };
type Row = Record<string, any>;
type Tab = "dashboard" | "relatorio" | "financas" | "clientes" | "cupons" | "fidelidade" | "agendamento" | "meta" | "cuidado" | "comanda" | "funcionarios";
const TABS: [Tab, string][] = [["dashboard","📊 Dashboard"],["relatorio","📈 Relatório"],["financas","💰 Finanças"],["clientes","👥 Clientes"],["cupons","🎟️ Cupons"],["fidelidade","⭐ Fidelidade"],["agendamento","🗓️ Agendamento"],["meta","🎯 Meta"],["cuidado","🧡 Cuidado"]];
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const num = (v: any) => Number(v ?? 0);
const DIAS_AGENDA: [string, string][] = [["seg", "Segunda"], ["ter", "Terça"], ["qua", "Quarta"], ["qui", "Quinta"], ["sex", "Sexta"], ["sab", "Sábado"], ["dom", "Domingo"]];
const ETAPA_PEDIDO: Record<string, string> = { new: "🆕 Novo", novo: "🆕 Novo", paid: "💳 Pago", production: "👩‍🍳 Em preparo", ready: "🛵 Saiu pra entrega" };

function Toggle({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" aria-label={label} aria-pressed={on} onClick={onClick}
      className={`relative h-[31px] w-[52px] rounded-full transition shrink-0 ${on ? "bg-[var(--loja-primary)]" : "bg-[color-mix(in_srgb,var(--loja-primary)_25%,white)]"}`}>
      <span className={`absolute top-[3px] h-[25px] w-[25px] rounded-full bg-white transition-all ${on ? "left-[24px]" : "left-[3px]"}`} />
    </button>
  );
}

export default function Intermediario({ store, onPrintOrder, autoPrintComanda, onSeeOrders, tab: tabProp, onTabChange, storeOpen, onToggleStore, togglingStore }: {
  store: StoreInfo;
  onPrintOrder?: (order: ComandaOrder) => void;
  autoPrintComanda?: boolean;
  onSeeOrders?: () => void;
  tab?: Tab;
  onTabChange?: (t: Tab) => void;
  storeOpen?: boolean;
  onToggleStore?: (open: boolean) => void;
  togglingStore?: boolean;
}) {
  const [tabInterna, setTabInterna] = useState<Tab>("dashboard");
  const tab = tabProp ?? tabInterna;
  const setTab = (t: Tab) => { setTabInterna(t); onTabChange?.(t); };
  const [period, setPeriod] = useState<"hoje"|"semana"|"mes"|"intervalo">("mes");
  const [from, setFrom] = useState(""); const [to, setTo] = useState(""); const [cal, setCal] = useState(false);
  const [orders, setOrders] = useState<Row[]>([]); const [items, setItems] = useState<Row[]>([]);
  const [customers, setCustomers] = useState<Row[]>([]); const [coupons, setCoupons] = useState<Row[]>([]);
  const [finance, setFinance] = useState<Row[]>([]); const [appointments, setAppointments] = useState<Row[]>([]);
  const [goals, setGoals] = useState<Row[]>([]); const [loyalty, setLoyalty] = useState<Row | null>(null);
  const [progress, setProgress] = useState<Row[]>([]); const [artworks, setArtworks] = useState<Row[]>([]);
  const [products, setProducts] = useState<Row[]>([]);
  // Interruptores gravados em store_settings (agendamento + comanda).
  const [settings, setSettings] = useState<Row | null>(null);
  const [settingsErro, setSettingsErro] = useState("");
  const [editandoFidelidade, setEditandoFidelidade] = useState(false);
  const [msg, setMsgState] = useState(""); const [loading, setLoading] = useState(true);
  // Toast Sonner nas cores da loja + faixa persistente pra erro não sumir.
  const setMsg = (m: string) => {
    setMsgState(m);
    if (!m) return;
    if (/erro|não|nao consegui|não gravou|não salvou/i.test(m)) toast.error(m); else toast.success(m);
  };
  const [form, setForm] = useState<Row>({});
  // Rodada 2 (21/12 22:11): popup do cuidado, confirmação de excluir e
  // painel deslizando com o detalhe do pedido.
  const [carePopup, setCarePopup] = useState(false);
  const [confirmar, setConfirmar] = useState<{ title: string; description: string; confirmLabel?: string; action: () => void } | null>(null);
  const [pedidoDetalhe, setPedidoDetalhe] = useState<Row | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const q = (t: string) => supabase.from(t).select("*").eq("store_id", store.id);
    const [o, i, c, cp, f, a, g, l, p, art, prod, cfg] = await Promise.all([
      q("orders").order("created_at", { ascending: false }).limit(500),
      q("order_items").limit(2000), q("customers").order("total_spent", { ascending: false }),
      q("coupons").order("created_at", { ascending: false }),
      q("finance_entries").order("occurred_on", { ascending: false }),
      q("appointments").order("scheduled_for"), q("goals").order("month", { ascending: false }),
      q("loyalty_programs").maybeSingle(), q("loyalty_progress"),
      q("care_artworks").order("month", { ascending: false }),
      supabase.from("products").select("id,name,category,price,image_url,sold_out").eq("store_id", store.id).order("name"),
      supabase.from("store_settings")
        .select("scheduling_enabled,scheduling_slots,print_on_receive,print_second_copy,auto_print_comanda")
        .eq("store_id", store.id).maybeSingle(),
    ]);
    setOrders(o.data ?? []); setItems(i.data ?? []); setCustomers(c.data ?? []);
    setCoupons(cp.data ?? []); setFinance(f.data ?? []); setAppointments(a.data ?? []);
    setGoals(g.data ?? []); setLoyalty(l.data ?? null); setProgress(p.data ?? []); setArtworks(art.data ?? []);
    setProducts(prod.data ?? []);
    setSettings(cfg.data ?? null);
    setSettingsErro(cfg.error ? cfg.error.message : "");
    const err = [o,i,c,cp,f,a,g,p,art].find((r) => r.error)?.error;
    if (err) setMsg("Erro ao carregar: " + err.message);
    setLoading(false);
  }, [store.id]);
  useEffect(() => { void load(); }, [load]);

  const range = useMemo(() => {
    const now = new Date(); const start = new Date(now);
    if (period === "hoje") start.setHours(0,0,0,0);
    else if (period === "semana") start.setDate(now.getDate() - 6);
    else if (period === "mes") start.setDate(1);
    else if (from) return { start: new Date(from + "T00:00:00"), end: to ? new Date(to + "T23:59:59") : now };
    start.setHours(0,0,0,0); return { start, end: now };
  }, [period, from, to]);
  const inRange = (d: string) => { const t = new Date(d).getTime(); return t >= range.start.getTime() && t <= range.end.getTime(); };
  const periodOrders = orders.filter((o) => inRange(o.created_at) && o.status !== "cancelled");
  const revenue = periodOrders.reduce((s, o) => s + num(o.total), 0);
  // Período anterior de mesmo tamanho, pra tendência real dos KPIs.
  const prevOrders = useMemo(() => {
    const dur = Math.max(1, range.end.getTime() - range.start.getTime());
    const prevEnd = range.start.getTime() - 1; const prevStart = prevEnd - dur;
    return orders.filter((o) => { const t = new Date(o.created_at).getTime(); return t >= prevStart && t <= prevEnd && o.status !== "cancelled"; });
  }, [orders, range]);
  const prevRevenue = prevOrders.reduce((s, o) => s + num(o.total), 0);
  const pagamentosData = useMemo(() => Object.entries(periodOrders.reduce((m: Record<string, number>, o) => {
    const k = o.payment_method || "Não informado"; m[k] = (m[k] || 0) + num(o.total); return m;
  }, {})).sort((a, b) => b[1] - a[1]).map(([name, value]) => ({ name, value })), [periodOrders]);
  // Rota por loja (Etapa 4): link/QR/copiar apontam pro cardápio desta loja.
  const lojaUrl = typeof window !== "undefined" ? window.location.origin + "/" + store.slug : "";
  const bestSellers = useMemo(() => {
    const ids = new Set(periodOrders.map((o) => o.id)); const map = new Map<string, { name: string; qty: number; total: number }>();
    items.filter((i) => ids.has(i.order_id)).forEach((i) => {
      const cur = map.get(i.product_name) ?? { name: i.product_name, qty: 0, total: 0 };
      cur.qty += num(i.quantity ?? 1); cur.total += num(i.quantity ?? 1) * num(i.unit_price ?? i.price); map.set(i.product_name, cur);
    });
    return [...map.values()].sort((a, b) => b.qty - a.qty).slice(0, 10);
  }, [items, periodOrders]);
  const sumidos = customers.filter((c) => c.last_order_at && (Date.now() - new Date(c.last_order_at).getTime()) > 30 * 864e5);
  // Financeiro é por dia (sem hora): compara a data, pra lançamento de hoje
  // contar mesmo de madrugada.
  const monthFinance = finance.filter((f) => {
    const d = String(f.occurred_on).slice(0, 10);
    const iso = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
    return d >= iso(range.start) && d <= iso(range.end);
  });
  const entrou = monthFinance.filter((f) => f.kind === "entrada" && f.status === "efetivado").reduce((s,f)=>s+num(f.amount),0);
  const saiu = monthFinance.filter((f) => f.kind === "saida" && f.status === "efetivado").reduce((s,f)=>s+num(f.amount),0);
  const aReceber = monthFinance.filter((f) => f.kind === "entrada" && f.status === "pendente").reduce((s,f)=>s+num(f.amount),0);
  const goal = goals[0];
  // Meta é do mês corrente, independente do período escolhido na tela.
  const monthRevenue = useMemo(() => {
    const now = new Date();
    return orders.filter((o) => o.status !== "cancelled"
      && new Date(o.created_at).getMonth() === now.getMonth()
      && new Date(o.created_at).getFullYear() === now.getFullYear()
      && new Date(o.created_at).getTime() <= now.getTime())
      .reduce((sum, o) => sum + num(o.total), 0);
  }, [orders]);
  // Confete ao bater a meta (uma vez por meta/mês neste aparelho).
  useEffect(() => {
    if (!goal || loading) return;
    const target = num(goal.target_amount);
    if (target > 0 && monthRevenue >= target) {
      const key = `meta-confete-${store.id}-${goal.month}`;
      if (!sessionStorage.getItem(key)) { sessionStorage.setItem(key, "1"); fireLojaConfetti(); toast.success("🎉 Meta do mês batida!"); }
    }
  }, [goal, monthRevenue, loading, store.id]);
  // Pedidos acontecendo agora: reais, ainda não entregues nem cancelados,
  // do mais antigo (esperando há mais tempo) pro mais novo.
  const pedidosAgora = orders
    .filter((o) => o.status !== "completed" && o.status !== "cancelled")
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  // Horário de pico do período, dos pedidos reais.
  const porHora = useMemo(() => {
    const h = new Array(24).fill(0) as number[];
    periodOrders.forEach((o) => { h[new Date(o.created_at).getHours()]++; });
    return h;
  }, [periodOrders]);
  const horaPico = porHora.some((n) => n > 0) ? porHora.indexOf(Math.max(...porHora)) : -1;
  // Parado no cardápio: produto cadastrado sem nenhuma venda no período.
  const parados = useMemo(() => {
    const ids = new Set(periodOrders.map((o) => o.id));
    const vendidosIds = new Set<number>(); const vendidosNomes = new Set<string>();
    items.filter((i) => ids.has(i.order_id)).forEach((i) => {
      if (i.product_id != null) vendidosIds.add(Number(i.product_id));
      if (i.product_name) vendidosNomes.add(String(i.product_name).trim().toLowerCase());
    });
    return products.filter((p) => !vendidosIds.has(Number(p.id)) && !vendidosNomes.has(String(p.name).trim().toLowerCase()));
  }, [products, items, periodOrders]);
  // Pra onde foi o dinheiro: saídas efetivadas do período por categoria.
  const gastosPorCategoria = useMemo(() => {
    const map = new Map<string, number>();
    monthFinance.filter((f) => f.kind === "saida" && f.status === "efetivado")
      .forEach((f) => map.set(f.category || "Sem categoria", (map.get(f.category || "Sem categoria") ?? 0) + num(f.amount)));
    return [...map.entries()].map(([categoria, total]) => ({ categoria, total })).sort((a, b) => b.total - a.total);
  }, [monthFinance]);
  const periodoLabel = period === "hoje" ? "hoje" : period === "semana" ? "últimos 7 dias" : period === "mes" ? "este mês" : "período escolhido";

  // Grava interruptor em store_settings da própria loja na hora (sem botão
  // salvar) e avisa o painel (impressão ao receber/segunda via valem já).
  async function saveSettings(patch: Row, ok: string) {
    const { data: existing } = await supabase.from("store_settings").select("id").eq("store_id", store.id).maybeSingle();
    const { error } = existing
      ? await supabase.from("store_settings").update(patch).eq("store_id", store.id)
      : await supabase.from("store_settings").insert({ store_id: store.id, ...patch });
    if (error) { setMsg("Não gravou: " + error.message); return; }
    setSettings((s) => ({ ...(s ?? {}), ...patch }));
    window.dispatchEvent(new CustomEvent("comanda-settings", { detail: patch }));
    setMsg(ok);
  }

  async function copiarResumo() {
    const linhas = [
      `📈 Resumo da ${store.name} — ${periodoLabel}`,
      `🛍️ ${periodOrders.length} pedido(s) · 💰 ${brl(revenue)} · 🧾 ticket médio ${periodOrders.length ? brl(revenue / periodOrders.length) : brl(0)}`,
    ];
    if (bestSellers.length) linhas.push(`🏆 Mais vendido: ${bestSellers[0].name} (${bestSellers[0].qty}× · ${brl(bestSellers[0].total)})`);
    if (horaPico >= 0) linhas.push(`🕐 Horário de pico: ${String(horaPico).padStart(2, "0")}h–${String((horaPico + 1) % 24).padStart(2, "0")}h (${porHora[horaPico]} pedido(s))`);
    const pagamentos = Object.entries(periodOrders.reduce((m: Record<string, number>, o) => {
      const k = o.payment_method || "Não informado"; m[k] = (m[k] || 0) + num(o.total); return m;
    }, {})).sort((a, b) => b[1] - a[1]);
    if (pagamentos.length) linhas.push(`💳 Como pagam: ${pagamentos.map(([k, v]) => `${k} ${brl(v)}`).join(" · ")}`);
    if (parados.length) linhas.push(`🧊 Parado no cardápio: ${parados.length} produto(s) sem venda no período`);
    if (!periodOrders.length) linhas.push("Nenhum pedido no período ainda.");
    try {
      await navigator.clipboard.writeText(linhas.join("\n"));
      setMsg("Resumo do período copiado — é só colar onde quiser.");
    } catch {
      setMsg("O navegador não deixou copiar o resumo.");
    }
  }

  async function insert(table: string, payload: Row, ok: string) {
    const { error } = await supabase.from(table).insert({ store_id: store.id, ...payload });
    setMsg(error ? "Erro: " + error.message : ok); if (!error) { setForm({}); await load(); }
  }
  async function remove(table: string, id: string) {
    const { error } = await supabase.from(table).delete().eq("id", id).eq("store_id", store.id);
    setMsg(error ? "Erro: " + error.message : "Apagado."); if (!error) await load();
  }
  const input = "pv-input";
  const card = "pv-card mb-4";
  const btn = "pv-btn";

  return (
    <div className="mb-6">
      {(() => { const H: Record<string,[string,string]> = {
        dashboard:["Como tá o dinheiro?","Resumo da loja sem precisar caçar número em print."],
        relatorio:["Relatório de vendas","O que vende, quando vende e como pagam — no período que você escolher."],
        financas:["Finanças","Entrou, saiu e o resultado — sem planilha, no período que você escolher."],
        clientes:["Clientes","Quem sustenta a loja — e quem comprou e sumiu. Nome e WhatsApp vêm da compra; o histórico é puxado pelo número."],
        cupons:["Cupons","Desconto com regra: validade, mínimo e limite de uso."],
        fidelidade:["Fidelidade","Quem compra sempre, ganha — e volta mais."],
        agendamento:["Agendamento","Encomenda pra data e hora certa, sem bagunça."],
        meta:["Meta do mês","A loja define quanto quer vender no mês — e o painel mostra todo dia se o ritmo fecha a conta."],
        cuidado:["Cuidado mensal","O pacote que cuida da loja todo mês — pra quem vende não precisar parar pra fazer marketing, arte e revisão."],
        comanda:["Imprimir comanda","Pedido sai na impressora do balcão, legível pra cozinha."],
        funcionarios:["Funcionários","Simples: quem é responsável vê tudo, o balcão vê a operação. Cada pessoa com seu login."]};
        const [t,sub]=H[tab]; return (<div className="mb-5"><h1 className="text-2xl sm:text-[32px] font-extrabold">{t}</h1><p className="text-sm text-[#7a6a63] mt-1">{sub}</p></div>); })()}
      {msg && <div className="mb-4 rounded-xl bg-[var(--loja-soft)] text-gray-800 px-4 py-3 text-sm">{msg}</div>}
      {loading && <p className="text-sm text-gray-500">Carregando dados da loja…</p>}

      {(tab === "dashboard" || tab === "relatorio" || tab === "financas") && (
        <div className="mb-4">
          <div className="flex flex-wrap items-center gap-2">
            <PeriodTabs value={period === "intervalo" ? "" : period}
              onChange={(v) => { setPeriod(v); setCal(false); }} />
            <button onClick={() => setCal(!cal)} aria-expanded={cal}
              className={`rounded-2xl px-4 py-2.5 text-xs font-extrabold border ${period === "intervalo" ? "bg-[var(--loja-primary)] text-white border-transparent" : "bg-[var(--loja-soft)] text-[#7a6a63] border-[var(--loja-border)]"}`}>
              🗓️ Calendário{period === "intervalo" && from ? `: ${new Date(from + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}${to ? `–${new Date(to + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}` : ""}` : ""}
            </button>
            {/* Status da loja no topo da Dashboard, lado direito perto do período
                (pedido do Guilherme, 21/12 22:05) — função completa, igual Configurações. */}
            {tab === "dashboard" && (
              <div className="ml-auto flex items-center gap-2">
                <span className="hidden sm:inline text-xs font-extrabold uppercase tracking-wide text-[#7a6a63]">🏪 Loja</span>
                <StoreStatusSelector compact open={Boolean(storeOpen)} busy={togglingStore}
                  onChange={(v) => onToggleStore?.(v)} />
              </div>
            )}
          </div>
          {cal && <div className="mt-2"><PeriodCalendar from={from} to={to}
            onChange={(f, t) => { setFrom(f); setTo(t); if (f) setPeriod("intervalo"); if (f && t) setCal(false); }} /></div>}
        </div>
      )}

      {tab === "dashboard" && (() => {
        // Dashboard da prévia aprovada, com a roupa da loja: KPIs, gráfico, meta e gatilho de sumidos.
        const days: { label: string; total: number }[] = [];
        const span = Math.max(1, Math.min(31, Math.floor((new Date(range.end.toDateString()).getTime() - new Date(range.start.toDateString()).getTime()) / 864e5) + 1));
        for (let i = span - 1; i >= 0; i--) {
          const d = new Date(range.end); d.setDate(d.getDate() - i);
          const key = d.toDateString();
          days.push({ label: d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
            total: periodOrders.filter((o) => new Date(o.created_at).toDateString() === key).reduce((sum, o) => sum + num(o.total), 0) });
        }
        const goalPct = goal ? Math.min(100, Math.round(monthRevenue / num(goal.target_amount) * 100)) : 0;
        const kpi = "pv-kpi";
        return (
        <div className="mb-6 overflow-x-hidden">
          <BlurFade><div className="grid grid-cols-2 lg:grid-cols-4 gap-3 xl:gap-4 mb-4">
            <div className={kpi}><p className="text-xs uppercase tracking-wide text-[#7a6a63] font-bold">💰 Vendeu</p>
              <p className="text-xl sm:text-2xl font-extrabold whitespace-nowrap mt-1"><NumberTicker value={revenue} format={brl} /></p>
              <p className="mt-1.5"><TrendBadge current={revenue} previous={prevRevenue} /></p></div>
            <div className={kpi}><p className="text-xs uppercase tracking-wide text-[#7a6a63] font-bold">🛍️ Pedidos</p>
              <p className="text-xl sm:text-2xl font-extrabold whitespace-nowrap mt-1"><NumberTicker value={periodOrders.length} /></p>
              <p className="mt-1.5"><TrendBadge current={periodOrders.length} previous={prevOrders.length} /></p></div>
            <div className={kpi}><p className="text-xs uppercase tracking-wide text-[#7a6a63] font-bold">🧾 Ticket médio</p>
              <p className="text-xl sm:text-2xl font-extrabold whitespace-nowrap mt-1"><NumberTicker value={periodOrders.length ? revenue / periodOrders.length : 0} format={brl} /></p>
              <p className="mt-1.5"><TrendBadge current={periodOrders.length ? revenue / periodOrders.length : 0} previous={prevOrders.length ? prevRevenue / prevOrders.length : 0} /></p></div>
            <div className={kpi}><p className="text-xs uppercase tracking-wide text-[#7a6a63] font-bold">💳 A receber</p>
              <p className="text-xl sm:text-2xl font-extrabold whitespace-nowrap mt-1"><NumberTicker value={aReceber} format={brl} /></p>
              <p className="mt-1.5 text-[11px] font-bold text-[#9a8a83]">pendente no período</p></div>
          </div>
          </BlurFade>
          <BlurFade delay={90}><div className={`${kpi} mb-4`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
              <h4 className="font-bold">📈 Vendas por dia</h4>
              <span className="text-xs font-bold text-[#9a8a83]">{periodoLabel} · toque/passe o mouse pra ver o valor</span>
            </div>
            <SalesAreaChart data={days} />
          </div></BlurFade>
          {store.care_active ? (
          <button onClick={() => setTab("clientes")} className="w-full text-left rounded-[18px] border border-[var(--loja-border)] bg-gradient-to-r from-[var(--loja-soft)] to-[color-mix(in_srgb,var(--loja-secondary)_12%,white)] text-[#3f3530] p-5 mb-4">
            <b>{sumidos.length > 0 ? `${sumidos.length} ${sumidos.length === 1 ? "cliente sumiu" : "clientes sumiram"} e dá pra trazer de volta` : "Clientes sumidos: ninguém por aqui ainda"}</b>
            <span className="block text-sm opacity-90">Chamada inclusa no cuidado ativo — toque pra ver quem sumiu e chamar de volta com cupom.</span>
          </button>
          ) : (
          <button onClick={() => setCarePopup(true)} aria-label="Ver o que a loja ganha com o cuidado"
            className="w-full text-left rounded-[18px] p-5 mb-4 text-white shadow-lg active:scale-[.995] transition"
            style={{ background: "linear-gradient(100deg,#111 55%,#7c2d12)", border: "2px solid #f97316" }}>
            <span className="flex flex-wrap items-center gap-3">
              <span className="text-4xl sm:text-5xl font-extrabold leading-none" style={{ color: "#f97316" }}>{sumidos.length}</span>
              <span className="min-w-0 flex-1">
                <b className="block text-base sm:text-lg leading-snug">
                  {sumidos.length > 0
                    ? `${sumidos.length === 1 ? "cliente sumiu" : "clientes sumiram"} e ${sumidos.length === 1 ? "parou" : "pararam"} de comprar na sua loja 😱`
                    : "Clientes que sumirem aparecem aqui — antes de virarem perda"}
                </b>
                <span className="block text-sm text-white/85 mt-0.5">
                  {sumidos.length > 0
                    ? "Estão comprando em outro lugar. Toque pra ver como trazer de volta 👉"
                    : "Toque pra ver o que a loja ganha com o cuidado mensal 👉"}
                </span>
              </span>
              <span className="shrink-0 rounded-full px-3 py-1.5 text-xs font-extrabold" style={{ background: "#16a34a" }}>
                R$ 39/mês
              </span>
            </span>
          </button>
          )}
          <div className="grid sm:grid-cols-2 gap-3 xl:gap-4">
            <div className={kpi}><h4 className="font-bold mb-2">🎯 Meta do mês</h4>
              {goal ? (<div className="flex items-center gap-4">
                <GoalRing pct={goalPct} />
                <div className="min-w-0">
                  <p className="text-lg font-extrabold">{brl(monthRevenue)}</p>
                  <p className="text-sm text-[#7a6a63]">de {brl(num(goal.target_amount))}</p>
                  <p className="text-sm font-bold mt-1">{monthRevenue >= num(goal.target_amount) ? "🎉 Meta batida!" : `Faltam ${brl(num(goal.target_amount) - monthRevenue)}`}</p>
                  <button className="underline font-bold text-sm mt-1" onClick={() => setTab("meta")}>Ver ritmo da meta</button>
                </div></div>)
              : <p className="text-sm text-[#7a6a63]">Sem meta definida. <button className="underline font-bold" onClick={() => setTab("meta")}>Definir meta</button></p>}
            </div>
            <div className={kpi}><h4 className="font-bold mb-2">🏆 Mais vendidos</h4>
              {bestSellers.length ? <BestSellersBarChart data={bestSellers} />
              : <p className="text-sm text-[#7a6a63]">Sem vendas no período ainda.</p>}
            </div>
          </div>
          <div className="mt-3 xl:mt-4">
            <div className={kpi}>
              <h4 className="font-bold mb-2">🔗 Link da loja</h4>
              <div className="flex flex-wrap items-center gap-4">
                <RoundedQRCode value={lojaUrl} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-[#7a6a63]">Aponta a câmera e cai no cardápio. Serve pra plaquinha, bio e WhatsApp.</p>
                  <p className="text-sm font-bold break-all mt-2">{lojaUrl}</p>
                  <CopyButton text={lojaUrl} label="Copiar link da loja" className="mt-2"
                    onCopied={() => toast.success("Link da loja copiado.")} onError={() => toast.error("O navegador não deixou copiar o link.")} />
                </div>
              </div>
            </div>
          </div>
          <div className={`${kpi} mt-3 xl:mt-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <h4 className="font-bold">🛍️ Pedidos acontecendo agora {pedidosAgora.length > 0 && <span className="pv-pill bg-[var(--loja-soft)] border border-[var(--loja-border)] text-[#7a6a63] ml-1">{pedidosAgora.length}</span>}</h4>
              <button className="pv-ghost !py-2 !px-3 text-xs" onClick={() => onSeeOrders?.()}>Ver todos</button>
            </div>
            {pedidosAgora.length ? (
              <AnimatedFeed items={pedidosAgora.slice(0, 5)} itemKey={(o) => String(o.id)} render={(o) => {
                const qtdItens = items.filter((i) => i.order_id === o.id).reduce((s, i) => s + num(i.quantity ?? 1), 0);
                return (
                  <button onClick={() => setPedidoDetalhe(o)} aria-label={`Ver detalhe do pedido ${o.id}`}
                    className="w-full flex flex-wrap items-center gap-2 py-2.5 px-2 rounded-xl border border-[var(--loja-border)] bg-[var(--loja-soft)]/50 text-sm text-left active:scale-[.995] transition">
                    <span aria-hidden>🛎️</span>
                    <b className="truncate">#{o.id} · {o.customer_name}</b>
                    <span className="pv-pill bg-white border border-[var(--loja-border)] text-[#7a6a63]">{ETAPA_PEDIDO[o.status] ?? o.status}</span>
                    <span className="text-xs text-[#7a6a63] whitespace-nowrap">
                      {new Date(o.created_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                      {qtdItens > 0 ? ` · ${qtdItens} item(ns)` : ""} · {o.order_type === "delivery" ? "🛵 Entrega" : "🏪 Retirada"}
                    </span>
                    <b className="ml-auto whitespace-nowrap">{brl(num(o.total))}</b>
                    <span className="text-xs font-extrabold text-[var(--loja-primary)]">detalhe ›</span>
                  </button>);
              }} />
            ) : <p className="text-sm text-[#7a6a63]">Nenhum pedido acontecendo agora. Quando entrar pedido novo, ele aparece aqui até ser entregue.</p>}
            {pedidosAgora.length > 5 && <p className="text-xs text-[#7a6a63] mt-2">+{pedidosAgora.length - 5} pedido(s) em andamento — toque em Ver todos.</p>}
          </div>
          <div className={`${kpi} mt-3 xl:mt-4`}>
            <h4 className="font-bold mb-2">🧡 O que o Intermediário soma</h4>
            <ul className="grid sm:grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
              {["Dashboard, finanças e relatório de vendas", "Cupons, fidelidade e clientes sumidos", "Meta do mês e agendamento", "Comanda 58mm e funcionários com login próprio"].map((g) => (
                <li key={g} className="flex gap-2"><span className="text-[var(--loja-secondary)] font-extrabold">✓</span><span>{g}</span></li>
              ))}
            </ul>
            <p className="text-xs text-[#7a6a63] mt-2">Tudo do Básico continua aqui — o Intermediário só soma gestão por cima, na mesma loja.</p>
          </div>
        </div>); })()}

      {tab === "relatorio" && (<>
        <div className={card}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h3 className="font-bold">Relatório de vendas</h3>
            <button className="pv-btn !py-2 !px-3 text-xs" onClick={() => void copiarResumo()}>📋 Copiar resumo do período</button>
          </div>
          <p className="text-sm mb-3">{periodOrders.length} pedidos · {brl(revenue)} · ticket médio {periodOrders.length ? brl(revenue / periodOrders.length) : brl(0)}</p>
          {bestSellers.length > 0 && <BestSellersBarChart data={bestSellers} />}
          {bestSellers.length > 0 && (
            <SortableTable rows={bestSellers} rowKey={(b) => b.name} initialSort="qty" columns={[
              { key: "name", label: "Produto", value: (b) => b.name,
                render: (b) => <span className="font-semibold">{b.name}</span> },
              { key: "qty", label: "Vendidos", align: "right", value: (b) => b.qty,
                render: (b) => <b>{b.qty}×</b> },
              { key: "total", label: "Faturado", align: "right", value: (b) => b.total,
                render: (b) => brl(b.total) },
            ]} />
          )}
          {!bestSellers.length && <p className="text-sm text-gray-500">Nada vendido no período.</p>}
        </div>
        <div className="grid sm:grid-cols-2 gap-3 xl:gap-4">
          <div className={card}><h3 className="font-bold mb-2">💳 Como pagam</h3>
            {pagamentosData.length ? <PaymentDonutChart data={pagamentosData} />
            : <p className="text-sm text-gray-500">Sem pedidos no período.</p>}
          </div>
          <div className={card}><h3 className="font-bold mb-2">Horários que mais vendem</h3>
            {(()=>{const h=new Array(24).fill(0);periodOrders.forEach(o=>h[new Date(o.created_at).getHours()]++);const top=h.map((n,i)=>[i,n]).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]).slice(0,5);
              return top.length?top.map(([i,n])=><div key={i} className="flex justify-between py-1 text-sm"><span>{String(i).padStart(2,"0")}h–{String((Number(i)+1)%24).padStart(2,"0")}h</span><span>{n} pedido(s)</span></div>):<p className="text-sm text-gray-500">Sem pedidos no período.</p>;})()}
            <h3 className="font-bold mt-4 mb-2">Entrega × retirada</h3>
            <p className="text-sm">🛵 {periodOrders.filter(o=>o.order_type==="delivery").length} entrega(s) · 🏪 {periodOrders.filter(o=>o.order_type!=="delivery").length} retirada(s)</p>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-3 xl:gap-4">
          <div className={card}><h3 className="font-bold mb-2">🕐 Horário de pico</h3>
            {horaPico >= 0 ? (<>
              <p className="text-sm mb-3">O movimento aperta às <b>{String(horaPico).padStart(2, "0")}h–{String((horaPico + 1) % 24).padStart(2, "0")}h</b> — {porHora[horaPico]} pedido(s) nessa hora no período.</p>
              <div className="flex items-end gap-[3px] h-24" aria-label="Pedidos por hora do dia">
                {porHora.map((n, h) => (
                  <div key={h} className="flex-1 min-w-0 flex flex-col items-center justify-end h-full" title={`${String(h).padStart(2, "0")}h: ${n} pedido(s)`}>
                    <div className={`w-full rounded-t ${h === horaPico ? "bg-[var(--loja-primary)]" : "bg-[color-mix(in_srgb,var(--loja-primary)_25%,white)]"}`}
                      style={{ height: `${Math.max(3, n / Math.max(1, porHora[horaPico]) * 100)}%` }} />
                    {h % 6 === 0 && <span className="text-[11px] text-gray-400 mt-1 whitespace-nowrap">{String(h).padStart(2, "0")}h</span>}
                  </div>
                ))}
              </div>
            </>) : <p className="text-sm text-gray-500">Sem pedidos no período — o horário de pico aparece quando as vendas entrarem.</p>}
          </div>
          <div className={card}><h3 className="font-bold mb-2">🧊 Parado no cardápio</h3>
            {!products.length
              ? <p className="text-sm text-gray-500">Nenhum produto cadastrado ainda.</p>
              : !parados.length
                ? <p className="text-sm text-gray-500">Nada parado: todo produto do cardápio vendeu no período. 🎉</p>
                : (<>
                    <p className="text-sm mb-2"><b>{parados.length}</b> de {products.length} produto(s) sem nenhuma venda no período — vale foto nova, promoção ou cupom.</p>
                    {parados.slice(0, 10).map((p) => (
                      <div key={p.id} className="flex justify-between gap-2 py-1 text-sm">
                        <span className="truncate">{p.name} <span className="text-gray-400">{p.category || ""}</span></span>
                        <span className="whitespace-nowrap">{brl(num(p.price))}</span>
                      </div>))}
                    {parados.length > 10 && <p className="text-xs text-gray-500 mt-1">+{parados.length - 10} produto(s) parado(s)…</p>}
                  </>)}
          </div>
        </div>
      </>)}

      {tab === "financas" && (<>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 xl:gap-4 mb-4">
          {[["Entrou", entrou], ["Saiu", saiu], ["Resultado (lucro bruto)", entrou - saiu], ["A receber", aReceber]].map(([k, v]) => (
            <div key={k as string} className={card}><p className="text-xs text-gray-500">{k}</p><p className="text-lg font-extrabold">{brl(v as number)}</p></div>
          ))}
        </div>
        <form className={`${card} grid sm:grid-cols-5 gap-2 mb-4`} onSubmit={(e) => { e.preventDefault(); void insert("finance_entries", { kind: form.kind || "saida", description: form.description, category: form.category || null, amount: num(form.amount), occurred_on: form.occurred_on || new Date().toISOString().slice(0,10), payment_method: form.payment_method || null, status: form.status || "efetivado" }, "Lançamento registrado."); }}>
          <select className={input} value={form.kind || "saida"} onChange={(e) => setForm({ ...form, kind: e.target.value })}><option value="entrada">Entrou</option><option value="saida">Saiu</option></select>
          <input required placeholder="O que foi" className={input} value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <input placeholder="Categoria" className={input} value={form.category || ""} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          <input required type="number" step="0.01" min="0.01" placeholder="Valor" className={input} value={form.amount || ""} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          <button className={btn}>Lançar</button>
        </form>
        <div className={card}><h3 className="font-bold mb-2">🧾 Pra onde foi o dinheiro</h3>
          {gastosPorCategoria.length ? gastosPorCategoria.map(({ categoria, total }) => (
            <div key={categoria} className="py-1 text-sm">
              <div className="flex justify-between gap-2">
                <span className="truncate">{categoria}</span>
                <span className="whitespace-nowrap"><b>{brl(total)}</b> <span className="text-gray-400">({saiu ? Math.round(total / saiu * 100) : 0}%)</span></span>
              </div>
              <div className="h-1.5 rounded-full bg-[var(--loja-border)] mt-1">
                <div className="h-1.5 rounded-full bg-red-400" style={{ width: `${saiu ? Math.round(total / saiu * 100) : 0}%` }} />
              </div>
            </div>))
          : <p className="text-sm text-gray-500">Nenhuma saída lançada no período. Lance os gastos (ingrediente, embalagem, entrega…) pra ver pra onde o dinheiro foi.</p>}
        </div>
        <div className={card}>{monthFinance.map((f) => (
          <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2 border-b last:border-0 text-sm">
            <span>{f.description} <span className="text-gray-400">{f.category || ""} · {new Date(f.occurred_on + "T12:00:00").toLocaleDateString("pt-BR")}{f.status === "pendente" ? " · pendente" : ""}</span></span>
            <span className={f.kind === "entrada" ? "text-green-600 font-bold" : "text-red-500 font-bold"}>{f.kind === "entrada" ? "+" : "−"}{brl(num(f.amount))}</span>
            <button className="text-xs font-bold text-red-500 underline"
              onClick={() => setConfirmar({ title: "Excluir lançamento?",
                description: `"${f.description}" de ${brl(num(f.amount))} sai das finanças de vez. Não dá pra desfazer.`,
                action: () => void remove("finance_entries", f.id) })}>Excluir</button>
          </div>))}{!monthFinance.length && <p className="text-sm text-gray-500">Sem lançamentos no período.</p>}</div>
      </>)}

      {tab === "clientes" && (<>
        <form className={`${card} grid sm:grid-cols-3 gap-2 mb-4`} onSubmit={(e) => { e.preventDefault(); void insert("customers", { name: form.name, whatsapp: String(form.whatsapp).replace(/\D/g, "") }, "Cliente salvo pelo WhatsApp."); }}>
          <input required placeholder="Nome" className={input} value={form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input required placeholder="WhatsApp com DDD" className={input} value={form.whatsapp || ""} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} />
          <button className={btn}>Salvar cliente</button>
        </form>
        <div className={`${card} mb-4`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
            <h3 className="font-bold">🏆 Melhores clientes</h3>
            <AvatarCircles names={customers.map((c) => c.name)} />
          </div>
          {customers.slice(0, 10).map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5 text-sm">
              <span className="flex items-center gap-2.5 min-w-0"><GradientAvatar name={c.name} size={34} />
                <span className="min-w-0"><b className="block truncate">{c.name}</b>
                <span className="text-gray-400 whitespace-nowrap text-xs">{c.whatsapp}</span></span></span>
              <span className="whitespace-nowrap">{c.total_orders} pedidos · <b>{brl(num(c.total_spent))}</b></span>
            </div>))}
          {!customers.length && <p className="text-sm text-gray-500">Nenhum cliente ainda — entram pelo nome + WhatsApp na compra.</p>}</div>
        <div className={card}>
          {store.care_active ? (
            <h3 className="font-bold mb-2">😱 Clientes sumidos ({sumidos.length})</h3>
          ) : (
            <button onClick={() => setCarePopup(true)} aria-label="Ver o que a loja ganha com o cuidado"
              className="w-full text-left rounded-2xl p-4 mb-3 text-white active:scale-[.995] transition"
              style={{ background: "linear-gradient(100deg,#111 55%,#7c2d12)", border: "2px solid #f97316" }}>
              <span className="flex flex-wrap items-center gap-3">
                <span className="text-4xl font-extrabold leading-none" style={{ color: "#f97316" }}>{sumidos.length}</span>
                <span className="min-w-0 flex-1">
                  <b className="block leading-snug">
                    {sumidos.length > 0
                      ? `${sumidos.length === 1 ? "cliente sumiu" : "clientes sumiram"} e ${sumidos.length === 1 ? "parou" : "pararam"} de comprar na sua loja`
                      : "Quem sumir aparece aqui — antes de virar perda"}
                  </b>
                  <span className="block text-sm text-white/85">
                    {sumidos.length > 0
                      ? "A lista tá aqui embaixo, borrada. Toque pra ver como destravar 👉"
                      : "Toque pra ver o que a loja ganha com o cuidado mensal 👉"}
                  </span>
                </span>
                <span className="shrink-0 rounded-full px-3 py-1.5 text-xs font-extrabold" style={{ background: "#16a34a" }}>R$ 39/mês</span>
              </span>
            </button>
          )}
          <div className="relative">
          <div className={store.care_active ? "" : "blur-[6px] pointer-events-none select-none"} aria-hidden={!store.care_active}>
            {sumidos.map((c) => { const text = `Oi ${c.name}! Sentimos sua falta na ${store.name}. Use o cupom VOLTA10 e ganhe 10% na próxima compra.`; return (
              <div key={c.id} className="py-3 border-b last:border-0">
                <p className="font-bold text-sm flex items-center gap-2.5"><GradientAvatar name={c.name} size={34} />{c.name}</p>
                <p className="text-xs text-gray-500 whitespace-nowrap">{c.whatsapp} · última compra {c.last_order_at ? new Date(c.last_order_at).toLocaleDateString("pt-BR") : "—"} · {brl(num(c.total_spent))}</p>
                <div className="flex gap-2 mt-2">
                  <CopyButton text={text} label="Copiar mensagem" className="flex-1 !py-2.5"
                    onCopied={() => toast.success("Mensagem copiada.")} onError={() => toast.error("O navegador não deixou copiar.")} />
                  <a className="flex-1 text-center rounded-xl bg-green-600 text-white px-3 py-2 text-xs font-bold" target="_blank" rel="noreferrer" href={`https://wa.me/55${String(c.whatsapp).replace(/\D/g, "")}?text=${encodeURIComponent(text)}`}>Enviar no WhatsApp</a>
                </div>
              </div>); })}
            {!sumidos.length && <p className="text-sm text-gray-500">Ninguém sumido por aqui.</p>}
          </div>
          {!store.care_active && (
            <button onClick={() => setCarePopup(true)} aria-label="Destravar clientes sumidos com o cuidado"
              className="absolute inset-0 w-full grid place-items-center rounded-2xl">
              <span className="rounded-full px-5 py-3 text-sm font-extrabold text-white shadow-xl"
                style={{ background: "linear-gradient(90deg,#f97316,#ea580c)" }}>
                🔒 Toque pra destravar e chamar de volta
              </span>
            </button>
          )}
          </div>
        </div></>
      )}

      {tab === "cupons" && (<>
        <form className={`${card} grid sm:grid-cols-4 gap-2 mb-4`} onSubmit={(e) => { e.preventDefault(); void insert("coupons", { code: String(form.code).toUpperCase(), discount_type: form.discount_type || "percent", discount_value: num(form.discount_value), min_order: num(form.min_order) }, "Cupom criado."); }}>
          <input required placeholder="Código (ex: VOLTA10)" className={input} value={form.code || ""} onChange={(e) => setForm({ ...form, code: e.target.value })} />
          <select className={input} value={form.discount_type || "percent"} onChange={(e) => setForm({ ...form, discount_type: e.target.value })}><option value="percent">% de desconto</option><option value="fixed">R$ de desconto</option></select>
          <input required type="number" step="0.01" min="0.01" placeholder="Valor" className={input} value={form.discount_value || ""} onChange={(e) => setForm({ ...form, discount_value: e.target.value })} />
          <button className={btn}>Criar cupom</button>
        </form>
        <div className={card}>{coupons.map((c) => (
          <div key={c.id} className="flex flex-wrap justify-between gap-2 py-2 border-b last:border-0 text-sm">
            <span className="flex items-center gap-2"><b>{c.code}</b>
              <CopyButton text={c.code} label="Copiar" className="!py-1.5"
                onCopied={() => toast.success(`Cupom ${c.code} copiado.`)} onError={() => toast.error("O navegador não deixou copiar.")} /></span>
            <span>{c.discount_type === "percent" ? `${num(c.discount_value)}%` : brl(num(c.discount_value))} · usado {c.uses}× · {c.active ? "ativo" : "pausado"}</span>
            <button className="text-xs underline" onClick={() => void supabase.from("coupons").update({ active: !c.active }).eq("id", c.id).then(load)}>{c.active ? "pausar" : "ativar"}</button>
            <button className="text-xs text-red-500 font-bold underline"
              onClick={() => setConfirmar({ title: "Apagar cupom?",
                description: `O cupom ${c.code} deixa de valer na hora pra quem tentar usar. Não dá pra desfazer.`,
                action: () => void remove("coupons", c.id) })}>apagar</button>
          </div>))}{!coupons.length && <p className="text-sm text-gray-500">Nenhum cupom ainda.</p>}</div>
      </>)}

      {tab === "fidelidade" && (() => {
        const required = Math.max(1, Number(loyalty?.orders_required || 10));
        const perto = [...progress].map((p) => {
          const c = customers.find((x) => x.id === p.customer_id);
          const feitos = num(p.orders_count) % required;
          const esperando = num(p.rewards_earned) - num(p.rewards_redeemed);
          return { p, nome: c?.name ?? "Cliente", feitos, faltam: required - feitos, esperando };
        }).sort((a, b) => (b.esperando - a.esperando) || (a.faltam - b.faltam));
        return (<>
        <div className={card}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h3 className="font-bold">⭐ Regra da fidelidade</h3>
            {loyalty && !editandoFidelidade && (
              <button className="pv-ghost !py-2 !px-3 text-xs" onClick={() => {
                setForm({ orders_required: loyalty.orders_required, reward: loyalty.reward_description, loyalty_active: loyalty.active });
                setEditandoFidelidade(true);
              }}>✏️ Editar regra</button>
            )}
          </div>
          <p className="text-sm mb-3">{loyalty
            ? <>A cada <b>{loyalty.orders_required} pedidos</b>, o cliente ganha <b>{loyalty.reward_description}</b> ({loyalty.active ? "✅ ativo" : "⏸️ pausado"}). O progresso conta sozinho a cada compra com nome + WhatsApp.</>
            : "Ainda não configurado. Defina a regra abaixo pra quem compra sempre ganhar — e voltar mais."}</p>
          {(!loyalty || editandoFidelidade) && (
          <form className="grid sm:grid-cols-4 gap-2" onSubmit={async (e) => { e.preventDefault();
            const payload = { store_id: store.id, orders_required: Math.max(1, Number(form.orders_required || 10)), reward_description: String(form.reward || "").trim() || "Um item grátis", active: form.loyalty_active !== false };
            const { error } = await supabase.from("loyalty_programs").upsert(payload, { onConflict: "store_id" });
            setMsg(error ? "Erro: " + error.message : "Regra de fidelidade salva.");
            if (!error) { setEditandoFidelidade(false); await load(); } }}>
            <input required type="number" min="1" placeholder="Pedidos p/ prêmio" className={input} value={form.orders_required ?? ""} onChange={(e) => setForm({ ...form, orders_required: e.target.value })} />
            <input required placeholder="Prêmio (ex: bolo de pote grátis)" className={`${input} sm:col-span-2`} value={form.reward || ""} onChange={(e) => setForm({ ...form, reward: e.target.value })} />
            <button className={btn}>Salvar regra</button>
            <label className="flex items-center gap-2 text-sm font-bold sm:col-span-4">
              <Toggle on={form.loyalty_active !== false} label="Fidelidade ativa"
                onClick={() => setForm({ ...form, loyalty_active: form.loyalty_active === false })} />
              {form.loyalty_active === false ? "Pausado — ninguém acumula por enquanto" : "Ativo — cada compra conta pro prêmio"}
            </label>
            {editandoFidelidade && <button type="button" className="pv-ghost !py-2 text-xs sm:col-span-4" onClick={() => setEditandoFidelidade(false)}>Cancelar edição</button>}
          </form>)}
        </div>
        <div className={card}><h3 className="font-bold mb-2">🏁 Perto de ganhar</h3>
          {perto.length ? perto.map(({ p, nome, feitos, faltam, esperando }) => (
            <div key={p.id} className="py-2 border-t border-[var(--loja-border)] first:border-0">
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <b>{nome}</b>
                <span>{esperando > 0
                  ? `🎉 ${esperando} prêmio(s) esperando: ${loyalty?.reward_description ?? "prêmio"}`
                  : `faltam ${faltam} pedido(s) pra ${loyalty?.reward_description ?? "ganhar"}`}</span>
              </div>
              <div className="flex items-center gap-2 mt-1.5">
                <div className="h-2 flex-1 rounded-full bg-[var(--loja-border)]">
                  <div className="h-2 rounded-full bg-[var(--loja-secondary)]" style={{ width: `${Math.round(feitos / required * 100)}%` }} />
                </div>
                <span className="text-xs text-[#7a6a63] whitespace-nowrap">{feitos}/{required} · {num(p.orders_count)} pedidos no total</span>
              </div>
            </div>))
          : <p className="text-sm text-gray-500">Ninguém no caminho do prêmio ainda — o progresso nasce das compras com nome + WhatsApp no cardápio.</p>}
        </div>
        </>); })()}

      {tab === "agendamento" && (<>
        <div className={card}><h3 className="font-bold mb-1">🗓️ Horários que a loja libera</h3>
          {settingsErro
            ? <p className="text-sm text-gray-500">Não consegui carregar os interruptores agora ({settingsErro}). Os agendamentos abaixo continuam valendo.</p>
            : (<>
              <div className="flex items-center justify-between gap-3 py-2">
                <div><p className="font-bold text-sm">Aceitar encomendas agendadas</p>
                  <p className="text-xs text-[#7a6a63]">{settings?.scheduling_enabled
                    ? "Ligado: a loja libera encomenda pra data e hora certa nos dias marcados."
                    : "Desligado: encomenda agendada pausada — só pedido pra agora."}</p></div>
                <Toggle on={Boolean(settings?.scheduling_enabled)} label="Aceitar encomendas agendadas"
                  onClick={() => void saveSettings({ scheduling_enabled: !settings?.scheduling_enabled },
                    !settings?.scheduling_enabled ? "Encomendas agendadas ligadas." : "Encomendas agendadas pausadas.")} />
              </div>
              <div className={`grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2 ${settings?.scheduling_enabled ? "" : "opacity-50 pointer-events-none"}`}>
                {DIAS_AGENDA.map(([key, nome]) => {
                  const slots = (settings?.scheduling_slots ?? {}) as Record<string, boolean>;
                  const on = slots[key] !== false;
                  return (
                    <div key={key} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--loja-border)] px-3 py-2.5">
                      <span className="text-sm font-bold">{nome}</span>
                      <Toggle on={on} label={`${nome} liberado pra agendamento`}
                        onClick={() => void saveSettings({ scheduling_slots: { ...slots, [key]: !on } },
                          `${nome} ${!on ? "liberado" : "fechado"} pra agendamento.`)} />
                    </div>);
                })}
              </div>
              <p className="text-xs text-[#7a6a63] mt-3">Cada interruptor grava na hora. O horário certinho de cada encomenda continua combinado e registrado aqui embaixo.</p>
            </>)}
        </div>
        <form className={`${card} grid sm:grid-cols-4 gap-2 mb-4`} onSubmit={(e) => { e.preventDefault(); void insert("appointments", { customer_name: form.name, customer_whatsapp: form.whatsapp || null, scheduled_for: new Date(form.when).toISOString(), notes: form.notes || null }, "Agendado."); }}>
          <input required placeholder="Nome" className={input} value={form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input placeholder="WhatsApp" className={input} value={form.whatsapp || ""} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} />
          <input required type="datetime-local" className={input} value={form.when || ""} onChange={(e) => setForm({ ...form, when: e.target.value })} />
          <button className={btn}>Agendar</button>
        </form>
        <div className={card}>{appointments.map((a) => (
          <div key={a.id} className="flex flex-wrap justify-between gap-2 py-2 border-b last:border-0 text-sm">
            <span>{a.customer_name || "Cliente"} <span className="text-gray-400 whitespace-nowrap">{new Date(a.scheduled_for).toLocaleString("pt-BR")}</span></span>
            <span>{a.status}</span>
            <button className="text-xs underline" onClick={() => void supabase.from("appointments").update({ status: a.status === "agendado" ? "confirmado" : "entregue" }).eq("id", a.id).then(load)}>avançar</button>
          </div>))}{!appointments.length && <p className="text-sm text-gray-500">Nenhum agendamento.</p>}</div>
      </>)}

      {tab === "meta" && (
        <div className={card}><h3 className="font-bold mb-2">Meta do mês</h3>
          {goal ? (
            <div className="flex flex-wrap items-center gap-5 mb-4">
              <GoalRing pct={Math.min(100, Math.round(monthRevenue / num(goal.target_amount) * 100))} size={132} />
              <div>
                <p className="text-2xl font-extrabold"><NumberTicker value={monthRevenue} format={brl} /></p>
                <p className="text-sm text-[#7a6a63]">de {brl(num(goal.target_amount))} neste mês</p>
                <p className="text-sm font-bold mt-1">{monthRevenue >= num(goal.target_amount) ? "🎉 Meta batida — parabéns!" : `Faltam ${brl(num(goal.target_amount) - monthRevenue)}`}</p>
              </div>
            </div>
          ) : <p className="text-sm mb-3">Sem meta definida para este mês.</p>}
          <form className="grid sm:grid-cols-2 gap-2" onSubmit={async (e) => { e.preventDefault();
            const month = new Date(); month.setDate(1);
            const { error } = await supabase.from("goals").upsert({ store_id: store.id, month: month.toISOString().slice(0,10), target_amount: num(form.target) }, { onConflict: "store_id,month" });
            setMsg(error ? "Erro: " + error.message : "Meta salva."); if (!error) await load(); }}>
            <input required type="number" step="0.01" min="0.01" placeholder="Meta em R$" className={input} value={form.target || ""} onChange={(e) => setForm({ ...form, target: e.target.value })} />
            <button className={btn}>Salvar meta</button>
          </form>
          {goal && (()=>{const now=new Date();const day=now.getDate();const daysInMonth=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
            const pace=day?monthRevenue/day:0;const projection=pace*daysInMonth;const falta=Math.max(0,num(goal.target_amount)-monthRevenue);
            const perDay=daysInMonth-day>0?falta/(daysInMonth-day):falta;
            return (<div className="grid grid-cols-2 gap-3 mt-4">
              {[["Ritmo por dia",brl(pace)],["Projeção do mês",brl(projection)],["Falta pra meta",brl(falta)],["Precisa vender/dia",brl(perDay)]].map(([k,v])=>(
                <div key={k} className="pv-kpi"><p className="text-xs uppercase tracking-wide text-[#7a6a63] font-bold">{k}</p><p className="text-xl font-extrabold truncate mt-1">{v}</p></div>))}
              <p className="col-span-2 text-sm text-[#7a6a63]">{projection>=num(goal.target_amount)?"✅ Nesse ritmo, a meta fecha.":"⚠️ Nesse ritmo, a meta não fecha — bora chamar os clientes sumidos e soltar um cupom."}</p>
            </div>);})()}
          {goals.length>1 && (<div className="mt-5"><h4 className="font-bold mb-2">Meses anteriores</h4>
            {goals.slice(1,7).map(g=><div key={g.id} className="flex justify-between py-1 text-sm"><span>{new Date(g.month+"T12:00:00").toLocaleDateString("pt-BR",{month:"long",year:"numeric"})}</span><span>meta {brl(num(g.target_amount))}</span></div>)}</div>)}
        </div>
      )}

      {tab === "cuidado" && (<>
        <div className="rounded-[22px] overflow-hidden mb-4 text-white shadow-lg" style={{ background: "#111" }}>
          <div className="p-5 sm:p-7" style={{ background: "radial-gradient(520px 260px at 100% 0, rgba(249,115,22,.35), transparent 65%)" }}>
            <div className="flex flex-wrap items-center gap-4">
              <img src="/maximo-menu-logo.svg" alt="Máximo Menu" className="h-16 w-16 rounded-2xl object-cover shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-extrabold uppercase tracking-wide" style={{ color: "#fdba74" }}>Máximo Menu · cardápios digitais com a sua cara</p>
                <h3 className="text-2xl font-extrabold mt-0.5" style={{ color: "#fff" }}>Cuidado mensal — R$ 39/mês {store.care_active ? "✅ ativo" : ""}</h3>
                <p className="text-sm text-white/80 mt-1">
                  {store.care_active
                    ? "Cuidado ativo: sumidos destravados, artes do mês aqui embaixo e a loja revisada todo mês."
                    : sumidos.length > 0
                      ? `${sumidos.length} ${sumidos.length === 1 ? "cliente sumiu" : "clientes sumiram"} e ${sumidos.length === 1 ? "parou" : "pararam"} de comprar na sua loja. Com o cuidado, vocês chamam de volta todo mês — e ainda ganham tudo isso:`
                      : "O pacote que cuida da loja todo mês — pra quem vende não precisar parar pra fazer marketing, arte e revisão."}
                </p>
              </div>
              {!store.care_active && (
                <a href={`https://wa.me/5521972347730?text=${encodeURIComponent("Oi! Quero assinar o cuidado mensal do Máximo Menu (R$ 39/mês) pra minha loja.")}`}
                  target="_blank" rel="noreferrer"
                  className="shrink-0 rounded-2xl px-5 py-3.5 font-extrabold text-white active:scale-[.98] transition"
                  style={{ background: "linear-gradient(90deg,#f97316,#ea580c)", boxShadow: "0 14px 30px -12px rgba(249,115,22,.8)" }}>
                  Assinar o cuidado 🧡
                </a>
              )}
            </div>
            <ul className="grid sm:grid-cols-2 gap-x-5 gap-y-2 text-sm mt-5">
              {CUIDADO_BENEFICIOS.map((b) => (
                <li key={b} className="flex gap-2.5">
                  <span className="shrink-0 h-5 w-5 grid place-items-center rounded-full text-[11px] font-extrabold" style={{ background: "#16a34a" }}>✓</span>
                  <span className="text-white/90">{b}</span>
                </li>
              ))}
            </ul>
            {!store.care_active && <p className="text-sm font-bold mt-4" style={{ color: "#4ade80" }}>Menos de R$ 1,30 por dia pra não perder cliente que já comprou.</p>}
          </div>
        </div>
        <div className={card}>
          <h4 className="font-bold mb-1">🎨 Artes do mês</h4>
          <p className="text-sm text-[#7a6a63] mb-3">10 artes editáveis por mês, entregues aqui no painel — editar, baixar em PNG e copiar a legenda pronta pra postar.</p>
          <CareArtworks storeId={store.id} artworks={artworks} careActive={store.care_active}
            onChanged={load} onMsg={setMsg} />
        </div>
      </>)}
      {tab === "comanda" && (() => {
        // Último pedido de verdade (orders já vem do mais novo pro mais
        // velho), com os itens dele. Sem pedido ainda, prévia de exemplo
        // rotulada — nada fingindo ser pedido real.
        const ultimo = orders[0]
          ? { ...orders[0], order_items: items.filter((i) => i.order_id === orders[0].id) } as ComandaOrder
          : null;
        const exemplo: ComandaOrder = {
          id: 0, created_at: new Date().toISOString(), customer_name: "Cliente exemplo",
          customer_phone: "21999990000", order_type: "delivery", status: "new",
          total: 42.5, payment_method: "Pix", payment_status: "paid",
          address: "Rua Exemplo, 123 — Centro", delivery_fee: 5, discount_amount: 0,
          order_items: [
            { id: 1, product_name: "Bolo de pote", quantity: 2, unit_price: 15, options: "Chocolate", subtotal: 30 },
            { id: 2, product_name: "Brigadeiro gourmet", quantity: 1, unit_price: 7.5, options: null, subtotal: 7.5 },
          ],
        };
        return (
        <div className="grid lg:grid-cols-[1fr_300px] gap-4 items-start">
          <div className="grid gap-4 min-w-0">
            {/* Gatilho da impressora primeiro e grande (pedido 21/12 22:11):
                escassez honesta de lancamento, sem prometer estoque. */}
            <div className="rounded-[22px] overflow-hidden text-white shadow-lg" style={{ background: "#111" }}>
              <div className="p-5 sm:p-7" style={{ background: "radial-gradient(520px 280px at 100% 0, rgba(249,115,22,.38), transparent 65%)" }}>
                <div className="grid sm:grid-cols-2 gap-5 items-center">
                  <div className="min-w-0">
                    <span className="inline-block rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide" style={{ background: "#16a34a" }}>
                      🚀 Lançamento · primeiras lojas
                    </span>
                    <h3 className="text-2xl sm:text-3xl font-extrabold leading-tight mt-3" style={{ color: "#fff" }}>
                      Pedido impresso sozinho, <span style={{ color: "#f97316" }}>sem anotar na mão</span>
                    </h3>
                    <p className="text-sm text-white/85 mt-2">
                      A impressora térmica de balcão 58mm cospe a comanda legível pra cozinha
                      e a segunda via pra entrega — sem erro de anotação, sem pedido esquecido
                      no celular, sem gritar da cozinha pro balcão.
                    </p>
                    <ul className="mt-3 space-y-1.5 text-sm">
                      {["Comanda automática ao aceitar o pedido", "Itens, opções, endereço e PAGO/A PAGAR no papel", "Instalada e testada na loja pelo Máximo Menu"].map((b) => (
                        <li key={b} className="flex gap-2.5">
                          <span className="shrink-0 h-5 w-5 grid place-items-center rounded-full text-[11px] font-extrabold" style={{ background: "#16a34a" }}>✓</span>
                          <span className="text-white/90">{b}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="text-3xl font-extrabold mt-4">R$ 249 <span className="text-base font-bold text-white/70">ou 3x de R$ 83</span></p>
                    <p className="text-xs font-bold mt-1" style={{ color: "#fdba74" }}>
                      Lançamento, consulte a disponibilidade — quem pedir primeiro entra na frente da fila de instalação.
                    </p>
                    <a href={queroImpressoraUrl} target="_blank" rel="noreferrer"
                      className="block text-center rounded-2xl px-5 py-4 font-extrabold text-white mt-4 active:scale-[.99] transition"
                      style={{ background: "linear-gradient(90deg,#f97316,#ea580c)", boxShadow: "0 14px 30px -12px rgba(249,115,22,.8)" }}>
                      Quero a impressora — R$ 249 🖨️
                    </a>
                    <p className="text-xs text-white/60 text-center mt-2">Chama o Máximo Menu no WhatsApp, com a mensagem já pronta.</p>
                  </div>
                  <img src="/impressora-58mm.svg" alt="Impressora térmica de balcão 58mm imprimindo uma comanda"
                    className="w-full max-w-[420px] mx-auto rounded-3xl shadow-2xl" />
                </div>
              </div>
            </div>

            <div className={card}>
              <h3 className="font-bold mb-1">🖨️ Enquanto ela não chega: imprimir pelo navegador</h3>
              <p className="text-sm text-[#7a6a63]">
                No botão <b>Imprimir</b> de cada pedido, o painel abre a janela de
                impressão do navegador já no formato da bobina 58mm. É só escolher a
                impressora: de balcão ligada no computador (USB ou rede), outra
                impressora que o computador já enxerga, ou a instalada no Android.
              </p>
              <p className="text-sm text-[#7a6a63] mt-2">
                <b>iPhone:</b> ele não imprime direto numa impressora Bluetooth de
                balcão por aqui — nesse caso, imprima pelo computador/Android ou por
                uma impressora de rede.
              </p>
              <p className="text-sm text-[#7a6a63] mt-2">
                {autoPrintComanda
                  ? "✅ Impressão automática ligada: aceitou o pedido, a janela de impressão abre sozinha neste aparelho. Dá pra desligar em Configurações."
                  : "Quer que saia sozinha ao aceitar o pedido? Ligue “Imprimir sozinho ao aceitar o pedido” em Configurações."}
              </p>
              {ultimo ? (
                <button className="pv-btn w-full mt-4" onClick={() => onPrintOrder?.(ultimo)}>
                  🖨️ Imprimir último pedido (#{ultimo.id})
                </button>
              ) : (
                <p className="text-sm text-[#7a6a63] mt-4">Quando entrar o primeiro pedido, o botão de imprimir ele aparece aqui — e em cada pedido na tela Pedidos.</p>
              )}
              <div className="mt-5">
                <h4 className="font-bold mb-1">⚙️ Como a comanda sai</h4>
                {settingsErro
                  ? <p className="text-sm text-[#7a6a63]">Não consegui carregar os interruptores agora ({settingsErro}).</p>
                  : (<div className="space-y-3 mt-2">
                    <div className="flex items-center justify-between gap-3">
                      <div><p className="font-bold text-sm">Imprimir ao receber o pedido</p>
                        <p className="text-xs text-[#7a6a63]">{settings?.print_on_receive
                          ? "Ligado: pedido novo entra, a janela de impressão abre sozinha neste aparelho (painel aberto)."
                          : "Desligado: nada imprime sozinho quando o pedido entra."}</p></div>
                      <Toggle on={Boolean(settings?.print_on_receive)} label="Imprimir ao receber o pedido"
                        onClick={() => void saveSettings({ print_on_receive: !settings?.print_on_receive },
                          !settings?.print_on_receive ? "Imprimir ao receber ligado." : "Imprimir ao receber desligado.")} />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <div><p className="font-bold text-sm">Segunda via pra entrega</p>
                        <p className="text-xs text-[#7a6a63]">{settings?.print_second_copy
                          ? "Ligada: sai a via da cozinha + a 2ª via pra entrega, na mesma impressão."
                          : "Desligada: sai uma via só."}</p></div>
                      <Toggle on={Boolean(settings?.print_second_copy)} label="Imprimir segunda via"
                        onClick={() => void saveSettings({ print_second_copy: !settings?.print_second_copy },
                          !settings?.print_second_copy ? "Segunda via ligada." : "Segunda via desligada.")} />
                    </div>
                    <p className="text-xs text-[#7a6a63]">
                      Status: imprimir ao <b>aceitar</b> o pedido está <b>{(settings?.auto_print_comanda ?? autoPrintComanda) ? "ligado" : "desligado"}</b> (muda em Configurações).
                      Cada interruptor aqui grava na hora e já vale neste aparelho.
                    </p>
                  </div>)}
              </div>
            </div>
          </div>

          {/* Previa bem pequenininha, so pra conferir o formato. */}
          <div className={`${card} lg:sticky lg:top-4`}>
            <h3 className="font-bold text-sm mb-2">{ultimo ? `Prévia do último pedido (#${ultimo.id})` : "Prévia da comanda (exemplo)"}</h3>
            <div className="overflow-hidden mx-auto" style={{ width: 150, height: 250 }}>
              <div style={{ transform: "scale(.58)", transformOrigin: "top left", width: 259 }}>
                <ComandaPreview order={ultimo ?? exemplo} storeName={store.name} />
              </div>
            </div>
            <p className="text-[11px] text-[#7a6a63] text-center mt-2">É assim que sai no papel 58mm: itens, opções, total, entrega e se já está pago.</p>
          </div>
        </div>
        );
      })()}

      {tab === "funcionarios" && <Funcionarios store={store} card={card} btn={btn} input={input} />}

      <CarePopup open={carePopup} sumidos={sumidos.length}
        onClose={() => setCarePopup(false)}
        onAssinar={() => { setCarePopup(false); setTab("cuidado"); }} />
      <ConfirmDialog open={Boolean(confirmar)} title={confirmar?.title ?? ""}
        description={confirmar?.description ?? ""} confirmLabel={confirmar?.confirmLabel ?? "Excluir"}
        onCancel={() => setConfirmar(null)}
        onConfirm={() => { const a = confirmar?.action; setConfirmar(null); a?.(); }} />
      <SlideSheet open={Boolean(pedidoDetalhe)}
        title={pedidoDetalhe ? `Pedido #${pedidoDetalhe.id}` : "Pedido"}
        onClose={() => setPedidoDetalhe(null)}>
        {pedidoDetalhe && (() => {
          const o = pedidoDetalhe;
          const itens = items.filter((i) => i.order_id === o.id);
          return (
            <div className="grid gap-4 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="pv-pill bg-[var(--loja-soft)] border border-[var(--loja-border)] text-[#7a6a63]">{ETAPA_PEDIDO[o.status] ?? o.status}</span>
                <span className="pv-pill bg-[var(--loja-soft)] border border-[var(--loja-border)] text-[#7a6a63]">{o.order_type === "delivery" ? "🛵 Entrega" : "🏪 Retirada"}</span>
                <span className={`pv-pill border ${o.payment_status === "paid" ? "bg-green-50 border-green-200 text-green-700" : "bg-[var(--loja-soft)] border-[var(--loja-border)] text-[#7a6a63]"}`}>
                  {o.payment_status === "paid" ? "✅ Pago" : "A pagar"}
                </span>
              </div>
              <div>
                <p className="font-extrabold text-base">{o.customer_name}</p>
                {o.customer_phone && <p className="text-[#7a6a63]">{o.customer_phone}</p>}
                <p className="text-[#7a6a63]">{new Date(o.created_at).toLocaleString("pt-BR")}</p>
                {o.scheduled_for && <p className="font-bold mt-1">🗓️ Agendado pra {new Date(o.scheduled_for).toLocaleString("pt-BR")}</p>}
                {o.order_type === "delivery" && o.address && <p className="mt-1">📍 {o.address}</p>}
              </div>
              <div className="rounded-2xl border border-[var(--loja-border)] p-3">
                <p className="font-extrabold mb-2">Itens</p>
                {itens.length ? itens.map((i) => (
                  <div key={i.id} className="flex justify-between gap-2 py-1">
                    <span className="min-w-0"><b>{num(i.quantity ?? 1)}×</b> {i.product_name}
                      {i.options && <span className="block text-xs text-[#7a6a63]">+ {i.options}</span>}</span>
                    <span className="whitespace-nowrap">{brl(num(i.subtotal ?? num(i.quantity ?? 1) * num(i.unit_price ?? i.price)))}</span>
                  </div>
                )) : <p className="text-[#7a6a63]">Sem itens registrados neste pedido.</p>}
                {num(o.discount_amount) > 0 && <div className="flex justify-between py-1 text-green-700"><span>Desconto</span><span>−{brl(num(o.discount_amount))}</span></div>}
                {num(o.delivery_fee) > 0 && <div className="flex justify-between py-1"><span>Taxa de entrega</span><span>{brl(num(o.delivery_fee))}</span></div>}
                <div className="flex justify-between pt-2 mt-1 border-t border-[var(--loja-border)] text-base">
                  <b>Total</b><b>{brl(num(o.total))}</b>
                </div>
                <p className="text-xs text-[#7a6a63] mt-1">Pagamento: {o.payment_method || "não informado"}</p>
              </div>
              <div className="grid gap-2">
                <button className="pv-btn w-full" onClick={() => onPrintOrder?.({ ...o, order_items: itens } as ComandaOrder)}>
                  🖨️ Imprimir comanda deste pedido
                </button>
                <button className="pv-ghost w-full" onClick={() => { setPedidoDetalhe(null); onSeeOrders?.(); }}>
                  Abrir na tela Pedidos
                </button>
              </div>
            </div>
          );
        })()}
      </SlideSheet>
    </div>
  );
}
// Funcionários de verdade: dona convida por e-mail, link de uso único (7 dias)
// pra mandar no WhatsApp; balcão entra só nesta loja; dona remove o acesso.
function Funcionarios({ store, card, btn, input }: { store: StoreInfo; card: string; btn: string; input: string }) {
  const [members, setMembers] = useState<Row[]>([]);
  const [invites, setInvites] = useState<Row[]>([]);
  const [name, setName] = useState(""); const [email, setEmail] = useState("");
  const [link, setLink] = useState(""); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const [remover, setRemover] = useState<{ userId: string; label: string } | null>(null);

  const load = useCallback(async () => {
    const [m, i] = await Promise.all([
      supabase.from("store_members").select("user_id,role,email,display_name,created_at").eq("store_id", store.id).order("created_at"),
      supabase.from("store_invites").select("id,email,display_name,expires_at,accepted_at,revoked_at,created_at").eq("store_id", store.id).order("created_at", { ascending: false }).limit(20),
    ]);
    setMembers(m.data ?? []); setInvites(i.data ?? []);
    if (m.error || i.error) setMsg("Erro ao carregar equipe: " + (m.error ?? i.error)?.message);
  }, [store.id]);
  useEffect(() => { void load(); }, [load]);

  async function invite() {
    setBusy(true); setMsg(""); setLink("");
    const { data, error } = await supabase.rpc("create_store_invite",
      { p_store_id: store.id, p_email: email.trim(), p_name: name.trim() || null });
    setBusy(false);
    if (error) {
      setMsg(error.message.includes("ja_e_membro") ? "Esse e-mail já tem acesso à loja."
        : error.message.includes("email_invalido") ? "Confira o e-mail, parece inválido."
        : error.message.includes("sem_permissao") ? "Só quem é responsável pela loja pode convidar."
        : "Erro: " + error.message);
      return;
    }
    const row = Array.isArray(data) ? data[0] : data;
    setLink(window.location.origin + "/convite?token=" + row.token);
    setMsg("Convite criado! Manda o link pra pessoa no WhatsApp — vale 7 dias e só funciona uma vez, com esse e-mail.");
    setName(""); setEmail(""); await load();
  }

  async function revoke(id: string) {
    const { error } = await supabase.from("store_invites").update({ revoked_at: new Date().toISOString() }).eq("id", id).eq("store_id", store.id);
    setMsg(error ? "Erro: " + error.message : "Convite cancelado."); if (!error) await load();
  }
  async function removeMember(userId: string) {
    const { error } = await supabase.from("store_members").delete().eq("store_id", store.id).eq("user_id", userId).eq("role", "funcionaria");
    setMsg(error ? "Erro: " + error.message : "Acesso removido."); if (!error) await load();
  }

  const pending = invites.filter((i) => !i.accepted_at && !i.revoked_at && new Date(i.expires_at) > new Date());
  const waText = encodeURIComponent("Oi! Te convidei pra equipe da " + store.name + " no painel. Cria teu login por esse link (vale 7 dias): " + link);

  return (<>
    {msg && <div className="mb-4 rounded-xl bg-[var(--loja-soft)] text-gray-800 px-4 py-3 text-sm">{msg}</div>}
    <div className={card}><h3 className="font-bold mb-2">Quem tem acesso</h3>
      <p className="text-sm text-[#7a6a63] mb-3">Quem tá no balcão vê pedidos, produtos e comanda — não mexe em preço, pagamento nem plano. Finanças e relatório ficam só com quem é responsável pela loja.</p>
      {members.map((m) => (
        <div key={m.user_id} className="flex flex-wrap items-center gap-2 py-2 border-t border-[var(--loja-border)]">
          <div className="min-w-0 flex-1">
            <p className="font-bold text-sm truncate">{m.display_name || m.email || (m.role === "funcionaria" ? "Funcionário(a)" : "Responsável pela loja")}</p>
            <p className="text-xs text-[#7a6a63] truncate">{m.email ?? ""}</p>
          </div>
          <span className="text-xs font-extrabold rounded-full px-3 py-1 bg-[var(--loja-soft)]">{m.role === "funcionaria" ? "Balcão" : "Responsável"}</span>
          {m.role === "funcionaria" && (
            <button onClick={() => setRemover({ userId: m.user_id, label: m.display_name || m.email || "essa pessoa" })}
              className="text-xs font-extrabold rounded-full px-3 py-1 border border-red-200 text-red-600">Remover acesso</button>
          )}
        </div>
      ))}
    </div>
    <div className={card}><h3 className="font-bold mb-1">Convidar funcionário</h3>
      <p className="text-sm text-[#7a6a63] mb-3">A pessoa cria o próprio login pelo link — ninguém compartilha senha. O link vale 7 dias, só funciona uma vez e só com o e-mail convidado.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <input className={input} placeholder="Nome da pessoa" value={name} onChange={(e) => setName(e.target.value)} />
        <input className={input} placeholder="E-mail da pessoa" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      </div>
      <button disabled={busy || !email.includes("@")} onClick={invite} className={btn + " w-full mt-3 disabled:opacity-50"}>Gerar link de convite</button>
      {link && (<div className="mt-4 rounded-xl border border-dashed border-[var(--loja-border)] p-4">
        <p className="text-xs break-all">{link}</p>
        <div className="flex flex-wrap gap-2 mt-3">
          <CopyButton text={link} label="Copiar link" className="!px-4 !py-2.5"
            onCopied={() => toast.success("Link de convite copiado.")} onError={() => toast.error("O navegador não deixou copiar o link.")} />
          <a className={btn} href={"https://wa.me/?text=" + waText} target="_blank" rel="noreferrer">Mandar no WhatsApp</a>
        </div>
      </div>)}
      {pending.length > 0 && (<div className="mt-4">
        <p className="text-sm font-bold mb-2">Convites aguardando aceite</p>
        {pending.map((i) => (
          <div key={i.id} className="flex flex-wrap items-center gap-2 py-2 border-t border-[var(--loja-border)]">
            <p className="text-sm flex-1 min-w-0 truncate">{i.display_name ? i.display_name + " · " : ""}{i.email}
              <span className="text-xs text-[#7a6a63]"> · vence {new Date(i.expires_at).toLocaleDateString("pt-BR")}</span></p>
            <button onClick={() => revoke(i.id)} className="text-xs font-extrabold rounded-full px-3 py-1 border border-red-200 text-red-600">Cancelar convite</button>
          </div>
        ))}
      </div>)}
    </div>
    <ConfirmDialog open={Boolean(remover)} title="Remover acesso?"
      description={remover ? `${remover.label} perde o painel na hora. Dá pra convidar de novo depois.` : ""}
      confirmLabel="Remover"
      onCancel={() => setRemover(null)}
      onConfirm={() => { const r = remover; setRemover(null); if (r) void removeMember(r.userId); }} />
  </>);
}
