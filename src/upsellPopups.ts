// Motor de pop-ups de upsell (estratégia Guilherme, 29/12/2026).
// Regras duras: só do mês subsequente (loja com 30+ dias), gatilho com
// dado REAL da loja (número inventado nunca), teto 1 pop-up/semana,
// dispensou = silêncio 14 dias naquele tema, temas intercalados por
// semana. WhatsApp fora desta etapa (desenho no tasks.md da estratégia).
export type UpsellTheme = "sumidos" | "relatorio" | "cupom" | "fidelidade" | "tematica" | "artes" | "cuidado";
export type UpsellSignals = {
  sumidos: number;          // clientes sem comprar há 30+ dias
  pedidos30d: number;       // pedidos nos últimos 30 dias
  receita30d: number;       // R$ nos últimos 30 dias
  clientesUnicos30d: number;
  repetidos30d: number;     // clientes com 2+ pedidos em 30d
  diasSemPedido7d: number;  // dias da última semana sem nenhum pedido
};
export type UpsellEvent = { theme_key: string; event_type: string; created_at: string };
export type UpsellCard = {
  theme: UpsellTheme; itemId: string; icon: string; preco: number;
  titulo: string; corpo: string; checks: string[]; cta: string; sinal: number;
};

export const UPSELL_MIN_STORE_DAYS = 30;
export const UPSELL_WEEK_MS = 7 * 864e5;
export const UPSELL_DISMISS_MS = 14 * 864e5;
// Ordem de intercalação semanal (semana do ano escolhe o tema da vez;
// se o tema da semana não tem dado, tenta os seguintes na ordem).
export const UPSELL_ROTATION: UpsellTheme[] = ["sumidos", "relatorio", "cupom", "fidelidade", "tematica", "artes", "cuidado"];

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

// Cada tema só dispara com limiar real mínimo — abaixo disso, silêncio.
export function upsellCard(theme: UpsellTheme, s: UpsellSignals): UpsellCard | null {
  switch (theme) {
    case "sumidos":
      if (s.sumidos < 5) return null;
      return { theme, itemId: "sumidos", icon: "👥", preco: 15, sinal: s.sumidos,
        titulo: `${s.sumidos} clientes sumiram e pararam de comprar na sua loja`,
        corpo: "Cada mês parado, esse cliente esfria mais — e pode já estar comprando de outro. É a venda mais fácil de recuperar: já conhece a loja, só precisa ser chamado de volta.",
        checks: ["Lista de quem sumiu, com nome e WhatsApp", "Mensagem pronta pra chamar de volta e vender de novo", "Cupom pra dar o empurrão final na compra"],
        cta: `Recuperar esses ${s.sumidos} clientes — +R$ 15/mês` };
    case "relatorio":
      if (s.pedidos30d < 20) return null;
      return { theme, itemId: "relatorio", icon: "📈", preco: 10, sinal: s.pedidos30d,
        titulo: `${s.pedidos30d} pedidos em 30 dias — e vocês sabem quais deram lucro?`,
        corpo: `Foram ${brl(s.receita30d)} em pedidos no mês. Quem não mede, chuta — e chute custa caro. O relatório mostra o que mais vende, os dias fortes e o ticket médio.`,
        checks: ["Produtos campeões e dias fortes do mês", "Ticket médio real da loja", "Onde colocar esforço pra vender mais"],
        cta: "Enxergar meu dinheiro — +R$ 10/mês" };
    case "cupom":
      if (s.diasSemPedido7d < 2 || s.pedidos30d < 10) return null;
      return { theme, itemId: "cupom", icon: "🎟️", preco: 10, sinal: s.diasSemPedido7d,
        titulo: `${s.diasSemPedido7d} dias sem nenhum pedido na última semana`,
        corpo: "Dia fraco parado é dinheiro parado. Cupom e campanha puxam pedido justamente no dia que a loja mais precisa — sem depender de sorte.",
        checks: ["Cupom pronto pra dia fraco", "Campanha pra chamar pedido na hora certa", "Cliente volta pelo desconto e fica pelo sabor"],
        cta: "Lotar o dia fraco — +R$ 10/mês" };
    case "fidelidade":
      if (s.repetidos30d < 5) return null;
      return { theme, itemId: "fidelidade", icon: "⭐", preco: 15, sinal: s.repetidos30d,
        titulo: `${s.repetidos30d} clientes já compraram 2+ vezes no mês`,
        corpo: "Vender uma vez é pouco: o lucro está em quem volta. Fidelidade transforma quem já gosta da loja em cliente que escolhe vocês de novo, não a concorrência.",
        checks: ["Pontos a cada compra, sem papelzinho", "Recompensa que faz voltar", "Cliente fiel comprando mais vezes"],
        cta: "Prender quem já volta — +R$ 15/mês" };
    case "tematica":
      if (s.pedidos30d < 15) return null;
      return { theme, itemId: "tematica", icon: "🎉", preco: 20, sinal: s.pedidos30d,
        titulo: "A próxima data forte não espera a loja se arrumar",
        corpo: `Com ${s.pedidos30d} pedidos no mês, a loja já tem movimento pra aproveitar época. Modelos prontos com estilo e design da data pra entrar vendendo, não correndo atrás.`,
        checks: ["Estilo e design prontos pra cada época", "Loja no clima da data em minutos", "Quem aparece primeiro, vende primeiro"],
        cta: "Entrar na época vendendo — +R$ 20/mês" };
    case "artes":
      if (s.clientesUnicos30d < 15) return null;
      return { theme, itemId: "artes", icon: "🎨", preco: 20, sinal: s.clientesUnicos30d,
        titulo: `${s.clientesUnicos30d} clientes no mês — e quantos viram a loja no feed?`,
        corpo: "Loja que some do feed some da cabeça do cliente. Artes do mês com modelos prontos e o design da loja, pra postar e chamar pedido sem travar na criação.",
        checks: ["Artes prontas e editáveis todo mês", "Design da loja em cada post", "Presença que chama pedido"],
        cta: "Aparecer todo mês — +R$ 20/mês" };
    case "cuidado":
      if (s.pedidos30d < 10) return null;
      return { theme, itemId: "cuidado", icon: "🦊", preco: 30, sinal: s.pedidos30d,
        titulo: "Loja vendendo todo mês não pode ficar fora do ar",
        corpo: `São ${s.pedidos30d} pedidos em 30 dias dependendo do cardápio no ar. Cuidado mensal: backup, atualização, suporte e ajustes — vocês vendendo, a parte técnica com a gente.`,
        checks: ["Loja sempre no ar e atualizada", "Backup e ajustes todo mês", "Suporte pra crescer sem travar"],
        cta: "Cuidar da minha loja — R$ 30/mês" };
  }
}

export type UpsellDecision =
  | { show: true; card: UpsellCard }
  | { show: false; reason: string };

// Decisão completa: idade da loja, módulo já ativo/incluso, tema desligado
// pelo dono (Central), teto semanal, silêncio pós-dispensa, rotação.
export function decideUpsell(opts: {
  storeCreatedAt: string | null;
  signals: UpsellSignals;
  activeItems: Set<string>;       // módulos/cuidado já ativos ou inclusos
  disabledThemes: Set<string>;    // controle do Guilherme na Central
  manualTheme?: string | null;    // disparo manual dele (fura rotação, não fura idade/dado)
  events: UpsellEvent[];          // histórico viu/dispensou desta loja
  now?: number;
}): UpsellDecision {
  const now = opts.now ?? Date.now();
  const born = opts.storeCreatedAt ? new Date(opts.storeCreatedAt).getTime() : NaN;
  if (!Number.isFinite(born) || now - born < UPSELL_MIN_STORE_DAYS * 864e5)
    return { show: false, reason: "loja no primeiro mês — nada de pop-up pra não assustar" };
  const lastShown = Math.max(0, ...opts.events.filter((e) => e.event_type === "viu").map((e) => new Date(e.created_at).getTime()));
  if (now - lastShown < UPSELL_WEEK_MS)
    return { show: false, reason: "teto de 1 pop-up por semana" };
  const silenced = new Set(opts.events
    .filter((e) => e.event_type === "dispensou" && now - new Date(e.created_at).getTime() < UPSELL_DISMISS_MS)
    .map((e) => e.theme_key));
  const week = Math.floor(now / UPSELL_WEEK_MS);
  const order = opts.manualTheme
    ? [opts.manualTheme as UpsellTheme, ...UPSELL_ROTATION.filter((t) => t !== opts.manualTheme)]
    : UPSELL_ROTATION.map((_, i) => UPSELL_ROTATION[(week + i) % UPSELL_ROTATION.length]);
  for (const theme of order) {
    if (opts.disabledThemes.has(theme) || silenced.has(theme)) continue;
    const card = upsellCard(theme, opts.signals);
    if (!card || opts.activeItems.has(card.itemId)) continue;
    return { show: true, card };
  }
  return { show: false, reason: "nenhum tema com dado real acima do limiar" };
}
