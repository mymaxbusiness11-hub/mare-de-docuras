import { useCallback, useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import type { StoreInfo } from "./Intermediario";
import CareArtworks from "./CareArtworks";

type Row = Record<string, any>;
type Tab = "artes" | "sazonal" | "campanhas" | "instagram" | "avaliacoes" | "carrinho" | "suporte" | "relatorio";
const TABS: [Tab, string][] = [["artes","🎨 Artes do mês"],["sazonal","🎄 Tema sazonal"],["campanhas","📣 Campanhas"],["instagram","📸 Instagram e anúncios"],["avaliacoes","⭐ Avaliações"],["carrinho","🛒 Carrinho abandonado"],["suporte","🚨 Suporte prioritário"],["relatorio","🗂️ Relatório mensal"]];
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const num = (v: any) => Number(v ?? 0);

export default function Premium({ store }: { store: StoreInfo }) {
  const [tab, setTab] = useState<Tab>("artes");
  const [data, setData] = useState<Record<string, Row[]>>({});
  const [msg, setMsg] = useState(""); const [form, setForm] = useState<Row>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const tables = ["care_artworks","seasonal_themes","campaigns","social_metrics","reviews","abandoned_carts","support_tickets","monthly_reports","orders","customers"];
    const res = await Promise.all(tables.map((t) => supabase.from(t).select("*").eq("store_id", store.id).order("created_at", { ascending: false }).limit(200)));
    const out: Record<string, Row[]> = {};
    tables.forEach((t, i) => { out[t] = res[i].data ?? []; });
    setData(out);
    const err = res.find((r) => r.error)?.error;
    if (err) setMsg("Erro ao carregar: " + err.message);
    setLoading(false);
  }, [store.id]);
  useEffect(() => { void load(); }, [load]);

  async function insert(table: string, payload: Row, ok: string) {
    const { error } = await supabase.from(table).insert({ store_id: store.id, ...payload });
    setMsg(error ? "Erro: " + error.message : ok); if (!error) { setForm({}); await load(); }
  }
  async function patch(table: string, id: string, payload: Row) {
    const { error } = await supabase.from(table).update(payload).eq("id", id).eq("store_id", store.id);
    setMsg(error ? "Erro: " + error.message : "Atualizado."); if (!error) await load();
  }
  const input = "w-full rounded-xl border border-gray-200 px-3 py-2 text-sm";
  const card = "rounded-2xl bg-white border border-[var(--loja-border)] p-4 shadow-sm";
  const btn = "rounded-xl bg-[var(--loja-primary)] text-white px-4 py-2 text-sm font-bold";
  const monthOrders = (data.orders ?? []).filter((o) => { const d = new Date(o.created_at); const n = new Date(); return d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear() && o.status !== "cancelled"; });
  const monthRevenue = monthOrders.reduce((s, o) => s + num(o.total), 0);
  const avgRating = (data.reviews ?? []).filter((r) => r.rating).length
    ? (data.reviews ?? []).reduce((s, r) => s + num(r.rating), 0) / (data.reviews ?? []).filter((r) => r.rating).length : 0;

  return (
    <div className="mb-6 max-w-full overflow-x-hidden">
      <div className="rounded-2xl bg-[var(--loja-soft)] text-[#3F3530] border border-[var(--loja-border)] p-4 mb-4">
        <p className="font-extrabold">🚀 Crescimento — Premium</p>
        <p className="text-sm opacity-80">Tudo do Intermediário, mais o cuidado com marca, campanhas e clientes voltando.</p>
      </div>
      <div className="flex flex-wrap gap-2 mb-4">
        {TABS.map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-full px-3 py-2 text-xs font-bold ${tab === k ? "bg-[var(--loja-primary)] text-white" : "bg-[var(--loja-soft)] text-gray-700 border border-[var(--loja-border)]"}`}>{label}</button>
        ))}
      </div>
      {msg && <div className="mb-4 rounded-xl bg-[var(--loja-soft)] text-gray-800 px-4 py-3 text-sm">{msg}</div>}
      {loading && <p className="text-sm text-gray-500">Carregando…</p>}

      {tab === "artes" && (
        <div className={card}><h3 className="font-bold mb-2">🎨 Artes do mês (10 editáveis)</h3>
          <p className="text-sm text-gray-500 mb-3">Entregues aqui no painel; o WhatsApp só avisa quando chegam. Editar, baixar em PNG e copiar a legenda pronta pra postar.</p>
          <CareArtworks storeId={store.id} artworks={data.care_artworks ?? []} careActive={store.care_active}
            onChanged={load} onMsg={setMsg} />
        </div>
      )}

      {tab === "sazonal" && (<>
        <form className={`${card} grid sm:grid-cols-4 gap-2 mb-4`} onSubmit={(e) => { e.preventDefault(); void insert("seasonal_themes", { name: form.name, starts_on: form.starts_on || null, ends_on: form.ends_on || null, notes: form.notes || null }, "Tema sazonal salvo."); }}>
          <input required placeholder="Época (ex: Natal)" className={input} value={form.name || ""} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input type="date" className={input} value={form.starts_on || ""} onChange={(e) => setForm({ ...form, starts_on: e.target.value })} />
          <input type="date" className={input} value={form.ends_on || ""} onChange={(e) => setForm({ ...form, ends_on: e.target.value })} />
          <button className={btn}>Salvar tema</button>
        </form>
        <div className={card}>{(data.seasonal_themes ?? []).map((t) => (
          <div key={t.id} className="flex flex-wrap justify-between gap-2 py-2 border-b last:border-0 text-sm">
            <span>{t.name} <span className="text-gray-400 whitespace-nowrap">{t.starts_on ?? ""} → {t.ends_on ?? ""}</span></span>
            <button className="text-xs underline font-bold" onClick={() => void patch("seasonal_themes", t.id, { active: !t.active })}>{t.active ? "✅ ativo — desativar" : "ativar na loja"}</button>
          </div>))}{!(data.seasonal_themes ?? []).length && <p className="text-sm text-gray-500">Nenhum tema sazonal ainda (Páscoa, Natal, Carnaval…).</p>}</div>
      </>)}

      {tab === "campanhas" && (<>
        <form className={`${card} grid sm:grid-cols-3 gap-2 mb-4`} onSubmit={(e) => { e.preventDefault(); void insert("campaigns", { title: form.title, message: form.message || null, coupon_code: form.coupon_code ? String(form.coupon_code).toUpperCase() : null, audience_count: (data.customers ?? []).length }, "Campanha salva como rascunho."); }}>
          <input required placeholder="Nome da campanha" className={input} value={form.title || ""} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <input placeholder="Mensagem pronta" className={input} value={form.message || ""} onChange={(e) => setForm({ ...form, message: e.target.value })} />
          <input placeholder="Cupom (opcional)" className={input} value={form.coupon_code || ""} onChange={(e) => setForm({ ...form, coupon_code: e.target.value })} />
          <button className={btn}>Salvar campanha</button>
          <p className="text-xs text-gray-500 sm:col-span-2">Público atual: {(data.customers ?? []).length} clientes com WhatsApp salvo. Envio é feito com cuidado, sem disparo em massa.</p>
        </form>
        <div className={card}>{(data.campaigns ?? []).map((c) => (
          <div key={c.id} className="py-2 border-b last:border-0 text-sm">
            <div className="flex flex-wrap justify-between gap-2"><b>{c.title}</b><span>{c.status}{c.coupon_code ? ` · ${c.coupon_code}` : ""}</span></div>
            {c.message && <p className="text-gray-500">{c.message}</p>}
            <div className="flex gap-2 mt-1">
              {c.message && <button className="text-xs underline" onClick={() => void navigator.clipboard.writeText(c.message).then(() => setMsg("Mensagem copiada."))}>copiar mensagem</button>}
              {c.status !== "enviada" && <button className="text-xs underline font-bold" onClick={() => void patch("campaigns", c.id, { status: "enviada", sent_at: new Date().toISOString() })}>marcar como enviada</button>}
            </div>
          </div>))}{!(data.campaigns ?? []).length && <p className="text-sm text-gray-500">Nenhuma campanha ainda.</p>}</div>
      </>)}

      {tab === "instagram" && (<>
        <div className={`${card} mb-4`}><h3 className="font-bold mb-1">Instagram e anúncios</h3>
          <p className="text-sm text-gray-500">Registro do mês feito junto com a mentoria — sem integração automática prometida. Os números abaixo são os que foram anotados.</p></div>
        <form className={`${card} grid sm:grid-cols-5 gap-2 mb-4`} onSubmit={async (e) => { e.preventDefault();
          const month = new Date(); month.setDate(1);
          const { error } = await supabase.from("social_metrics").upsert({ store_id: store.id, month: month.toISOString().slice(0,10), followers: Number(form.followers) || null, reach: Number(form.reach) || null, ad_spend: num(form.ad_spend) || null, ad_clicks: Number(form.ad_clicks) || null, notes: form.notes || null }, { onConflict: "store_id,month" });
          setMsg(error ? "Erro: " + error.message : "Números do mês salvos."); if (!error) await load(); }}>
          <input type="number" placeholder="Seguidores" className={input} value={form.followers || ""} onChange={(e) => setForm({ ...form, followers: e.target.value })} />
          <input type="number" placeholder="Alcance" className={input} value={form.reach || ""} onChange={(e) => setForm({ ...form, reach: e.target.value })} />
          <input type="number" step="0.01" placeholder="Gasto em anúncio R$" className={input} value={form.ad_spend || ""} onChange={(e) => setForm({ ...form, ad_spend: e.target.value })} />
          <input type="number" placeholder="Cliques" className={input} value={form.ad_clicks || ""} onChange={(e) => setForm({ ...form, ad_clicks: e.target.value })} />
          <button className={btn}>Salvar mês</button>
        </form>
        <div className={card}>{(data.social_metrics ?? []).map((m) => (
          <div key={m.id} className="flex flex-wrap justify-between gap-2 py-2 border-b last:border-0 text-sm">
            <span className="whitespace-nowrap">{m.month}</span>
            <span>{m.followers ?? "—"} seguidores · alcance {m.reach ?? "—"} · anúncio {brl(num(m.ad_spend))} · {m.ad_clicks ?? "—"} cliques</span>
          </div>))}{!(data.social_metrics ?? []).length && <p className="text-sm text-gray-500">Nenhum mês registrado ainda.</p>}</div>
      </>)}

      {tab === "avaliacoes" && (
        <div className={card}><h3 className="font-bold mb-2">Avaliações pós-pedido {avgRating ? `· média ${avgRating.toFixed(1)} ⭐` : ""}</h3>
          {(data.reviews ?? []).map((r) => (
            <div key={r.id} className="py-2 border-b last:border-0 text-sm">
              <span>{"⭐".repeat(num(r.rating) || 0)} {r.comment || ""}</span>
              <span className="block text-xs text-gray-400 whitespace-nowrap">{new Date(r.created_at).toLocaleDateString("pt-BR")} · {r.status}</span>
              {r.status === "pendente" && <button className="text-xs underline font-bold" onClick={() => void patch("reviews", r.id, { status: "publicada" })}>publicar</button>}
            </div>))}
          {!(data.reviews ?? []).length && <p className="text-sm text-gray-500">Nenhuma avaliação ainda — clientes avaliam depois do pedido entregue.</p>}
        </div>
      )}

      {tab === "carrinho" && (
        <div className={card}><h3 className="font-bold mb-2">Carrinho abandonado</h3>
          {(data.abandoned_carts ?? []).map((c) => { const text = `Oi ${c.customer_name || ""}! Você deixou itens na sacola da ${store.name}. Quer que eu finalize pra você?`; return (
            <div key={c.id} className="py-3 border-b last:border-0">
              <p className="font-bold text-sm">{c.customer_name || "Cliente"} · {brl(num(c.total))}</p>
              <p className="text-xs text-gray-500 whitespace-nowrap">{c.customer_whatsapp || "sem WhatsApp"} · {new Date(c.created_at).toLocaleString("pt-BR")} · {c.status}</p>
              {c.customer_whatsapp && c.status !== "recuperado" && (
                <div className="flex gap-2 mt-2">
                  <button className="flex-1 rounded-xl border px-3 py-2 text-xs font-bold" onClick={() => void navigator.clipboard.writeText(text).then(() => setMsg("Mensagem copiada."))}>Copiar mensagem</button>
                  <a className="flex-1 text-center rounded-xl bg-green-600 text-white px-3 py-2 text-xs font-bold" target="_blank" rel="noreferrer" href={`https://wa.me/55${String(c.customer_whatsapp).replace(/\D/g, "")}?text=${encodeURIComponent(text)}`}>Chamar no WhatsApp</a>
                  <button className="flex-1 rounded-xl bg-[var(--loja-soft)] text-[#3F3530] border border-[var(--loja-border)] px-3 py-2 text-xs font-bold" onClick={() => void patch("abandoned_carts", c.id, { status: "recuperado", recovered_at: new Date().toISOString() })}>Recuperou</button>
                </div>)}
            </div>); })}
          {!(data.abandoned_carts ?? []).length && <p className="text-sm text-gray-500">Nenhum carrinho abandonado registrado.</p>}
        </div>
      )}

      {tab === "suporte" && (<>
        <form className={`${card} grid sm:grid-cols-3 gap-2 mb-4`} onSubmit={(e) => { e.preventDefault(); void insert("support_tickets", { subject: form.subject, message: form.message || null }, "Chamado prioritário aberto."); }}>
          <input required placeholder="Assunto" className={input} value={form.subject || ""} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
          <input placeholder="Detalhe" className={input} value={form.message || ""} onChange={(e) => setForm({ ...form, message: e.target.value })} />
          <button className={btn}>Abrir chamado prioritário</button>
        </form>
        <div className={card}>{(data.support_tickets ?? []).map((t) => (
          <div key={t.id} className="flex flex-wrap justify-between gap-2 py-2 border-b last:border-0 text-sm">
            <span><b>{t.subject}</b> <span className="text-gray-400">{t.message || ""}</span></span>
            <span>{t.priority} · {t.status}</span>
            {t.status !== "resolvido" && <button className="text-xs underline font-bold" onClick={() => void patch("support_tickets", t.id, { status: "resolvido" })}>resolver</button>}
          </div>))}{!(data.support_tickets ?? []).length && <p className="text-sm text-gray-500">Nenhum chamado — suporte prioritário é falar direto, sem fila comum.</p>}</div>
      </>)}

      {tab === "relatorio" && (
        <div className={card}><h3 className="font-bold mb-2">Relatório mensal</h3>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 xl:gap-4 mb-4">
            {[["Vendas do mês", brl(monthRevenue)], ["Pedidos", String(monthOrders.length)],
              ["Ticket médio", monthOrders.length ? brl(monthRevenue / monthOrders.length) : brl(0)],
              ["Avaliação média", avgRating ? `${avgRating.toFixed(1)} ⭐` : "—"]].map(([k, v]) => (
              <div key={k} className="rounded-2xl bg-[var(--loja-soft)] border border-[var(--loja-border)] p-3"><p className="text-xs text-gray-500">{k}</p><p className="text-lg font-extrabold">{v}</p></div>
            ))}
          </div>
          {(data.monthly_reports ?? []).map((r) => (
            <div key={r.id} className="py-2 border-b last:border-0 text-sm">
              <b className="whitespace-nowrap">{r.month}</b>
              {r.summary && <p>{r.summary}</p>}
              {r.recommendation && <p className="text-gray-600">Recomendação: {r.recommendation}</p>}
              {r.file_url && <a className="underline font-bold" href={r.file_url} target="_blank" rel="noreferrer">abrir relatório</a>}
            </div>))}
          {!(data.monthly_reports ?? []).length && <p className="text-sm text-gray-500">O relatório fechado do mês, com leitura e recomendação, aparece aqui.</p>}
        </div>
      )}
    </div>
  );
}
