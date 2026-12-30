import { useEffect, useRef, useState } from "react";
import type { StoreInfo } from "./Intermediario";
import { supabase } from "./lib/supabase";
import { decideUpsell, type UpsellCard, type UpsellSignals } from "./upsellPopups";

// Aba "Máximo Menu" (28/12/2026): vitrine de módulos dentro do painel.
// Modelo: vende uma vez, sem mensalidade obrigatória; o painel é o upsell.
// Básico aluga módulos por mês; Intermediário já inclui; Premium inclui/sobe.
// Checkout de verdade na mesma tela (29/12/2026, correção do Guilherme após
// testar no real): confirmar o pedido abre a etapa de pagamento (Pix ou
// cartão via função modulo-checkout) e a função acende na confirmação.
// WhatsApp é só um ícone pequeno de reserva — nada de texto em destaque.
// Chatbot e agendamento NÃO entram (decisão do Guilherme).
//
// Estado real de cada módulo no sistema hoje (relatório interno):
// - relatorio, sumidos, cupom, fidelidade: existem no painel Intermediário.
// - tematica, artes: existem via cuidado (loja sazonal / artes do mês).
// - carrinho, avaliacao, taxa-distancia: ainda NÃO funcionais de ponta a
//   ponta — na tela entram só como "Em breve", sem checkout e sem promessa.
// Controle manual central de pop-ups (compor/mirar/agendar/medir): apenas
// desenhado/documentado nesta etapa, sem backend novo de campanha.

const WHATS = "5521972347730";
// Básico (decisão do Guilherme, 29/12/2026): só 3 módulos alugáveis —
// os que gastam energia nossa (artes, temática) + cupom. O resto é o
// cérebro do negócio: trancado com cadeado, só no Intermediário, pra
// o plano não perder valor. Foco é vender Intermediário.
const ALUGAVEIS_BASICO = ["cupom", "tematica", "artes"];
const wa = (msg: string) => `https://wa.me/${WHATS}?text=${encodeURIComponent(msg)}`;

// WhatsApp só como ícone pequeno clicável (correção do Guilherme,
// 29/12/2026): sem chamada de texto em destaque.
function WhatsIcon({ msg, className = "" }: { msg: string; className?: string }) {
  return (
    <a
      href={wa(msg)}
      target="_blank"
      rel="noreferrer"
      aria-label="Falar no WhatsApp"
      title="Falar no WhatsApp"
      className={`mm-wa shrink-0 inline-grid place-items-center h-9 w-9 rounded-full ${className}`}
      style={{ background: "#25d366", boxShadow: "0 6px 16px -6px rgba(37,211,102,.8)" }}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
        <path fill="#fff" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5.1-1.3A10 10 0 1 0 12 2z" />
        <g transform="translate(5.2 5.2) scale(0.57)">
          <path fill="#25d366" d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z" />
        </g>
      </svg>
    </a>
  );
}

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
.mm-intermediario{background:linear-gradient(135deg,#8b5cf6,#6d28d9)!important;box-shadow:0 6px 16px -4px rgba(109,40,217,.75)}
.mm-desbloquear{background:linear-gradient(135deg,#8b5cf6,#6d28d9 60%,#5b21b6)!important;color:#fff!important;box-shadow:0 8px 22px -6px rgba(109,40,217,.75);transition:transform .18s ease,filter .18s ease}
.mm-desbloquear:hover{transform:translateY(-2px) scale(1.05);filter:brightness(1.1)}
.mm-card-trancado:hover{border-color:#7c3aed!important;box-shadow:0 18px 36px -14px rgba(109,40,217,.5)}
@keyframes mm-novo{0%,100%{transform:rotate(2deg) scale(1)}50%{transform:rotate(-2deg) scale(1.09)}}
.mm-topo{animation:mm-entra .5s cubic-bezier(.22,1,.36,1) both}
.mm-leve{position:relative;animation:mm-leve-pulso 2s ease-in-out infinite}
@keyframes mm-leve-pulso{0%,100%{box-shadow:0 0 0 0 rgba(255,106,0,.55),0 12px 30px -10px rgba(255,90,0,.8)}50%{box-shadow:0 0 0 8px rgba(255,106,0,0),0 16px 36px -10px rgba(255,90,0,.95)}}
.mm-wa{transition:transform .18s ease,filter .18s ease}
.mm-wa:hover{transform:scale(1.1);filter:brightness(1.07)}
.mm-girar{animation:mm-girar 1s linear infinite}
@keyframes mm-girar{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion: reduce){.mm-ativar,.mm-ativar::after,.mm-card,.mm-novo,.mm-topo,.mm-leve,.mm-wa,.mm-girar{animation:none!important;transition:none!important}.mm-card:hover,.mm-ativar:hover,.mm-wa:hover{transform:none}}
`;


// Checkout próprio Máximo Menu — pagamento de verdade na mesma tela
// (29/12/2026): catálogo de preços NO SERVIDOR (quote_activation), pedido
// gravado com idempotência (create_activation_order) e, ao confirmar, a
// etapa de pagamento abre no mesmo modal: Pix (QR + copia-e-cola +
// confirmação automática por polling) ou cartão (CardForm do
// MercadoPago.js, mesmo padrão do App.tsx) via função modulo-checkout,
// sempre com o JWT da sessão. A tela manda só as chaves dos itens; preço
// exibido e total cobrado vêm do servidor.
// Upsell inteligente por sentido (mapa do Guilherme, 28/12/2026):
// relatório↔sumidos, fidelidade/cupom/artes→temática, avaliação↔carrinho.
// Carrinho/avaliação/taxa-distância estão FORA do checkout (em breve) —
// por isso nenhum upsell aponta pra eles aqui.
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
type PixGerado = { qr_code: string; qr_code_base64: string; expires_at: string | null; provider_ref?: string };
const brlCents = (cents: number) => `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;

// Status que o servidor pode devolver (PT do pedido / EN do Mercado Pago).
const STATUS_CONFIRMADO = ["confirmada", "confirmado", "approved", "aprovado", "paid", "pago", "ativa", "ativo", "active", "completed", "concluida", "concluído"];
const STATUS_PENDENTE = ["pendente", "pending", "in_process", "in_mediation", "aguardando", "processando"];
const STATUS_ENCERRADO = ["recusada", "recusado", "rejected", "cancelada", "cancelado", "cancelled", "canceled", "expirada", "expirado", "expired", "failed", "falhou"];
const normStatus = (s: unknown) => String(s ?? "").trim().toLowerCase();

// Headers das chamadas GET à função modulo-checkout: apikey pública +
// Authorization com o JWT da sessão logada.
async function headersSessao(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return {
    apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function corpoErroInvoke(error: unknown): Promise<Record<string, unknown> | null> {
  try {
    const ctx = (error as { context?: Response } | null)?.context;
    if (ctx) {
      return await (typeof ctx.clone === "function" ? ctx.clone() : ctx).json().catch(() => null);
    }
  } catch { /* sem corpo legível */ }
  return null;
}

async function mensagemErroInvoke(error: unknown, fallback: string): Promise<string> {
  const corpo = await corpoErroInvoke(error);
  const msg = corpo?.error ?? corpo?.message;
  if (typeof msg === "string" && msg.trim()) return msg;
  return fallback;
}

// --- Cartão dentro da tela (mesmo padrão do App.tsx) ---
// CardForm do MercadoPago.js tokeniza no navegador com a public key;
// o número do cartão nunca passa pelo nosso servidor.
type CardFormData = {
  token?: string;
  paymentMethodId?: string;
  paymentTypeId?: string;
  issuerId?: string;
  identificationType?: string;
  identificationNumber?: string;
  installments?: string | number;
};
type MercadoPagoCardForm = {
  getCardFormData: () => CardFormData;
  createCardToken?: () => Promise<{ id?: string }>;
  unmount?: () => void;
};
type MercadoPagoCtor = new (
  publicKey: string,
  options?: { locale?: string }
) => { cardForm: (config: Record<string, unknown>) => MercadoPagoCardForm };

let mercadoPagoSdkPromise: Promise<void> | null = null;
function loadMercadoPagoSdk(): Promise<void> {
  if ((window as unknown as { MercadoPago?: MercadoPagoCtor }).MercadoPago) return Promise.resolve();
  if (!mercadoPagoSdkPromise) {
    mercadoPagoSdkPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://sdk.mercadopago.com/js/v2";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Não foi possível carregar o pagamento seguro."));
      document.head.appendChild(script);
    });
  }
  return mercadoPagoSdkPromise;
}

// Motivos de recusa do Mercado Pago em português claro (mapa do App.tsx).
function cardRejectionMessage(statusDetail: string): string {
  const messages: Record<string, string> = {
    cc_rejected_insufficient_amount: "Saldo ou limite insuficiente neste cartão.",
    cc_rejected_bad_filled_card_number: "Confira o número do cartão e tente de novo.",
    cc_rejected_bad_filled_date: "Confira a validade do cartão e tente de novo.",
    cc_rejected_bad_filled_security_code: "Confira o código de segurança (CVV) e tente de novo.",
    cc_rejected_bad_filled_other: "Confira os dados do cartão e tente de novo.",
    cc_rejected_card_disabled: "Este cartão está bloqueado. Ligue para o banco ou use outro cartão.",
    cc_rejected_card_error: "Não conseguimos validar este cartão. Tente outro ou pague com Pix.",
    cc_rejected_duplicated_payment: "Este pagamento já foi feito. Confira antes de tentar de novo.",
    cc_rejected_high_risk: "O banco recusou por segurança. Tente outro cartão ou pague com Pix.",
    cc_rejected_invalid_installments: "Pagamento à vista não aceito neste cartão. Tente outro cartão ou pague com Pix.",
    cc_rejected_max_attempts: "Muitas tentativas neste cartão. Aguarde um pouco ou pague com Pix.",
    cc_rejected_other_reason: "O banco recusou o pagamento. Tente outro cartão ou pague com Pix.",
    invalid_card_data: "Dados do cartão inválidos ou expirados. Confira e tente de novo.",
  };
  return messages[statusDetail] || "O pagamento não foi aprovado. Tente outro cartão ou pague com Pix.";
}

function Checkout({ item, storeId, storeName, ativos, onClose, onAtivado }: {
  item: ItemCheckout;
  storeId: string;
  storeName?: string;
  ativos: Record<string, string | null>;
  onClose: () => void;
  onAtivado: () => void;
}) {
  const [comUpsell, setComUpsell] = useState(false);
  const [precos, setPrecos] = useState<Record<string, ItemServidor> | null>(null);
  const [erroCotacao, setErroCotacao] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [pedido, setPedido] = useState<PedidoServidor | null>(null);
  const [etapa, setEtapa] = useState<"resumo" | "pagamento" | "sucesso">("resumo");
  const [metodo, setMetodo] = useState<"pix" | "card" | null>(null);
  const [email, setEmail] = useState("");
  // Pix
  const [pix, setPix] = useState<PixGerado | null>(null);
  const [gerandoPix, setGerandoPix] = useState(false);
  const [pixErro, setPixErro] = useState("");
  const [copiado, setCopiado] = useState(false);
  const [restanteSeg, setRestanteSeg] = useState<number | null>(null);
  // Cartão
  const [publicKey, setPublicKey] = useState("");
  const [carregandoConfig, setCarregandoConfig] = useState(false);
  const [cardConfigErro, setCardConfigErro] = useState("");
  const [tipoCartao, setTipoCartao] = useState<"credit_card" | "debit_card">("credit_card");
  const [salvarCartao, setSalvarCartao] = useState(true); // já marcado: recorrente por padrão (pedido dele 29/12)
  const [pagandoCartao, setPagandoCartao] = useState(false);
  const [cardMsg, setCardMsg] = useState<{ tipo: "erro" | "pendente"; texto: string } | null>(null);
  const [cartaoSalvo, setCartaoSalvo] = useState(false);

  const chavesRef = useRef<Record<string, string>>({});
  const pollingRef = useRef<number | null>(null);
  const sucessoRef = useRef(false);
  const tentouPixRef = useRef(false);
  const tentouConfigRef = useRef(false);
  const cardFormRef = useRef<MercadoPagoCardForm | null>(null);
  const cardSubmitRef = useRef<(event: Event) => void>(() => {});

  const upsellBruto = MODULOS.find((m) => m.id === UPSELL[item.id]) ?? (UPSELL[item.id] === "cuidado" ? { id: "cuidado", icon: "🦊", nome: "Cuidado mensal", beneficio: "Loja sempre no ar: backup, atualização, suporte e ajustes todo mês.", preco: 30 } : undefined);
  // Upsell leve, mas nunca oferece o que já está ativo na loja.
  const upsell = upsellBruto && !(upsellBruto.id in ativos) ? upsellBruto : undefined;
  const selecionados = [item.id, ...(comUpsell && upsell ? [upsell.id] : [])];
  // Total só existe com preço do servidor; sem cotação, nada de confirmar.
  const totalCents = precos ? selecionados.reduce((soma, k) => soma + (precos[k]?.price_cents ?? 0), 0) : null;
  const totalPagamento = pedido?.total_cents ?? totalCents ?? 0;
  // Salvar cartão/renovar só faz sentido com item mensal na seleção.
  const temMensal = pedido
    ? pedido.items.some((i) => i.period === "mensal")
    : selecionados.some((k) => precos?.[k]?.period === "mensal");
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  useEffect(() => {
    let vivo = true;
    const chaves = [item.id, ...(upsell ? [upsell.id] : [])];
    supabase.rpc("quote_activation", { p_item_keys: chaves }).then(({ data, error }) => {
      if (!vivo) return;
      if (error || !data) {
        setErroCotacao("Não consegui buscar o preço no servidor agora. Nada foi cobrado — tenta de novo em instantes.");
        return;
      }
      const mapa: Record<string, ItemServidor> = {};
      for (const i of (data as { items: ItemServidor[] }).items) mapa[i.key] = i;
      setPrecos(mapa);
    });
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id]);

  // E-mail do pagador: interno, o da sessão logada — sem campo na tela (pedido dele 29/12).
  useEffect(() => {
    let vivo = true;
    supabase.auth.getUser().then(({ data }) => {
      if (vivo && data.user?.email) setEmail((atual) => atual || data.user!.email!);
    }).catch(() => { /* sem sessão legível: a pessoa digita o e-mail */ });
    return () => { vivo = false; };
  }, []);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  // Polling de confirmação: para ao fechar/desmontar e no sucesso.
  useEffect(() => () => {
    if (pollingRef.current !== null) window.clearInterval(pollingRef.current);
  }, []);

  const pararPolling = () => {
    if (pollingRef.current !== null) {
      window.clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  };

  const sucesso = () => {
    if (sucessoRef.current) return;
    sucessoRef.current = true;
    pararPolling();
    setEtapa("sucesso");
    onAtivado();
  };

  const iniciarPolling = (orderId: string) => {
    pararPolling();
    const checar = async () => {
      try {
        const resp = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/modulo-checkout?order_id=${encodeURIComponent(orderId)}`,
          { headers: await headersSessao() }
        );
        const data = await resp.json().catch(() => null);
        const status = normStatus(data?.status ?? data?.order_status ?? data?.payment_status);
        if (STATUS_CONFIRMADO.includes(status)) sucesso();
        else if (STATUS_ENCERRADO.includes(status)) {
          pararPolling();
          setPixErro("Esse pagamento não foi confirmado (recusado ou expirado). Gera um novo Pix ou paga com cartão — nada foi cobrado.");
          setCardMsg({ tipo: "erro", texto: "Esse pagamento não foi confirmado. Tenta de novo ou paga com Pix — nada foi cobrado." });
        }
      } catch { /* rede oscilou: a próxima checagem tenta de novo */ }
    };
    pollingRef.current = window.setInterval(checar, 4000);
  };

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
      setErro(error?.message ? `O servidor recusou: ${error.message}` : "Não consegui gravar o pedido agora. Nada foi cobrado — tenta de novo em instantes.");
      return;
    }
    const gravado = data as PedidoServidor;
    setPedido(gravado);
    // Pedido que já estava confirmado (retry depois de pagar): sucesso direto.
    if (STATUS_CONFIRMADO.includes(normStatus(gravado.status))) sucesso();
    else setEtapa("pagamento");
  };

  const gerarPix = async () => {
    if (!pedido || gerandoPix) return;
    setGerandoPix(true);
    setPixErro("");
    setCopiado(false);
    // Instabilidade transitória não vira erro final na primeira falha
    // (29/12 no teste: Artes não gerou, o seguinte gerou): até 3
    // tentativas, dizendo na tela que está tentando de novo. O servidor
    // também repete por dentro e devolve o mesmo QR se já existir.
    let data: { qr_code?: string; qr_code_base64?: string; expires_at?: string; provider_ref?: string; status?: string } | null = null;
    let error: unknown = null;
    for (let tentativa = 1; tentativa <= 3; tentativa++) {
      const resultado = await supabase.functions.invoke("modulo-checkout", {
        body: { order_id: pedido.order_id, method: "pix", ...(emailOk ? { payer_email: email.trim() } : {}) },
      });
      data = resultado.data;
      error = resultado.error;
      // Já pago (ex.: sandbox aprovou na hora, ou Pix anterior pagou):
      // sucesso, nunca "não gerou".
      if (!error && STATUS_CONFIRMADO.includes(normStatus(data?.status))) {
        setGerandoPix(false);
        sucesso();
        return;
      }
      if (!error && data?.qr_code) break;
      if (error) {
        const corpo = await corpoErroInvoke(error);
        if (corpo?.code === "already_paid" || STATUS_CONFIRMADO.includes(normStatus(corpo?.status))) {
          setGerandoPix(false);
          sucesso();
          return;
        }
      }
      if (tentativa < 3) {
        setPixErro(`Instabilidade ao gerar o Pix — tentando de novo (${tentativa + 1}/3)… nada foi cobrado.`);
        await new Promise((resolve) => window.setTimeout(resolve, tentativa * 1500));
      }
    }
    setGerandoPix(false);
    if (error || !data?.qr_code) {
      setPixErro(await mensagemErroInvoke(error, "Não consegui gerar o Pix agora. Nada foi cobrado — tenta de novo ou paga com cartão."));
      return;
    }
    setPixErro("");
    setPix({
      qr_code: String(data.qr_code),
      qr_code_base64: String(data.qr_code_base64 ?? ""),
      expires_at: data.expires_at ? String(data.expires_at) : null,
      provider_ref: data.provider_ref ? String(data.provider_ref) : undefined,
    });
    iniciarPolling(pedido.order_id);
  };

  // Escolheu Pix: gera o QR na hora (se o e-mail já estiver válido).
  useEffect(() => {
    if (etapa !== "pagamento" || metodo !== "pix" || !pedido || pix || gerandoPix || tentouPixRef.current) return;
    tentouPixRef.current = true;
    void gerarPix();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etapa, metodo, pedido, pix, gerandoPix]);

  // Contagem regressiva da expiração do QR.
  useEffect(() => {
    if (!pix?.expires_at) {
      setRestanteSeg(null);
      return;
    }
    const fim = new Date(pix.expires_at).getTime();
    if (Number.isNaN(fim)) {
      setRestanteSeg(null);
      return;
    }
    const tick = () => setRestanteSeg(Math.max(0, Math.round((fim - Date.now()) / 1000)));
    tick();
    const t = window.setInterval(tick, 1000);
    return () => window.clearInterval(t);
  }, [pix?.expires_at]);

  const copiarPix = async () => {
    if (!pix) return;
    try {
      await navigator.clipboard.writeText(pix.qr_code);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2500);
    } catch {
      const campo = document.getElementById("mm-pix-copia") as HTMLInputElement | null;
      campo?.select();
      document.execCommand?.("copy");
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2500);
    }
  };

  // Escolheu cartão: busca a public key na função (GET ?config=1).
  useEffect(() => {
    if (etapa !== "pagamento" || metodo !== "card" || publicKey || carregandoConfig || tentouConfigRef.current) return;
    tentouConfigRef.current = true;
    setCarregandoConfig(true);
    setCardConfigErro("");
    (async () => {
      try {
        const resp = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/modulo-checkout?config=1`,
          { headers: await headersSessao() }
        );
        const data = await resp.json().catch(() => null);
        if (!resp.ok || !data?.public_key) throw new Error("sem public_key");
        setPublicKey(String(data.public_key));
      } catch {
        setCardConfigErro("Pagamento com cartão indisponível agora. Você pode pagar com Pix.");
      } finally {
        setCarregandoConfig(false);
      }
    })();
  }, [etapa, metodo, publicKey, carregandoConfig, cardConfigErro]);

  // Monta o CardForm (campos seguros do Mercado Pago), ids próprios pra
  // não colidir com o form-checkout da loja no App.tsx.
  useEffect(() => {
    if (etapa !== "pagamento" || metodo !== "card" || !publicKey || !pedido) return;
    let cancelled = false;
    let form: MercadoPagoCardForm | null = null;
    loadMercadoPagoSdk()
      .then(() => {
        const MercadoPago = (window as unknown as { MercadoPago?: MercadoPagoCtor }).MercadoPago;
        if (cancelled || !MercadoPago) return;
        const mp = new MercadoPago(publicKey, { locale: "pt-BR" });
        form = mp.cardForm({
          amount: (totalPagamento / 100).toFixed(2),
          iframe: true,
          form: {
            id: "mm-form-checkout",
            cardNumber: { id: "mm-form-checkout__cardNumber", placeholder: "Número do cartão" },
            expirationDate: { id: "mm-form-checkout__expirationDate", placeholder: "MM/AA" },
            securityCode: { id: "mm-form-checkout__securityCode", placeholder: "CVV" },
            cardholderName: { id: "mm-form-checkout__cardholderName", placeholder: "Nome impresso no cartão" },
            issuer: { id: "mm-form-checkout__issuer" },
            installments: { id: "mm-form-checkout__installments" },
            identificationType: { id: "mm-form-checkout__identificationType" },
            identificationNumber: { id: "mm-form-checkout__identificationNumber", placeholder: "CPF do titular" },
            // Nó oculto exigido pelo CardForm; o e-mail visível/editável
            // fica no topo da etapa de pagamento.
            cardholderEmail: { id: "mm-form-checkout__cardholderEmail" },
          },
          callbacks: {
            onFormMounted: (error: unknown) => {
              if (error && !cancelled) {
                setCardConfigErro("Não conseguimos abrir o formulário seguro do cartão. Você pode pagar com Pix.");
              }
            },
            onSubmit: (event: Event) => cardSubmitRef.current(event),
          },
        });
        cardFormRef.current = form;
      })
      .catch(() => {
        if (!cancelled) setCardConfigErro("Não foi possível carregar o pagamento seguro. Você pode pagar com Pix.");
      });
    return () => {
      cancelled = true;
      form?.unmount?.();
      if (cardFormRef.current === form) cardFormRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etapa, metodo, publicKey, pedido?.order_id]);

  // Submit do CardForm: o cartão já foi tokenizado pelo Mercado Pago.
  const handleCardSubmit = async (event: Event) => {
    event.preventDefault();
    if (pagandoCartao || !cardFormRef.current || !pedido) return;
    const data = cardFormRef.current.getCardFormData();
    if (!data.token || !data.paymentMethodId) {
      setCardMsg({ tipo: "erro", texto: "Confira os dados do cartão e tente de novo, ou pague com Pix." });
      return;
    }
    setPagandoCartao(true);
    setCardMsg(null);
    // Token é de uso único: pra salvar o cartão, gera um segundo token
    // do mesmo formulário (o primeiro paga, o segundo salva).
    let saveToken: string | undefined;
    if (temMensal && salvarCartao && cardFormRef.current.createCardToken) {
      try {
        const extra = await cardFormRef.current.createCardToken();
        if (extra?.id && extra.id !== data.token) saveToken = extra.id;
      } catch { /* sem segundo token: paga normal, só não salva */ }
    }
    const { data: result, error } = await supabase.functions.invoke("modulo-checkout", {
      body: {
        order_id: pedido.order_id,
        method: "card",
        token: data.token,
        payment_method_id: data.paymentMethodId,
        payment_type: data.paymentTypeId === "debit_card" || data.paymentTypeId === "credit_card" ? data.paymentTypeId : tipoCartao,
        installments: tipoCartao === "debit_card" ? 1 : Math.min(6, Math.max(1, Number(data.installments) || 1)),
        ...(emailOk ? { payer_email: email.trim() } : {}),
        identification_type: data.identificationType || "CPF",
        identification_number: data.identificationNumber,
        save_card: temMensal ? salvarCartao : false,
        save_token: saveToken,
      },
    });
    setPagandoCartao(false);
    if (error || !result?.status) {
      setCardMsg({ tipo: "erro", texto: await mensagemErroInvoke(error, "Não conseguimos processar o cartão agora. Tenta de novo ou pague com Pix.") });
      return;
    }
    const status = normStatus(result.status);
    if (STATUS_CONFIRMADO.includes(status)) {
      setCartaoSalvo(Boolean(result.saved_card));
      sucesso();
      return;
    }
    if (STATUS_PENDENTE.includes(status)) {
      setCardMsg({ tipo: "pendente", texto: "O banco ainda está confirmando o pagamento. Não pague de novo: a confirmação chega sozinha aqui nesta tela." });
      iniciarPolling(pedido.order_id);
      return;
    }
    setCardMsg({ tipo: "erro", texto: cardRejectionMessage(String(result.status_detail ?? "")) });
  };
  cardSubmitRef.current = handleCardSubmit;

  const campoCls = "w-full min-w-0 rounded-xl bg-white text-[#3f3530] px-3.5 py-3 text-sm font-semibold outline-none";
  const rotuloCls = "mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-white/60";
  const waMsg = `Oi! Quero ativar ${item.nome} na minha loja${storeName ? ` ${storeName}` : ""} pelo Máximo Menu.`;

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

          {etapa === "sucesso" ? (
            <div className="text-center py-8">
              <p className="text-6xl">🎉</p>
              <h3 className="text-2xl font-extrabold mt-3">Função ativada 🎉</h3>
              <p className="text-sm text-white/80 mt-2">
                {pedido ? `${pedido.items.map((i) => i.name).join(" + ")} · ${brlCents(pedido.total_cents)}` : item.nome}
                {storeName ? ` pra ${storeName}` : ""}. Já está valendo na loja — é só usar pra vender mais.
              </p>
              {cartaoSalvo && (
                <p className="text-sm text-white/70 mt-2">💳 Cartão salvo: renova automaticamente todo mês, sem precisar pagar na mão. Cancela quando quiser.</p>
              )}
              <div className="mt-6 flex items-center justify-center gap-3">
                <button onClick={onClose} className="mm-ativar rounded-2xl px-8 py-3.5 font-extrabold text-white">Fechar e usar 👉</button>
                <WhatsIcon msg={waMsg} />
              </div>
            </div>
          ) : etapa === "pagamento" && pedido ? (
            <>
              <h3 className="text-2xl font-extrabold leading-tight mt-5">Pagamento</h3>
              <p className="mt-1 text-sm text-white/80">
                {pedido.items.map((i) => i.name).join(" + ")} — <strong style={{ color: "#fdba74" }}>{brlCents(pedido.total_cents)}</strong>
                {temMensal ? "/mês" : ""}. Paga aqui mesmo e a função acende na hora da confirmação.
              </p>

              <div className="grid grid-cols-2 gap-3 mt-4">
                <button
                  onClick={() => setMetodo("pix")}
                  aria-pressed={metodo === "pix"}
                  className="rounded-2xl border-2 p-4 text-left min-w-0"
                  style={{ borderColor: metodo === "pix" ? "#ff6a00" : "rgba(255,255,255,.16)", background: metodo === "pix" ? "rgba(255,106,0,.18)" : "rgba(255,255,255,.05)" }}
                >
                  <span className="text-2xl block">⚡</span>
                  <span className="font-extrabold block mt-1">Pix</span>
                  <span className="text-xs text-white/70 font-bold">aprovação na hora</span>
                </button>
                <button
                  onClick={() => setMetodo("card")}
                  aria-pressed={metodo === "card"}
                  className="rounded-2xl border-2 p-4 text-left min-w-0"
                  style={{ borderColor: metodo === "card" ? "#ff6a00" : "rgba(255,255,255,.16)", background: metodo === "card" ? "rgba(255,106,0,.18)" : "rgba(255,255,255,.05)" }}
                >
                  <span className="text-2xl block">💳</span>
                  <span className="font-extrabold block mt-1">Cartão</span>
                  <span className="text-xs text-white/70 font-bold">crédito ou débito</span>
                </button>
              </div>

              {metodo === "pix" && (
                <div className="mt-4 min-w-0">
                  {pix ? (
                    <div className="rounded-2xl bg-white text-[#3f3530] p-4 text-center min-w-0">
                      {pix.qr_code_base64 ? (
                        <img
                          src={pix.qr_code_base64.startsWith("data:") ? pix.qr_code_base64 : `data:image/png;base64,${pix.qr_code_base64}`}
                          alt="QR Code Pix"
                          className="mx-auto w-full max-w-[240px] h-auto rounded-xl"
                        />
                      ) : (
                        <p className="text-sm font-bold py-4">Usa o código copia-e-cola aqui embaixo 👇</p>
                      )}
                      <p className="text-sm font-extrabold mt-3">{brlCents(pedido.total_cents)} no Pix</p>
                      {restanteSeg !== null && (
                        <p className="text-xs font-bold text-[#7a6a63] mt-1">
                          {restanteSeg > 0
                            ? `QR válido por ${String(Math.floor(restanteSeg / 60)).padStart(2, "0")}:${String(restanteSeg % 60).padStart(2, "0")}`
                            : "QR expirado — se já pagou, aguarda a confirmação aqui; senão gera um novo."}
                        </p>
                      )}
                      <div className="flex gap-2 mt-3 min-w-0">
                        <input id="mm-pix-copia" readOnly value={pix.qr_code} onFocus={(e) => e.target.select()} className="flex-1 min-w-0 rounded-xl border border-[#e7ddd6] bg-[#faf6f2] px-3 py-2.5 text-xs font-semibold text-[#3f3530] outline-none" aria-label="Código Pix copia-e-cola" />
                        <button onClick={copiarPix} className="mm-ativar shrink-0 rounded-xl px-4 py-2.5 text-sm font-extrabold text-white">
                          {copiado ? "Copiado ✓" : "Copiar"}
                        </button>
                      </div>
                      <p className="text-xs font-bold text-[#7a6a63] mt-3 flex items-center justify-center gap-2">
                        <span className="mm-girar inline-block h-3.5 w-3.5 rounded-full border-2 border-[#ff6a00]/30 border-t-[#ff6a00]" aria-hidden="true" />
                        Aguardando o pagamento… confirma sozinho aqui, sem sair da tela.
                      </p>
                      {restanteSeg === 0 && (
                        <button onClick={() => { tentouPixRef.current = true; setPix(null); void gerarPix(); }} disabled={gerandoPix} className="mt-3 rounded-xl px-5 py-2.5 text-sm font-extrabold border-2 disabled:opacity-50" style={{ borderColor: "#ff6a00", color: "#ff6a00" }}>
                          {gerandoPix ? "Gerando…" : "Gerar novo QR Code"}
                        </button>
                      )}
                    </div>
                  ) : (
                    <button onClick={() => { tentouPixRef.current = true; void gerarPix(); }} disabled={gerandoPix} className="mm-ativar w-full rounded-2xl py-3.5 font-extrabold text-white disabled:opacity-50">
                      {gerandoPix ? "Gerando QR Code…" : `Gerar QR Code Pix — ${brlCents(pedido.total_cents)}`}
                    </button>
                  )}
                  {pixErro && <p className="mt-3 rounded-2xl bg-red-500/15 border border-red-400/40 text-red-100 text-sm font-bold p-3">{pixErro}</p>}
                </div>
              )}

              {metodo === "card" && (
                <div className="mt-4 min-w-0">
                  {cardConfigErro ? (
                    <div className="rounded-2xl bg-red-500/15 border border-red-400/40 text-red-100 text-sm font-bold p-4">
                      <p>{cardConfigErro}</p>
                      <button onClick={() => { tentouConfigRef.current = false; setCardConfigErro(""); setPublicKey(""); }} className="mt-3 rounded-xl px-4 py-2 text-sm font-extrabold bg-white/10 text-white">
                        Tentar de novo
                      </button>
                    </div>
                  ) : !publicKey || carregandoConfig ? (
                    <p className="text-sm font-bold text-white/70 text-center py-4 flex items-center justify-center gap-2">
                      <span className="mm-girar inline-block h-4 w-4 rounded-full border-2 border-white/30 border-t-white" aria-hidden="true" />
                      Abrindo pagamento seguro…
                    </p>
                  ) : (
                    <form id="mm-form-checkout" className="grid grid-cols-2 gap-3 min-w-0">
                      <div className="col-span-2 grid grid-cols-2 gap-2">
                        {(["credit_card", "debit_card"] as const).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setTipoCartao(t)}
                            aria-pressed={tipoCartao === t}
                            className="rounded-xl border-2 py-2.5 text-sm font-extrabold"
                            style={{ borderColor: tipoCartao === t ? "#ff6a00" : "rgba(255,255,255,.16)", background: tipoCartao === t ? "rgba(255,106,0,.18)" : "rgba(255,255,255,.05)", color: "#fff" }}
                          >
                            {t === "credit_card" ? "Crédito" : "Débito"}
                          </button>
                        ))}
                      </div>
                      <label className="col-span-2 block min-w-0">
                        <span className={rotuloCls}>Número do cartão</span>
                        <div id="mm-form-checkout__cardNumber" className="input mp-secure-field w-full text-[#3f3530]" style={{ borderColor: "rgba(255,255,255,.35)" }} />
                      </label>
                      <label className="block min-w-0">
                        <span className={rotuloCls}>Validade</span>
                        <div id="mm-form-checkout__expirationDate" className="input mp-secure-field w-full text-[#3f3530]" style={{ borderColor: "rgba(255,255,255,.35)" }} />
                      </label>
                      <label className="block min-w-0">
                        <span className={rotuloCls}>CVV</span>
                        <div id="mm-form-checkout__securityCode" className="input mp-secure-field w-full text-[#3f3530]" style={{ borderColor: "rgba(255,255,255,.35)" }} />
                      </label>
                      <label className="col-span-2 block min-w-0">
                        <span className={rotuloCls}>Nome impresso no cartão</span>
                        <input id="mm-form-checkout__cardholderName" className={campoCls} autoComplete="cc-name" />
                      </label>
                      <label className="block min-w-0">
                        <span className={rotuloCls}>Documento</span>
                        <select id="mm-form-checkout__identificationType" className={campoCls} />
                      </label>
                      <label className="block min-w-0">
                        <span className={rotuloCls}>CPF do titular</span>
                        <input id="mm-form-checkout__identificationNumber" className={campoCls} inputMode="numeric" autoComplete="off" />
                      </label>
                      <input id="mm-form-checkout__cardholderEmail" type="hidden" value={email} readOnly />
                      {tipoCartao === "credit_card" && pedido.total_cents >= 10000 ? (
                        <label className="col-span-2 block min-w-0">
                          <span className={rotuloCls}>Parcelas</span>
                          <select id="mm-form-checkout__installments" className={campoCls} />
                        </label>
                      ) : (
                        <select id="mm-form-checkout__installments" className="hidden" aria-hidden="true" tabIndex={-1} />
                      )}
                      <select id="mm-form-checkout__issuer" className="hidden" aria-hidden="true" tabIndex={-1} />
                      {temMensal && (
                        <label className="col-span-2 flex items-start gap-2.5 rounded-2xl bg-white/[.06] border border-white/10 p-3.5 cursor-pointer min-w-0">
                          <input type="checkbox" checked={salvarCartao} onChange={(e) => setSalvarCartao(e.target.checked)} aria-label="Salvar cartão e renovar automaticamente todo mês" className="mt-0.5 w-5 h-5 shrink-0 accent-[#ff6a00]" />
                          <span className="text-sm font-bold text-white/90">Salvar cartão e renovar automaticamente todo mês</span>
                        </label>
                      )}
                      {cardMsg && (
                        <p className={`col-span-2 rounded-2xl border text-sm font-bold p-3 ${cardMsg.tipo === "erro" ? "bg-red-500/15 border-red-400/40 text-red-100" : "bg-amber-500/15 border-amber-400/40 text-amber-100"}`}>
                          {cardMsg.texto}
                        </p>
                      )}
                      <button type="submit" disabled={pagandoCartao} className="mm-ativar col-span-2 w-full rounded-2xl py-3.5 font-extrabold text-white disabled:opacity-50">
                        {pagandoCartao ? "Processando…" : `Pagar ${brlCents(pedido.total_cents)} no cartão`}
                      </button>
                    </form>
                  )}
                </div>
              )}

              <p className="text-center text-xs text-white/60 mt-4">🔒 Pagamento seguro · sem mensalidade obrigatória · cancela quando quiser</p>
              <div className="mt-2 flex items-center gap-2">
                <button onClick={onClose} className="flex-1 py-2 text-sm text-white/60 font-bold">Agora não</button>
                <WhatsIcon msg={waMsg} />
              </div>
            </>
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
                    <p className="text-[11px] text-[#7a6a63] mt-2 text-center">Confirmar abre o pagamento aqui mesmo: Pix ou cartão, sem sair da tela. A função acende na confirmação.</p>
                  </>
                )}
              </div>
              {erro && <p className="mt-3 rounded-2xl bg-red-500/15 border border-red-400/40 text-red-100 text-sm font-bold p-3">{erro}</p>}
              <p className="text-center text-xs text-white/60 mt-3">🔒 Sem mensalidade obrigatória · cancela quando quiser</p>
              <button onClick={confirmar} disabled={enviando || totalCents === null} className="mm-ativar mt-4 w-full rounded-2xl py-3.5 font-extrabold text-white disabled:opacity-50">
                {enviando ? "Confirmando…" : totalCents === null ? "Aguardando preço do servidor…" : `Confirmar pedido — ${brlCents(totalCents)}`}
              </button>
              <div className="mt-2 flex items-center gap-2">
                <button onClick={onClose} className="flex-1 py-2 text-sm text-white/60 font-bold">Agora não</button>
                <WhatsIcon msg={waMsg} />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}


// Subir de plano (28/12/2026, pedido do Guilherme): duas opções com copy
// forte de benefício, igual à página de vendas, caindo no mesmo checkout
// (pagamento Pix/cartão na mesma tela). Preços da página de vendas:
// Intermediário R$ 597 (6x R$ 99,50), Premium R$ 1.149,50 (5x R$ 229,90).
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

function PlanosModal({ storeName, onClose, onEscolher }: { storeName?: string; onClose: () => void; onEscolher: (plano: ItemCheckout) => void }) {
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
          <div className="mt-1 flex items-center gap-2">
            <button onClick={onClose} className="flex-1 py-2 text-sm text-white/70 font-bold">Agora não</button>
            <WhatsIcon msg={`Oi! Quero subir de plano na minha loja${storeName ? ` ${storeName}` : ""} pelo Máximo Menu.`} />
          </div>
        </div>
      </div>
    </div>
  );
}

function UpsellPopup({ card, onClose, onAtivar }: { card: UpsellCard | null; onClose: () => void; onAtivar: () => void }) {
  useEffect(() => {
    if (!card) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [card, onClose]);
  if (!card) return null;
  return (
    <div className="fixed inset-0 z-[95] grid place-items-center p-3 overflow-y-auto" role="dialog" aria-modal="true" aria-label={`Máximo Menu: ${card.titulo}`}>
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
          <p className="mt-5 text-2xl sm:text-3xl font-extrabold leading-tight">{card.icon} {card.titulo}</p>
          <p className="mt-2 text-sm text-white/80">{card.corpo}</p>
          <div className="mt-5 rounded-2xl bg-white/[.06] border border-white/10 p-4 space-y-2">
            {card.checks.map((c) => (
              <p key={c} className="text-sm flex gap-2"><span style={{ color: "#22c55e" }} className="font-extrabold">✓</span>{c}</p>
            ))}
          </div>
          <button onClick={onAtivar} className="mm-ativar mt-5 block w-full text-center rounded-2xl py-3.5 font-extrabold text-white">{card.cta}</button>
          <button onClick={onClose} className="mt-2 w-full py-2 text-sm text-white/70 font-bold">Agora não</button>
        </div>
      </div>
    </div>
  );
}

// Folha de venda do módulo (30/12/2026, pedido do Guilherme): tocar no
// card abre a venda — dor forte na frente, prévia visual de como fica,
// ganhos, valor por dia batendo no bolso e "cancela quando quiser" em
// destaque. O Ativar direto do card continua pra quem já decidiu.
// Trancado vende o Intermediário em vez de só barrar. Sem promessa de
// resultado garantido: a conta é "1 pedido/cliente a mais já paga".
type VendaModulo = {
  manchete: string;
  dor: string;
  ganhos: string[];
  ancora: string; // frase do valor por dia, específica da dor
  previaTitulo: string;
  previaSelo: string;
  previaLinhas: string[];
};
const VENDA_MODULO: Record<string, VendaModulo> = {
  cupom: {
    manchete: "Dia fraco parado é dinheiro parado.",
    dor: "A loja aberta, a equipe esperando — e o pedido não vem. Enquanto isso, a concorrência faz promoção e leva o cliente que era pra ser da sua loja.",
    ganhos: ["Cupom pronto pra puxar pedido justamente no dia fraco", "Campanha criada em minutos, sem depender de anúncio", "Cliente volta pelo desconto — e fica pelo sabor"],
    ancora: "pra encher o dia fraco: 1 pedido a mais no mês já pagou",
    previaTitulo: "🎟️ 10% OFF hoje na loja",
    previaSelo: "CUPOM ATIVO",
    previaLinhas: ["Código: VOLTA10", "Vale hoje até fechar", "Cliente aplica no pedido, sem digitar nada no WhatsApp"],
  },
  artes: {
    manchete: "Loja que some do feed some da cabeça do cliente.",
    dor: "Todo dia o cliente vê a concorrência postando — e a sua loja quieta. Quem aparece, vende. Quem some, é esquecido.",
    ganhos: ["Artes prontas e editáveis com o design da loja, todo mês", "Postar sem travar na criação e sem pagar designer", "Feed vivo chamando pedido toda semana"],
    ancora: "pra loja aparecer todo mês: 1 pedido vindo do feed já pagou",
    previaTitulo: "🎨 Arte do mês pronta pra postar",
    previaSelo: "EDITÁVEL NO CELULAR",
    previaLinhas: ["Troca foto e preço em minutos", "Com as cores e a cara da loja", "Pronta pra feed, story e status"],
  },
  tematica: {
    manchete: "Data forte não espera loja despreparada.",
    dor: "Páscoa, Dia das Mães, Natal: o cliente entra no clima e compra de quem entrou primeiro. Cardápio igual ao de todo dia, na data que mais vende, é dinheiro deixado na mesa.",
    ganhos: ["Modelos prontos de Páscoa, Dia das Mães, Natal e outras épocas fortes", "Estilo e design da época sem refazer a loja inteira", "Entrar na data vendendo — não correndo atrás quando já passou"],
    ancora: "pra loja entrar na época vendendo: 1 pedido da data forte já pagou",
    previaTitulo: "🐰 Páscoa chegou na loja!",
    previaSelo: "PRÉVIA · COMO FICA O CARDÁPIO",
    previaLinhas: ["🎄 Natal · 💐 Dia das Mães · 🐰 Páscoa", "Capa, cores e selos no clima da época", "Produtos da data em destaque no topo"],
  },
  relatorio: {
    manchete: "Quem não mede, chuta. E chute custa caro.",
    dor: "Sem saber o que mais vende, a loja gasta com o que não volta e deixa faltar justamente o que o cliente quer.",
    ganhos: ["O que mais vende e o que só ocupa espaço — sem achismo", "Dias fortes e ticket médio na mão", "Dinheiro colocado só onde volta"],
    ancora: "pra parar de chutar: 1 erro evitado no mês já pagou",
    previaTitulo: "📈 O que mais vendeu esta semana",
    previaSelo: "PRÉVIA · RELATÓRIO DA LOJA",
    previaLinhas: ["🏆 Produto campeão no topo", "📅 Dia mais forte da semana", "💰 Ticket médio dos pedidos"],
  },
  sumidos: {
    manchete: "Cliente que sumiu já está comprando de outro.",
    dor: "Todo dia que passa sem chamar de volta, ele acostuma na concorrência. Recuperar quem já comprava é a venda mais barata que existe — e a loja está deixando escapar.",
    ganhos: ["Lista de quem parou de comprar, com nome e tempo", "Mensagem pronta pra chamar de volta no WhatsApp", "Venda recuperada sem gastar um real com anúncio"],
    ancora: "pra um cliente voltar: recuperar 1 cliente no mês já pagou tudo",
    previaTitulo: "👥 Clientes pra recuperar hoje",
    previaSelo: "PRÉVIA · QUEM SUMIU",
    previaLinhas: ["Quem comprava toda semana e parou", "Mensagem de volta pronta pra enviar", "Sem anúncio, sem custo por clique"],
  },
  fidelidade: {
    manchete: "Vender uma vez é pouco. O lucro mora em quem volta.",
    dor: "Cliente novo custa caro pra conquistar. Se ele compra uma vez e nunca mais volta, a loja trabalha o dobro pra ganhar o mesmo.",
    ganhos: ["Pontos que fazem o cliente escolher a sua loja de novo", "Quem volta compra mais — e ainda indica", "Menos dependência de cliente novo todo mês"],
    ancora: "pra cliente voltar sozinho: 1 retorno a mais no mês já pagou",
    previaTitulo: "⭐ Faltam 2 pedidos pro prêmio",
    previaSelo: "PRÉVIA · PONTOS DO CLIENTE",
    previaLinhas: ["Pontos a cada compra, sem cartão de papel", "Prêmio que puxa o próximo pedido", "Cliente fiel na sua loja, não na concorrência"],
  },
  carrinho: {
    manchete: "Pedido montado e abandonado é venda escapando na porta.",
    dor: "A pessoa escolheu tudo, chegou na hora de fechar — e sumiu. Sem lembrete, aquela venda morre ali, todo dia.",
    ganhos: ["Lembrete automático pra voltar e fechar a compra", "Recupera venda que já estava quase feita", "Sem a equipe precisar correr atrás de ninguém"],
    ancora: "pra fechar venda escapando: 1 carrinho recuperado já pagou",
    previaTitulo: "🛒 Seu pedido está te esperando",
    previaSelo: "PRÉVIA · LEMBRETE AUTOMÁTICO",
    previaLinhas: ["Carrinho montado, faltou só fechar", "Lembrete na hora certa, sem spam", "Venda recuperada sem esforço manual"],
  },
  avaliacao: {
    manchete: "Cliente novo compra de quem outros já aprovaram.",
    dor: "Sem avaliação visível, quem nunca comprou fica com medo — e pede da loja que mostra prova. A sua qualidade precisa aparecer.",
    ganhos: ["Avaliação pedida na hora certa, logo após o pedido", "Prova social que ajuda a fechar a próxima venda", "Reputação crescendo sozinha, pedido a pedido"],
    ancora: "pra prova social vender por você: 1 cliente novo convencido já pagou",
    previaTitulo: "💬 ★★★★★ “Melhor da região!”",
    previaSelo: "PRÉVIA · AVALIAÇÃO NOVA",
    previaLinhas: ["Pedido entregue → avaliação pedida", "Estrelas visíveis pra quem chega", "Confiança que fecha pedido"],
  },
  "taxa-distancia": {
    manchete: "Entrega cobrada errada come o lucro calada.",
    dor: "Taxa igual pra perto e pra longe: ou a loja perde dinheiro na entrega distante, ou espanta o cliente de perto. Todo dia, sem fazer barulho.",
    ganhos: ["Taxa justa pela distância real de cada entrega", "Sem prejuízo escondido saindo do bolso da loja", "Cliente entende o valor e não reclama"],
    ancora: "pra entrega parar de comer lucro: 2 entregas certas já pagaram",
    previaTitulo: "🛵 Taxa certa por distância",
    previaSelo: "PRÉVIA · ENTREGA JUSTA",
    previaLinhas: ["Perto paga menos, longe paga o justo", "Calculado sozinho no pedido", "Lucro protegido em toda entrega"],
  },
};

function FolhaVenda({ modulo, trancado, onClose, onAtivar, onDesbloquear }: { modulo: Modulo; trancado: boolean; onClose: () => void; onAtivar: () => void; onDesbloquear: () => void }) {
  const v = VENDA_MODULO[modulo.id];
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  if (!v) return null;
  // Valor por dia honesto: 10/30=0,33 · 15/30=0,50 · 20/30=0,67.
  const porDia = (modulo.preco / 30).toFixed(2).replace(".", ",");
  const cor = trancado ? "#8b5cf6" : "#ff6a00";
  const corClara = trancado ? "#c4b5fd" : "#fdba74";
  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-label={modulo.nome}>
      <button aria-label="Fechar" onClick={onClose} className="absolute inset-0 bg-black/70" />
      <div className="relative w-full sm:max-w-md max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 text-white" style={{ background: trancado ? "linear-gradient(165deg,#2e1065,#111 55%)" : "linear-gradient(165deg,#1a0d00,#111 55%)", paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom))" }}>
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-white/25 sm:hidden" />
        <div className="flex items-start justify-between gap-3">
          <p className="text-4xl">{modulo.icon}</p>
          <button onClick={onClose} aria-label="Fechar" className="h-10 w-10 grid place-items-center rounded-full bg-white/10 font-extrabold">✕</button>
        </div>
        <p className="text-[11px] font-extrabold uppercase tracking-wide mt-1" style={{ color: corClara }}>{modulo.nome}{trancado ? " · 🔒 No Intermediário" : " · 🔥 Mais compradas"}</p>
        <h3 className="text-2xl sm:text-[28px] font-extrabold leading-tight mt-1.5">{v.manchete}</h3>
        <p className="text-sm text-white/85 mt-2 font-semibold">{v.dor}</p>

        {/* Prévia visual de como fica (modelo ilustrativo, rotulado) */}
        <div className="mt-4 rounded-3xl border-2 overflow-hidden" style={{ borderColor: cor, boxShadow: `0 14px 34px -14px ${cor}` }}>
          <div className="px-4 py-3" style={{ background: trancado ? "linear-gradient(135deg,#7c3aed,#4c1d95)" : "linear-gradient(135deg,#ff6a00,#ff3d00)" }}>
            <p className="text-[10px] font-extrabold uppercase tracking-widest text-white/85">{v.previaSelo}</p>
            <p className="font-extrabold text-lg leading-tight mt-0.5">{v.previaTitulo}</p>
          </div>
          <div className="bg-white text-[#3f3530] px-4 py-3 space-y-1.5">
            {v.previaLinhas.map((l) => (
              <p key={l} className="text-sm font-bold flex gap-2"><span style={{ color: cor }} className="font-extrabold shrink-0">▸</span>{l}</p>
            ))}
          </div>
        </div>

        <div className="mt-4 space-y-2">
          {v.ganhos.map((g) => (
            <p key={g} className="text-sm flex gap-2 font-semibold"><span className="font-extrabold shrink-0" style={{ color: "#22c55e" }}>✓</span>{g}</p>
          ))}
        </div>

        {trancado ? (
          <>
            <div className="mt-5 rounded-2xl bg-white/[.06] border border-white/10 p-4 text-center">
              <p className="text-sm font-bold text-white/90">Sozinha, valeria <strong>R$ {modulo.preco}/mês</strong> — só <strong style={{ color: corClara }}>R$ {porDia} por dia</strong> {v.ancora}.</p>
              <p className="text-sm font-bold text-white/90 mt-1.5">Mas isso não se aluga separado: vem <strong>incluso no Intermediário</strong>, junto de tudo o resto. 🔓</p>
            </div>
            <button onClick={onDesbloquear} className="mm-desbloquear mt-3 block w-full text-center rounded-2xl py-4 font-extrabold text-white">🔓 Desbloquear no Intermediário 👉</button>
          </>
        ) : (
          <>
            <div className="mt-5 rounded-2xl bg-white/[.06] border border-white/10 p-4 text-center">
              <p><span className="text-3xl font-extrabold">R$ {modulo.preco}/mês</span></p>
              <p className="text-sm font-extrabold mt-1" style={{ color: corClara }}>{modulo.preco === 15 ? `Só R$ ${porDia} por dia` : `Menos de R$ ${porDia} por dia`} {v.ancora}.</p>
              <p className="mt-2.5 inline-block rounded-full px-3.5 py-1.5 text-xs font-extrabold text-white" style={{ background: "#16a34a" }}>✓ Cancela quando quiser · sem multa · sem fidelidade</p>
            </div>
            <button onClick={onAtivar} className="mm-ativar mt-3 block w-full text-center rounded-2xl py-4 font-extrabold text-white">Ativar agora 👉</button>
          </>
        )}
        <button onClick={onClose} className="mt-2 w-full py-2 text-sm text-white/70 font-bold">Agora não</button>
      </div>
    </div>
  );
}

export default function MaximoMenu({ store, sumidosNomes, sinais }: { store: StoreInfo; sumidosNomes: string[]; sinais?: Omit<UpsellSignals, "sumidos"> }) {
  const plano = store.plan ?? "basico";
  const incluso = plano === "intermediario" || plano === "premium";
  const sumidos = sumidosNomes.length;
  const [popupCard, setPopupCard] = useState<UpsellCard | null>(null);
  const popupTemaRef = useRef<string | null>(null);
  const [checkout, setCheckout] = useState<ItemCheckout | null>(null);
  const [planos, setPlanos] = useState(false);
  const [folha, setFolha] = useState<Modulo | null>(null);
  // Módulos ativos da loja (store_modules): module_key -> active_until.
  // Se a tabela ainda não existir neste ambiente, erro silencioso e a
  // tela segue como antes (sem marcar ativo).
  const [ativos, setAtivos] = useState<Record<string, string | null>>({});
  const [ativosCarregados, setAtivosCarregados] = useState(false);
  const [recarregarAtivos, setRecarregarAtivos] = useState(0);

  useEffect(() => {
    let vivo = true;
    supabase
      .from("store_modules")
      .select("module_key,status,active_until")
      .eq("store_id", store.id)
      .then(({ data, error }) => {
        if (!vivo) return;
        setAtivosCarregados(true);
        if (error || !data) return;
        const agora = Date.now();
        const mapa: Record<string, string | null> = {};
        for (const linha of data as { module_key: string; status: string; active_until: string | null }[]) {
          const statusOk = ["ativa", "ativo", "active", "confirmada", "confirmado"].includes(normStatus(linha.status));
          const dentroDoPrazo = !linha.active_until || new Date(linha.active_until).getTime() > agora;
          if (statusOk && dentroDoPrazo) mapa[linha.module_key] = linha.active_until ?? null;
        }
        setAtivos(mapa);
      });
    return () => { vivo = false; };
  }, [store.id, recarregarAtivos]);

  const cuidadoAtivo = store.care_active || "cuidado" in ativos;
  const sumidosAtivo = incluso || "sumidos" in ativos;

  // Motor de pop-ups (29/12/2026): só do mês subsequente (30+ dias de
  // loja), dado real acima do limiar, 1/semana, dispensou silencia 14d,
  // temas intercalados, controle do dono na Central. Sem tabelas do motor
  // neste ambiente, nenhum pop-up automático (silêncio, nunca número falso).
  const registrarEvento = (theme: string, tipo: string, sinal?: number) => {
    void supabase.from("upsell_popup_events").insert({ store_id: store.id, theme_key: theme, event_type: tipo, signal_value: sinal ?? null });
  };
  useEffect(() => {
    if (!ativosCarregados || incluso) return;
    let vivo = true;
    (async () => {
      const [loja, cfg, evs] = await Promise.all([
        supabase.from("stores").select("created_at").eq("id", store.id).maybeSingle(),
        supabase.from("upsell_campaign_settings").select("theme_key,enabled,manual_store_id,manual_until"),
        supabase.from("upsell_popup_events").select("theme_key,event_type,created_at").eq("store_id", store.id).order("created_at", { ascending: false }).limit(50),
      ]);
      if (!vivo || cfg.error || evs.error) return;
      const disabled = new Set((cfg.data ?? []).filter((c: any) => !c.enabled).map((c: any) => c.theme_key));
      // Básico: cuidado R$10 já vem na contratação — pop-up nunca vende
      // cuidado de novo pra loja Básico (catálogo do servidor é R$30,
      // que é o cuidado do Intermediário).
      if (plano === "basico") disabled.add("cuidado");
      const manual = (cfg.data ?? []).find((c: any) => c.manual_store_id === store.id && c.manual_until && new Date(c.manual_until).getTime() > Date.now());
      const ativosSet = new Set(Object.keys(ativos));
      if (cuidadoAtivo) ativosSet.add("cuidado");
      const decisao = decideUpsell({
        storeCreatedAt: (loja.data as any)?.created_at ?? null,
        signals: { sumidos, pedidos30d: 0, receita30d: 0, clientesUnicos30d: 0, repetidos30d: 0, diasSemPedido7d: 0, ...(sinais ?? {}) },
        activeItems: ativosSet, disabledThemes: disabled,
        manualTheme: manual?.theme_key ?? null, events: evs.data ?? [],
      });
      if (!decisao.show) return;
      const t = setTimeout(() => {
        if (!vivo) return;
        popupTemaRef.current = decisao.card.theme;
        setPopupCard(decisao.card);
        registrarEvento(decisao.card.theme, "viu", decisao.card.sinal);
      }, 600);
      return () => clearTimeout(t);
    })();
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ativosCarregados]);

  const soma = MODULOS.reduce((a, m) => a + m.preco, 0);
  const ehBasico = plano === "basico";
  const precoCuidado = ehBasico ? 10 : 30;
  const itemCuidado = { id: "cuidado", nome: "Cuidado mensal", beneficio: ehBasico ? "Domínio, hospedagem e segurança pra loja ficar no ar, pronta pra receber pedido todo dia." : "Loja sempre no ar e pronta pra vender: backup, atualização, suporte e ajustes todo mês, sem perder tempo com parte técnica.", preco: precoCuidado, icon: "🦊" };
  const modulosOrdenados = ehBasico
    ? [...MODULOS].sort((a, b) => Number(ALUGAVEIS_BASICO.includes(b.id)) - Number(ALUGAVEIS_BASICO.includes(a.id)))
    : MODULOS;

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
        {/* Básico: cuidado R$10 já vem na contratação (decisão do Guilherme
            29/12/2026) — sem card de ativação aqui. */}
        {!ehBasico && (
        <div className="mt-5 rounded-2xl bg-white/[.06] border border-white/10 p-4 sm:p-5">
          <p className="text-xs font-extrabold uppercase tracking-wide" style={{ color: "#fdba74" }}>⭐ Item principal — o que mantém a loja vendendo</p>
          <h3 className="text-2xl font-extrabold mt-1">
            Cuidado mensal — {plano === "premium" ? "incluso no Premium" : `R$ ${precoCuidado}/mês`}
            {cuidadoAtivo ? <span style={{ color: "#22c55e" }}> ✓ Ativo</span> : null}
          </h3>
          <p className="text-sm text-white/80 mt-1">
            {plano === "premium"
              ? "No Premium o cuidado já vem junto do plano: loja sempre no ar, atualizada e com acompanhamento mais próximo pra crescer sem travar."
              : ehBasico
                ? "É o que mantém a loja no ar: domínio, hospedagem e segurança pra receber pedido todo dia, sem cair e sem vocês se preocuparem com parte técnica. Sem mensalidade obrigatória: ativa quem quer a loja sempre pronta pra vender."
                : "Loja fora do ar não vende. Backup, atualização, suporte e ajustes todo mês pra loja ficar sempre pronta pra receber pedido — sem vocês perderem tempo com parte técnica. Sem mensalidade obrigatória: ativa quem quer crescer sem travar."}
          </p>
          {!cuidadoAtivo && plano !== "premium" && (
            <button onClick={() => setCheckout(itemCuidado)}
              className="mm-ativar mt-4 inline-block rounded-2xl px-6 py-3.5 text-base font-extrabold text-white">
              Ativar o cuidado agora
            </button>
          )}
        </div>
        )}
      </div>

      {ehBasico && (
        <button onClick={() => setPlanos(true)} className="mm-leve w-full text-left rounded-3xl p-5 sm:p-6 mb-4 text-white border-[3px]" style={{ background: "linear-gradient(135deg,#1a0d00,#111 60%)", borderColor: "#ff6a00" }}>
          <span className="mm-novo inline-block rounded-full px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wide text-white">🔥 O caminho de quem cresce</span>
          <span className="block text-2xl sm:text-3xl font-extrabold leading-tight mt-3">TENHA TUDO. Num só plano. 👉</span>
          <span className="block text-sm text-white/85 mt-2 font-semibold">Relatório, clientes sumidos, fidelidade e TODAS as funções trabalhando juntas pela loja — sem alugar peça por peça, sem ficar pra trás. Clica e vê tudo que o Intermediário entrega.</span>
          <span className="mm-ativar inline-block mt-4 rounded-2xl px-6 py-3.5 text-base font-extrabold text-white">Ver tudo que tem no Intermediário 👉</span>
        </button>
      )}

      <p className="text-sm text-[#7a6a63] mb-3">
        {incluso
          ? "Funções novas — e no plano de vocês já vêm inclusas. É só usar pra vender mais."
          : "🔥 As mais compradas no Básico: ativem aqui mesmo, sem burocracia. O resto vem trancado — é o cérebro do negócio, e mora no Intermediário."}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 pt-2 min-w-0">
        {modulosOrdenados.map((m, i) => {
          const ativo = m.id in ativos;
          const ativoAte = ativos[m.id];
          const trancado = ehBasico && !ALUGAVEIS_BASICO.includes(m.id) && !ativo;
          return (
            <div key={m.id} onClick={ehBasico && !ativo ? () => setFolha(m) : undefined} role={ehBasico && !ativo ? "button" : undefined} className={`mm-card relative rounded-3xl border-2 bg-white p-4 sm:p-5 min-w-0 flex flex-col shadow-sm ${trancado ? "mm-card-trancado cursor-pointer" : ehBasico && !ativo ? "cursor-pointer" : ""}`} style={{ borderColor: ativo ? "rgba(34,197,94,.55)" : trancado ? "#7c3aed" : "rgba(255,106,0,.45)", animationDelay: `${i * 70}ms`, background: trancado ? "linear-gradient(160deg,#f5f3ff,#fff 55%)" : undefined }}>
              {trancado ? (
                <span className="mm-intermediario absolute -top-2.5 right-4 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-white">🔒 No Intermediário</span>
              ) : ativo ? (
                <span className="absolute -top-2.5 right-4 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-white border-0" style={{ background: "#16a34a" }}>✓ Ativo</span>
              ) : ehBasico ? (
                <span className="mm-novo absolute -top-2.5 right-4 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-white">🔥 Mais compradas</span>
              ) : m.emBreve ? (
                <span className="absolute -top-2.5 right-4 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-white border-0" style={{ background: "#57534e" }}>Em breve</span>
              ) : null}
              <p className="mm-icone text-3xl w-12 h-12 grid place-items-center rounded-2xl" style={{ background: trancado ? "rgba(124,58,237,.14)" : "rgba(255,106,0,.12)" }}>{m.icon}</p>
              <h3 className="font-extrabold text-[#3f3530] mt-3 leading-snug text-base">{m.nome}</h3>
              <p className="text-sm text-[#7a6a63] mt-1 flex-1">{m.beneficio}</p>
              {ehBasico && !ativo && <p className="text-xs font-extrabold mt-2" style={{ color: trancado ? "#7c3aed" : "#ff6a00" }}>👉 Toca pra ver o que a loja ganha</p>}
              <div className="flex items-center justify-between gap-2 mt-4 min-w-0">
                {trancado ? (
                  <>
                    <span className="text-sm font-extrabold" style={{ color: "#7c3aed" }}>🔒 Só no Intermediário{m.emBreve ? " · em breve" : ""}</span>
                    <span className="mm-desbloquear shrink-0 rounded-xl px-4 py-2.5 text-sm font-extrabold text-white">Desbloquear 👉</span>
                  </>
                ) : m.emBreve ? (
                  <>
                    <span className="font-extrabold text-lg text-[#a89a92] whitespace-nowrap">+R$ {m.preco}<span className="text-xs">/mês</span></span>
                    <WhatsIcon msg={`Oi! Quero saber quando o módulo ${m.nome} lançar no Máximo Menu pra minha loja${store.name ? ` ${store.name}` : ""}.`} />
                  </>
                ) : ativo ? (
                  <span className="text-sm font-extrabold" style={{ color: "#16a34a" }}>✓ Ativo</span>
                ) : incluso ? (
                  <span className="text-sm font-extrabold" style={{ color: "#16a34a" }}>✓ Incluso no plano</span>
                ) : (
                  <>
                    <span className="font-extrabold text-lg text-[#3f3530] whitespace-nowrap">+R$ {m.preco}<span className="text-xs text-[#7a6a63]">/mês</span></span>
                    <button onClick={(e) => { e.stopPropagation(); setCheckout(m); }}
                      className="mm-ativar shrink-0 rounded-xl px-5 py-2.5 h-auto text-sm font-extrabold text-white">
                      Ativar
                    </button>
                  </>
                )}
              </div>
              {trancado ? (
                <p className="text-[11px] mt-2 font-bold" style={{ color: "#7c3aed" }}>Função parada na loja — libera tudo de uma vez no Intermediário</p>
              ) : !m.emBreve && (
                <p className="text-[11px] mt-2 font-bold" style={{ color: ativo || incluso ? "#16a34a" : "#ff6a00" }}>
                  {ativo
                    ? ativoAte
                      ? `✓ Ativo até ${new Date(ativoAte).toLocaleDateString("pt-BR")}`
                      : "✓ Ativo na loja"
                    : incluso
                      ? "✓ Ativo no plano"
                      : "Não ativo — função parada na loja"}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {!incluso && (
        <div className="rounded-3xl p-5 mt-4 text-white" style={{ background: "#111" }}>
          <p className="font-extrabold text-lg leading-snug">
            TENHA TUDO num só plano — sem alugar peça por peça.
          </p>
          <p className="text-sm text-white/80 mt-1">
            No Intermediário vem tudo, tudo, tudo: relatório, clientes sumidos, fidelidade, cupom, temática, artes e o resto trabalhando junto pra loja crescer sem limite.
          </p>
          <button onClick={() => setPlanos(true)}
            className="mm-ativar mt-4 inline-block rounded-2xl px-6 py-3.5 text-base font-extrabold text-white">
            Quero tudo incluso — subir de plano
          </button>
        </div>
      )}

      <UpsellPopup card={popupCard}
        onClose={() => { if (popupCard) registrarEvento(popupCard.theme, "dispensou", popupCard.sinal); setPopupCard(null); }}
        onAtivar={() => { if (!popupCard) return; registrarEvento(popupCard.theme, "clicou", popupCard.sinal);
          const item = popupCard.itemId === "cuidado" ? itemCuidado : MODULOS.find((x) => x.id === popupCard.itemId);
          setPopupCard(null);
          if (ehBasico && popupCard.itemId !== "cuidado" && !ALUGAVEIS_BASICO.includes(popupCard.itemId)) setPlanos(true);
          else if (item) setCheckout(item); }} />
      {folha && <FolhaVenda modulo={folha} trancado={ehBasico && !ALUGAVEIS_BASICO.includes(folha.id)} onClose={() => setFolha(null)} onAtivar={() => { const m = folha; setFolha(null); setCheckout(m); }} onDesbloquear={() => { setFolha(null); setPlanos(true); }} />}
      {planos && <PlanosModal storeName={store.name} onClose={() => setPlanos(false)} onEscolher={(planoEscolhido) => { setPlanos(false); setCheckout(planoEscolhido); }} />}
      {checkout && (
        <Checkout
          item={checkout}
          storeId={store.id}
          storeName={store.name}
          ativos={{ ...ativos, ...(store.care_active ? { cuidado: null } : {}) }}
          onClose={() => { setCheckout(null); setRecarregarAtivos((n) => n + 1); }}
          onAtivado={() => { setRecarregarAtivos((n) => n + 1); if (popupTemaRef.current) { registrarEvento(popupTemaRef.current, "comprou"); popupTemaRef.current = null; } }}
        />
      )}
    </div>
  );
}
