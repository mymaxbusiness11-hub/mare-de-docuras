import { createClient, type SupportedStorage } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error("As variáveis VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY não foram configuradas.");
}

// "Deixar salvo neste aparelho" (lembrar de mim), pedido em 21/12/2026.
// Marcado (padrão, como sempre foi): sessão fica no localStorage e a pessoa
// continua logada ao fechar e abrir. Desmarcado: sessão fica só no
// sessionStorage — fechou a aba/app, precisa entrar de novo.
// A preferência é gravada ANTES do login (senha ou Google) e o adaptador
// abaixo roteia a sessão conforme ela, sem quebrar quem já estava logado.
const LEMBRAR_KEY = "mm-lembrar-login";
const EMAIL_KEY = "mm-email-salvo";

export function lembrarLoginSalvo(): boolean {
  try {
    return localStorage.getItem(LEMBRAR_KEY) !== "0";
  } catch {
    return true;
  }
}

export function emailLoginSalvo(): string {
  try {
    return localStorage.getItem(EMAIL_KEY) ?? "";
  } catch {
    return "";
  }
}

export function salvarPreferenciaLogin(lembrar: boolean, email?: string) {
  try {
    localStorage.setItem(LEMBRAR_KEY, lembrar ? "1" : "0");
    if (lembrar && email) {
      localStorage.setItem(EMAIL_KEY, email.trim());
    } else if (!lembrar) {
      localStorage.removeItem(EMAIL_KEY);
    }
  } catch {
    // Aparelho sem storage liberado: login segue normal, só não lembra.
  }
}

const armazenamentoSessao: SupportedStorage = {
  getItem: (key) => {
    try {
      return localStorage.getItem(key) ?? sessionStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key, value) => {
    try {
      const lembrar = localStorage.getItem(LEMBRAR_KEY) !== "0";
      const alvo = lembrar ? localStorage : sessionStorage;
      const outro = lembrar ? sessionStorage : localStorage;
      alvo.setItem(key, value);
      outro.removeItem(key);
    } catch {
      // Sem storage: a sessão vive só nesta aba.
    }
  },
  removeItem: (key) => {
    try {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    } catch {
      // Nada a limpar.
    }
  },
};

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    storage: armazenamentoSessao,
    persistSession: true,
    autoRefreshToken: true,
    // Necessário pro retorno do Google e do link de recuperação de senha.
    detectSessionInUrl: true,
  },
});
