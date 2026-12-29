import { useEffect, useRef, useState } from "react";
import type { StoreInfo } from "./Intermediario";
import { supabase } from "./lib/supabase";

// Aba "Máximo Menu" (28/12/2026): vitrine de módulos dentro do painel.
// Modelo: vende uma vez, sem mensalidade obrigatória; o painel é o upsell.
// Básico aluga módulos por mês; Intermediário já inclui; Premium inclui/sobe.
// Fase A no real (29/12/2026 18:07, decisão do Guilherme após aviso de que
// ainda não cobra): checkout com catálogo no servidor + pedido pendente
// gravado, sem pagamento ainda (Pix = Fase B). WhatsApp segue como reserva.
// Chatbot e agendamento NÃO entram (decisão do Guilherme).
//
// Estado real de cada módulo no sistema hoje (relatório interno):
// - relatorio, sumidos, cupom, fidelidade: existem no painel Intermediário.
// - tematica, artes: existem via cuidado (loja sazonal / artes do mês).
// - carrinho, avaliacao, taxa-distancia: ainda NÃO funcionais de ponta a
//   ponta — na tela entram só como ativação via WhatsApp, sem promessa de
//   funcionamento imediato.
// Controle manual central de pop-ups (compor/mirar/agendar/medir): apenas
// desenhado/documentado nesta etapa, sem backend novo de campanha.

const WHATS = "5521972347730";
const wa = (msg: string) => `https://wa.me/${WHATS}?text=${encodeURIComponent(msg)}`;

type Modulo = { id: string; icon: string; nome: string; beneficio: string; preco: number; emBreve?: boolean };
// Copy (correção do Guilherme, 28/12/2026): benefício na frente, linguagem
// de venda — vender mais, crescer, modelos prontos; sempre estilo/design.
// Plural/neutro, sem promessa de resultado garantido.
export const MODULOS: Modulo[] = [
  { id: "relatorio", icon: "📈", nome: "Relatório de vendas detalhado", beneficio: "Quem não mede, chuta — e chute custa caro. Veja o que mais vende, os dias fortes e o ticket médio pra colocar dinheiro só onde volta.", preco: 10 },
  { id: "sumidos", icon: "👥", nome: "Clientes sumidos", beneficio: "Cliente que sumiu já está comprando de outro. Veja quem parou, chame de volta com mensagem pronta e recupere venda sem gastar com anúncio.", preco: 15 },
  { id: "tematica", icon: "🎉", nome: "Loja temática sazonal", beneficio: "Data forte não espera: quem aparece primeiro vende. Modelos prontos com estilo e design de Páscoa, Dia das Mães e Natal pra loja entrar na época vendendo, não correndo atrás.", preco: 20 },
  { id: "artes", icon: "🎨", nome: "Artes do mês", beneficio: "Loja que some do feed some da cabeça do cliente. Modelos prontos e editáveis com o design da loja, todo mês, pra postar e chamar pedido sem travar na criação.", preco: 20 },
  { id: "cupom", icon: "🎟️", nome: "Cupom e campanha", beneficio: "Dia fraco parado é dinheiro parado. Cupons e campanhas prontas pra puxar pedido justamente quando a loja mais precisa.", preco: 10 },
  { id: "fidelidade", icon: "⭐", nome: "Fidelidade", beneficio: "Vender uma vez é pouco: o lucro está em quem volta. Pontos que fazem o cliente escolher a sua loja de novo, em vez da concorrência.", preco: 15 },
  { id: "carrinho", emBreve: true, icon: "🛒", nome: "Recuperação de carrinho", beneficio: "Pedido montado e abandonado é venda escapando na porta. Lembrete automático pra trazer a pessoa de volta e fechar a compra.", preco: 15 },
  { id: "avaliacao", emBreve: true, icon: "💬", nome: "Avaliação pós-pedido", beneficio: "Cliente novo compra de quem outros já aprovaram. Avaliação pedida na hora certa vira prova social que ajuda a fechar a próxima venda.", preco: 10 },
  { id: "taxa-distancia", emBreve: true, icon: "🛵", nome: "Taxa por distância", beneficio: "Entrega cobrada errada come o lucro sem fazer barulho. Taxa pela distância, justa pro cliente e sem prejuízo pra loja.", preco: 10 },
];


const MM_CSS = `
.mm-ativar{position:relative;overflow:hidden;background:linear-gradient(135deg,#ffa200,#ff6a00 55%,#ff3d00)!important;color:#fff!important;box-shadow:0 8px 22px -6px rgba(255,90,0,.75),0 0 0 1px rgba(255,150,0,.55) inset,0 2px 0 rgba(255,255,255,.35) inset;transition:transform .18s ease,box-shadow .18s ease,filter .18s ease;animation:mm-pulso 2.2s ease-in-out infinite}
.mm-ativar:hover{transform:translateY(-2px) scale(1.05);filter:brightness(1.08);box-shadow:0 14px 30px -8px rgba(255,90,0,.9),0 0 22px rgba(255,120,0,.55)}
.mm-ativar:active{transform:scale(.97)}
.mm-ativar::after{content:"";position:absolute;top:0;left:-80%;width:55%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.55),transparent);transform:skewX(-20deg);animation:mm-brilho 2.8s ease-in-out infinite;pointer-events:none}
@keyframes mm-pulso{0%,100%{box-shadow:0 8px 22px -6px rgba(255,90,0,.75),0 0 0 0 rgba(255,106,0,.45)}50%{box-shadow:0 10px 26px -6px rgba(255,90,0,.9),0 0 0 7px rgba(255,106,0,0)}}
@keyframes mm-brilho{0%,55%{left:-80%}85%,100%{left:130%}}
.mm-card{animation:mm-entra .55s cubic-bezier(.22,1,.36,1) both;transition:transform .22s ease,box-shadow .22s ease,border-color .22s ease}
.mm-card:hover{transform:translateY(-5px);border-color:#ff6a00!important;box-shadow:0 18px 36px -14px rgba(255,90,0,.45)}
.mm-card:hover .mm-icone{transform:scale(1.12) rotate(-4deg)}
.mm-icone{transition:transform .22s ease}
@keyframes mm-entra{from{opacity:0;transform:translateY(18px) scale(.98)}to{opacity:1;transform:none}}
.mm-novo{background:linear-gradient(135deg,#ffa200,#ff3d00)!important;box-shadow:0 6px 16px -4px rgba(255,80,0,.8);animation:mm-novo 2s ease-in-out infinite}
@keyframes mm-novo{0%,100%{transform:rotate(2deg) scale(1)}50%{transform:rotate(-2deg) scale(1.09)}}
.mm-topo{animation:mm-entra .5s cubic-bezier(.22,1,.36,1) both}
.mm-leve{position:relative;animation:mm-leve-pulso 2s ease-in-out infinite}
@keyframes mm-leve-pulso{0%,100%{box-shadow:0 0 0 0 rgba(255,106,0,.55),0 12px 30px -10px rgba(255,90,0,.8)}50%{box-shadow:0 0 0 8px rgba(255,106,0,0),0 16px 36px -10px rgba(255,90,0,.95)}}
@media (prefers-reduced-motion: reduce){.mm-ativar,.mm-ativar::after,.mm-card,.mm-novo,.mm-topo,.mm-leve{animation:none!important;transition:none!important}.mm-card:hover,.mm-ativar:hover{transform:none}}
`;


// Checkout próprio Máximo Menu — Fase A (29/12/2026; no real desde 18:07
// por decisão do Guilherme): catálogo de preços NO SERVIDOR + pedido de
// ativação PENDENTE gravado com idempotência. A tela manda só as chaves dos
// itens; o preço exibido e o total gravado vêm da cotação do servidor
// (quote_activation / create_activation_order). Sem Pix ainda (Fase B) e
// sem fingir pagamento: pedido pendente não acende função e nada é cobrado.
// WhatsApp continua como reserva em toda tela do checkout.
// Upsell inteligente por sentido (mapa do Guilherme, 28/12/2026):
// relatório↔sumidos, fidelidade/cupom/artes→temática, avaliação↔carrinho.
// Carrinho/avaliação/taxa-distância estão FORA do checkout (em breve,
// ativação manual) — por isso nenhum upsell aponta pra eles aqui.
const UPSELL: Record<string, string> = { relatorio: "sumidos", sumidos: "relatorio", tematica: "artes", artes: "tematica", cupom: "tematica", fidelidade: "tematica", cuidado: "sumidos", "plano-intermediario": "cuidado" };
const UPSELL_MOTIVO: Record<string, string> = {
  relatorio: "Viu no relatório quem parou de comprar? Chama de volta na hora, sem gastar com anúncio.",
  sumidos: "Recuperou o cliente? O relatório mostra quem voltou e quanto isso virou em venda.",
  tematica: "Loja temática sem arte pra divulgar é festa sem convite: posta a época e chama pedido.",
  artes: "Arte boa com a loja no clima da época vende o dobro: entra na data vendendo, não correndo atrás.",
  cupom: "Cupom puxa o pedido, a temática dá o motivo da época: juntos lotam o dia fraco.",
  fidelidade: "Cliente fiel adora novidade: a temática renova a loja a cada época e faz voltar de novo.",
  cuidado: "Loja cuidada e no ar, com cliente sumido sendo chamado de volta: venda sem travar.",
  "plano-intermediario": "Plano completo com a loja sempre no ar e cuidada todo mês: crescer sem se preocupar com parte técnica.",
};
type ItemCheckout = { id: string; nome: string; beneficio: string; preco: number; icon: string; periodo?: string; detalhePreco?: string };
type ItemServidor = { key: string; kind: string; name: string; price_cents: number; period: string };
type PedidoServidor = { order_id: string; store_id: string; status: string; total_cents: number; price_corrected: boolean; created: boolean; items: ItemServidor[] };
const brlCents = (cents: number) => `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;

function Checkout({ item, storeId, storeName, onClose, onPedido }: { item: ItemCheckout; storeId: string; storeName?: string; onClose: () => void; onPedido: (pedido: PedidoServidor) => void }) {
  const [comUpsell, setComUpsell] = useState(false);
  const [precos, setPrecos] = useState<Record<string, ItemServidor> | null>(null);
  const [erroCotacao, setErroCotacao] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [pedido, setPedido] = useState<PedidoServidor | null>(null);
  const chavesRef = useRef<Record<string, string>>({});
  const upsell = MODULOS.find((m) => m.id === UPSELL[item.id]) ?? (UPSELL[item.id] === "cuidado" ? { id: "cuidado", icon: "🦊", nome: "Cuidado mensal", beneficio: "Loja sempre no ar: backup, atualização, suporte e ajustes todo mês.", preco: 30 } : undefined);
  const selecionados = [item.id, ...(comUpsell && upsell ? [upsell.id] : [])];
  // Total só existe com preço do servidor; sem cotação, nada de confirmar.
  const totalCents = precos ? selecionados.reduce((soma, k) => soma + (precos[k]?.price_cents ?? 0), 0) : null;

  useEffect(() => {
    let vivo = true;
    const chaves = [item.id, ...(upsell ? [upsell.id] : [])];
    supabase.rpc("quote_activation", { p_item_keys: chaves }).then(({ data, error }) => {
      if (!vivo) return;
      if (error || !data) {
        setErroCotacao("Não consegui buscar o preço no servidor agora. Nada foi cobrado — chama no WhatsApp que a gente ativa por lá.");
        return;
      }
      const mapa: Record<string, ItemServidor> = {};
      for (const i of (data as { items: ItemServidor[] }).items) mapa[i.key] = i;
      setPrecos(mapa);
    });
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const confirmar = async () => {
    if (enviando || totalCents === null) return;
    setEnviando(true);
    setErro("");
    // Mesma seleção = mesma chave (clique duplo/retry não duplica no servidor).
    const assinatura = [...selecionados].sort().join(",");
    if (!chavesRef.current[assinatura]) {
      chavesRef.current[assinatura] = typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `mm-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    }
    const { data, error } = await supabase.rpc("create_activation_order", {
      p_store_id: storeId,
      p_item_keys: selecionados,
      p_idempotency_key: chavesRef.current[assinatura],
      p_client_total_cents: totalCents,
    });
    setEnviando(false);
    if (error || !data) {
      setErro(error?.message ? `O servidor recusou: ${error.message}` : "Não consegui gravar o pedido agora. Nada foi cobrado — tenta de novo ou chama no WhatsApp.");
      return;
    }
    const gravado = data as PedidoServidor;
    setPedido(gravado);
    onPedido(gravado);
  };

  return (
    <div className="fixed inset-0 z-[96] grid place-items-center p-3 overflow-y-auto" role="dialog" aria-modal="true" aria-label={`Checkout ${item.nome}`}>
      <button aria-label="Fechar" className="fixed inset-0 bg-black/75 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-[26px] overflow-hidden shadow-2xl my-auto text-white" style={{ background: "#111" }}>
        <div className="p-5 sm:p-7" style={{ background: "radial-gradient(420px 220px at 100% 0, rgba(255,106,0,.4), transparent 65%)" }}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img src="/maximo-menu-logo.svg" alt="Máximo Menu" className="h-12 w-12 rounded-2xl object-cover shrink-0" />
              <div className="min-w-0">
                <p className="font-extrabold leading-tight">Máximo Menu</p>
                <p className="text-xs" style={{ color: "#fdba74" }}>ativação em menos de 1 minuto</p>
              </div>
            </div>
            <button onClick={onClose} aria-label="Fechar" className="shrink-0 h-9 w-9 grid place-items-center rounded-full bg-white/10 font-extrabold">✕</button>
          </div>
          {pedido ? (
            <div className="text-center py-8">
              <p className="text-6xl">🧾</p>
              <h3 className="text-2xl font-extrabold mt-3">Pedido registrado — pendente</h3>
              <p className="text-sm text-white/80 mt-2">
                {pedido.items.map((i) => i.name).join(" + ")} · <strong>{brlCents(pedido.total_cents)}</strong>
                {storeName ? ` pra ${storeName}` : ""}. Pedido nº {pedido.order_id.slice(0, 8)}.
              </p>
              <p className="text-sm text-white/70 mt-2">
                Nada foi cobrado ainda e a função ainda não acendeu: o pedido ficou registrado e a ativação só vale depois da confirmação do pagamento. Chama no WhatsApp pra concluir rapidinho 👇
              </p>
              <div className="mt-6 flex flex-col sm:flex-row gap-2 justify-center">
                <a href={wa(`Oi! Registrei o pedido nº ${pedido.order_id.slice(0, 8)} (${pedido.items.map((i) => i.name).join(" + ")} — ${brlCents(pedido.total_cents)}) na minha loja${storeName ? ` ${storeName}` : ""} pelo Máximo Menu. Quero concluir a ativação.`)} target="_blank" rel="noreferrer" className="mm-ativar rounded-2xl px-8 py-3.5 font-extrabold text-white">Concluir no WhatsApp 👉</a>
                <button onClick={() => { onClose(); setTimeout(() => document.getElementById("ativacoes")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80); }} className="rounded-2xl px-8 py-3.5 font-extrabold bg-white/10 text-white">Ver meus pedidos</button>
              </div>
            </div>
          ) : (
            <>
              <p className="mt-5 text-4xl">{item.icon}</p>
              <h3 className="text-2xl sm:text-3xl font-extrabold leading-tight mt-1">{item.nome}</h3>
              <p className="mt-2 text-sm text-white/85">{item.beneficio}</p>
              {upsell && (
                <button onClick={() => setComUpsell(!comUpsell)} aria-pressed={comUpsell} className="mm-leve mt-6 w-full text-left rounded-3xl border-[3px] p-4 sm:p-5 flex gap-3 items-start" style={{ borderColor: "#ff6a00", background: comUpsell ? "linear-gradient(135deg,rgba(255,106,0,.35),rgba(255,61,0,.18))" : "linear-gradient(135deg,rgba(255,106,0,.22),rgba(255,255,255,.05))" }}>
                  <span className="mm-novo absolute -top-3.5 left-4 rounded-full px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wide text-white">💥 Combina perfeito — leva junto</span>
                  <span className="text-4xl shrink-0 mt-1">{upsell.icon}</span>
                  <span className="min-w-0 flex-1 mt-1">
                    <span className="font-extrabold block text-lg leading-tight">{upsell.nome}</span>
                    <span className="text-sm text-white/90 block mt-1 font-semibold">{UPSELL_MOTIVO[item.id] ?? upsell.beneficio}</span>
                    <span className="block mt-2 font-extrabold text-2xl" style={{ color: "#fdba74" }}>
                      {precos?.[upsell.id] ? `+${brlCents(precos[upsell.id].price_cents)}` : "…"}
                      <span className="text-sm text-white/70">/mês</span>
                    </span>
                  </span>
                  <span className="shrink-0 h-10 w-10 grid place-items-center rounded-xl text-xl font-extrabold mt-1" style={{ background: comUpsell ? "#22c55e" : "#ff6a00", color: "#fff", boxShadow: "0 8px 20px -6px rgba(255,90,0,.9)" }}>{comUpsell ? "✓" : "+"}</span>
                </button>
              )}
              <div className="mt-5 rounded-2xl bg-white text-[#3f3530] p-4">
                <p className="text-xs font-extrabold uppercase tracking-wide text-center" style={{ color: "#ff6a00" }}>Resumo — preço confirmado no servidor</p>
                {erroCotacao ? (
                  <p className="text-sm font-bold text-center mt-3">{erroCotacao}</p>
                ) : !precos ? (
                  <p className="text-sm font-bold text-center py-4">Buscando o preço no servidor…</p>
                ) : (
                  <>
                    <div className="mt-3 space-y-1.5">
                      {selecionados.map((k) => (
                        <p key={k} className="text-sm flex justify-between gap-3 min-w-0">
                          <span className="font-bold truncate">{precos[k]?.name}</span>
                          <span className="font-extrabold whitespace-nowrap">{brlCents(precos[k]?.price_cents ?? 0)}<span className="text-xs text-[#7a6a63]">{precos[k]?.period === "mensal" ? "/mês" : " único"}</span></span>
                        </p>
                      ))}
                    </div>
                    <p className="text-3xl font-extrabold text-center mt-3">{brlCents(totalCents ?? 0)}</p>
                    {item.detalhePreco && <p className="text-xs font-bold text-[#7a6a63] mt-1 text-center">{item.detalhePreco}</p>}
                    <p className="text-[11px] text-[#7a6a63] mt-2 text-center">Confirmar grava o pedido pendente no servidor, sem cobrar nada agora. A ativação só vale depois da confirmação do pagamento.</p>
                  </>
                )}
              </div>
              {erro && <p className="mt-3 rounded-2xl bg-red-500/15 border border-red-400/40 text-red-100 text-sm font-bold p-3">{erro}</p>}
              <p className="text-center text-xs text-white/60 mt-3">🔒 Sem mensalidade obrigatória · cancela quando quiser</p>
              <button onClick={confirmar} disabled={enviando || totalCents === null} className="mm-ativar mt-4 w-full rounded-2xl py-3.5 font-extrabold text-white disabled:opacity-50">
                {enviando ? "Gravando pedido…" : totalCents === null ? "Aguardando preço do servidor…" : `Confirmar pedido — ${brlCents(totalCents)}`}
              </button>
              <a href={wa(`Oi! Quero ativar ${item.nome} na minha loja${storeName ? ` ${storeName}` : ""} pelo Máximo Menu.`)} target="_blank" rel="noreferrer" className="mt-2 block text-center w-full py-2 text-sm text-white/70 font-bold">
                Prefiro falar no WhatsApp
              </a>
              <button onClick={onClose} className="w-full py-1 text-sm text-white/50 font-bold">Agora não</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}


// Pedidos de ativação gravados no servidor (Fase A): a loja dona
// vê os próprios pedidos pendentes via RLS. Nada aqui é "recebido" —
// pagamento confirmado só na Fase B em diante.
type PedidoLista = { id: string; status: string; total_cents: number; created_at: string; items: { name: string; price_cents: number; period: string }[] };

function PedidosServidor({ storeId, recarregar }: { storeId: string; recarregar: number }) {
  const [pedidos, setPedidos] = useState<PedidoLista[] | null>(null);
  const [erro, setErro] = useState("");
  useEffect(() => {
    let vivo = true;
    supabase
      .from("activation_orders")
      .select("id,status,total_cents,created_at,items:activation_order_items(name,price_cents,period)")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false })
      .limit(20)
      .then(({ data, error }) => {
        if (!vivo) return;
        if (error) { setErro("Pedidos do servidor ainda não disponíveis neste ambiente."); setPedidos([]); return; }
        setPedidos((data ?? []) as PedidoLista[]);
      });
    return () => { vivo = false; };
  }, [storeId, recarregar]);
  const pendentes = (pedidos ?? []).filter((p) => p.status === "pendente");
  const totalPendente = pendentes.reduce((soma, p) => soma + p.total_cents, 0);
  const stats = [
    { rotulo: "Pedidos pendentes", valor: pedidos === null ? "…" : String(pendentes.length), icon: "🧾" },
    { rotulo: "Total pendente", valor: pedidos === null ? "…" : brlCents(totalPendente), icon: "⏳" },
    { rotulo: "Cobrado até agora", valor: "R$ 0,00", icon: "🔒" },
  ];
  return (
    <section id="ativacoes" className="rounded-3xl p-5 sm:p-7 mt-4 text-white min-w-0" style={{ background: "#111" }}>
      <div className="flex items-center gap-3 min-w-0">
        <img src="/maximo-menu-logo.svg" alt="Máximo Menu" className="h-12 w-12 rounded-2xl object-cover shrink-0" />
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-wide" style={{ color: "#fdba74" }}>Pedidos gravados no servidor</p>
          <h3 className="text-xl sm:text-2xl font-extrabold leading-tight">Meus pedidos de ativação</h3>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3 mt-5">
        {stats.map((st) => (
          <div key={st.rotulo} className="rounded-2xl bg-white/[.06] border border-white/10 p-3 sm:p-4 min-w-0">
            <p className="text-lg sm:text-xl">{st.icon}</p>
            <p className="font-extrabold text-[15px] sm:text-2xl leading-tight break-words" style={{ color: "#fdba74" }}>{st.valor}</p>
            <p className="text-[11px] sm:text-xs text-white/70 font-bold">{st.rotulo}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 space-y-2">
        {pedidos === null ? (
          <p className="text-sm text-white/70 font-bold text-center py-3">Buscando pedidos no servidor…</p>
        ) : erro ? (
          <p className="text-sm text-white/70 font-bold text-center py-3">{erro}</p>
        ) : pedidos.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/25 p-5 text-center">
            <p className="font-extrabold">Nenhum pedido ainda</p>
            <p className="text-sm text-white/70 mt-1">Ativa um módulo aí em cima e confirma — o pedido pendente aparece aqui, gravado no servidor.</p>
          </div>
        ) : pedidos.map((p) => {
          const d = new Date(p.created_at);
          const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
          const dia = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
          return (
            <div key={p.id} className="rounded-2xl bg-white/[.06] border border-white/10 p-4 flex items-center gap-3 min-w-0">
              <span className="shrink-0 h-3 w-3 rounded-full" style={{ background: p.status === "pendente" ? "#ffa200" : "#22c55e", boxShadow: "0 0 12px rgba(255,162,0,.8)" }} />
              <p className="text-sm min-w-0 flex-1">
                <span className="text-white/60 font-bold">{dia} · {hora}</span>{" — "}
                <strong style={{ color: "#fdba74" }}>{p.items.map((i) => i.name).join(" + ")}</strong>
                <span className="block text-xs text-white/60">pedido nº {p.id.slice(0, 8)} · {p.status} · nada cobrado</span>
              </p>
              <p className="shrink-0 font-extrabold whitespace-nowrap" style={{ color: "#fdba74" }}>{brlCents(p.total_cents)}</p>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-white/55 mt-4">Preço vem do catálogo no servidor — a tela não manda valor. A função só acende depois do pagamento confirmado (próxima fase).</p>
    </section>
  );
}


// Subir de plano (28/12/2026, pedido do Guilherme): duas opções com copy
// forte de benefício, igual à página de vendas, caindo no mesmo checkout.
// Preços da página de vendas: Intermediário R$ 597 (6x R$ 99,50),
// Premium R$ 1.149,50 (5x R$ 229,90). Pedido pendente no servidor (Fase A).
const PLANOS: (ItemCheckout & { selo?: string; beneficios: string[]; destaque?: boolean })[] = [
  {
    id: "plano-intermediario", icon: "🚀", nome: "Plano Intermediário", preco: 597, periodo: " à vista no Pix",
    detalhePreco: "ou 6x de R$ 99,50 no cartão · sem mensalidade obrigatória",
    selo: "⭐ Recomendado", destaque: true,
    beneficio: "Para de alugar peça por peça: TODOS os módulos inclusos de uma vez, pra loja vender mais todo dia sem ficar contando trocado.",
    beneficios: ["Todos os 9 módulos inclusos — nada de alugar um por um", "Clientes sumidos + cupom + fidelidade trabalhando juntos", "Relatório pra saber onde o dinheiro volta", "Loja temática e artes do mês pra nunca sumir do feed", "Suporte por 90 dias pra crescer sem travar"],
  },
  {
    id: "plano-premium", icon: "👑", nome: "Plano Premium", preco: 1149.50, periodo: " à vista no Pix",
    detalhePreco: "ou 5x de R$ 229,90 no cartão · cuidado incluso",
    selo: "👑 O mais completo",
    beneficio: "O topo: tudo do Intermediário + identidade completa da loja e acompanhamento prioritário. Loja com cara de marca grande, vendendo como marca grande.",
    beneficios: ["Tudo do Intermediário, sem limite de módulo", "Identidade/design completo da loja — cara de marca grande", "Cuidado mensal incluso, sem pagar separado", "Suporte prioritário: furou a fila, resolve primeiro", "Pra quem quer dominar a região, não só vender"],
  },
];

function PlanosModal({ onClose, onEscolher }: { onClose: () => void; onEscolher: (plano: ItemCheckout) => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[96] grid place-items-center p-3 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Subir de plano">
      <button aria-label="Fechar" className="fixed inset-0 bg-black/75 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative w-full max-w-3xl rounded-[26px] overflow-hidden shadow-2xl my-auto text-white" style={{ background: "#111" }}>
        <div className="p-5 sm:p-7" style={{ background: "radial-gradient(520px 260px at 100% 0, rgba(255,106,0,.4), transparent 65%)" }}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img src="/maximo-menu-logo.svg" alt="Máximo Menu" className="h-12 w-12 rounded-2xl object-cover shrink-0" />
              <div className="min-w-0">
                <p className="font-extrabold leading-tight text-lg">Subir de plano 🚀</p>
                <p className="text-xs" style={{ color: "#fdba74" }}>quem aluga 4 ou 5 módulos já paga quase o plano — e continua sem o resto</p>
              </div>
            </div>
            <button onClick={onClose} aria-label="Fechar" className="shrink-0 h-9 w-9 grid place-items-center rounded-full bg-white/10 font-extrabold">✕</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">
            {PLANOS.map((plano) => (
              <div key={plano.id} className="relative rounded-3xl p-5 flex flex-col min-w-0" style={{ background: plano.destaque ? "rgba(255,106,0,.13)" : "rgba(255,255,255,.05)", border: `2px solid ${plano.destaque ? "#ff6a00" : "rgba(255,255,255,.16)"}` }}>
                {plano.selo && <span className="mm-novo absolute -top-3 left-4 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-white">{plano.selo}</span>}
                <p className="text-4xl mt-1">{plano.icon}</p>
                <h3 className="text-2xl font-extrabold leading-tight mt-1">{plano.nome}</h3>
                <p className="text-sm text-white/85 mt-2">{plano.beneficio}</p>
                <div className="mt-4 space-y-2 flex-1">
                  {plano.beneficios.map((b) => (
                    <p key={b} className="text-sm flex gap-2"><span style={{ color: "#22c55e" }} className="font-extrabold shrink-0">✓</span>{b}</p>
                  ))}
                </div>
                <p className="mt-5 text-3xl font-extrabold">R$ {plano.preco.toFixed(2).replace(".", ",")}<span className="text-sm text-white/60"> à vista no Pix</span></p>
                <p className="text-xs text-white/65 font-bold mt-1">{plano.detalhePreco}</p>
                <button onClick={() => onEscolher(plano)} className="mm-ativar mt-4 w-full rounded-2xl py-3.5 font-extrabold text-white">
                  Quero o {plano.nome.replace("Plano ", "")} 👉
                </button>
              </div>
            ))}
          </div>
          <p className="text-center text-xs text-white/60 mt-4">🔒 Pagamento seguro · garantia de 15 dias · sem mensalidade obrigatória</p>
          <button onClick={onClose} className="mt-1 w-full py-2 text-sm text-white/70 font-bold">Agora não</button>
        </div>
      </div>
    </div>
  );
}

function ModulePopup({ open, sumidos, onClose, onAtivar }: { open: boolean; sumidos: number; onClose: () => void; onAtivar: () => void }) {
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, onClose]);
  if (!open) return null;
  const checks = ["Lista de quem sumiu, com nome e WhatsApp", "Mensagem pronta pra chamar de volta e vender de novo", "Cupom pra dar o empurrão final na compra"];
  return (
    <div className="fixed inset-0 z-[95] grid place-items-center p-3 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Clientes sumidos Máximo Menu">
      <button aria-label="Fechar" className="fixed inset-0 bg-black/70 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-[26px] overflow-hidden shadow-2xl my-auto" style={{ background: "#111", color: "#fff" }}>
        <div className="p-5 sm:p-7" style={{ background: "radial-gradient(420px 220px at 100% 0, rgba(255,106,0,.35), transparent 65%)" }}>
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
          <p className="mt-5 text-2xl sm:text-3xl font-extrabold leading-tight">
            <span style={{ color: "#ff6a00" }}>{sumidos} {sumidos === 1 ? "cliente sumiu" : "clientes sumiram"}</span>
            {" "}e {sumidos === 1 ? "parou" : "pararam"} de comprar na sua loja
          </p>
          <p className="mt-2 text-sm text-white/80">
            Cada mês parado, esse cliente esfria mais — e pode já estar comprando de outro. É a venda mais fácil de recuperar: já conhece a loja, só precisa ser chamado de volta.
          </p>
          <div className="mt-5 rounded-2xl bg-white/[.06] border border-white/10 p-4 space-y-2">
            {checks.map((c) => (
              <p key={c} className="text-sm flex gap-2"><span style={{ color: "#22c55e" }} className="font-extrabold">✓</span>{c}</p>
            ))}
          </div>
          <button onClick={onAtivar} className="mm-ativar mt-5 block w-full text-center rounded-2xl py-3.5 font-extrabold text-white">Recuperar esses clientes — +R$ 15/mês</button>
          <button onClick={onClose} className="mt-2 w-full py-2 text-sm text-white/70 font-bold">Agora não</button>
        </div>
      </div>
    </div>
  );
}

export default function MaximoMenu({ store, sumidosNomes }: { store: StoreInfo; sumidosNomes: string[] }) {
  const plano = store.plan ?? "basico";
  const incluso = plano === "intermediario" || plano === "premium";
  const sumidos = sumidosNomes.length;
  const [popup, setPopup] = useState(false);
  const [checkout, setCheckout] = useState<ItemCheckout | null>(null);
  const [planos, setPlanos] = useState(false);
  const [recarregarPedidos, setRecarregarPedidos] = useState(0);

  // Gatilho automático pelo dado real: sumidos > 0, sem módulo ativo,
  // abre 1x por sessão ao entrar na aba.
  useEffect(() => {
    if (incluso || sumidos === 0) return;
    try {
      if (sessionStorage.getItem("mm-popup-sumidos")) return;
      sessionStorage.setItem("mm-popup-sumidos", "1");
    } catch { /* sem sessionStorage, abre mesmo assim */ }
    const t = setTimeout(() => setPopup(true), 600);
    return () => clearTimeout(t);
  }, [incluso, sumidos]);

  const soma = MODULOS.reduce((a, m) => a + m.preco, 0);

  return (
    <div className="min-w-0 max-w-full overflow-x-clip">
      <style>{MM_CSS}</style>
      <div className="mm-topo rounded-3xl p-5 sm:p-7 text-white mb-4" style={{ background: "#111" }}>
        <div className="flex items-center gap-3 min-w-0">
          <img src="/maximo-menu-logo.svg" alt="Máximo Menu" className="h-14 w-14 rounded-2xl object-cover shrink-0" />
          <div className="min-w-0">
            <h2 className="text-xl sm:text-2xl font-extrabold leading-tight">Máximo Menu</h2>
            <p className="text-xs sm:text-sm" style={{ color: "#fdba74" }}>Funções novas pra vender mais, recuperar cliente e crescer — num lugar só.</p>
          </div>
        </div>
        <div className="mt-5 rounded-2xl bg-white/[.06] border border-white/10 p-4 sm:p-5">
          <p className="text-xs font-extrabold uppercase tracking-wide" style={{ color: "#fdba74" }}>⭐ Item principal — o que mantém a loja vendendo</p>
          <h3 className="text-2xl font-extrabold mt-1">
            Cuidado mensal — {plano === "premium" ? "incluso no Premium" : "R$ 30/mês"}
            {store.care_active ? <span style={{ color: "#22c55e" }}> ✓ ativo</span> : null}
          </h3>
          <p className="text-sm text-white/80 mt-1">
            {plano === "premium"
              ? "No Premium o cuidado já vem junto do plano: loja sempre no ar, atualizada e com acompanhamento mais próximo pra crescer sem travar."
              : "Loja fora do ar não vende. Backup, atualização, suporte e ajustes todo mês pra loja ficar sempre pronta pra receber pedido — sem vocês perderem tempo com parte técnica. Sem mensalidade obrigatória: ativa quem quer crescer sem travar."}
          </p>
          {!store.care_active && plano !== "premium" && (
            <button onClick={() => setCheckout({ id: "cuidado", nome: "Cuidado mensal", beneficio: "Loja sempre no ar e pronta pra vender: backup, atualização, suporte e ajustes todo mês, sem perder tempo com parte técnica.", preco: 30, icon: "🦊" })}
              className="mm-ativar mt-4 inline-block rounded-2xl px-6 py-3.5 text-base font-extrabold text-white">
              Ativar o cuidado agora
            </button>
          )}
        </div>
      </div>

      {!incluso && sumidos > 0 && (
        <button onClick={() => setPopup(true)} className="w-full text-left rounded-3xl border border-[var(--loja-border)] bg-[var(--loja-soft)] p-4 sm:p-5 mb-4 min-w-0">
          <p className="font-extrabold text-[#3f3530]">
            <span className="text-3xl align-middle mr-2" style={{ color: "#ff6a00" }}>{sumidos}</span>
            {sumidos === 1 ? "cliente sumiu" : "clientes sumiram"} e {sumidos === 1 ? "parou" : "pararam"} de comprar na sua loja
          </p>
          <div className="mt-3 space-y-1 blur-[5px] pointer-events-none select-none" aria-hidden="true">
            {sumidosNomes.slice(0, 3).map((n, i) => (
              <p key={i} className="text-sm text-[#7a6a63] truncate">{n} · (21) 9••••-•••• · última compra há mais de 30 dias</p>
            ))}
          </div>
          <p className="text-sm font-bold mt-2" style={{ color: "#ff6a00" }}>Toque pra destravar a lista e chamar de volta 👉</p>
        </button>
      )}

      <p className="text-sm text-[#7a6a63] mb-3">
        {incluso
          ? "Funções novas — e no plano de vocês já vêm inclusas. É só usar pra vender mais."
          : "Funções novas no painel 🔥 No Básico, cada módulo é alugado por mês: ativem só o que faz a loja vender mais agora, aqui mesmo — sem burocracia e sem ficar pra trás."}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 pt-2 min-w-0">
        {MODULOS.map((m, i) => (
          <div key={m.id} className="mm-card relative rounded-3xl border-2 bg-white p-4 sm:p-5 min-w-0 flex flex-col shadow-sm" style={{ borderColor: "rgba(255,106,0,.45)", animationDelay: `${i * 70}ms` }}>
            <span className="mm-novo absolute -top-2.5 right-4 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-white">{m.emBreve ? "🛠️ Em breve" : "🔥 Novo"}</span>
            <p className="mm-icone text-3xl w-12 h-12 grid place-items-center rounded-2xl" style={{ background: "rgba(255,106,0,.12)" }}>{m.icon}</p>
            <h3 className="font-extrabold text-[#3f3530] mt-3 leading-snug text-base">{m.nome}</h3>
            <p className="text-sm text-[#7a6a63] mt-1 flex-1">{m.beneficio}</p>
            <div className="flex items-center justify-between gap-2 mt-4 min-w-0">
              {incluso && !m.emBreve ? (
                <span className="text-sm font-extrabold" style={{ color: "#16a34a" }}>✓ Incluso no plano</span>
              ) : (
                <>
                  <span className="font-extrabold text-lg text-[#3f3530] whitespace-nowrap">+R$ {m.preco}<span className="text-xs text-[#7a6a63]">/mês</span></span>
                  {m.emBreve ? (
                    <button onClick={() => window.open(wa(`Oi! Quero saber da ativação manual do módulo ${m.nome} (+R$ ${m.preco}/mês) na minha loja${store.name ? ` ${store.name}` : ""} pelo Máximo Menu.`), "_blank")}
                      className="shrink-0 rounded-xl px-4 py-2.5 text-sm font-extrabold border-2" style={{ borderColor: "#ff6a00", color: "#ff6a00", background: "#fff" }}>
                      Ativação manual
                    </button>
                  ) : (
                    <button onClick={() => setCheckout(m)}
                      className="mm-ativar shrink-0 rounded-xl px-5 py-2.5 text-sm font-extrabold text-white">
                      Ativar
                    </button>
                  )}
                </>
              )}
            </div>
            <p className="text-[11px] mt-2 font-bold" style={{ color: incluso && !m.emBreve ? "#16a34a" : "#ff6a00" }}>{m.emBreve ? "🛠️ Em breve — fora do checkout por enquanto; ativação manual pelo WhatsApp" : incluso ? "✓ Ativo no plano" : "Não ativo — função parada na loja"}</p>
          </div>
        ))}
      </div>

      {!incluso && (
        <div className="rounded-3xl p-5 mt-4 text-white" style={{ background: "#111" }}>
          <p className="font-extrabold text-lg leading-snug">
            Querem tudo isso trabalhando pela loja? Alugando peça por peça são R$ {soma}/mês. No Intermediário já vem tudo incluso.
          </p>
          <p className="text-sm text-white/80 mt-1">
            Quem aluga 4 ou 5 módulos já paga quase o plano inteiro — e continua sem o resto. Subir de plano entrega tudo de uma vez pra crescer sem limite.
          </p>
          <button onClick={() => setPlanos(true)}
            className="mm-ativar mt-4 inline-block rounded-2xl px-6 py-3.5 text-base font-extrabold text-white">
            Quero tudo incluso — subir de plano
          </button>
        </div>
      )}

      {<PedidosServidor storeId={store.id} recarregar={recarregarPedidos} />}

      <ModulePopup open={popup} sumidos={sumidos} onClose={() => setPopup(false)} onAtivar={() => { setPopup(false); const m = MODULOS.find((x) => x.id === "sumidos"); if (m) setCheckout(m); }} />
      {planos && <PlanosModal onClose={() => setPlanos(false)} onEscolher={(plano) => { setPlanos(false); setCheckout(plano); }} />}
      {checkout && <Checkout item={checkout} storeId={store.id} storeName={store.name} onClose={() => setCheckout(null)} onPedido={() => setRecarregarPedidos((n) => n + 1)} />}
    </div>
  );
}
