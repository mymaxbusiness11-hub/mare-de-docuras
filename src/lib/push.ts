// Avisos de pedido novo no celular (Camada 2): Web Push via service
// worker próprio (/sw.js). A inscrição do aparelho é salva pela função
// push-subscribe ligada à loja (store_id) do usuário logado; o envio é
// da push-notify, disparada pelo banco a cada pedido novo daquela loja.

import { supabase } from "./supabase";

export type PushState =
  | "unsupported" // navegador sem push (ex.: iPhone sem instalar na tela inicial)
  | "denied" // permissão negada nas configurações do aparelho
  | "off" // suportado, ainda não ativado neste aparelho
  | "on"; // ativado neste aparelho

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const normalized = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(normalized);
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

export function pushSupported(): boolean {
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function isInstalledApp(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

async function registration(): Promise<ServiceWorkerRegistration> {
  return navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

export async function currentPushState(): Promise<PushState> {
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  try {
    const reg = await registration();
    const subscription = await reg.pushManager.getSubscription();
    return subscription ? "on" : "off";
  } catch {
    return "off";
  }
}

async function callPushSubscribe(
  method: string,
  storeId: string,
  body?: unknown
): Promise<Response> {
  const { data } = await supabase.auth.getSession();
  const accessToken = data.session?.access_token;
  if (!accessToken) throw new Error("sessao-expirada");
  return fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/push-subscribe?store_id=${encodeURIComponent(storeId)}`,
    {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    },
  );
}

export async function enablePush(storeId: string): Promise<void> {
  if (!storeId) throw new Error("sem-loja");
  if (!pushSupported()) throw new Error("nao-suportado");
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("permissao-negada");

  const configResponse = await callPushSubscribe("GET", storeId);
  if (!configResponse.ok) throw new Error("config-indisponivel");
  const { vapid_public_key } = await configResponse.json();

  const reg = await registration();
  await navigator.serviceWorker.ready;
  const subscription =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapid_public_key) as BufferSource,
    }));

  const response = await callPushSubscribe("POST", storeId, {
    ...subscription.toJSON(),
    store_id: storeId,
  });
  if (!response.ok) {
    await subscription.unsubscribe().catch(() => {});
    throw new Error("falha-ao-salvar");
  }
}

export async function disablePush(storeId?: string | null): Promise<void> {
  const reg = await registration();
  const subscription = await reg.pushManager.getSubscription();
  if (!subscription) return;
  if (storeId) {
    await callPushSubscribe("DELETE", storeId, {
      endpoint: subscription.endpoint,
      store_id: storeId,
    }).catch(() => {});
  }
  await subscription.unsubscribe();
}
