import { useEffect, useState } from "react";
import type { StoreInfo } from "./Intermediario";

// Aba "Máximo Menu" (28/12/2026): vitrine de módulos dentro do painel.
// Modelo: vende uma vez, sem mensalidade obrigatória; o painel é o upsell.
// Básico aluga módulos por mês; Intermediário já inclui; Premium inclui/sobe.
// Ativação nesta etapa é via WhatsApp (sem checkout). Chatbot e agendamento
// NÃO entram (decisão do Guilherme).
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

type Modulo = { id: string; icon: string; nome: string; beneficio: string; preco: number };
// Copy (correção do Guilherme, 28/12/2026): benefício na frente, linguagem
// de venda — vender mais, crescer, modelos prontos; sempre estilo/design.
// Plural/neutro, sem promessa de resultado garantido.
export const MODULOS: Modulo[] = [
  { id: "relatorio", icon: "📈", nome: "Relatório de vendas detalhado", beneficio: "Cresça com número na mão: descubra o que mais vende, os melhores dias e o ticket médio pra investir onde dá retorno.", preco: 10 },
  { id: "sumidos", icon: "👥", nome: "Clientes sumidos", beneficio: "Venda de novo pra quem já comprou: veja quem sumiu e chame de volta com mensagem pronta, sem gastar com anúncio.", preco: 15 },
  { id: "tematica", icon: "🎉", nome: "Loja temática sazonal", beneficio: "Venda mais nas datas que movimentam o comércio: modelos prontos com estilo e design de Páscoa, Dia das Mães, Natal e outras épocas fortes.", preco: 20 },
  { id: "artes", icon: "🎨", nome: "Artes do mês", beneficio: "Apareça todo mês sem perder tempo criando: modelos prontos e editáveis com o design da loja, pra postar e chamar pedido.", preco: 20 },
  { id: "cupom", icon: "🎟️", nome: "Cupom e campanha", beneficio: "Movimente os dias fracos e venda mais: cupons e campanhas prontas pra atrair pedidos quando a loja precisa.", preco: 10 },
  { id: "fidelidade", icon: "⭐", nome: "Fidelidade", beneficio: "Transforme compra em retorno: quem junta ponto volta pra trocar — e cliente que volta compra de novo.", preco: 15 },
  { id: "carrinho", icon: "🛒", nome: "Recuperação de carrinho", beneficio: "Não perca venda quase fechada: quem montou o pedido e não finalizou recebe um lembrete pra concluir a compra.", preco: 15 },
  { id: "avaliacao", icon: "💬", nome: "Avaliação pós-pedido", beneficio: "Construa confiança pra vender mais: depois da entrega, quem comprou recebe o pedido de avaliação e a loja ganha prova social.", preco: 10 },
  { id: "taxa-distancia", icon: "🛵", nome: "Taxa por distância", beneficio: "Proteja o lucro de cada entrega: taxa calculada pela distância, sem cobrar errado nem sair no prejuízo.", preco: 10 },
];

function ModulePopup({ open, sumidos, onClose }: { open: boolean; sumidos: number; onClose: () => void }) {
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
            São pessoas que já compraram e já conhecem a loja — a venda mais fácil de recuperar.
            Com o módulo Clientes sumidos, vocês veem quem sumiu e chamam de volta todo mês.
          </p>
          <div className="mt-5 rounded-2xl bg-white/[.06] border border-white/10 p-4 space-y-2">
            {checks.map((c) => (
              <p key={c} className="text-sm flex gap-2"><span style={{ color: "#22c55e" }} className="font-extrabold">✓</span>{c}</p>
            ))}
          </div>
          <a href={wa("Oi! Quero ativar o módulo Clientes sumidos (+R$ 15/mês) na minha loja pelo Máximo Menu.")}
            target="_blank" rel="noreferrer"
            className="mt-5 block text-center rounded-2xl py-3.5 font-extrabold text-white" style={{ background: "#ff6a00" }}>
            Ativar por +R$ 15/mês
          </a>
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
      <div className="rounded-3xl p-5 sm:p-7 text-white mb-4" style={{ background: "#111" }}>
        <div className="flex items-center gap-3 min-w-0">
          <img src="/maximo-menu-logo.svg" alt="Máximo Menu" className="h-14 w-14 rounded-2xl object-cover shrink-0" />
          <div className="min-w-0">
            <h2 className="text-xl sm:text-2xl font-extrabold leading-tight">Máximo Menu</h2>
            <p className="text-xs sm:text-sm" style={{ color: "#fdba74" }}>Recursos pra vender mais e fazer a loja crescer, num lugar só.</p>
          </div>
        </div>
        <div className="mt-5 rounded-2xl bg-white/[.06] border border-white/10 p-4 sm:p-5">
          <p className="text-xs font-extrabold uppercase tracking-wide" style={{ color: "#fdba74" }}>Item principal</p>
          <h3 className="text-2xl font-extrabold mt-1">
            Cuidado mensal — {plano === "premium" ? "incluso no Premium" : "R$ 30/mês"}
            {store.care_active ? <span style={{ color: "#22c55e" }}> ✓ ativo</span> : null}
          </h3>
          <p className="text-sm text-white/80 mt-1">
            {plano === "premium"
              ? "No Premium o cuidado já vem junto do plano: loja sempre no ar, atualizada e com acompanhamento mais próximo pra crescer sem travar."
              : "Loja sempre no ar e pronta pra vender: backup, atualização, suporte e ajustes pequenos todo mês, sem vocês perderem tempo com parte técnica. Igual pra Básico e Intermediário, sem mensalidade obrigatória: ativa quem quer."}
          </p>
          {!store.care_active && plano !== "premium" && (
            <a href={wa(`Oi! Quero ativar o cuidado mensal do Máximo Menu (R$ 30/mês) pra minha loja${store.name ? ` ${store.name}` : ""}.`)}
              target="_blank" rel="noreferrer"
              className="mt-4 inline-block rounded-2xl px-5 py-3 font-extrabold text-white" style={{ background: "#ff6a00" }}>
              Ativar o cuidado
            </a>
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
          <p className="text-sm font-bold mt-2" style={{ color: "#ff6a00" }}>Toque pra ver como destravar a lista 👉</p>
        </button>
      )}

      <p className="text-sm text-[#7a6a63] mb-3">
        {incluso
          ? "No plano de vocês, estes módulos já vêm inclusos. É só usar."
          : "No Básico, cada módulo é alugado por mês: escolham só o que ajuda a loja a vender mais e crescer. Ativação pelo WhatsApp, sem burocracia."}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 min-w-0">
        {MODULOS.map((m) => (
          <div key={m.id} className="rounded-3xl border border-[var(--loja-border)] bg-white p-4 sm:p-5 min-w-0 flex flex-col">
            <p className="text-3xl">{m.icon}</p>
            <h3 className="font-extrabold text-[#3f3530] mt-2 leading-snug">{m.nome}</h3>
            <p className="text-sm text-[#7a6a63] mt-1 flex-1">{m.beneficio}</p>
            <div className="flex items-center justify-between gap-2 mt-4 min-w-0">
              {incluso ? (
                <span className="text-sm font-extrabold" style={{ color: "#16a34a" }}>✓ Incluso no plano</span>
              ) : (
                <>
                  <span className="font-extrabold text-[#3f3530] whitespace-nowrap">+R$ {m.preco}<span className="text-xs text-[#7a6a63]">/mês</span></span>
                  <a href={wa(`Oi! Quero ativar o módulo ${m.nome} (+R$ ${m.preco}/mês) na minha loja${store.name ? ` ${store.name}` : ""} pelo Máximo Menu.`)}
                    target="_blank" rel="noreferrer"
                    className="shrink-0 rounded-xl px-4 py-2 text-sm font-extrabold text-white" style={{ background: "#ff6a00" }}>
                    Ativar
                  </a>
                </>
              )}
            </div>
            <p className="text-[11px] mt-2 text-[#9a8a83]">{incluso ? "Ativo" : "Não ativo"}</p>
          </div>
        ))}
      </div>

      {!incluso && (
        <div className="rounded-3xl p-5 mt-4 text-white" style={{ background: "#111" }}>
          <p className="font-extrabold text-lg leading-snug">
            Querem todos os recursos pra vender mais? Alugando tudo, são R$ {soma}/mês. No Intermediário, isso já vem incluso.
          </p>
          <p className="text-sm text-white/80 mt-1">
            Quem aluga 4 ou 5 módulos já está perto do valor de subir de plano — e no Intermediário a loja ganha tudo de uma vez pra crescer sem limite de módulo.
          </p>
          <a href={wa("Oi! Quero saber como subir minha loja pro plano Intermediário do Máximo Menu.")}
            target="_blank" rel="noreferrer"
            className="mt-4 inline-block rounded-2xl px-5 py-3 font-extrabold text-white" style={{ background: "#ff6a00" }}>
            Quero subir de plano
          </a>
        </div>
      )}

      <ModulePopup open={popup} sumidos={sumidos} onClose={() => setPopup(false)} />
    </div>
  );
}
