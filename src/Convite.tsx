import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";

// Página do link de convite: /convite?token=...
// A pessoa cria o próprio login (ou entra com o que já tem) usando o mesmo
// e-mail do convite e aceita — entra só naquela loja, como balcão.
export default function Convite() {
  const token = new URLSearchParams(window.location.search).get("token") ?? "";
  const [info, setInfo] = useState<any>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    (async () => {
      if (!token) { setMsg("Link de convite incompleto. Peça um novo pra loja."); return; }
      let data: any = null, error: any = null;
      for (let i = 0; i < 4; i++) {
        const r = await supabase.rpc("peek_store_invite", { p_token: token });
        data = r.data; error = r.error;
        if (!error && data?.length) break;
        await new Promise((res) => setTimeout(res, 1500));
      }
      const row = Array.isArray(data) ? data[0] : data;
      if (error || !row) { setMsg("Convite não encontrado. Peça um novo pra loja."); return; }
      setInfo(row); setEmail(row.email ?? "");
      if (!row.valid) setMsg("Esse convite já foi usado, revogado ou venceu. Peça um novo pra loja.");
    })();
  }, [token]);

  async function accept() {
    const { data, error } = await supabase.rpc("accept_store_invite", { p_token: token });
    if (error) {
      const m = error.message;
      setMsg(m.includes("email_diferente") ? "Entre com o mesmo e-mail do convite (" + (info?.email ?? "") + ")."
        : m.includes("ja_usado") ? "Esse convite já foi usado. Peça um novo pra loja."
        : m.includes("expirado") ? "Esse convite venceu. Peça um novo pra loja."
        : m.includes("revogado") ? "Esse convite foi cancelado pela loja."
        : "Não consegui aceitar: " + m);
      return false;
    }
    setDone(true);
    const row = Array.isArray(data) ? data[0] : data;
    setMsg("Pronto! Você entrou na equipe da " + (row?.store_name ?? "loja") + ".");
    return true;
  }

  async function submit(mode: "criar" | "entrar") {
    setBusy(true); setMsg("");
    try {
      const { data: session } = await supabase.auth.getSession();
      if (!session.session) {
        if (mode === "criar") {
          const { error } = await supabase.auth.signUp({ email: email.trim(), password });
          if (error) { setMsg("Não consegui criar o login: " + error.message); return; }
        }
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) { setMsg(mode === "criar"
          ? "Login criado, mas não entrou direto — confira o e-mail se pedirem confirmação e tente Entrar."
          : "E-mail ou senha incorretos."); return; }
      }
      await accept();
    } finally { setBusy(false); }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: "#fff7f5" }}>
      <div className="w-full max-w-md rounded-3xl bg-white shadow-xl border border-black/5 p-6">
        <h1 className="text-2xl font-extrabold">Convite pra equipe</h1>
        {info && <p className="text-sm text-[#7a6a63] mt-2">
          {info.display_name ? info.display_name + ", você" : "Você"} foi convidado(a) pra trabalhar no painel da <b>{info.store_name}</b>,
          no balcão: pedidos, produtos e comanda. Crie seu login com o e-mail do convite — ninguém compartilha senha.
        </p>}
        {msg && <div className="mt-4 rounded-xl bg-[#fff1ee] px-4 py-3 text-sm">{msg}</div>}
        {done ? (
          <a href="/admin" className="pv-btn block text-center w-full mt-5">Abrir o painel</a>
        ) : info?.valid && (
          <div className="mt-5 space-y-3">
            <label className="block text-sm font-bold">E-mail do convite
              <input className="pv-input mt-1" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </label>
            <label className="block text-sm font-bold">Senha (você cria a sua)
              <input className="pv-input mt-1" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
            </label>
            <button disabled={busy || password.length < 6} onClick={() => submit("criar")} className="pv-btn w-full disabled:opacity-50">
              Criar meu login e aceitar
            </button>
            <button disabled={busy || !password} onClick={() => submit("entrar")} className="w-full rounded-xl border border-black/10 py-3 text-sm font-bold disabled:opacity-50">
              Já tenho login — entrar e aceitar
            </button>
            <p className="text-xs text-[#7a6a63]">Link de uso único, vale até {info.expires_at ? new Date(info.expires_at).toLocaleDateString("pt-BR") : ""}.</p>
          </div>
        )}
      </div>
    </div>
  );
}
