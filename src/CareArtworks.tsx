import { useState } from "react";
import { supabase } from "./lib/supabase";

// Artes do cuidado (care_artworks) com Editar / Baixar PNG / Legenda de
// verdade — usado na aba Cuidado do Intermediário e nas Artes do Premium.
// Sem arte entregue, estado honesto: nada de arte fingida.

type Row = Record<string, any>;

const STATUS_LABEL: Record<string, string> = {
  disponivel: "Disponível",
  baixada: "Baixada",
  arquivada: "Arquivada",
};

function nomeArquivo(titulo: string) {
  const slug = titulo
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `${slug || "arte-do-mes"}.png`;
}

export default function CareArtworks({ storeId, artworks, careActive, onChanged, onMsg }: {
  storeId: string;
  artworks: Row[];
  careActive: boolean;
  onChanged: () => void | Promise<void>;
  onMsg: (msg: string) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Row>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  function abrirEdicao(a: Row) {
    setEditingId(a.id);
    setForm({ title: a.title ?? "", caption: a.caption ?? "", image_url: a.image_url ?? "" });
  }

  async function salvarEdicao(a: Row) {
    if (!String(form.title || "").trim()) { onMsg("A arte precisa de um título."); return; }
    setBusyId(a.id);
    const { error } = await supabase.from("care_artworks")
      .update({
        title: String(form.title).trim(),
        caption: String(form.caption || "").trim() || null,
        image_url: String(form.image_url || "").trim() || null,
      })
      .eq("id", a.id).eq("store_id", storeId);
    setBusyId(null);
    if (error) { onMsg("Não salvou a arte: " + error.message); return; }
    setEditingId(null);
    onMsg("Arte atualizada.");
    await onChanged();
  }

  // Baixa a arte como PNG de verdade: busca a imagem, converte pra PNG no
  // navegador (se ainda não for) e salva com o nome da arte. Marca a arte
  // como "baixada" no banco. Se o navegador barrar a busca (CORS/rede),
  // abre a arte numa aba nova pra salvar na mão — sem fingir que baixou.
  async function baixarPng(a: Row) {
    if (!a.image_url) { onMsg("Essa arte ainda não tem imagem pra baixar."); return; }
    setBusyId(a.id);
    try {
      const res = await fetch(a.image_url);
      if (!res.ok) throw new Error("http " + res.status);
      let blob = await res.blob();
      if (blob.type !== "image/png") {
        const bmp = await createImageBitmap(blob);
        const canvas = document.createElement("canvas");
        canvas.width = bmp.width; canvas.height = bmp.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("sem canvas");
        ctx.drawImage(bmp, 0, 0);
        blob = await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("sem png"))), "image/png"));
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = nomeArquivo(a.title || "arte");
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      await supabase.from("care_artworks").update({ status: "baixada" })
        .eq("id", a.id).eq("store_id", storeId);
      onMsg(`Arte "${a.title}" baixada em PNG.`);
      await onChanged();
    } catch {
      window.open(a.image_url, "_blank", "noreferrer");
      onMsg("Não consegui baixar direto por aqui — abri a arte numa aba nova pra você salvar a imagem.");
    } finally {
      setBusyId(null);
    }
  }

  async function copiarLegenda(a: Row) {
    if (!a.caption) { onMsg("Essa arte ainda não tem legenda escrita."); return; }
    try {
      await navigator.clipboard.writeText(a.caption);
      onMsg("Legenda copiada — é só colar no Instagram.");
    } catch {
      onMsg("O navegador não deixou copiar. Legenda: " + a.caption);
    }
  }

  if (!artworks.length) {
    return (
      <p className="text-sm text-[#7a6a63]">
        {careActive
          ? "Nenhuma arte entregue ainda. As 10 artes editáveis do mês aparecem aqui quando forem entregues — com Editar, Baixar PNG e Legenda prontos pra postar."
          : "Nenhuma arte por aqui ainda. Com o cuidado de R$ 39/mês ativo, as 10 artes editáveis do mês são entregues aqui no painel (o WhatsApp só avisa)."}
      </p>
    );
  }

  return (
    <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3 xl:gap-4">
      {artworks.map((a) => (
        <article key={a.id} className="rounded-2xl border border-[var(--loja-border)] bg-white overflow-hidden">
          {a.image_url
            ? <img src={a.image_url} alt={a.title} className="h-44 w-full object-cover" loading="lazy" />
            : <div className="h-44 grid place-items-center bg-[var(--loja-soft)] text-[var(--loja-primary)] text-5xl font-extrabold">{(a.title || "A")[0]}</div>}
          <div className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h5 className="font-extrabold leading-snug">{a.title}</h5>
                <p className="text-xs text-[#7a6a63] whitespace-nowrap">
                  {a.month ? new Date(a.month + "T12:00:00").toLocaleDateString("pt-BR", { month: "long", year: "numeric" }) : ""}
                </p>
              </div>
              <span className="pv-pill bg-[var(--loja-soft)] border border-[var(--loja-border)] text-[#7a6a63]">
                {STATUS_LABEL[a.status] ?? a.status}
              </span>
            </div>
            {a.caption && <p className="text-[13px] text-[#7a6a63] mt-2 line-clamp-3">{a.caption}</p>}
            {editingId === a.id ? (
              <div className="grid gap-2 mt-3">
                <input className="pv-input" placeholder="Título da arte" value={form.title || ""}
                  onChange={(e) => setForm({ ...form, title: e.target.value })} />
                <textarea className="pv-input" rows={3} placeholder="Legenda pronta pra postar"
                  value={form.caption || ""} onChange={(e) => setForm({ ...form, caption: e.target.value })} />
                <input className="pv-input" placeholder="Link da imagem da arte" value={form.image_url || ""}
                  onChange={(e) => setForm({ ...form, image_url: e.target.value })} />
                <div className="flex gap-2">
                  <button className="pv-btn flex-1 !py-2.5 text-xs" disabled={busyId === a.id}
                    onClick={() => void salvarEdicao(a)}>{busyId === a.id ? "Salvando…" : "Salvar arte"}</button>
                  <button className="pv-ghost flex-1 !py-2.5 text-xs" onClick={() => setEditingId(null)}>Cancelar</button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 mt-3">
                <button className="pv-ghost !py-2.5 !px-2 text-xs" onClick={() => abrirEdicao(a)}>✏️ Editar</button>
                <button className="pv-ghost !py-2.5 !px-2 text-xs disabled:opacity-50" disabled={busyId === a.id}
                  onClick={() => void baixarPng(a)}>{busyId === a.id ? "Baixando…" : "⬇️ Baixar PNG"}</button>
                <button className="pv-ghost !py-2.5 !px-2 text-xs" onClick={() => void copiarLegenda(a)}>💬 Legenda</button>
              </div>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}
