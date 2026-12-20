// Service worker do painel (Camada 2 do aviso de pedido novo).
// Só cuida de push e do clique na notificação. NÃO guarda cache de
// página nem de dado: pedido e painel sempre vêm da rede, frescos.

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = data.title || "🔔 Pedido novo!";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "Toque para abrir o painel e ver o pedido.",
      icon: "/icons/logo-empresa.png",
      badge: "/icons/logo-empresa.png",
      tag: data.tag || "pedido-novo",
      renotify: true,
      data: { url: data.url || "/admin?aba=pedidos" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/admin?aba=pedidos";
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        for (const client of clients) {
          if (new URL(client.url).pathname.startsWith("/admin")) {
            if ("navigate" in client) client.navigate(url);
            return client.focus();
          }
        }
        return self.clients.openWindow(url);
      }),
  );
});
