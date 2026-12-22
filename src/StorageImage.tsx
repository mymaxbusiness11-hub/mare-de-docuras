import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";

// Imagem de bucket privado: o banco guarda o caminho ({store_id}/...),
// o painel troca por link assinado de 1 hora. URL http antiga passa direto.
export function useSignedUrl(bucket: string, value: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(
    value && /^https?:\/\//.test(value) ? value : null
  );
  useEffect(() => {
    let alive = true;
    if (!value) { setUrl(null); return; }
    if (/^https?:\/\//.test(value)) { setUrl(value); return; }
    supabase.storage.from(bucket).createSignedUrl(value, 3600).then(({ data }) => {
      if (alive) setUrl(data?.signedUrl ?? null);
    });
    return () => { alive = false; };
  }, [bucket, value]);
  return url;
}

export function StorageImage({ bucket, value, alt, className }: {
  bucket: string; value: string | null | undefined; alt: string; className?: string;
}) {
  const url = useSignedUrl(bucket, value);
  if (!url) return null;
  return <img src={url} alt={alt} className={className} loading="lazy" />;
}

// Botão que abre o arquivo privado (comprovante) em link assinado.
export function StorageFileButton({ bucket, path, label, className }: {
  bucket: string; path: string; label: string; className?: string;
}) {
  const [busy, setBusy] = useState(false);
  async function open() {
    setBusy(true);
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 3600);
    setBusy(false);
    if (error || !data?.signedUrl) { alert("Não consegui abrir o arquivo. Tente de novo."); return; }
    window.open(data.signedUrl, "_blank", "noreferrer");
  }
  return (
    <button type="button" onClick={open} disabled={busy} className={className}>
      {busy ? "Abrindo…" : label}
    </button>
  );
}
