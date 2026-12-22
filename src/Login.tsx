import { useEffect, useState, type FormEvent } from "react";
import {
  supabase,
  emailLoginSalvo,
  lembrarLoginSalvo,
  salvarPreferenciaLogin,
} from "./lib/supabase";

// Tela de entrada do painel (21/12/2026): e-mail/senha como sempre foi,
// entrar com Google, esqueci a senha e deixar salvo neste aparelho.
// Cara da Maré de Doçuras (nosso protótipo), decisão dele em 21/12/2026:
// branco com o rosa dela (#E85E69) e o nome da Maré na tela.
// Google e e-mail de recuperação dependem de configuração no Supabase
// (provedor Google + URLs de retorno + modelo/SMTP do e-mail); sem isso,
// os botões existem mas o retorno mostra aviso honesto, sem quebrar o
// login por senha.

type Modo = "entrar" | "recuperar" | "nova-senha" | "senha-trocada";

function mensagemDeErro(mensagem: string): string {
  const m = mensagem.toLowerCase();
  if (m.includes("invalid login credentials")) return "E-mail ou senha incorretos.";
  if (m.includes("email not confirmed"))
    return "Este e-mail ainda não foi confirmado. Confira a caixa de entrada e toque no link de confirmação.";
  if (m.includes("provider is not enabled") || m.includes("unsupported provider"))
    return "Entrar com Google ainda não foi ligado neste ambiente. Entre com e-mail e senha por enquanto.";
  if (m.includes("rate limit") || m.includes("too many"))
    return "Muitas tentativas em pouco tempo. Aguarde um minutinho e tente de novo.";
  if (m.includes("same password") || m.includes("should be different"))
    return "A nova senha precisa ser diferente da atual.";
  if (m.includes("password should be at least") || m.includes("weak password"))
    return "Senha muito curta ou fraca. Use pelo menos 8 caracteres, misturando letras e números.";
  if (m.includes("expired") || m.includes("invalid") && m.includes("link"))
    return "Este link expirou ou já foi usado. Peça um link novo em \"Esqueci minha senha\".";
  if (m.includes("failed to fetch") || m.includes("network"))
    return "Não foi possível falar com o servidor. Confira a internet e tente de novo.";
  return "Não deu certo agora. Confira os dados e tente de novo.";
}

function IconeGoogle() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true" className="shrink-0">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
    </svg>
  );
}

function CampoSenha(props: {
  id: string;
  rotulo: string;
  valor: string;
  aoMudar: (v: string) => void;
  autoComplete: string;
  placeholder?: string;
}) {
  const [mostrar, setMostrar] = useState(false);
  return (
    <div>
      <label htmlFor={props.id} className="block text-sm font-semibold text-gray-700 mb-2">
        {props.rotulo}
      </label>
      <div className="relative">
        <input
          id={props.id}
          type={mostrar ? "text" : "password"}
          value={props.valor}
          onChange={(e) => props.aoMudar(e.target.value)}
          placeholder={props.placeholder ?? "••••••••"}
          required
          autoComplete={props.autoComplete}
          className="w-full rounded-xl border border-gray-200 px-4 py-3 pr-20 outline-none focus:border-[#E85E69]"
        />
        <button
          type="button"
          onClick={() => setMostrar((v) => !v)}
          aria-label={mostrar ? "Ocultar senha" : "Mostrar senha"}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-bold text-gray-500 hover:text-gray-800"
        >
          {mostrar ? "Ocultar" : "Mostrar"}
        </button>
      </div>
    </div>
  );
}

export default function LoginScreen(props: {
  modoInicial?: Modo;
  aoTrocarSenha?: () => void;
}) {
  const [modo, setModo] = useState<Modo>(props.modoInicial ?? "entrar");
  const [email, setEmail] = useState(() => emailLoginSalvo());
  const [password, setPassword] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmaSenha, setConfirmaSenha] = useState("");
  const [lembrar, setLembrar] = useState(() => lembrarLoginSalvo());
  const [carregando, setCarregando] = useState(false);
  const [carregandoGoogle, setCarregandoGoogle] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  // Link de recuperação: só libera trocar a senha quando a sessão do link
  // estiver validada; sem sessão, o link expirou ou já foi usado.
  const [sessaoRecuperacao, setSessaoRecuperacao] = useState<"validando" | "pronta" | "expirada">(
    props.modoInicial === "nova-senha" ? "validando" : "pronta"
  );

  // Erros que voltam na URL (Google desligado, link expirado etc.).
  useEffect(() => {
    const busca = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const descricao = busca.get("error_description") ?? hash.get("error_description");
    const codigo = busca.get("error_code") ?? hash.get("error_code");
    if (codigo === "otp_expired") {
      setModo("recuperar");
      setErro("Este link expirou ou já foi usado. Peça um link novo abaixo.");
      window.history.replaceState(null, "", window.location.pathname);
    } else if (descricao && modo === "entrar") {
      setErro(mensagemDeErro(descricao.replace(/\+/g, " ")));
      window.history.replaceState(null, "", window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (modo !== "nova-senha") return;
    let ativo = true;
    const conferir = async () => {
      const { data } = await supabase.auth.getSession();
      if (ativo && data.session) setSessaoRecuperacao("pronta");
    };
    void conferir();
    const { data: sub } = supabase.auth.onAuthStateChange((evento, session) => {
      if (session && (evento === "PASSWORD_RECOVERY" || evento === "SIGNED_IN")) {
        setSessaoRecuperacao("pronta");
      }
    });
    const prazo = window.setTimeout(() => {
      if (ativo) {
        setSessaoRecuperacao((atual) => (atual === "validando" ? "expirada" : atual));
      }
    }, 6000);
    return () => {
      ativo = false;
      sub.subscription.unsubscribe();
      window.clearTimeout(prazo);
    };
  }, [modo]);

  async function entrarComSenha(e: FormEvent) {
    e.preventDefault();
    setCarregando(true);
    setErro("");
    setAviso("");
    salvarPreferenciaLogin(lembrar, email);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      setErro(mensagemDeErro(error.message));
      setCarregando(false);
      return;
    }
    // Quem abre o painel é o Admin, ouvindo a sessão.
    setCarregando(false);
  }

  async function entrarComGoogle() {
    setCarregandoGoogle(true);
    setErro("");
    setAviso("");
    salvarPreferenciaLogin(lembrar, email || undefined);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/admin` },
    });
    if (error) {
      setErro(mensagemDeErro(error.message));
      setCarregandoGoogle(false);
    }
    // Sem erro, o navegador sai pra tela do Google e volta pro /admin.
  }

  async function pedirRecuperacao(e: FormEvent) {
    e.preventDefault();
    setCarregando(true);
    setErro("");
    setAviso("");
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/admin?recuperar=1`,
    });
    setCarregando(false);
    if (error) {
      setErro(mensagemDeErro(error.message));
      return;
    }
    // Resposta igual exista ou não a conta: ninguém descobre e-mail alheio.
    setAviso(
      "Se esse e-mail tiver conta no painel, o link pra criar uma senha nova chega em instantes. Confira também a caixa de spam."
    );
  }

  async function trocarSenha(e: FormEvent) {
    e.preventDefault();
    setErro("");
    if (novaSenha.length < 8) {
      setErro("A nova senha precisa de pelo menos 8 caracteres.");
      return;
    }
    if (novaSenha !== confirmaSenha) {
      setErro("As duas senhas não são iguais. Confira e tente de novo.");
      return;
    }
    setCarregando(true);
    const { error } = await supabase.auth.updateUser({ password: novaSenha });
    setCarregando(false);
    if (error) {
      setErro(mensagemDeErro(error.message));
      return;
    }
    window.history.replaceState(null, "", window.location.pathname);
    setModo("senha-trocada");
  }

  const titulo =
    modo === "entrar"
      ? "Painel Administrativo"
      : modo === "recuperar"
        ? "Esqueci minha senha"
        : modo === "nova-senha"
          ? "Criar senha nova"
          : "Senha trocada";
  const subtitulo =
    modo === "entrar"
      ? "Entre para gerenciar a loja."
      : modo === "recuperar"
        ? "Informe o e-mail da conta e enviamos um link pra criar uma senha nova."
        : modo === "nova-senha"
          ? "Escolha uma senha nova para a sua conta."
          : "Pronto! Agora é só abrir o painel.";

  return (
    <div
      className="min-h-dvh w-full overflow-x-clip flex items-center justify-center px-4 py-8"
      style={{
        background:
          "radial-gradient(900px 480px at 100% 0, rgba(232,94,105,.16), transparent 60%), #fff8f6",
      }}
    >
      <div className="w-full max-w-md min-w-0 bg-white rounded-3xl shadow-lg p-6 sm:p-8">
        <div className="text-center mb-7">
          <img
            src="/icons/logo-empresa.svg"
            alt="Maré de Doçuras"
            className="mx-auto h-20 w-20 max-w-full object-contain rounded-3xl"
          />
          <p className="text-sm font-bold text-[#E85E69] mt-3">Maré de Doçuras</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1c1917] mt-1">{titulo}</h1>
          <p className="text-sm text-gray-500 mt-2">{subtitulo}</p>
        </div>

        {erro && (
          <p role="alert" className="text-sm font-semibold text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3 mb-4 text-center">
            {erro}
          </p>
        )}
        {aviso && (
          <p role="status" className="text-sm font-semibold text-green-700 bg-green-50 border border-green-100 rounded-xl px-4 py-3 mb-4 text-center">
            {aviso}
          </p>
        )}

        {modo === "entrar" && (
          <>
            <button
              type="button"
              onClick={() => void entrarComGoogle()}
              disabled={carregandoGoogle || carregando}
              className="w-full rounded-xl border border-gray-300 bg-white py-3 px-4 font-bold text-gray-800 flex items-center justify-center gap-3 hover:bg-gray-50 transition disabled:opacity-50"
            >
              <IconeGoogle />
              {carregandoGoogle ? "Abrindo o Google..." : "Entrar com Google"}
            </button>

            <div className="flex items-center gap-3 my-5" aria-hidden="true">
              <span className="h-px flex-1 bg-gray-200" />
              <span className="text-xs font-bold text-gray-400">ou com e-mail e senha</span>
              <span className="h-px flex-1 bg-gray-200" />
            </div>

            <form onSubmit={entrarComSenha} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-sm font-semibold text-gray-700 mb-2">
                  E-mail
                </label>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  required
                  autoComplete="email"
                  inputMode="email"
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[#E85E69]"
                />
              </div>

              <CampoSenha
                id="login-senha"
                rotulo="Senha"
                valor={password}
                aoMudar={setPassword}
                autoComplete="current-password"
              />

              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={lembrar}
                    onChange={(e) => setLembrar(e.target.checked)}
                    className="h-5 w-5 shrink-0 accent-[#E85E69]"
                  />
                  Deixar salvo neste aparelho
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setErro("");
                    setAviso("");
                    setModo("recuperar");
                  }}
                  className="text-sm font-bold text-[#c94a56] hover:underline"
                >
                  Esqueci minha senha
                </button>
              </div>
              <p className="text-xs text-gray-400 -mt-2">
                Marcado, você continua dentro ao fechar e abrir. Desmarcado, precisa entrar de novo ao fechar.
              </p>

              <button
                type="submit"
                disabled={carregando || carregandoGoogle}
                className="w-full rounded-xl bg-[#E85E69] text-white py-3 font-extrabold hover:opacity-90 transition disabled:opacity-50"
              >
                {carregando ? "Entrando..." : "Entrar"}
              </button>
            </form>
          </>
        )}

        {modo === "recuperar" && (
          <form onSubmit={pedirRecuperacao} className="space-y-4">
            <div>
              <label htmlFor="recuperar-email" className="block text-sm font-semibold text-gray-700 mb-2">
                E-mail da conta
              </label>
              <input
                id="recuperar-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                required
                autoComplete="email"
                inputMode="email"
                className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[#E85E69]"
              />
            </div>
            <button
              type="submit"
              disabled={carregando}
              className="w-full rounded-xl bg-[#E85E69] text-white py-3 font-extrabold hover:opacity-90 transition disabled:opacity-50"
            >
              {carregando ? "Enviando..." : "Enviar link de recuperação"}
            </button>
            <button
              type="button"
              onClick={() => {
                setErro("");
                setAviso("");
                setModo("entrar");
              }}
              className="w-full rounded-xl border border-gray-200 py-3 font-bold text-gray-700"
            >
              Voltar para entrar
            </button>
          </form>
        )}

        {modo === "nova-senha" && sessaoRecuperacao === "validando" && (
          <div className="flex flex-col items-center gap-3 py-6" role="status">
            <span className="h-9 w-9 rounded-full border-4 border-pink-100 border-t-[#E85E69] animate-spin" />
            <p className="text-sm font-semibold text-gray-500">Validando o link...</p>
          </div>
        )}

        {modo === "nova-senha" && sessaoRecuperacao === "expirada" && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600 text-center">
              Este link expirou ou já foi usado. Peça um link novo e toque nele assim que chegar.
            </p>
            <button
              type="button"
              onClick={() => {
                setErro("");
                setModo("recuperar");
              }}
              className="w-full rounded-xl bg-[#E85E69] text-white py-3 font-extrabold hover:opacity-90 transition"
            >
              Pedir link novo
            </button>
          </div>
        )}

        {modo === "nova-senha" && sessaoRecuperacao === "pronta" && (
          <form onSubmit={trocarSenha} className="space-y-4">
            <CampoSenha
              id="nova-senha"
              rotulo="Senha nova"
              valor={novaSenha}
              aoMudar={setNovaSenha}
              autoComplete="new-password"
              placeholder="Pelo menos 8 caracteres"
            />
            <CampoSenha
              id="confirma-senha"
              rotulo="Repita a senha nova"
              valor={confirmaSenha}
              aoMudar={setConfirmaSenha}
              autoComplete="new-password"
            />
            <button
              type="submit"
              disabled={carregando}
              className="w-full rounded-xl bg-[#E85E69] text-white py-3 font-extrabold hover:opacity-90 transition disabled:opacity-50"
            >
              {carregando ? "Salvando..." : "Salvar senha nova"}
            </button>
          </form>
        )}

        {modo === "senha-trocada" && (
          <button
            type="button"
            onClick={() => props.aoTrocarSenha?.()}
            className="w-full rounded-xl bg-[#E85E69] text-white py-3 font-extrabold hover:opacity-90 transition"
          >
            Abrir o painel
          </button>
        )}
      </div>
    </div>
  );
}
