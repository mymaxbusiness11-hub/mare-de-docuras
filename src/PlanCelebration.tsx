import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import type { StoreInfo } from "./Intermediario";
import { fireLojaConfetti } from "./components/componentes15";

type Change = { id: string; from_plan: string; to_plan: string; changed_at: string; seen_at: string | null; dismissed_at: string | null };

const GAINS: Record<string, string[]> = {
  intermediario: [
    "Dashboard de vendas e relatório de mais vendidos",
    "Cupons e fidelidade para clientes voltarem",
    "Finanças: entrou, saiu, resultado e a receber",
    "Melhores clientes e clientes sumidos pelo WhatsApp",
    "Agendamento, meta do mês e funcionários",
    "Tudo do Básico continua: produtos, pedidos e link intactos",
  ],
  premium: [
    "Tudo do Intermediário, sem tirar nada",
    "10 artes editáveis por mês no painel",
    "Tema sazonal e revisão mensal da loja",
    "Campanhas de WhatsApp e mentoria de Instagram/anúncios",
    "Avaliações pós-pedido e carrinho abandonado",
    "Suporte prioritário e relatório mensal com recomendação",
  ],
};
const LABEL: Record<string, string> = { basico: "Básico", intermediario: "Intermediário", premium: "Premium" };

export default function PlanCelebration({ store }: { store: StoreInfo }) {
  const [change, setChange] = useState<Change | null>(null);
  const [popup, setPopup] = useState(false);

  useEffect(() => {
    void (async () => {
      const { data } = await supabase.from("plan_changes").select("*")
        .eq("store_id", store.id).is("dismissed_at", null)
        .order("changed_at", { ascending: false }).limit(1).maybeSingle();
      if (data) { setChange(data as Change); setPopup(!(data as Change).seen_at); }
    })();
  }, [store.id]);

  // Confete nas cores da loja quando o popup de parabéns abre.
  useEffect(() => { if (popup) { const t = setTimeout(fireLojaConfetti, 250); return () => clearTimeout(t); } }, [popup]);

  if (!change) return null;
  const gains = GAINS[change.to_plan] ?? [];
  async function ack(dismiss: boolean) {
    await supabase.rpc("ack_plan_change", { p_id: change!.id, p_dismiss: dismiss });
    if (dismiss) setChange(null); else { setPopup(false); setChange({ ...change!, seen_at: new Date().toISOString() }); }
  }

  return (
    <>
      {!popup && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[var(--loja-primary)] text-white px-4 py-3">
          <span className="text-sm"><b>Sua loja cresceu</b> — agora no plano {LABEL[change.to_plan] ?? change.to_plan}, com tudo liberado no painel.</span>
          <span className="flex gap-2">
            <button className="rounded-xl bg-white text-[#c2410c] px-3 py-1.5 text-xs font-bold" onClick={() => setPopup(true)}>Ver o que ganhei</button>
            <button className="rounded-xl border border-white/60 px-3 py-1.5 text-xs font-bold" onClick={() => void ack(true)}>Fechar</button>
          </span>
        </div>
      )}
      {popup && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-3 overflow-x-hidden">
          <div className="w-full max-w-md rounded-3xl bg-[var(--loja-soft)] text-[#3F3530] border border-[var(--loja-border)] p-6 shadow-2xl">
            <p className="text-3xl mb-2">🎉</p>
            <h2 className="text-xl font-extrabold mb-1">Parabéns! <b>Sua loja cresceu.</b></h2>
            <p className="text-sm opacity-80 mb-4">
              Você saiu do {LABEL[change.from_plan] ?? change.from_plan} para o <b>{LABEL[change.to_plan] ?? change.to_plan}</b> —
              produtos, pedidos e link continuam os mesmos, só o painel ganhou força.
            </p>
            <ul className="space-y-1.5 text-sm mb-5">
              {gains.map((g) => <li key={g}><span className="text-green-400 font-bold">✓</span> {g}</li>)}
            </ul>
            <button className="w-full rounded-2xl bg-[var(--loja-primary)] py-3 font-extrabold" onClick={() => void ack(false)}>
              Atualizar e usar o plano novo
            </button>
            <button className="w-full py-2 text-sm opacity-70" onClick={() => void ack(true)}>Agora não</button>
          </div>
        </div>
      )}
    </>
  );
}
