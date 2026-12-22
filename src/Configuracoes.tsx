import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import type { StoreInfo } from "./Intermediario";
import { PreviaHeader } from "./LojaPrevia";
import { queroImpressoraUrl } from "./lib/contato";
import { toast } from "sonner";
import { CopyButton, RoundedQRCode } from "./components/componentes15";

// Configurações da prévia aprovada, com campo real no banco:
// horário, preparo (stepper), roupa da loja, Pix fixa, dinheiro/maquininha
// na entrega e card "Seu plano". Grava em store_settings da própria loja.

type Day = { open: string; close: string; closed: boolean };
type Hours = Record<string, Day>;
const DAYS: [string, string][] = [["seg", "Segunda"], ["ter", "Terça"], ["qua", "Quarta"], ["qui", "Quinta"], ["sex", "Sexta"], ["sab", "Sábado"], ["dom", "Domingo"]];
const FONTS = ["DM Sans", "Sora", "Manrope", "Poppins", "Inter", "Playfair Display"];
const PLAN_LABEL: Record<string, string> = { basico: "Básico", intermediario: "Intermediário", premium: "Premium" };
const PLAN_GAINS: Record<string, string[]> = {
  basico: ["Cardápio digital com a sua cara", "Pedidos, produtos e bolos", "Pix e avisos de pedido novo"],
  intermediario: ["Tudo do Básico", "Dashboard, finanças e relatório de vendas", "Cupons, fidelidade e clientes sumidos", "Meta do mês e agendamento"],
  premium: ["Tudo do Intermediário", "Identidade da loja editável (logo, cores e fonte)", "Artes do mês e tema sazonal", "Campanhas, avaliações e carrinho abandonado", "Relatório mensal e suporte prioritário"],
};
const defaultHours = (): Hours => Object.fromEntries(DAYS.map(([k]) => [k, { open: "09:00", close: "18:00", closed: k === "dom" }]));

function Toggle({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" aria-label={label} aria-pressed={on} onClick={onClick}
      className={`relative h-[31px] w-[52px] rounded-full transition shrink-0 ${on ? "bg-[var(--loja-primary)]" : "bg-[color-mix(in_srgb,var(--loja-primary)_25%,white)]"}`}>
      <span className={`absolute top-[3px] h-[25px] w-[25px] rounded-full transition-all ${on ? "left-[24px]" : "left-[3px]"}`} style={{ background: "#fff" }} />
    </button>
  );
}

export default function Configuracoes({ store, dark, onSaved }: { store: StoreInfo; dark: boolean; onSaved?: () => void }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [hours, setHours] = useState<Hours>(defaultHours());
  const [prep, setPrep] = useState(40);
  const [pixKey, setPixKey] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [cash, setCash] = useState(true);
  const [cardDelivery, setCardDelivery] = useState(true);
  const [autoPrint, setAutoPrint] = useState(false);
  const [logo, setLogo] = useState("");
  const [cover, setCover] = useState("");
  const [primary, setPrimary] = useState("#E85E69");
  const [secondary, setSecondary] = useState("#079FA6");
  const [background, setBackground] = useState("#FFF9F2");
  const [font, setFont] = useState("DM Sans");
  const [uploading, setUploading] = useState<"logo" | "capa" | null>(null);

  // Upload real pro bucket store-identity, na pasta da própria loja.
  async function uploadIdentity(kind: "logo" | "capa", file: File) {
    if (!file.type.startsWith("image/")) { setMsg("Selecione uma imagem válida."); return; }
    if (file.size > 5 * 1024 * 1024) { setMsg("A imagem deve ter no máximo 5 MB."); return; }
    setUploading(kind); setMsg("");
    const ext = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
    const path = `${store.id}/${kind}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage.from("store-identity")
      .upload(path, file, { cacheControl: "31536000", upsert: false, contentType: file.type });
    setUploading(null);
    if (error) { setMsg("Não foi possível enviar a imagem: " + error.message); return; }
    const { data } = supabase.storage.from("store-identity").getPublicUrl(path);
    if (kind === "logo") setLogo(data.publicUrl); else setCover(data.publicUrl);
    setMsg(`✅ ${kind === "logo" ? "Logo" : "Capa"} enviada. Clique em salvar pra aplicar na loja.`);
  }

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data, error } = await supabase.from("store_settings")
        .select("opening_hours,prep_minutes,pix_key,whatsapp,accepts_cash,accepts_card_on_delivery,auto_print_comanda,logo_url,cover_url,primary_color,secondary_color,background_color,font_family")
        .eq("store_id", store.id).maybeSingle();
      if (!alive) return;
      if (error) setMsg("Não consegui carregar as configurações: " + error.message);
      if (data) {
        if (data.opening_hours) setHours({ ...defaultHours(), ...(data.opening_hours as Hours) });
        setPrep(data.prep_minutes ?? 40);
        setPixKey(data.pix_key ?? ""); setWhatsapp(data.whatsapp ?? "");
        setCash(data.accepts_cash ?? true); setCardDelivery(data.accepts_card_on_delivery ?? true);
        setAutoPrint(Boolean((data as any).auto_print_comanda));
        setLogo(data.logo_url ?? ""); setCover(data.cover_url ?? "");
        setPrimary(data.primary_color ?? "#E85E69"); setSecondary(data.secondary_color ?? "#079FA6");
        setBackground(data.background_color ?? "#FFF9F2"); setFont(data.font_family ?? "DM Sans");
      }
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [store.id]);

  async function save() {
    setSaving(true); setMsg("");
    const patch = {
      opening_hours: hours, prep_minutes: prep, pix_key: pixKey.trim() || null,
      whatsapp: whatsapp.trim() || null, accepts_cash: cash,
      accepts_card_on_delivery: cardDelivery, auto_print_comanda: autoPrint,
      // Identidade só no Premium (decisão 21/12): fora dele nem grava esses campos.
      ...(store.plan === "premium" ? {
        logo_url: logo.trim() || null,
        cover_url: cover.trim() || null, primary_color: primary,
        secondary_color: secondary, background_color: background, font_family: font,
      } : {}),
      updated_at: new Date().toISOString(),
    };
    const { data: existing } = await supabase.from("store_settings").select("id").eq("store_id", store.id).maybeSingle();
    const { error } = existing
      ? await supabase.from("store_settings").update(patch).eq("store_id", store.id)
      : await supabase.from("store_settings").insert({ store_id: store.id, ...patch });
    setSaving(false);
    if (error) { setMsg("Não salvou: " + error.message); toast.error("Não salvou: " + error.message); return; }
    toast.success("✅ Configurações salvas.");
    if (store.plan !== "premium") { setMsg("✅ Configurações salvas. O cardápio já respeita horário, preparo e formas de pagamento."); onSaved?.(); return; }
    const root = document.documentElement.style;
    root.setProperty("--loja-primary", primary);
    root.setProperty("--loja-secondary", secondary);
    root.setProperty("--loja-bg", background);
    root.setProperty("--loja-soft", `color-mix(in srgb, ${primary} 10%, white)`);
    root.setProperty("--loja-border", `color-mix(in srgb, ${primary} 28%, white)`);
    root.setProperty("--loja-font", `"${font}", sans-serif`);
    setMsg("✅ Configurações salvas. O cardápio já respeita horário, preparo e formas de pagamento.");
    onSaved?.();
  }

  const card = dark ? "pv-card !p-4 sm:!p-5" : "rounded-2xl border border-[var(--loja-border)] bg-white p-4 sm:p-5";
  const label = dark ? "text-[11px] uppercase tracking-wide font-bold text-[#76716a]" : "text-[11px] uppercase tracking-wide font-bold text-gray-400";
  const sub = dark ? "text-[13px] text-[#7a6a63] mt-1" : "text-[13px] text-gray-500 mt-1";
  const input = dark ? "pv-input" : "w-full min-w-0 rounded-xl border border-gray-200 px-3 py-2.5 text-sm";

  if (loading) return (
    <div className="grid gap-3 xl:grid-cols-2" role="status" aria-label="Carregando configurações">
      {[0, 1, 2, 3].map((i) => <div key={i} className="animate-pulse rounded-2xl border border-[var(--loja-border)] bg-white p-5"><div className="h-4 w-1/3 rounded-full" style={{ background: "var(--loja-border)" }} /><div className="mt-3 h-4 rounded-full" style={{ background: "var(--loja-soft)" }} /><div className="mt-2 h-4 w-2/3 rounded-full" style={{ background: "var(--loja-soft)" }} /></div>)}
    </div>
  );

  const isPremium = store.plan === "premium";
  // Rota por loja (Etapa 4): link/QR/copiar apontam pro cardápio desta loja.
  const lojaUrl = typeof window !== "undefined" ? window.location.origin + "/" + store.slug : "";

  // Ordem pensada (bug 21/12, estava bagunçado/espaçado): plano → funcionamento
  // (preparo + horário juntos) → pagamentos → comanda → identidade (Premium).
  // Duas colunas de pilhas no PC, sem buraco embaixo de card curto.
  return (
    <div>
      <div className="grid gap-3 xl:grid-cols-2 xl:gap-4 items-start min-w-0">
        <div className="space-y-3 min-w-0">
          {/* Seu plano */}
          <div className={card}>
            <p className={label}>Seu plano</p>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <h3 className="text-xl font-extrabold">{PLAN_LABEL[store.plan] ?? store.plan}</h3>
              <span className="pv-pill bg-[var(--loja-soft)] border border-[var(--loja-border)] text-[var(--loja-primary)] uppercase">{store.name}</span>
              {store.care_active
                ? <span className="pv-pill bg-[color-mix(in_srgb,var(--loja-secondary)_14%,white)] text-[var(--loja-secondary)] border border-[color-mix(in_srgb,var(--loja-secondary)_40%,white)]">🧡 Cuidado R$ 39/mês ativo</span>
                : <span className="pv-pill bg-[var(--loja-soft)] border border-[var(--loja-border)] text-[#7a6a63]">Cuidado R$ 39/mês inativo</span>}
            </div>
            <ul className="mt-2.5 grid sm:grid-cols-2 gap-x-4 gap-y-1 text-sm">
              {(PLAN_GAINS[store.plan] ?? []).map((g) => (
                <li key={g} className="flex gap-2"><span className="text-[var(--loja-secondary)] font-extrabold">✓</span><span className={dark ? "text-[#3f3530]" : "text-gray-700"}>{g}</span></li>
              ))}
            </ul>
            <p className={sub}>Subiu de plano, o painel muda na mesma loja — produtos, pedidos e link ficam intactos.</p>
          </div>

          {/* Link da loja: QR arredondado + copiar */}
          <div className={card}>
            <p className={label}>Link da loja</p>
            <div className="flex flex-col min-[420px]:flex-row min-[420px]:items-center gap-4 mt-2 min-w-0">
              <RoundedQRCode value={lojaUrl} size={112} />
              <div className="min-w-0 flex-1">
                <h3 className="font-extrabold">🔗 Cardápio da {store.name}</h3>
                <p className={sub}>QR pra plaquinha, bio e WhatsApp — aponta a câmera e cai no cardápio.</p>
                <p className="text-sm font-bold break-all mt-2">{lojaUrl}</p>
                <CopyButton text={lojaUrl}
                  label="Copiar link da loja" className="mt-2"
                  onCopied={() => toast.success("Link da loja copiado.")}
                  onError={() => toast.error("O navegador não deixou copiar o link.")} />
              </div>
            </div>
          </div>

          {/* Funcionamento: preparo + horário no mesmo card */}
          <div className={card}>
            <p className={label}>Funcionamento</p>
            <div className="flex flex-wrap items-center justify-between gap-3 mt-1">
              <div className="min-w-0">
                <h3 className="font-extrabold">⏱️ Tempo médio de preparo</h3>
                <p className={sub}>Mostrado no cardápio pra alinhar a expectativa de quem pede.</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button type="button" aria-label="Diminuir preparo" onClick={() => setPrep(Math.max(5, prep - 5))} className={dark ? "pv-ghost !px-3.5 !py-2 text-lg" : "rounded-xl border border-[var(--loja-border)] px-3.5 py-2 text-lg font-bold"}>−</button>
                <b className="w-16 text-center whitespace-nowrap">{prep} min</b>
                <button type="button" aria-label="Aumentar preparo" onClick={() => setPrep(Math.min(240, prep + 5))} className={dark ? "pv-ghost !px-3.5 !py-2 text-lg" : "rounded-xl border border-[var(--loja-border)] px-3.5 py-2 text-lg font-bold"}>+</button>
              </div>
            </div>
            <div className="border-t border-[var(--loja-border)] mt-4 pt-3">
              <h3 className="font-extrabold">🕐 Horário de funcionamento</h3>
              <p className={sub}>Aparece no cardápio para os clientes saberem a hora certa de pedir.</p>
              <div className="mt-3 space-y-1.5">
                {DAYS.map(([key, name]) => {
                  const d = hours[key] ?? { open: "09:00", close: "18:00", closed: false };
                  const set = (patch: Partial<Day>) => setHours((h) => ({ ...h, [key]: { ...d, ...patch } }));
                  return (
                    <div key={key} className={`grid grid-cols-[38px_minmax(0,1fr)_auto_minmax(0,1fr)_auto] sm:grid-cols-[92px_minmax(0,1fr)_auto_minmax(0,1fr)_auto_auto] items-center gap-1.5 sm:gap-2 ${d.closed ? "opacity-60" : ""}`}>
                      <span className="text-sm font-bold truncate"><span className="sm:hidden">{name.slice(0, 3)}</span><span className="hidden sm:inline">{name}</span></span>
                      <input type="time" aria-label={`${name} abre`} value={d.open} disabled={d.closed}
                        onChange={(e) => set({ open: e.target.value })} className={`${input} !px-1 !py-2 text-xs sm:text-[13px] disabled:opacity-40`} />
                      <span className="text-xs text-[#9a8a83]">às</span>
                      <input type="time" aria-label={`${name} fecha`} value={d.close} disabled={d.closed}
                        onChange={(e) => set({ close: e.target.value })} className={`${input} !px-1 !py-2 text-xs sm:text-[13px] disabled:opacity-40`} />
                      <Toggle on={!d.closed} onClick={() => set({ closed: !d.closed })} label={`${name} ${d.closed ? "fechado" : "aberto"}`} />
                      <span className="hidden sm:inline text-xs font-bold w-14">{d.closed ? "Fechado" : "Aberto"}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Pagamentos */}
          <div className={card}>
            <p className={label}>Pagamentos</p>
            <h3 className="font-extrabold mt-1">💳 Pix fixo e pagamento na entrega</h3>
            <div className="grid sm:grid-cols-2 gap-3 mt-3">
              <label className="block min-w-0"><span className={label}>Chave Pix fixa da loja</span>
                <input value={pixKey} onChange={(e) => setPixKey(e.target.value)} placeholder="CPF, e-mail, telefone ou aleatória" className={`${input} mt-1`} />
                <span className={sub}>Usada no Pix manual quando o automático não está ligado.</span></label>
              <label className="block min-w-0"><span className={label}>WhatsApp da loja</span>
                <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="(21) 90000-0000" className={`${input} mt-1`} /></label>
            </div>
            <div className="mt-3 divide-y divide-[var(--loja-border)]">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0"><p className="font-bold text-sm">💵 Dinheiro na entrega</p>
                  <p className={sub}>{cash ? "Aparece no checkout." : "Some do checkout — ninguém escolhe dinheiro."}</p></div>
                <Toggle on={cash} onClick={() => setCash(!cash)} label="Dinheiro na entrega" />
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0"><p className="font-bold text-sm">💳 Maquininha / cartão na entrega</p>
                  <p className={sub}>{cardDelivery ? "Crédito e débito na entrega aparecem no checkout." : "Cartão na entrega some do checkout."}</p></div>
                <Toggle on={cardDelivery} onClick={() => setCardDelivery(!cardDelivery)} label="Maquininha na entrega" />
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-3 min-w-0">
          {/* Comanda 58mm */}
          <div className={card}>
            <p className={label}>Impressora de balcão</p>
            <h3 className="font-extrabold mt-1">🖨️ Comanda 58mm pelo navegador</h3>
            <p className={sub}>O botão Imprimir de cada pedido abre a janela de impressão já no formato da bobina 58mm — é só escolher a impressora de balcão. No iPhone, imprima pelo computador/Android ou por impressora de rede.</p>
            <div className="mt-3 flex flex-col sm:flex-row gap-4 rounded-2xl border border-[var(--loja-border)] bg-[var(--loja-soft)] p-4">
              <img src="/impressora-58mm.svg" alt="Impressora térmica de balcão 58mm imprimindo uma comanda" className="w-full sm:w-[180px] shrink-0 rounded-2xl object-cover" />
              <div className="min-w-0">
                <b>Impressora térmica de balcão 58mm</b>
                <p className="text-xl font-extrabold mt-1">R$ 249 ou 3x de R$ 83</p>
                <p className="text-xs text-[#76716a]">lançamento · consulte a disponibilidade</p>
                <p className={sub}>Comanda legível pra cozinha e segunda via pra entrega, instalada e testada na loja.</p>
                <a href={queroImpressoraUrl} target="_blank" rel="noreferrer"
                  className="block text-center w-full mt-3 rounded-[13px] px-4 py-2.5 text-sm font-extrabold text-white" style={{ background: "var(--loja-primary)" }}>
                  Quero a impressora — R$ 249
                </a>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 mt-3">
              <div className="min-w-0"><p className="font-bold text-sm">Imprimir sozinho ao aceitar o pedido</p>
                <p className={sub}>{autoPrint
                  ? "Ligado: aceitou o pedido, a janela de impressão abre na hora neste aparelho."
                  : "Desligado: a comanda só sai quando alguém toca em Imprimir no pedido."}</p></div>
              <Toggle on={autoPrint} onClick={() => setAutoPrint(!autoPrint)} label="Imprimir comanda automaticamente ao aceitar o pedido" />
            </div>
          </div>

          {/* Identidade — SÓ Premium (decisão dele, 21/12/2026) */}
          {isPremium && (
            <div className={card}>
              <p className={label}>Identidade · Premium</p>
              <h3 className="font-extrabold mt-1">🎨 A roupa da loja</h3>
              <p className={sub}>Logo, cores e fonte da loja — editar a identidade é função do Premium.</p>
              <div className="flex items-center gap-3 mt-3">
                {logo
                  ? <img src={logo} alt="Logo da loja" className="h-14 w-14 rounded-2xl object-cover border border-[var(--loja-border)]" />
                  : <div className="h-14 w-14 rounded-2xl grid place-items-center text-white font-extrabold text-xl" style={{ background: primary }}>{store.name[0]}</div>}
                <div className="min-w-0">
                  <p className="font-extrabold truncate" style={{ color: primary, fontFamily: `"${font}", sans-serif` }}>{store.name}</p>
                  <p className={sub}>Prévia da identidade no painel e no cardápio.</p>
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3 mt-3">
                <label className="block min-w-0"><span className={label}>Logo da loja</span>
                  <input type="file" accept="image/*" aria-label="Enviar logo da loja" disabled={uploading !== null}
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadIdentity("logo", f); e.target.value = ""; }}
                    className={`${input} mt-1`} />
                  <span className={sub}>{uploading === "logo" ? "Enviando logo…" : "Envie a imagem do celular ou do computador."}</span></label>
                <label className="block min-w-0"><span className={label}>Capa da loja</span>
                  <input type="file" accept="image/*" aria-label="Enviar capa da loja" disabled={uploading !== null}
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadIdentity("capa", f); e.target.value = ""; }}
                    className={`${input} mt-1`} />
                  <span className={sub}>{uploading === "capa" ? "Enviando capa…" : cover ? "Capa atual enviada — envie outra pra trocar." : "Envie a imagem do celular ou do computador."}</span></label>
                {([["Cor principal", primary, setPrimary], ["Cor de apoio", secondary, setSecondary], ["Cor de fundo", background, setBackground]] as [string, string, (v: string) => void][]).map(([name, value, set]) => (
                  <label key={name} className="flex items-center gap-3 min-w-0">
                    <input type="color" aria-label={name} value={value} onChange={(e) => set(e.target.value)} className="h-11 w-14 rounded-xl border border-[var(--loja-border)] bg-transparent cursor-pointer shrink-0" />
                    <span className="min-w-0"><span className={label}>{name}</span><span className="block text-sm font-bold uppercase">{value}</span></span>
                  </label>
                ))}
                <label className="block min-w-0"><span className={label}>Fonte</span>
                  <select value={font} onChange={(e) => setFont(e.target.value)} className={`${input} mt-1`}>
                    {FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select></label>
              </div>
            </div>
          )}
        </div>
      </div>

      {msg && <p className={`mt-3 text-sm font-semibold rounded-xl px-4 py-3 ${msg.startsWith("✅") ? "text-[var(--loja-secondary)] bg-[color-mix(in_srgb,var(--loja-secondary)_12%,white)] border border-[color-mix(in_srgb,var(--loja-secondary)_35%,white)]" : "text-red-500 bg-[rgba(239,68,68,.1)] border border-[rgba(239,68,68,.35)]"}`}>{msg}</p>}
      <div className="sticky bottom-24 lg:bottom-4 z-30 mt-3">
        <button type="button" onClick={save} disabled={saving}
          className="w-full max-w-full rounded-2xl py-3.5 px-3 text-white font-extrabold shadow-lg disabled:opacity-50 break-words" style={{ background: "var(--loja-primary)" }}>
          {saving ? "Salvando…" : "Salvar configurações"}
        </button>
      </div>
    </div>
  );
}

export { PreviaHeader };
