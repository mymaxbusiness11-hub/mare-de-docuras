import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";

import { supabase } from "./lib/supabase";
import type { StoreInfo } from "./Intermediario";
// Gestão (gráficos/calendário) carrega sob demanda: não pesa a abertura.
const Intermediario = lazy(() => import("./Intermediario"));
const MaximoMenu = lazy(() => import("./MaximoMenu"));
import { StorageImage, StorageFileButton } from "./StorageImage";
import Premium from "./Premium";
import PlanCelebration from "./PlanCelebration";
import { BasicoPanel, IntermediarioPanel, PremiumPanel, type PanelSection, type GestaoTab } from "./panels";
import { OrdersPipeline, ProductsPrevia, CakesPrevia, PreviaHeader } from "./LojaPrevia";
import Configuracoes from "./Configuracoes";
import { Toaster, toast } from "sonner";
import { StoreStatusSelector } from "./components/componentes15";
import Comanda, { type ComandaOrder } from "./Comanda";
import LoginScreen from "./Login";
import {
  currentPushState,
  disablePush,
  enablePush,
  isInstalledApp,
  isIos,
  type PushState,
} from "./lib/push";



type Section = "products" | "orders" | "cakes" | "settings" | "gestao" | "crescimento" | "maximomenu";

type OrderFilter = "new" | "production" | "ready" | "history";



type Product = {

  id: number;

  name: string;

  description: string | null;

  price: number;

  image_url: string | null;

  category: string | null;

  tag: string | null;

  sold_out: boolean;

  featured: boolean;

  is_new: boolean;

  promo_active: boolean;

  promo_price: number | null;

  sort_order: number;

};



type ProductOption = {

  id: number;

  product_id: number;

  name: string;

  type: string;

  price_delta: number;

  available: boolean;

};



type OrderItem = {

  id: number;

  order_id: number;

  product_id: number | null;

  product_name: string;

  quantity: number;

  unit_price: number;

  options: string | null;

  subtotal: number;

};



type CakeRequest = {
  id: number;
  created_at: string;
  customer_name: string;
  customer_phone: string;
  desired_date: string;
  size: string;
  servings: string | null;
  base_price: number;
  flavor: string;
  filling: string;
  add_ons: string[] | null;
  decoration: string | null;
  reference_image_url: string | null;
  status: "pending" | "contacted" | "approved" | "rejected" | "completed";
  notes: string | null;
};


type Order = {

  id: number;

  created_at: string;

  customer_name: string;

  customer_phone: string | null;

  order_type: string;

  status: string;

  total: number;

  payment_method: string | null;

  payment_status?: string | null;

  receipt_path?: string | null;

  address: string | null;

  discount_amount?: number | null;

  delivery_fee?: number | null;

  scheduled_for?: string | null;

  notes?: string | null;

  order_items: OrderItem[];

};



function money(value: number) {

  return `R$ ${Number(value || 0).toFixed(2).replace(".", ",")}`;

}



function statusLabel(status: string) {

  switch (status) {

    case "new":

      return "Novo";

    case "paid":

      return "Pago";

    case "production":

      return "Em preparo";

    case "ready":

      return "Pronto";

    case "completed":

      return "Concluído";

    case "cancelled":

      return "Cancelado";

    default:

      return status || "Novo";

  }

}



function statusStyle(status: string) {

  switch (status) {

    case "new":

      return "bg-blue-50 text-blue-700";

    case "paid":

      return "bg-emerald-50 text-emerald-700";

    case "production":

      return "bg-[var(--loja-soft)] text-gray-700";

    case "ready":

      return "bg-green-50 text-green-700";

    case "completed":

      return "bg-gray-100 text-gray-600";

    case "cancelled":

      return "bg-red-50 text-red-600";

    default:

      return "bg-gray-100 text-gray-600";

  }

}



function orderBelongsToFilter(order: Order, filter: OrderFilter) {

  if (filter === "new") {

    return order.status === "new" || order.status === "paid";

  }



  if (filter === "production") {

    return order.status === "production";

  }



  if (filter === "ready") {

    return order.status === "ready";

  }



  return order.status === "completed" || order.status === "cancelled";

}



function formatDate(date: string) {

  return new Date(date).toLocaleString("pt-BR", {

    day: "2-digit",

    month: "2-digit",

    hour: "2-digit",

    minute: "2-digit",

  });

}



function nextStatus(status: string) {

  if (status === "new" || status === "paid") return "production";

  if (status === "production") return "ready";

  if (status === "ready") return "completed";

  return status;

}



function nextStatusLabel(status: string) {

  if (status === "new" || status === "paid")
    return "Iniciar preparo";

  if (status === "production") return "Marcar como pronto";

  if (status === "ready") return "Finalizar pedido";

  return "";

}



export default function Admin() {

  // Link de "esqueci minha senha": a sessão do link não abre o painel
  // direto; primeiro a pessoa cria a senha nova.
  const [recuperandoSenha, setRecuperandoSenha] = useState(
    () =>
      window.location.hash.includes("type=recovery") ||
      new URLSearchParams(window.location.search).get("recuperar") === "1"
  );

  const [checkingSession, setCheckingSession] = useState(true);

  const [loggedIn, setLoggedIn] = useState(false);

  const [error, setError] = useState("");



  const [section, setSection] = useState<Section>("products");
  const [gestaoTab, setGestaoTab] = useState<GestaoTab>("dashboard");
  const [storeInfo, setStoreInfo] = useState<StoreInfo | null>(null);
  const [storeLoadError, setStoreLoadError] = useState("");
  const storeIdRef = useRef<string | null>(null);
  const isIntermediario = storeInfo?.plan === "intermediario" || storeInfo?.plan === "premium";
  const isPremium = storeInfo?.plan === "premium";
  // Painel separado por plano: shell/navegação próprios, roupa da loja.
  const Panel = isPremium ? PremiumPanel : isIntermediario ? IntermediarioPanel : BasicoPanel;
  // Plano é a chave: Básico nunca vê Gestão/Crescimento; Intermediário nunca vê Crescimento.
  useEffect(() => {
    if (storeInfo && ((section === "gestao" && !isIntermediario) || (section === "crescimento" && !isPremium))) setSection("products");
  }, [storeInfo, section, isIntermediario, isPremium]);
  async function loadStoreInfo(): Promise<boolean> { const { data: u } = await supabase.auth.getUser(); if (!u.user) { setStoreLoadError("Sessão não encontrada. Entre de novo."); return false; } const { data } = await supabase.from("store_members").select("store_id, stores(id,name,slug,plan,care_active)").eq("user_id", u.user.id).order("created_at", { ascending: true }).limit(1).maybeSingle(); const st: any = (data as any)?.stores; if (st) { storeIdRef.current = st.id;
      // Identidade da loja idêntica nos três planos: logo/cores/fonte vêm da loja.
      const { data: cfg } = await supabase.from("store_settings").select("is_open,logo_url,primary_color,secondary_color,background_color,font_family").eq("store_id", st.id).maybeSingle();
      // Interruptores da comanda em consulta separada: se alguma coluna ainda
      // não existir em algum ambiente, a identidade da loja não quebra junto.
      const { data: printCfg, error: printErr } = await supabase.from("store_settings")
        .select("auto_print_comanda,print_on_receive,print_second_copy").eq("store_id", st.id).maybeSingle();
      if (printErr) {
        const { data: soAuto } = await supabase.from("store_settings").select("auto_print_comanda").eq("store_id", st.id).maybeSingle();
        setAutoPrintComanda(Boolean((soAuto as any)?.auto_print_comanda));
      } else {
        setAutoPrintComanda(Boolean((printCfg as any)?.auto_print_comanda));
        setPrintOnReceive(Boolean((printCfg as any)?.print_on_receive));
        setPrintSecondCopy(Boolean((printCfg as any)?.print_second_copy));
      }
      setStoreOpen(Boolean(cfg?.is_open)); const identity = { logo_url: cfg?.logo_url ?? null, primary_color: cfg?.primary_color ?? "#E85E69", secondary_color: cfg?.secondary_color ?? "#079FA6", background_color: cfg?.background_color ?? "#FFF9F2", font_family: cfg?.font_family ?? "DM Sans" };
      const root = document.documentElement.style;
      root.setProperty("--loja-primary", identity.primary_color);
      root.setProperty("--loja-secondary", identity.secondary_color);
      root.setProperty("--loja-bg", identity.background_color);
      root.setProperty("--loja-soft", `color-mix(in srgb, ${identity.primary_color} 10%, white)`);
      root.setProperty("--loja-border", `color-mix(in srgb, ${identity.primary_color} 28%, white)`);
      root.setProperty("--loja-font", `"${identity.font_family}", sans-serif`);
      if (cfg) setStoreOpen(Boolean((cfg as any).is_open));
      // Prévia só no laboratório: ?ver=basico mostra o painel como Básico sem
      // upgrade (cuidado/módulos não ativos), sem mudar plano no banco.
      // Travado por hostname de teste/local — nunca vale em produção.
      const verBasico = (location.hostname.includes("maximo-menu-teste") || location.hostname === "localhost")
        && new URLSearchParams(location.search).get("ver") === "basico";
      const stView = verBasico ? { ...st, plan: "basico", care_active: false } : st;
      setStoreInfo({ ...stView, ...identity });
      setStoreLoadError("");
      setSection((prev) => verBasico ? "maximomenu" : prev === "products" ? (st.plan === "premium" ? "crescimento" : st.plan === "intermediario" ? "gestao" : "products") : prev); void loadProducts(); void loadOrders(true); void loadCakeRequests(true); return true; }
    if (!data) {
      setStoreLoadError("Sua conta entrou, mas ainda não está ligada a nenhuma loja. Se você entrou com Google, confira se é o mesmo e-mail do convite. Se acabou de comprar, peça o convite de acesso.");
    } else {
      setStoreLoadError("Não consegui carregar a sua loja. Confira a internet e tente de novo.");
    }
    return false; }

  const [orderFilter, setOrderFilter] = useState<OrderFilter>("new");
  const [orderSearch, setOrderSearch] = useState("");




  const [products, setProducts] = useState<Product[]>([]);

  const [loadingProducts, setLoadingProducts] = useState(false);



  const [orders, setOrders] = useState<Order[]>([]);

  const [loadingOrders, setLoadingOrders] = useState(false);

  const [cakeRequests, setCakeRequests] = useState<CakeRequest[]>([]);
  const [loadingCakeRequests, setLoadingCakeRequests] = useState(false);



  const [editingProduct, setEditingProduct] =

    useState<Product | null>(null);



  const [creatingProduct, setCreatingProduct] = useState(false);



  const [productOptions, setProductOptions] = useState<ProductOption[]>([]);

  const [loadingOptions, setLoadingOptions] = useState(false);



  const [addingOption, setAddingOption] = useState(false);

  const [newOptionName, setNewOptionName] = useState("");

  const [newOptionType, setNewOptionType] = useState("flavor");

  const [newOptionPrice, setNewOptionPrice] = useState(0);

  const [editingOptionId, setEditingOptionId] =

    useState<number | null>(null);



  const [printingOrderId, setPrintingOrderId] =

    useState<number | null>(null);

  // Comanda 58mm pelo navegador: pedido montado p/ imprimir + interruptor
  // de impressão automática ao aceitar (Configurações > store_settings).
  const [comandaOrder, setComandaOrder] = useState<ComandaOrder | null>(null);
  const [autoPrintComanda, setAutoPrintComanda] = useState(false);
  // Conferência prévia: imprimir ao receber + segunda via (store_settings,
  // interruptores na aba Imprimir comanda; valem na hora via evento).
  const [printOnReceive, setPrintOnReceive] = useState(false);
  const [printSecondCopy, setPrintSecondCopy] = useState(false);
  const printOnReceiveRef = useRef(false);
  useEffect(() => { printOnReceiveRef.current = printOnReceive; }, [printOnReceive]);
  useEffect(() => {
    const h = (e: Event) => {
      const patch = (e as CustomEvent).detail ?? {};
      if ("print_on_receive" in patch) setPrintOnReceive(Boolean(patch.print_on_receive));
      if ("print_second_copy" in patch) setPrintSecondCopy(Boolean(patch.print_second_copy));
      if ("auto_print_comanda" in patch) setAutoPrintComanda(Boolean(patch.auto_print_comanda));
    };
    window.addEventListener("comanda-settings", h);
    return () => window.removeEventListener("comanda-settings", h);
  }, []);



  const [uploadingImage, setUploadingImage] = useState(false);



  const [storeOpen, setStoreOpen] = useState(true);

  const [loadingStoreStatus, setLoadingStoreStatus] = useState(false);

  const [connectingMercadoPago, setConnectingMercadoPago] = useState(false);

  const [mercadoPagoError, setMercadoPagoError] = useState("");

  const [mercadoPagoNotice, setMercadoPagoNotice] = useState<"conectado" | "erro" | "">("");

  // Aviso de pedido novo no celular (Camada 2): Web Push neste aparelho.
  const [pushState, setPushState] = useState<PushState>("off");
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState("");
  const [pushTestMsg, setPushTestMsg] = useState("");
  const [soundTestMsg, setSoundTestMsg] = useState("");

  useEffect(() => {
    if (loggedIn) void currentPushState().then(setPushState);
  }, [loggedIn]);

  async function togglePush() {
    setPushBusy(true);
    setPushError("");
    try {
      if (pushState === "on") {
        await disablePush(storeInfo?.id);
        setPushState("off");
      } else {
        if (!storeInfo?.id) throw new Error("sem-loja");
        await enablePush(storeInfo.id);
        setPushState("on");
      }
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      setPushError(
        code === "permissao-negada"
          ? "Permissão negada. Libere as notificações deste site nas configurações do aparelho e tente de novo."
          : code === "sessao-expirada"
            ? "Sua sessão expirou. Saia e entre de novo no painel para ativar."
            : "Não foi possível ativar os avisos agora. Confira a internet e tente de novo."
      );
      void currentPushState().then(setPushState);
    } finally {
      setPushBusy(false);
    }
  }

  // Aviso de pedido novo (Camada 1): som + destaque + título piscando.
  const [soundEnabled, setSoundEnabled] = useState(
    () => localStorage.getItem("mare-aviso-som") === "on"
  );
  const [unseenAlerts, setUnseenAlerts] = useState<string[]>([]);
  const [alertsSilenced, setAlertsSilenced] = useState(false);
  const [soundUntil, setSoundUntil] = useState(0);
  // Corte: só alerta o que for criado depois do painel aberto.
  const panelOpenedAtRef = useRef(Date.now());
  const audioContextRef = useRef<AudioContext | null>(null);
  const knownOrdersRef = useRef<Map<number, string> | null>(null);
  const knownCakesRef = useRef<Set<number> | null>(null);
  const originalTitleRef = useRef(document.title);

  function playBell() {
    try {
      const ctx =
        audioContextRef.current ??
        new (window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext)();
      audioContextRef.current = ctx;
      if (ctx.state === "suspended") void ctx.resume();
      [880, 1174.66].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        const start = ctx.currentTime + i * 0.18;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.7);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.75);
      });
    } catch {
      // Sem áudio disponível: destaque e título continuam avisando.
    }
  }

  function toggleSound() {
    if (soundEnabled) {
      setSoundEnabled(false);
      localStorage.setItem("mare-aviso-som", "off");
    } else {
      setSoundEnabled(true);
      localStorage.setItem("mare-aviso-som", "on");
      playBell();
    }
  }

  // Testar som: toca o sino de pedido novo agora, mesmo com o som desligado
  // (é pra conferir volume/aparelho antes de precisar dele).
  function testSound() {
    playBell();
    setSoundTestMsg(soundEnabled
      ? "🔔 Tocou aí? É esse o som do pedido novo, com o painel aberto."
      : "🔔 Tocou aí? Pra apitar sozinho no pedido novo, ative o som aqui do lado.");
  }

  // Testar push: notificação de verdade neste aparelho, pelo mesmo service
  // worker dos avisos. Sem aviso ativo, explica em vez de fingir que testou.
  async function testPush() {
    setPushTestMsg(""); setPushError("");
    if (pushState === "unsupported") {
      setPushTestMsg(isIos() && !isInstalledApp()
        ? "No iPhone, instale o painel na tela inicial primeiro — aí dá pra ativar e testar os avisos."
        : "Este navegador não suporta avisos push, então não tem o que testar aqui.");
      return;
    }
    if (pushState === "denied") {
      setPushTestMsg("As notificações estão bloqueadas neste aparelho. Libere nas configurações do navegador e volte pra testar.");
      return;
    }
    if (pushState !== "on") {
      setPushTestMsg("Ative os avisos neste celular primeiro — aí o teste chega de verdade.");
      return;
    }
    try {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(`🔔 Teste de aviso — ${storeInfo?.name ?? "sua loja"}`, {
        body: "É assim que o aviso de pedido novo chega neste aparelho.",
        icon: storeInfo?.logo_url || "/icons/icon-192.png",
        tag: "teste-push",
      });
      setPushTestMsg("✅ Teste enviado pra este aparelho. Chegou a notificação aí?");
    } catch {
      setPushTestMsg("Não consegui mostrar a notificação de teste neste aparelho. Confira se os avisos seguem ativados e tente de novo.");
    }
  }

  function markAlertSeen(key: string) {
    setUnseenAlerts((current) => current.filter((item) => item !== key));
  }

  // Detecta pedido novo/pago e bolo novo comparando com a leitura anterior.
  // A primeira leitura só registra o que já existe, sem avisar.
  useEffect(() => {
    const current = new Map(orders.map((o) => [o.id, o.status]));
    if (knownOrdersRef.current === null) {
      if (orders.length > 0 || !loadingOrders) knownOrdersRef.current = current;
      return;
    }
    const fresh: string[] = [];
    const recemChegados: Order[] = [];
    for (const order of orders) {
      const before = knownOrdersRef.current.get(order.id);
      if (
        before === undefined &&
        (order.status === "new" || order.status === "paid") &&
        new Date(order.created_at).getTime() > panelOpenedAtRef.current
      ) {
        fresh.push(`order:${order.id}`);
        recemChegados.push(order);
      } else if (before !== undefined && before !== "paid" && order.status === "paid") {
        fresh.push(`order:${order.id}`);
      }
    }
    knownOrdersRef.current = current;
    if (fresh.length > 0) {
      setAlertsSilenced(false);
      setSoundUntil(Date.now() + 5 * 60 * 1000);
      setUnseenAlerts((prev) => [...new Set([...prev, ...fresh])]);
      // Imprimir ao receber (interruptor da aba Comanda): pedido novo entra,
      // a janela de impressão abre sozinha neste aparelho com o painel aberto.
      if (printOnReceiveRef.current && recemChegados.length > 0) {
        imprimirPedido(recemChegados[0]);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, loadingOrders]);

  useEffect(() => {
    const current = new Set(cakeRequests.map((c) => c.id));
    if (knownCakesRef.current === null) {
      if (cakeRequests.length > 0 || !loadingCakeRequests) knownCakesRef.current = current;
      return;
    }
    const fresh = cakeRequests
      .filter(
        (c) =>
          !knownCakesRef.current!.has(c.id) &&
          c.status === "pending" &&
          new Date(c.created_at).getTime() > panelOpenedAtRef.current
      )
      .map((c) => `cake:${c.id}`);
    knownCakesRef.current = current;
    if (fresh.length > 0) {
      setAlertsSilenced(false);
      setSoundUntil(Date.now() + 5 * 60 * 1000);
      setUnseenAlerts((prev) => [...new Set([...prev, ...fresh])]);
    }
  }, [cakeRequests, loadingCakeRequests]);

  // Som repetindo a cada 8s até abrir, silenciar ou passar 5 minutos.
  // Depois dos 5 min o destaque e o título continuam; pedido novo volta a apitar.
  useEffect(() => {
    if (!soundEnabled || alertsSilenced || unseenAlerts.length === 0) return;
    const remaining = soundUntil - Date.now();
    if (remaining <= 0) return;
    playBell();
    const timer = setInterval(playBell, 8000);
    const stop = setTimeout(() => setSoundUntil(0), remaining);
    return () => {
      clearInterval(timer);
      clearTimeout(stop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [soundEnabled, alertsSilenced, unseenAlerts.length, soundUntil]);

  // Título da aba piscando enquanto houver pedido não aberto.
  useEffect(() => {
    if (unseenAlerts.length === 0) {
      document.title = originalTitleRef.current;
      return;
    }
    let flip = false;
    const timer = setInterval(() => {
      flip = !flip;
      document.title = flip ? "🔔 Pedido novo" : originalTitleRef.current;
    }, 1000);
    return () => {
      clearInterval(timer);
      document.title = originalTitleRef.current;
    };
  }, [unseenAlerts.length]);

  // Atualização automática leve: pedidos e bolos a cada 10s, sem recarregar.
  useEffect(() => {
    if (!loggedIn) return;
    const timer = setInterval(() => {
      void loadOrders(true);
      void loadCakeRequests(true);
    }, 10000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loggedIn]);




  useEffect(() => {

    const abaParam = new URLSearchParams(window.location.search).get("aba");

    if (abaParam === "pedidos") {

      setSection("orders");

      setOrderFilter("new");

      window.history.replaceState(null, "", window.location.pathname);

    }

    const mpResult = new URLSearchParams(window.location.search).get("mp");

    if (mpResult === "conectado" || mpResult === "erro") {

      setMercadoPagoNotice(mpResult);

      if (new URLSearchParams(window.location.search).get("mp_motivo") === "sem_credencial") {

        setMercadoPagoError("A credencial do Mercado Pago ainda não foi configurada neste ambiente de teste. Nada foi conectado agora.");

      }

      setSection("settings");

      window.history.replaceState(null, "", window.location.pathname);

    }

    checkSession();



    const {

      data: { subscription },

    } = supabase.auth.onAuthStateChange((event, session) => {

      if (event === "PASSWORD_RECOVERY") setRecuperandoSenha(true);

      setLoggedIn(!!session);

      if (session) {
        void loadStoreInfo();
      } else {
        setStoreInfo(null);
        setSection("products");
        setGestaoTab("dashboard");
      }

    });



    return () => {

      subscription.unsubscribe();

    };

  }, []);



  async function checkSession() {

    const {

      data: { session },

    } = await supabase.auth.getSession();



    setLoggedIn(!!session);

    if (session) {
      await loadStoreInfo();
    }

    setCheckingSession(false);

  }



  async function loadProducts() {

    setLoadingProducts(true);

    setError("");



    let query = supabase.from("products").select("*");
    if (storeIdRef.current) query = query.eq("store_id", storeIdRef.current);
    const { data, error } = await query.order("sort_order", { ascending: true });



    if (error) {

      console.error(error);

      setError("Não foi possível carregar os produtos.");

    } else {

      setProducts(data || []);

    }



    setLoadingProducts(false);

  }



  async function loadOrders(silent = false) {

    if (!silent) setLoadingOrders(true);



    let query = supabase.from("orders").select("*, order_items (*)");
    if (storeIdRef.current) query = query.eq("store_id", storeIdRef.current);
    const { data, error } = await query.order("created_at", { ascending: false });



    if (error) {

      console.error(error);

      if (!silent) setError("Não foi possível carregar os pedidos.");

    } else {

      setOrders(data || []);

    }



    setLoadingOrders(false);

  }



  async function loadCakeRequests(silent = false) {
    if (!silent) setLoadingCakeRequests(true);

    let query = supabase.from("cake_requests").select("*");
    if (storeIdRef.current) query = query.eq("store_id", storeIdRef.current);
    const { data, error } = await query.order("created_at", { ascending: false });

    if (error) {
      console.error(error);
      if (!silent) setError("Não foi possível carregar as solicitações de bolos.");
    } else {
      setCakeRequests((data || []) as CakeRequest[]);
    }

    setLoadingCakeRequests(false);
  }

  async function changeCakeRequestStatus(
    request: CakeRequest,
    status: CakeRequest["status"]
  ) {
    setError("");

    const { error } = await supabase
      .from("cake_requests")
      .update({ status })
      .eq("id", request.id);

    if (error) {
      console.error(error);
      setError("Não foi possível atualizar o status da solicitação.");
      return;
    }

    setCakeRequests((current) =>
      current.map((item) =>
        item.id === request.id ? { ...item, status } : item
      )
    );
  }

  function cakeStatusStyle(status: CakeRequest["status"]) {
    switch (status) {
      case "pending":
        return "bg-yellow-50 text-yellow-700 border-yellow-100";
      case "contacted":
        return "bg-blue-50 text-blue-700 border-blue-100";
      case "approved":
        return "bg-green-50 text-green-700 border-green-100";
      case "rejected":
        return "bg-red-50 text-red-600 border-red-100";
      case "completed":
        return "bg-gray-100 text-gray-600 border-gray-200";
    }
  }
async function deleteCakeRequest(request: CakeRequest) {
  const confirmed = window.confirm(
    `Excluir a solicitação de bolo #${request.id} de ${request.customer_name}?\n\nEssa ação é permanente.`
  );

  if (!confirmed) return;

  setError("");

  // Se houver imagem de referência, tenta remover do Storage primeiro.
  if (request.reference_image_url) {
    const marcador =
      "/storage/v1/object/public/cake-references/";

    const indice =
      request.reference_image_url.indexOf(marcador);

    // Banco novo guarda o caminho ({store_id}/requests/...); antigo, a URL.
    const caminho = indice !== -1
      ? decodeURIComponent(request.reference_image_url.substring(indice + marcador.length))
      : /^https?:\/\//.test(request.reference_image_url) ? null : request.reference_image_url;

    if (caminho) {

      const { error: storageError } =
        await supabase.storage
          .from("cake-references")
          .remove([caminho]);

      if (storageError) {
        console.error(
          "ERRO AO EXCLUIR IMAGEM DA SOLICITAÇÃO:",
          storageError
        );

        setError(
          `Não foi possível excluir a imagem de referência da solicitação #${request.id}. A solicitação não foi excluída.`
        );

        return;
      }
    }
  }

  const { error: requestError } = await supabase
    .from("cake_requests")
    .delete()
    .eq("id", request.id);

  if (requestError) {
    console.error(
      "ERRO AO EXCLUIR SOLICITAÇÃO DE BOLO:",
      requestError
    );

    setError(
      `Não foi possível excluir a solicitação #${request.id}. Tente de novo.`
    );

    return;
  }

  setCakeRequests((current) =>
    current.filter((item) => item.id !== request.id)
  );
}

  async function loadStoreStatus(storeId?: string) {
    const sid = storeId ?? storeInfo?.id;
    if (!sid) return;
    const { data, error } = await supabase
      .from("store_settings")
      .select("is_open")
      .eq("store_id", sid)

      .maybeSingle();



    if (error) {

      console.error(error);

      setError("Não foi possível carregar o status da loja.");

      return;

    }



    setStoreOpen(Boolean(data?.is_open));

  }



  async function toggleStoreStatus(target?: boolean) {

    setLoadingStoreStatus(true);

    setError("");

    const nextStatus = target ?? !storeOpen;



    const { error } = await supabase

      .from("store_settings")

      .update({ is_open: nextStatus, updated_at: new Date().toISOString() })

      .eq("store_id", storeInfo?.id ?? "");
    if (error) {
      console.error(error);
      setError("Não foi possível alterar o status da loja.");
      toast.error("Não foi possível alterar o status da loja.");
    } else {
      setStoreOpen(nextStatus);
      toast.success(nextStatus ? "🟢 Loja aberta — pedidos liberados." : "🔴 Loja fechada — novos pedidos bloqueados.");
    }



    setLoadingStoreStatus(false);

  }



  async function connectMercadoPago() {

    setConnectingMercadoPago(true);

    setMercadoPagoError("");



    try {

      const { data: sessionData } = await supabase.auth.getSession();

      const accessToken = sessionData.session?.access_token;



      if (!accessToken) {

        setMercadoPagoError("Sua sessão expirou. Saia e entre de novo no painel para conectar.");

        setConnectingMercadoPago(false);

        return;

      }



      const response = await fetch(

        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/mercadopago-oauth-start`,

        {

          method: "POST",

          headers: {

            Authorization: `Bearer ${accessToken}`,

            "Content-Type": "application/json",

          },

          body: JSON.stringify({ store_id: storeInfo?.id ?? null }),

        }

      );



      const data = await response.json().catch(() => null);



      if (!response.ok || !data?.authorization_url) {

        setMercadoPagoError(

          response.status === 503

            ? "A credencial do Mercado Pago ainda não foi configurada neste ambiente de teste. A conexão fica pronta para ligar assim que ela entrar — nada foi conectado agora."

            : response.status === 403

              ? "Só a dona ou admin desta loja conecta o Mercado Pago. Entre com o usuário dono da loja."

              : "Não foi possível iniciar a conexão com o Mercado Pago. Tente de novo em alguns instantes."

        );

        setConnectingMercadoPago(false);

        return;

      }



      window.location.href = data.authorization_url;

    } catch {

      setMercadoPagoError("Não foi possível falar com o servidor. Confira a internet e tente de novo.");

      setConnectingMercadoPago(false);

    }

  }



  async function handleLogout() {

    await supabase.auth.signOut();



    setLoggedIn(false);

    setStoreInfo(null);
    setStoreLoadError("");
    setSection("products");
    setGestaoTab("dashboard");
    storeIdRef.current = null;

    setProducts([]);

    setOrders([]);
    setCakeRequests([]);

    setEditingProduct(null);

  }



  async function saveProduct() {

    if (!editingProduct) return;

    if (editingProduct.promo_active) {
      const promoPrice = Number(editingProduct.promo_price);

      if (!Number.isFinite(promoPrice) || promoPrice <= 0) {
        alert("Informe um preço promocional válido.");
        return;
      }

      if (promoPrice >= Number(editingProduct.price)) {
        alert("O preço promocional deve ser menor que o preço normal.");
        return;
      }
    }



    setLoadingProducts(true);

    setError("");



    if (creatingProduct) {

      const { data, error } = await supabase

        .from("products")

        .insert({
          store_id: storeIdRef.current,

          name: editingProduct.name,

          description: editingProduct.description,

          price: editingProduct.price,

          image_url: editingProduct.image_url,

          category: editingProduct.category,

          tag: editingProduct.tag,

          sold_out: editingProduct.sold_out,

          featured: editingProduct.featured,

          is_new: editingProduct.is_new,
          promo_active: editingProduct.promo_active,
          promo_price: editingProduct.promo_active ? editingProduct.promo_price : null,
          sort_order: editingProduct.sort_order,

        })

        .select()

        .single();



      if (error) {

        console.error(error);

        setError("Não foi possível criar o produto.");

        setLoadingProducts(false);

        return;

      }



      setProducts((current) => [...current, data]);

      closeEdit();

      setLoadingProducts(false);

      return;

    }



    const { data, error } = await supabase

      .from("products")

      .update({

        name: editingProduct.name,

        description: editingProduct.description,

        price: editingProduct.price,

        image_url: editingProduct.image_url,

        category: editingProduct.category,

        tag: editingProduct.tag,

        sold_out: editingProduct.sold_out,

        featured: editingProduct.featured,
        is_new: editingProduct.is_new,
        promo_active: editingProduct.promo_active,
        promo_price: editingProduct.promo_active ? editingProduct.promo_price : null,
      })

      .eq("id", editingProduct.id)

      .select()

      .single();



    if (error) {

      console.error(error);

      setError("Não foi possível salvar as alterações.");

      setLoadingProducts(false);

      return;

    }



    setProducts((current) =>

      current.map((product) =>

        product.id === data.id ? data : product

      )

    );



    closeEdit();

    setLoadingProducts(false);

  }



  async function deleteProduct(product: Product) {

    const confirmed = window.confirm(

      `Excluir "${product.name}"?\n\nEssa ação excluirá o produto e seus sabores/adicionais.`

    );



    if (!confirmed) return;



    setError("");

    setLoadingProducts(true);



    const { error: optionsError } = await supabase

      .from("product_options")

      .delete()

      .eq("product_id", product.id);



    if (optionsError) {

      console.error(optionsError);

      setError("Não foi possível excluir as opções do produto.");

      setLoadingProducts(false);

      return;

    }



    const { error: productError } = await supabase

      .from("products")

      .delete()

      .eq("id", product.id);



    if (productError) {

      console.error(productError);

      setError("Não foi possível excluir o produto.");

      setLoadingProducts(false);

      return;

    }



    setProducts((current) =>

      current.filter((item) => item.id !== product.id)

    );



    if (editingProduct?.id === product.id) {

      closeEdit();

    }



    setLoadingProducts(false);

  }



  async function toggleSoldOut(product: Product) {
    const { error } = await supabase.from("products").update({ sold_out: !product.sold_out }).eq("id", product.id);
    if (error) { setError("Não foi possível atualizar o produto."); return; }
    setProducts((c) => c.map((x) => x.id === product.id ? { ...x, sold_out: !x.sold_out } : x));
  }

  async function openEdit(product: Product) {

    setEditingProduct({ ...product });

    setCreatingProduct(false);

    setError("");



    setLoadingOptions(true);



    const { data, error } = await supabase

      .from("product_options")

      .select("*")

      .eq("product_id", product.id)

      .order("id", { ascending: true });



    if (error) {

      console.error(error);

      setError("Não foi possível carregar os sabores e adicionais.");

      setProductOptions([]);

    } else {

      setProductOptions(data || []);

    }



    setLoadingOptions(false);

  }



  function openCreate() {

    setCreatingProduct(true);



    setEditingProduct({

      id: 0,

      name: "",

      description: "",

      price: 0,

      image_url: "",

      category: "",

      tag: "",

      sold_out: false,

      featured: false,

            is_new: false,
      promo_active: false,
      promo_price: null,
      sort_order: products.length + 1,

    });



    setProductOptions([]);

    setAddingOption(false);

    setEditingOptionId(null);

  }



  function closeEdit() {

    setEditingProduct(null);

    setCreatingProduct(false);

    setProductOptions([]);

    setAddingOption(false);

    setEditingOptionId(null);

  }



  async function compressImage(file: File): Promise<Blob> {

    const MAX_SIZE = 1600;

    const QUALITY = 0.85;



    const imageUrl = URL.createObjectURL(file);



    try {

      const image = new Image();



      await new Promise<void>((resolve, reject) => {

        image.onload = () => resolve();

        image.onerror = () => reject(new Error("Não foi possível ler a imagem."));

        image.src = imageUrl;

      });



      const scale = Math.min(1, MAX_SIZE / Math.max(image.naturalWidth, image.naturalHeight));

      const width = Math.max(1, Math.round(image.naturalWidth * scale));

      const height = Math.max(1, Math.round(image.naturalHeight * scale));



      const canvas = document.createElement("canvas");

      canvas.width = width;

      canvas.height = height;



      const context = canvas.getContext("2d");

      if (!context) {

        throw new Error("Não foi possível preparar a imagem.");

      }



      context.imageSmoothingEnabled = true;

      context.imageSmoothingQuality = "high";

      context.drawImage(image, 0, 0, width, height);



      const blob = await new Promise<Blob | null>((resolve) => {

        canvas.toBlob(resolve, "image/jpeg", QUALITY);

      });



      if (!blob) {

        throw new Error("Não foi possível comprimir a imagem.");

      }



      return blob;

    } finally {

      URL.revokeObjectURL(imageUrl);

    }

  }



  async function handleImageUpload(file: File) {

    if (!file.type.startsWith("image/")) {

      setError("Selecione um arquivo de imagem válido.");

      return;

    }



    if (file.size > 50 * 1024 * 1024) {

      setError("A imagem deve ter no máximo 50 MB.");

      return;

    }



    setUploadingImage(true);

    setError("");



    try {

      let compressedImage: Blob;



      try {

        compressedImage = await compressImage(file);

      } catch (compressionError) {

        console.error("Erro ao otimizar imagem:", compressionError);

        setError(

          "Não foi possível ler essa foto no navegador. Se ela estiver em HEIC/HEIF, salve ou escolha uma versão JPG/PNG e tente novamente."

        );

        return;

      }



      const uniqueId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

      const filePath = `${storeInfo?.id}/products/${uniqueId}.jpg`;



      const { error: uploadError } = await supabase.storage

        .from("product-images")

        .upload(filePath, compressedImage, {

          cacheControl: "31536000",

          upsert: false,

          contentType: "image/jpeg",

        });



      if (uploadError) {

        console.error("Erro ao enviar imagem:", uploadError);

        setError("Não foi possível enviar a imagem. Tente de novo.");

        return;

      }



      const { data } = supabase.storage

        .from("product-images")

        .getPublicUrl(filePath);



      if (!data?.publicUrl) {

        setError("A imagem foi enviada, mas não foi possível obter a URL.");

        return;

      }



      updateEditingProduct("image_url", data.publicUrl);

    } catch (uploadError) {

      console.error("Erro ao preparar/enviar imagem:", uploadError);

      setError("Ocorreu um erro ao preparar a imagem. Tente de novo.");

    } finally {

      setUploadingImage(false);

    }

  }



  function updateEditingProduct(

    field: keyof Product,

    value: string | number | boolean | null

  ) {

    if (!editingProduct) return;



    setEditingProduct({

      ...editingProduct,

      [field]: value,

    });

  }



  async function addOption() {

    if (!editingProduct || creatingProduct) return;



    if (!newOptionName.trim()) {

      setError("Digite o nome da opção.");

      return;

    }



    setError("");



    const { data, error } = await supabase

      .from("product_options")

      .insert({

        product_id: editingProduct.id,

        name: newOptionName.trim(),

        type: newOptionType,

        price_delta: newOptionPrice,

        available: true,

      })

      .select()

      .single();



    if (error) {

      console.error(error);

      setError("Não foi possível cadastrar a opção.");

      return;

    }



    setProductOptions((current) => [...current, data]);



    setNewOptionName("");

    setNewOptionType("flavor");

    setNewOptionPrice(0);

    setAddingOption(false);

  }



  async function saveOption() {

    if (editingOptionId === null) return;



    if (!newOptionName.trim()) {

      setError("Digite o nome da opção.");

      return;

    }



    const { data, error } = await supabase

      .from("product_options")

      .update({

        name: newOptionName.trim(),

        type: newOptionType,

        price_delta: newOptionPrice,

      })

      .eq("id", editingOptionId)

      .select()

      .single();



    if (error) {

      console.error(error);

      setError("Não foi possível salvar a opção.");

      return;

    }



    setProductOptions((current) =>

      current.map((option) =>

        option.id === data.id ? data : option

      )

    );



    setEditingOptionId(null);

    setNewOptionName("");

    setNewOptionType("flavor");

    setNewOptionPrice(0);

  }



  async function toggleOption(option: ProductOption) {

    const { error } = await supabase

      .from("product_options")

      .update({

        available: !option.available,

      })

      .eq("id", option.id);



    if (error) {

      console.error(error);

      setError("Não foi possível alterar a disponibilidade.");

      return;

    }



    setProductOptions((current) =>

      current.map((item) =>

        item.id === option.id

          ? { ...item, available: !option.available }

          : item

      )

    );

  }



  async function deleteOption(option: ProductOption) {

    const confirmed = window.confirm(

      `Excluir "${option.name}"?`

    );



    if (!confirmed) return;



    const { error } = await supabase

      .from("product_options")

      .delete()

      .eq("id", option.id);



    if (error) {

      console.error(error);

      setError("Não foi possível excluir a opção.");

      return;

    }



    setProductOptions((current) =>

      current.filter((item) => item.id !== option.id)

    );

  }



  async function changeOrderStatus(

    order: Order,

    status: string

  ) {

    setError("");



    let query = supabase.from("orders").update({ status }).eq("id", order.id);
    if (storeInfo?.id) query = query.eq("store_id", storeInfo.id);
    const { error } = await query;



    if (error) {

      console.error(error);

      setError("Não foi possível atualizar o pedido.");

      return false;

    }



    setOrders((current) =>

      current.map((item) =>

        item.id === order.id

          ? { ...item, status }

          : item

      )

    );

    // Impressão automática opcional: aceitou (novo/pago -> em preparo) e o
    // interruptor está ligado, a comanda sai pelo navegador na hora.
    if (
      autoPrintComanda &&
      status === "production" &&
      (order.status === "new" || order.status === "paid")
    ) {
      imprimirPedido({ ...order, status });
    }
    return true;
  }



  async function deleteOrder(order: Order) {

    const confirmed = window.confirm(

      `Excluir o pedido #${order.id} de ${order.customer_name}?\\\n\\\nEssa ação é permanente e excluirá o pedido e seus itens.`

    );



    if (!confirmed) return;



    setError("");



    const { error: itemsError } = await supabase

      .from("order_items")

      .delete()

      .eq("order_id", order.id);



    if (itemsError) {

      console.error(itemsError);

      setError(

        `Não foi possível excluir os itens do pedido #${order.id}. Tente de novo.`

      );

      return;

    }



    const { error: orderError } = await supabase

      .from("orders")

      .delete()

      .eq("id", order.id);



    if (orderError) {

      console.error(orderError);

      setError(

        `Não foi possível excluir o pedido #${order.id}. Tente de novo.`

      );

      return;

    }



    setOrders((current) =>

      current.filter((item) => item.id !== order.id)

    );

  }



  // Comanda 58mm pelo navegador: monta o papel oculto (Comanda.tsx) e abre
  // a janela de impressão — a loja escolhe a impressora de balcão 58mm
  // (USB/rede no PC ou instalada no Android). Sem app externo: o antigo
  // mareprint:// saiu porque não havia interruptor pra ele; navegador é o
  // padrão. No iPhone não há promessa de Bluetooth: imprimir pelo
  // PC/Android ou impressora de rede.
  function imprimirPedido(order: ComandaOrder) {
    setPrintingOrderId(order.id);
    setComandaOrder(order);
    document.body.classList.add("comanda-imprimindo");
    // Espera o papel montar no DOM antes de abrir a janela de impressão.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.print();
        setTimeout(() => setPrintingOrderId(null), 1500);
      });
    });
  }

  function printOrder(orderId: number) {
    const order = orders.find((o) => o.id === orderId);
    if (!order) {
      setError("Pedido não encontrado para imprimir. Atualize a lista e tente de novo.");
      return;
    }
    imprimirPedido(order);
  }

  // Depois de imprimir (ou cancelar a janela), desmonta o papel pra um
  // Ctrl+P comum voltar a imprimir a página normal.
  useEffect(() => {
    const done = () => {
      document.body.classList.remove("comanda-imprimindo");
      setComandaOrder(null);
      setPrintingOrderId(null);
    };
    window.addEventListener("afterprint", done);
    return () => window.removeEventListener("afterprint", done);
  }, []);



  const filteredOrders = useMemo(() => {
  const search = orderSearch.trim();

  if (search) {
    return orders.filter((order) =>
      String(order.id).includes(search)
    );
  }

  return orders.filter((order) =>
    orderBelongsToFilter(order, orderFilter)
  );
}, [orders, orderFilter, orderSearch]);



  const counts = useMemo(() => {

    return {

      new: orders.filter(
        (o) => o.status === "new" || o.status === "paid"
      ).length,

      production: orders.filter((o) => o.status === "production").length,

      ready: orders.filter((o) => o.status === "ready").length,

      history: orders.filter(

        (o) =>

          o.status === "completed" ||

          o.status === "cancelled"

      ).length,

    };

  }, [orders]);



  const pendingCakeRequests = useMemo(
    () => cakeRequests.filter((request) => request.status === "pending").length,
    [cakeRequests]
  );

  if (recuperandoSenha) {
    return (
      <LoginScreen
        modoInicial="nova-senha"
        aoTrocarSenha={() => {
          setRecuperandoSenha(false);
          window.history.replaceState(null, "", window.location.pathname);
          if (!storeInfo) void loadStoreInfo();
        }}
      />
    );
  }

  // Anti-flash (bug 21/12): sem loja/plano carregados, NUNCA renderiza painel
  // (antes caía no Básico antigo por um instante). Loading neutro nas cores
  // da loja até o painel certo estar pronto.
  if (checkingSession || (loggedIn && !storeInfo && !storeLoadError)) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-4 px-4" style={{ background: "var(--loja-bg)" }} role="status" aria-label="Carregando painel">
        <span className="h-10 w-10 rounded-full border-4 animate-spin" style={{ borderColor: "var(--loja-border)", borderTopColor: "var(--loja-primary)" }} />
        <p className="text-sm font-bold" style={{ color: "var(--loja-primary)" }}>Abrindo o painel da loja…</p>
      </div>
    );
  }

  if (loggedIn && !storeInfo && storeLoadError) {
    return (
      <div className="min-h-dvh flex items-center justify-center px-4" style={{ background: "var(--loja-bg)" }}>
        <div className="w-full max-w-md bg-white rounded-3xl shadow-lg p-8 text-center">
          <h1 className="text-xl font-extrabold text-[#3f3530]">Não abriu o painel</h1>
          <p className="text-sm text-gray-500 mt-2">{storeLoadError}</p>
          <button onClick={() => { setStoreLoadError(""); void loadStoreInfo(); }}
            className="w-full rounded-xl text-white py-3 font-semibold mt-5" style={{ background: "var(--loja-primary)" }}>
            Tentar de novo
          </button>
          <button onClick={handleLogout} className="w-full rounded-xl border border-gray-200 py-3 font-semibold mt-2 text-gray-700">
            Sair
          </button>
        </div>
      </div>
    );
  }



  if (!loggedIn) {
    return <LoginScreen />;
  }

  return (

    <div className={`admin-root min-h-dvh w-full ${isIntermediario?"admin-dark p-0":"admin-light bg-[#fffaf5] px-3 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-8"}`}>

      {/* Papel da comanda 58mm (portal no body, oculto na tela) */}
      <Comanda order={comandaOrder} storeName={storeInfo?.name ?? "Sua loja"} copies={printSecondCopy ? 2 : 1} />
      <Toaster position="top-center" richColors closeButton style={{ maxWidth: "calc(100vw - 24px)" }} toastOptions={{ style: { borderColor: "var(--loja-border)", fontFamily: "var(--loja-font)", maxWidth: "calc(100vw - 24px)" } }} />

      <div className="admin-shell w-full max-w-none mx-auto min-w-0">



        {/* CABEÇALHO */}

        <div className={isIntermediario?"":"bg-white rounded-3xl shadow-lg p-4 sm:p-8 lg:p-10 xl:p-12"}>



          {!isIntermediario && (<div className="flex flex-col gap-4 mb-6 sm:flex-row sm:items-center sm:justify-between min-w-0">

            <div className="min-w-0">

              <p className="text-sm text-[var(--loja-primary)] font-semibold truncate">

                {storeInfo?.name ?? "Sua loja"}

              </p>



              <h1 className="text-2xl sm:text-3xl font-bold text-[#333] mt-1 break-words">

                Painel Administrativo

              </h1>



              <p className="text-sm text-gray-500 mt-1 hidden sm:block">

                Gerencie produtos, pedidos e solicitações de bolos da loja.

              </p>

            </div>



            <div className="flex items-center gap-2 flex-wrap w-full min-w-0 sm:w-auto sm:justify-end">

              <div className="w-full min-w-0 sm:w-auto">
                <StoreStatusSelector compact open={storeOpen} busy={loadingStoreStatus}
                  onChange={(v) => void toggleStoreStatus(v)} />
              </div>



              <button
                onClick={toggleSound}
                className={`flex-1 sm:flex-none rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                  soundEnabled
                    ? "bg-green-600 text-white hover:bg-green-700"
                    : "bg-[var(--loja-primary)] text-white hover:opacity-90"
                }`}
              >
                {soundEnabled ? "🔔 Som ligado" : "🔕 Ativar som"}
              </button>

              {unseenAlerts.length > 0 && !alertsSilenced && (
                <button
                  onClick={() => setAlertsSilenced(true)}
                  className="rounded-xl bg-red-500 px-3 py-2 text-xs font-bold text-white hover:bg-red-600 transition animate-pulse"
                >
                  🔔 {unseenAlerts.length} novo(s) — silenciar
                </button>
              )}

              <button

                onClick={handleLogout}

                className="flex-1 sm:flex-none rounded-xl border border-gray-200 px-3 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"

              >

                Sair

              </button>

            </div>

          </div>



          )}
          <Panel store={storeInfo} section={section as PanelSection} newOrders={counts.new} pendingCakes={pendingCakeRequests}
            gestaoTab={gestaoTab} onGestaoTab={setGestaoTab}
            onNavigate={(key) => { setSection(key as Section); if (key === "orders") setOrderFilter("new"); }}>
          {error && (

            <div className="mb-5 rounded-xl bg-red-50 text-red-600 px-4 py-3 text-sm">

              {error}

            </div>

          )}



          {/* ================= PRODUTOS ================= */}

          {storeInfo && <PlanCelebration store={storeInfo} />}
          {section === "gestao" && isIntermediario && storeInfo && <Suspense fallback={<p className="text-sm text-[#7a6a63] py-8 text-center">Abrindo a gestão da loja…</p>}><Intermediario store={storeInfo} onPrintOrder={imprimirPedido} autoPrintComanda={autoPrintComanda} onSeeOrders={() => setSection("orders")} tab={gestaoTab} onTabChange={setGestaoTab} storeOpen={storeOpen} togglingStore={loadingStoreStatus} onToggleStore={(v) => void toggleStoreStatus(v)} /></Suspense>}
          {section === "crescimento" && isPremium && storeInfo && <Premium store={storeInfo} />}
          {section === "maximomenu" && storeInfo && (
            <Suspense fallback={<p className="text-sm text-[#7a6a63] py-8 text-center">Abrindo o Máximo Menu…</p>}>
              <MaximoMenu store={storeInfo} sumidosNomes={(() => {
                const ultimo = new Map<string, { nome: string; quando: number }>();
                for (const o of orders) {
                  const chave = (o.customer_phone || o.customer_name || "").replace(/\D/g, "") || o.customer_name;
                  if (!chave) continue;
                  const quando = new Date(o.created_at).getTime();
                  if (!ultimo.has(chave) || quando > ultimo.get(chave)!.quando) ultimo.set(chave, { nome: o.customer_name, quando });
                }
                return [...ultimo.values()].filter((c) => Date.now() - c.quando > 30 * 864e5).map((c) => c.nome);
              })()} sinais={(() => {
                const agora = Date.now();
                const recentes = orders.filter((o) => agora - new Date(o.created_at).getTime() <= 30 * 864e5);
                const porCliente = new Map<string, number>();
                for (const o of recentes) {
                  const chave = (o.customer_phone || o.customer_name || "").replace(/\D/g, "") || o.customer_name;
                  if (chave) porCliente.set(chave, (porCliente.get(chave) ?? 0) + 1);
                }
                const diasComPedido = new Set(recentes.filter((o) => agora - new Date(o.created_at).getTime() <= 7 * 864e5)
                  .map((o) => new Date(o.created_at).toDateString()));
                return {
                  pedidos30d: recentes.length,
                  receita30d: recentes.reduce((a, o) => a + (Number(o.total) || 0), 0),
                  clientesUnicos30d: porCliente.size,
                  repetidos30d: [...porCliente.values()].filter((n) => n >= 2).length,
                  diasSemPedido7d: Math.max(0, 7 - diasComPedido.size),
                };
              })()} />
            </Suspense>
          )}


          {section === "products" && isIntermediario && (<ProductsPrevia products={products} loading={loadingProducts} onCreate={openCreate} onEdit={openEdit} onDelete={deleteProduct} onToggleSoldOut={toggleSoldOut} />)}
          {section === "products" && !isIntermediario && (

            <>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">

                <div>

                  <h2 className="text-xl font-bold text-[#333]">

                    Produtos

                  </h2>



                  <p className="text-sm text-gray-500">

                    {products.length} produto(s) cadastrado(s)

                  </p>

                </div>



                <button

                  onClick={openCreate}

                  className="rounded-xl bg-[var(--loja-primary)] text-white px-4 py-3 font-semibold hover:opacity-90 transition"

                >

                  + Novo produto

                </button>

              </div>



              {loadingProducts ? (

                <div className="py-12 text-center text-gray-500">

                  Carregando produtos...

                </div>

              ) : products.length === 0 ? (

                <div className="py-12 text-center text-gray-500">

                  Nenhum produto encontrado.

                </div>

              ) : (

                <div className="grid gap-4 xl:grid-cols-2 items-start">

                  {products.map((product) => (

                    <div

                      key={product.id}

                      className="border border-gray-100 rounded-2xl p-4 flex flex-col sm:flex-row gap-4"

                    >

                      <div className="w-full sm:w-28 h-28 rounded-xl overflow-hidden bg-gray-100 shrink-0">

                        {product.image_url ? (

                          <img

                            src={product.image_url}

                            alt={product.name}

                            className="w-full h-full object-cover"

                          />

                        ) : (

                          <div className="w-full h-full flex items-center justify-center text-gray-400 text-sm">

                            Sem foto

                          </div>

                        )}

                      </div>



                      <div className="flex-1 min-w-0">

                        <div className="flex flex-wrap items-center gap-2">

                          <h3 className="text-lg font-bold text-[#333]">

                            {product.name}

                          </h3>



                          {product.featured && (

                            <span className="text-xs font-semibold bg-[#fff1d8] text-[#9a6a00] px-2 py-1 rounded-full">

                              Mais pedido

                            </span>

                          )}



                                            {product.promo_active && (
                    <span className="rounded-full bg-pink-50 px-2 py-1 text-xs font-semibold text-pink-700">🔥 Promoção</span>
                  )}
                  {product.is_new && (
                    <span className="rounded-full bg-cyan-50 px-2 py-1 text-xs font-semibold text-cyan-700">🆕 Novo</span>
                  )}
{product.sold_out && (

                            <span className="text-xs font-semibold bg-red-50 text-red-600 px-2 py-1 rounded-full">

                              Indisponível

                            </span>

                          )}

                        </div>



                        <p className="text-sm text-gray-500 mt-1">

                          {product.category || "Sem categoria"}

                        </p>



                        {product.description && (

                          <p className="text-sm text-gray-500 mt-2">

                            {product.description}

                          </p>

                        )}



                        <p className="text-lg font-bold text-[#333] mt-3">

                          {money(product.price)}

                        </p>

                      </div>



                      <div className="flex sm:flex-col gap-2">

                        <button

                          onClick={() => openEdit(product)}

                          className="flex-1 rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"

                        >

                          Editar

                        </button>



                        <button

                          onClick={() => deleteProduct(product)}

                          disabled={loadingProducts}

                          className="flex-1 rounded-xl bg-red-50 text-red-600 px-4 py-2 text-sm font-semibold hover:bg-red-100 disabled:opacity-50"

                        >

                          Excluir

                        </button>

                      </div>

                    </div>

                  ))}

                </div>

              )}

            </>

          )}


{/* ================= SOLICITAÇÕES DE BOLOS ================= */}

{section === "cakes" && isIntermediario && (<CakesPrevia requests={cakeRequests} loading={loadingCakeRequests} onStatus={(r,st)=>changeCakeRequestStatus(r,st as CakeRequest["status"])} onDelete={deleteCakeRequest} onReload={()=>loadCakeRequests()} />)}
{section === "cakes" && !isIntermediario && (
  <>
    <div className="mb-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#333]">
            🎂 Solicitações de bolos
          </h2>

          <p className="text-sm text-gray-500 mt-1">
            Orçamentos de bolos personalizados enviados pelos clientes.
          </p>
        </div>

        <button
          onClick={() => loadCakeRequests()}
          disabled={loadingCakeRequests}
          className="rounded-xl border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          {loadingCakeRequests ? "Carregando..." : "🔄 Atualizar"}
        </button>
      </div>
    </div>

    {loadingCakeRequests ? (
      <div className="py-12 text-center text-gray-500">
        Carregando solicitações de bolos...
      </div>
    ) : cakeRequests.length === 0 ? (
      <div className="rounded-3xl border border-dashed border-gray-200 bg-white py-14 px-6 text-center">
        <div className="text-4xl">🎂</div>

        <h3 className="mt-3 text-lg font-bold text-[#333]">
          Nenhuma solicitação ainda
        </h3>

        <p className="mt-1 text-sm text-gray-500">
          Quando alguém montar um bolo personalizado no cardápio,
          a solicitação aparecerá aqui.
        </p>
      </div>
    ) : (
      <div className="grid gap-4 xl:grid-cols-2 items-start">
        {cakeRequests.map((request) => (
          <div
            key={request.id}
            onClick={() => markAlertSeen(`cake:${request.id}`)}
            className={
              unseenAlerts.includes(`cake:${request.id}`)
                ? "rounded-3xl border-2 border-[var(--loja-primary)] bg-[var(--loja-soft)] p-4 sm:p-6 shadow-md animate-pulse"
                : "rounded-3xl border border-[#f1e4df] bg-white p-4 sm:p-6 shadow-sm"
            }
          >
            {unseenAlerts.includes(`cake:${request.id}`) && (
              <p className="mb-2 text-sm font-bold text-[#ea580c]">🔔 Bolo novo!</p>
            )}
            <div className="flex flex-col lg:flex-row gap-5">
              
              <div className="flex-1 min-w-0">

                {/* CABEÇALHO */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#fff0f0] px-3 py-1 text-xs font-extrabold text-[#d95360]">
                    BOLO #{request.id}
                  </span>

                  <span className="text-xs text-gray-400">
                    {formatDate(request.created_at)}
                  </span>
                </div>

                {/* CLIENTE + STATUS */}
                <div className="mt-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-bold text-[#333]">
                      {request.customer_name}
                    </h3>

                    <a
                      href={`https://wa.me/${request.customer_phone.replace(/\D/g, "")}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex text-sm font-semibold text-green-600 hover:underline"
                    >
                      📱 {request.customer_phone}
                    </a>
                  </div>

                  <select
                    value={request.status}
                    onChange={(event) =>
                      changeCakeRequestStatus(
                        request,
                        event.target.value as CakeRequest["status"]
                      )
                    }
                    className={`rounded-xl border px-3 py-2 text-sm font-bold outline-none ${cakeStatusStyle(
                      request.status
                    )}`}
                  >
                    <option value="pending">
                      Pendente
                    </option>

                    <option value="contacted">
                      Em contato
                    </option>

                    <option value="approved">
                      Aprovado
                    </option>

                    <option value="rejected">
                      Recusado
                    </option>

                    <option value="completed">
                      Concluído
                    </option>
                  </select>
                </div>

                {/* INFORMAÇÕES */}
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 lg:gap-4">

                  <div className="rounded-2xl bg-[#fffaf5] p-4">
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-gray-400">
                      Data desejada
                    </p>

                    <p className="mt-1 font-bold text-[#333]">
                      {new Date(
                        `${request.desired_date}T12:00:00`
                      ).toLocaleDateString("pt-BR")}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#fffaf5] p-4">
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-gray-400">
                      Tamanho
                    </p>

                    <p className="mt-1 font-bold text-[#333]">
                      {request.size}
                    </p>

                    {request.servings && (
                      <p className="text-xs text-gray-500 mt-1">
                        {request.servings}
                      </p>
                    )}
                  </div>

                  <div className="rounded-2xl bg-[#fffaf5] p-4">
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-gray-400">
                      Preço-base
                    </p>

                    <p className="mt-1 text-lg font-bold text-[var(--loja-primary)]">
                      {money(request.base_price)}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white border border-gray-100 p-4">
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-gray-400">
                      Massa
                    </p>

                    <p className="mt-1 font-semibold text-[#333]">
                      {request.flavor}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white border border-gray-100 p-4">
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-gray-400">
                      Recheio
                    </p>

                    <p className="mt-1 font-semibold text-[#333]">
                      {request.filling}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white border border-gray-100 p-4">
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-gray-400">
                      Adicionais
                    </p>

                    <p className="mt-1 text-sm font-semibold text-[#333]">
                      {request.add_ons?.length
                        ? request.add_ons.join(", ")
                        : "Nenhum"}
                    </p>
                  </div>

                </div>

                {/* DECORAÇÃO */}
                {request.decoration && (
                  <div className="mt-3 rounded-2xl border border-[#f1e4df] bg-white p-4">
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-gray-400">
                      Decoração / tema
                    </p>

                    <p className="mt-1 text-sm text-[#333] whitespace-pre-line">
                      {request.decoration}
                    </p>
                  </div>
                )}

                {/* OBSERVAÇÕES */}
                {request.notes && (
                  <div className="mt-3 rounded-2xl border border-[#f1e4df] bg-white p-4">
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-gray-400">
                      Observações
                    </p>

                    <p className="mt-1 text-sm text-[#333] whitespace-pre-line">
                      {request.notes}
                    </p>
                  </div>
                )}

                {/* AÇÕES */}
                <div className="mt-4 flex flex-col sm:flex-row gap-2">

                  <a
                    href={`https://wa.me/${request.customer_phone.replace(/\D/g, "")}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 rounded-xl bg-green-50 text-green-700 px-4 py-3 text-sm font-bold text-center hover:bg-green-100"
                  >
                    📱 Falar no WhatsApp
                  </a>

                  <button
                    type="button"
                    onClick={() => deleteCakeRequest(request)}
                    className="flex-1 rounded-xl border border-red-200 bg-red-50 text-red-700 px-4 py-3 text-sm font-bold hover:bg-red-100"
                  >
                    🗑️ Excluir solicitação
                  </button>

                </div>

              </div>

              {/* IMAGEM DE REFERÊNCIA */}
              {request.reference_image_url && (
                <div className="w-full lg:w-48 shrink-0">
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-gray-400 mb-2">
                    Imagem de referência
                  </p>

                  <div className="block overflow-hidden rounded-2xl border border-gray-200 bg-gray-100">
                    <StorageImage
                      bucket="cake-references"
                      value={request.reference_image_url}
                      alt={`Referência do bolo de ${request.customer_name}`}
                      className="h-48 w-full object-cover"
                    />
                  </div>

                  <p className="mt-2 text-center text-xs text-gray-400">
                    Foto de referência enviada pelos clientes
                  </p>
                </div>
              )}

            </div>
          </div>
        ))}
      </div>
    )}
  </>
)}
          {/* ================= PEDIDOS ================= */}

          {section === "orders" && isIntermediario && (<OrdersPipeline orders={orders} storeName={storeInfo?.name ?? "sua loja"} onStatus={changeOrderStatus} onDelete={deleteOrder} onPrint={printOrder} printingId={printingOrderId} />)}
          {section === "orders" && !isIntermediario && (

            <>

              <div className="mb-5">

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

                  <div>

                    <h2 className="text-xl font-bold text-[#333]">

                      Pedidos

                    </h2>



                    <p className="text-sm text-gray-500">

                      Acompanhe os pedidos da loja.

                    </p>

                  </div>

<div className="mb-6 w-full min-w-0 rounded-2xl border border-gray-100 bg-gray-50/70 p-4 sm:mb-0 sm:max-w-sm">
  <label className="block text-sm font-semibold text-gray-700 mb-2">
    🔎 Procurar pedido pelo número
  </label>

  <div className="flex gap-2">
    <input
      type="text"
      inputMode="numeric"
      value={orderSearch}
      onChange={(e) =>
        setOrderSearch(e.target.value.replace(/\D/g, ""))
      }
      placeholder="Digite o número do pedido..."
      className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-4 py-3 outline-none focus:border-[var(--loja-primary)]"
    />

    {orderSearch && (
      <button
        type="button"
        onClick={() => setOrderSearch("")}
        className="rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition"
      >
        Limpar
      </button>
    )}
  </div>

  {orderSearch && (
    <p className="text-xs text-gray-500 mt-2">
      {filteredOrders.length} pedido(s) encontrado(s).
    </p>
  )}
</div>

                  <button

                    onClick={() => loadOrders()}

                    disabled={loadingOrders}

                    className="rounded-xl border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"

                  >

                    🔄

                  </button>

                </div>

              </div>



              {/* FILTROS */}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-6">

                <button

                  onClick={() => setOrderFilter("new")}

                  className={`rounded-2xl p-3 text-left border transition ${

                    orderFilter === "new"

                      ? "border-blue-300 bg-blue-50"

                      : "border-gray-100 bg-white"

                  }`}

                >

                  <span className="text-xl">🆕</span>

                  <span className="block text-sm font-bold mt-1">

                    Novos

                  </span>

                  <span className="text-xs text-gray-500">

                    {counts.new}

                  </span>

                </button>



                <button

                  onClick={() => setOrderFilter("production")}

                  className={`rounded-2xl p-3 text-left border transition ${

                    orderFilter === "production"

                      ? "border-[var(--loja-border)] bg-[var(--loja-soft)]"

                      : "border-gray-100 bg-white"

                  }`}

                >

                  <span className="text-xl">👨‍🍳</span>

                  <span className="block text-sm font-bold mt-1">

                    Em preparo

                  </span>

                  <span className="text-xs text-gray-500">

                    {counts.production}

                  </span>

                </button>



                <button

                  onClick={() => setOrderFilter("ready")}

                  className={`rounded-2xl p-3 text-left border transition ${

                    orderFilter === "ready"

                      ? "border-green-300 bg-green-50"

                      : "border-gray-100 bg-white"

                  }`}

                >

                  <span className="text-xl">✅</span>

                  <span className="block text-sm font-bold mt-1">

                    Prontos

                  </span>

                  <span className="text-xs text-gray-500">

                    {counts.ready}

                  </span>

                </button>



                <button

                  onClick={() => setOrderFilter("history")}

                  className={`rounded-2xl p-3 text-left border transition ${

                    orderFilter === "history"

                      ? "border-gray-300 bg-gray-50"

                      : "border-gray-100 bg-white"

                  }`}

                >

                  <span className="text-xl">📜</span>

                  <span className="block text-sm font-bold mt-1">

                    Histórico

                  </span>

                  <span className="text-xs text-gray-500">

                    {counts.history}

                  </span>

                </button>

              </div>



              {loadingOrders ? (

                <div className="py-12 text-center text-gray-500">

                  Carregando pedidos...

                </div>

              ) : filteredOrders.length === 0 ? (

                <div className="rounded-2xl border border-dashed border-gray-200 py-12 text-center">

                  <div className="text-4xl">📭</div>



                  <p className="font-semibold text-gray-700 mt-3">

                    Nenhum pedido aqui

                  </p>



                  <p className="text-sm text-gray-500 mt-1">

                    Não há pedidos nesta etapa.

                  </p>

                </div>

              ) : (

                <div className="grid gap-4 xl:grid-cols-2 items-start">

                  {filteredOrders.map((order) => (

                    <div

                      key={order.id}

                      onClick={() => markAlertSeen(`order:${order.id}`)}

                      className={
                        unseenAlerts.includes(`order:${order.id}`)
                          ? "rounded-2xl border-2 border-[var(--loja-primary)] bg-[var(--loja-soft)] p-4 sm:p-5 shadow-md animate-pulse"
                          : "rounded-2xl border border-gray-100 bg-white p-4 sm:p-5 shadow-sm"
                      }

                    >

                      {unseenAlerts.includes(`order:${order.id}`) && (
                        <p className="mb-2 text-sm font-bold text-[#ea580c]">
                          🔔 {order.status === "paid" ? "Pedido pago!" : "Pedido novo!"}
                        </p>
                      )}

                      {/* TOPO DO PEDIDO */}

                      <div className="flex items-start justify-between gap-3">

                        <div>

                          <div className="flex flex-wrap items-center gap-2">

                            <h3 className="text-lg font-bold text-[#333]">

                              Pedido #{order.id}

                            </h3>



                            <span

                              className={`text-xs font-bold px-2.5 py-1 rounded-full ${statusStyle(

                                order.status

                              )}`}

                            >

                              {statusLabel(order.status)}

                            </span>

                            {order.payment_status === "paid" &&
                              order.status !== "paid" && (
                                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">
                                  Pago
                                </span>
                              )}

                          </div>



                          <p className="text-sm text-gray-500 mt-1">

                            {formatDate(order.created_at)}

                          </p>

                        </div>



                        <strong className="text-lg text-[#079FA6] whitespace-nowrap">

                          {money(order.total)}

                        </strong>

                      </div>



                      {/* CLIENTE */}

                      <div className="mt-4 rounded-xl bg-[#fffaf5] p-3">

                        <p className="font-semibold text-gray-800">

                          👤 {order.customer_name}

                        </p>



                        {order.customer_phone && (

                          <p className="text-sm text-gray-500 mt-1">

                            📱 {order.customer_phone}

                          </p>

                        )}



                        <p className="text-sm text-gray-500 mt-1">

                          {order.order_type === "delivery"

                            ? "🛵 Entrega"

                            : "🏪 Retirada"}

                        </p>



                        {order.payment_method && (

                          <p className="text-sm text-gray-500 mt-1">

                            💳 {order.payment_method}

                          </p>

                        )}



                        {order.address && (

                          <p className="text-sm text-gray-500 mt-1">

                            📍 {order.address}

                          </p>

                        )}

                      </div>



                      {/* ITENS */}

                      <div className="mt-4 space-y-2">

                        {order.order_items?.map((item) => (

                          <div

                            key={item.id}

                            className="flex items-start justify-between gap-3 text-sm"

                          >

                            <div className="min-w-0">

                              <p className="font-semibold text-gray-800">

                                {item.quantity}x{" "}

                                {item.product_name}

                              </p>



                              {item.options && (

                                <p className="text-xs text-gray-500 mt-1">

                                  {item.options}

                                </p>

                              )}

                            </div>



                            <span className="font-semibold text-gray-700 whitespace-nowrap">

                              {money(item.subtotal)}

                            </span>

                          </div>

                        ))}

                      </div>



                      {/* AÇÕES */}

                      {order.receipt_path && (
                        <StorageFileButton bucket="order-receipts" path={order.receipt_path}
                          label="🧾 Ver comprovante do Pix"
                          className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-bold text-gray-700 hover:bg-gray-50 mt-5" />
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-5">

                        <button

                          onClick={() => printOrder(order.id)}

                          disabled={printingOrderId === order.id}

                          className="rounded-xl bg-[#079FA6] text-white px-4 py-3 text-sm font-bold hover:opacity-90 disabled:opacity-50"

                        >

                          {printingOrderId === order.id

                            ? "Abrindo impressão..."

                            : "🖨️ Imprimir pedido"}

                        </button>



                        {nextStatus(order.status) !== order.status && (

                          <button

                            onClick={() =>

                              changeOrderStatus(

                                order,

                                nextStatus(order.status)

                              )

                            }

                            className="rounded-xl bg-[var(--loja-primary)] text-white px-4 py-3 text-sm font-bold hover:opacity-90"

                          >

                            {nextStatusLabel(order.status)}

                          </button>

                        )}

                      </div>



                      {/* CANCELAR */}

                      {order.status !== "completed" &&

                        order.status !== "cancelled" && (

                          <button

                            onClick={() => {

                              const confirmed = window.confirm(

                                `Cancelar o pedido #${order.id}?`

                              );



                              if (confirmed) {

                                changeOrderStatus(

                                  order,

                                  "cancelled"

                                );

                              }

                            }}

                            className="w-full mt-2 rounded-xl border border-red-100 text-red-600 px-4 py-2.5 text-sm font-semibold hover:bg-red-50"

                          >

                            Cancelar pedido

                          </button>

                        )}



                      {/* EXCLUIR */}

                      <button

                        onClick={() => deleteOrder(order)}

                        className="w-full mt-2 rounded-xl border border-red-200 bg-red-50 text-red-700 px-4 py-2.5 text-sm font-semibold hover:bg-red-100"

                      >

                        🗑️ Excluir pedido

                      </button>

                    </div>

                  ))}

                </div>

              )}

            </>

          )}



          {/* ================= CONFIGURAÇÕES ================= */}

          {section === "settings" && (

            <>

              {isIntermediario
                ? <PreviaHeader title="Configurações" sub="Tudo do Básico, no mesmo lugar de sempre — só mais arrumado." />
                : (<div className="mb-5 min-w-0">
                    <h2 className="text-xl font-bold text-[#333]">Configurações</h2>
                    <p className="text-sm text-gray-500 mt-1">Uma coisa de cada vez, na ordem: loja aberta, som, pagamentos, avisos e os detalhes da loja. Toque num passo pra ir direto.</p>
                    <nav aria-label="Passos das configurações" className="mt-3 flex flex-wrap gap-1.5">
                      {([["1 · Loja aberta","cfg-status"],["2 · Som","cfg-som"],["3 · Pagamentos","cfg-pagamentos"],["4 · Avisos no celular","cfg-avisos"],["5 · Detalhes da loja","cfg-detalhes"]] as [string,string][]).map(([label,id]) => (
                        <a key={id} href={"#"+id} className="rounded-full border border-[var(--loja-border)] bg-[var(--loja-soft)] px-3 py-1.5 text-xs font-extrabold text-gray-700">{label}</a>
                      ))}
                    </nav>
                  </div>)}



              {/* Ordem pedida pelo Guilherme (21/12 22:05): status da loja, som do painel,
                  conta de pagamento e avisos no celular mais pra cima, acima da impressora de balcão. */}
              <div className="grid gap-3 xl:grid-cols-2 items-start mb-3">

                <div id="cfg-status" className={`scroll-mt-4 rounded-2xl border p-4 sm:p-5 min-w-0 ${storeOpen ? "border-green-100 bg-green-50" : "border-red-100 bg-red-50"}`}>

                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">

                    <div>

                      <p className={`text-xs font-bold uppercase tracking-wide ${storeOpen ? "text-green-700" : "text-red-700"}`}>{isIntermediario ? "Status da loja" : "1 · Status da loja"}</p>

                      <h3 className={`text-xl font-bold mt-1 ${storeOpen ? "text-green-800" : "text-red-800"}`}>

                        {storeOpen ? "🟢 Loja aberta" : "🔴 Loja fechada"}

                      </h3>

                      <p className={`text-sm mt-1 ${storeOpen ? "text-green-700" : "text-red-700"}`}>

                        {storeOpen ? "Os clientes podem fazer pedidos normalmente." : "Os produtos continuam visíveis, mas novos pedidos ficam bloqueados."}

                      </p>

                    </div>

                    <StoreStatusSelector open={storeOpen} busy={loadingStoreStatus}
                      onChange={(v) => void toggleStoreStatus(v)} />

                  </div>

                </div>



                {(
                <div id="cfg-som" className="scroll-mt-4 rounded-2xl border border-[var(--loja-border)] bg-white p-4 sm:p-5 min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wide text-[var(--loja-primary)]">{isIntermediario ? "Som do painel" : "2 · Som do painel"}</p>
                  <h3 className="font-bold text-gray-800 mt-1">{soundEnabled ? "🔔 Som de pedido novo ligado" : "🔕 Som de pedido novo desligado"}</h3>
                  <p className="text-sm text-gray-500 mt-1">Com o painel aberto, pedido novo apita até ser visto (para sozinho em 5 minutos).</p>
                  <div className="flex flex-wrap gap-2 mt-4">
                    <button onClick={toggleSound} className="rounded-xl px-5 py-3 text-sm font-bold text-white bg-[var(--loja-primary)] hover:opacity-90 transition">{soundEnabled ? "Desligar som" : "Ativar som"}</button>
                    <button onClick={testSound} className="rounded-xl px-5 py-3 text-sm font-bold border border-[var(--loja-border)] bg-[var(--loja-soft)] text-gray-800">🔔 Testar som</button>
                  </div>
                  {soundTestMsg && <p className="text-sm font-semibold text-gray-700 bg-[var(--loja-soft)] border border-[var(--loja-border)] rounded-xl px-4 py-3 mt-4">{soundTestMsg}</p>}
                </div>
                )}




                <div id="cfg-pagamentos" className="scroll-mt-4 rounded-2xl border border-gray-100 bg-white p-4 sm:p-5 min-w-0">

                  <p className="text-xs font-bold uppercase tracking-wide text-[var(--loja-primary)]">{isIntermediario ? "Pagamentos online" : "3 · Pagamentos online"}</p>

                  <h3 className="font-bold text-gray-800 mt-1">Conta Mercado Pago da loja</h3>

                  <p className="text-sm text-gray-500 mt-1">

                    Conecte a conta Mercado Pago da loja para receber os pagamentos direto nela, sem passar por terceiros. Você autoriza no site do Mercado Pago, sem compartilhar sua senha, e pode revogar a autorização quando quiser. Conectar é o primeiro passo: o pagamento automático no cardápio é ligado depois da conexão confirmada.

                  </p>

                  {mercadoPagoNotice === "conectado" && (

                    <p className="text-sm font-semibold text-green-700 bg-green-50 border border-green-100 rounded-xl px-4 py-3 mt-4">✅ Conta Mercado Pago conectada</p>

                  )}

                  {mercadoPagoNotice === "erro" && (

                    <p className="text-sm font-semibold text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3 mt-4">Não foi possível conectar. Tente de novo.</p>

                  )}

                  {mercadoPagoError && (

                    <p className="text-sm font-semibold text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3 mt-4">{mercadoPagoError}</p>

                  )}

                  <button

                    onClick={connectMercadoPago}

                    disabled={connectingMercadoPago}

                    className="w-full sm:w-auto rounded-xl px-5 py-3 text-sm font-bold text-white bg-[#009ee3] hover:bg-[#0088c7] transition disabled:opacity-50 mt-4 break-words"

                  >

                    {connectingMercadoPago ? "Abrindo o Mercado Pago..." : "Conectar minha conta Mercado Pago"}

                  </button>

                </div>




                <div id="cfg-avisos" className="scroll-mt-4 rounded-2xl border border-gray-100 bg-white p-4 sm:p-5 min-w-0">

                  <p className="text-xs font-bold uppercase tracking-wide text-[var(--loja-primary)]">{isIntermediario ? "Avisos no celular" : "4 · Avisos no celular"}</p>

                  <h3 className="font-bold text-gray-800 mt-1">Pedido novo apita no seu celular</h3>

                  <p className="text-sm text-gray-500 mt-1">

                    Ative neste aparelho para receber um aviso a cada pedido novo, mesmo com o painel fechado. O aviso mostra só o número do pedido, sem valor. Vale para este celular: se trocar de aparelho, ative de novo nele.

                  </p>

                  {pushState === "on" && (

                    <p className="text-sm font-semibold text-green-700 bg-green-50 border border-green-100 rounded-xl px-4 py-3 mt-4">✅ Avisos ativados neste aparelho</p>

                  )}

                  {pushState === "denied" && (

                    <p className="text-sm font-semibold text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3 mt-4">As notificações deste site estão bloqueadas neste aparelho. Libere nas configurações do navegador e volte aqui.</p>

                  )}

                  {pushState === "unsupported" && isIos() && !isInstalledApp() && (

                    <p className="text-sm font-semibold text-yellow-800 bg-yellow-50 border border-yellow-100 rounded-xl px-4 py-3 mt-4">No iPhone, primeiro instale o painel na tela inicial: toque em Compartilhar e depois em &quot;Adicionar à Tela de Início&quot;. Abra o painel pelo ícone novo e ative os avisos aqui.</p>

                  )}

                  {pushState === "unsupported" && !(isIos() && !isInstalledApp()) && (

                    <p className="text-sm font-semibold text-yellow-800 bg-yellow-50 border border-yellow-100 rounded-xl px-4 py-3 mt-4">Este navegador não suporta avisos. Tente pelo Chrome atualizado ou instale o painel na tela inicial.</p>

                  )}

                  {pushError && (

                    <p className="text-sm font-semibold text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3 mt-4">{pushError}</p>

                  )}

                  <div className="flex flex-wrap gap-2 mt-4">
                    {(pushState === "off" || pushState === "on") && (
                      <button
                        onClick={togglePush}
                        disabled={pushBusy}
                        className={`rounded-xl px-5 py-3 text-sm font-bold text-white transition disabled:opacity-50 ${pushState === "on" ? "bg-gray-400 hover:bg-gray-500" : "bg-[var(--loja-primary)] hover:opacity-90"}`}
                      >
                        {pushBusy ? "Aguarde..." : pushState === "on" ? "Desativar avisos neste celular" : "Ativar avisos neste celular"}
                      </button>
                    )}
                    <button onClick={() => void testPush()}
                      className="rounded-xl px-5 py-3 text-sm font-bold border border-[var(--loja-border)] bg-[var(--loja-soft)] text-gray-800">
                      📲 Testar push
                    </button>
                  </div>
                  {pushTestMsg && (
                    <p className="text-sm font-semibold text-gray-700 bg-[var(--loja-soft)] border border-[var(--loja-border)] rounded-xl px-4 py-3 mt-4">{pushTestMsg}</p>
                  )}

                </div>


              </div>

              {storeInfo && <div id="cfg-detalhes" className="scroll-mt-4 mb-3 min-w-0">
                {!isIntermediario && (<div className="mb-3"><h3 className="text-base font-extrabold text-[#333]">5 · Detalhes da loja</h3><p className="text-sm text-gray-500 mt-0.5">Plano, link com QR, horário, formas de pagamento na entrega e impressora — salve no botão do fim da tela.</p></div>)}
                <Configuracoes store={storeInfo} dark={isIntermediario} onSaved={loadStoreInfo} />
              </div>}

            </>

          )}



        {/* ================= MODAL PRODUTO ================= */}

        {editingProduct && (

          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center px-3 py-4 sm:px-4 sm:py-6">

            <div className={`w-full max-w-2xl max-h-[94vh] overflow-y-auto rounded-3xl shadow-2xl p-5 sm:p-8 ${isIntermediario ? "produto-previa bg-white border border-[var(--loja-border)]" : "bg-white"}`}>



              <div className="flex items-start justify-between gap-4 mb-6">

                <div>

                  <p className="text-sm text-[var(--loja-primary)] font-semibold">

                    {creatingProduct

                      ? "Novo produto"

                      : "Editando produto"}

                  </p>



                  <h2 className="text-2xl font-bold text-[#333] mt-1">

                    {editingProduct.name || "Novo produto"}

                  </h2>

                </div>



                <button

                  onClick={closeEdit}

                  className="w-10 h-10 rounded-full border border-gray-200 text-gray-500 hover:bg-gray-50"

                >

                  ×

                </button>

              </div>



              {/* OPÇÕES */}

              {!creatingProduct && (

                <div className="mb-7">

                  <div className="flex items-center justify-between gap-3">

                    <div>

                      <h3 className="text-lg font-bold text-[#333]">

                        Sabores e adicionais

                      </h3>



                      <p className="text-sm text-gray-500">

                        Gerencie as opções deste produto.

                      </p>

                    </div>



                    <button

                      type="button"

                      onClick={() => {

                        setAddingOption(true);

                        setEditingOptionId(null);

                        setNewOptionName("");

                        setNewOptionType("flavor");

                        setNewOptionPrice(0);

                      }}

                      className="rounded-xl bg-[var(--loja-primary)] text-white px-3 py-2 text-sm font-semibold"

                    >

                      + Adicionar

                    </button>

                  </div>



                  {(addingOption || editingOptionId !== null) && (

                    <div className="mt-4 rounded-2xl bg-[#fffaf5] border border-gray-100 p-4 space-y-4">

                      <div>

                        <label className="block text-sm font-medium text-gray-700 mb-2">

                          Nome

                        </label>



                        <input

                          type="text"

                          value={newOptionName}

                          onChange={(e) =>

                            setNewOptionName(e.target.value)

                          }

                          placeholder="Ex.: Chocolate"

                          className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[var(--loja-primary)]"

                        />

                      </div>



                      <div>

                        <label className="block text-sm font-medium text-gray-700 mb-2">

                          Tipo

                        </label>



                        <select

                          value={newOptionType}

                          onChange={(e) =>

                            setNewOptionType(e.target.value)

                          }

                          className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[var(--loja-primary)]"

                        >

                          <option value="flavor">

                            Sabor

                          </option>

                          <option value="addon">

                            Adicional

                          </option>

                        </select>

                      </div>



                      <div>

                        <label className="block text-sm font-medium text-gray-700 mb-2">

                          Acréscimo no preço

                        </label>



                        <input

                          type="number"

                          step="0.01"

                          min="0"

                          value={newOptionPrice}

                          onChange={(e) =>

                            setNewOptionPrice(

                              Number(e.target.value)

                            )

                          }

                          className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[var(--loja-primary)]"

                        />

                      </div>



                      <div className="flex gap-2">

                        <button

                          type="button"

                          onClick={

                            editingOptionId !== null

                              ? saveOption

                              : addOption

                          }

                          className="rounded-xl bg-[var(--loja-primary)] text-white px-4 py-2 text-sm font-semibold"

                        >

                          {editingOptionId !== null

                            ? "Salvar alteração"

                            : "Salvar opção"}

                        </button>



                        <button

                          type="button"

                          onClick={() => {

                            setAddingOption(false);

                            setEditingOptionId(null);

                          }}

                          className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700"

                        >

                          Cancelar

                        </button>

                      </div>

                    </div>

                  )}



                  <div className="mt-4 space-y-2">

                    {loadingOptions ? (

                      <div className="rounded-2xl border border-gray-100 p-4 text-sm text-gray-500">

                        Carregando opções...

                      </div>

                    ) : productOptions.length === 0 ? (

                      <div className="rounded-2xl border border-dashed border-gray-200 p-4 text-sm text-gray-500">

                        Nenhum sabor ou adicional cadastrado.

                      </div>

                    ) : (

                      productOptions.map((option) => (

                        <div

                          key={option.id}

                          className="rounded-2xl border border-gray-100 p-4"

                        >

                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">

                            <div>

                              <p className="font-semibold text-gray-800">

                                {option.name}

                              </p>



                              <p className="text-sm text-gray-500 mt-1">

                                {option.type === "flavor"

                                  ? "Sabor"

                                  : "Adicional"}



                                {Number(option.price_delta) > 0 &&

                                  ` • +${money(

                                    Number(option.price_delta)

                                  )}`}

                              </p>

                            </div>



                            <div className="flex flex-wrap gap-2">

                              <button

                                type="button"

                                onClick={() => {

                                  setEditingOptionId(option.id);

                                  setAddingOption(false);

                                  setNewOptionName(option.name);

                                  setNewOptionType(option.type);

                                  setNewOptionPrice(

                                    Number(option.price_delta)

                                  );

                                }}

                                className="text-xs font-semibold px-3 py-2 rounded-full bg-blue-50 text-blue-600"

                              >

                                Editar

                              </button>



                              <button

                                type="button"

                                onClick={() =>

                                  toggleOption(option)

                                }

                                className={`text-xs font-semibold px-3 py-2 rounded-full ${

                                  option.available

                                    ? "bg-green-50 text-green-600"

                                    : "bg-red-50 text-red-600"

                                }`}

                              >

                                {option.available

                                  ? "Disponível"

                                  : "Indisponível"}

                              </button>



                              <button

                                type="button"

                                onClick={() =>

                                  deleteOption(option)

                                }

                                className="text-xs font-semibold px-3 py-2 rounded-full bg-gray-100 text-gray-600"

                              >

                                Excluir

                              </button>

                            </div>

                          </div>

                        </div>

                      ))

                    )}

                  </div>

                </div>

              )}



              {/* DADOS DO PRODUTO */}

              <div className="space-y-5">

                <div>

                  <label className="block text-sm font-medium text-gray-700 mb-2">

                    Nome

                  </label>



                  <input

                    type="text"

                    value={editingProduct.name}

                    onChange={(e) =>

                      updateEditingProduct(

                        "name",

                        e.target.value

                      )

                    }

                    className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[var(--loja-primary)]"

                  />

                </div>



                <div>

                  <label className="block text-sm font-medium text-gray-700 mb-2">

                    Descrição

                  </label>



                  <textarea

                    value={editingProduct.description || ""}

                    onChange={(e) =>

                      updateEditingProduct(

                        "description",

                        e.target.value

                      )

                    }

                    rows={3}

                    className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[var(--loja-primary)] resize-none"

                  />

                </div>



                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                  <div>

                    <label className="block text-sm font-medium text-gray-700 mb-2">

                      Preço

                    </label>



                    <input

                      type="number"

                      step="0.01"

                      min="0"

                      value={editingProduct.price}

                      onChange={(e) =>

                        updateEditingProduct(

                          "price",

                          Number(e.target.value)

                        )

                      }

                      className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[var(--loja-primary)]"

                    />

                  </div>



                  <div>

                    <label className="block text-sm font-medium text-gray-700 mb-2">

                      Categoria

                    </label>



                    <input

                      type="text"

                      value={editingProduct.category || ""}

                      onChange={(e) =>

                        updateEditingProduct(

                          "category",

                          e.target.value

                        )

                      }

                      className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[var(--loja-primary)]"

                    />

                  </div>

                </div>



                <div>

                  <label className="block text-sm font-medium text-gray-700 mb-2">

                    Tag

                  </label>



                  <input

                    type="text"

                    value={editingProduct.tag || ""}

                    onChange={(e) =>

                      updateEditingProduct(

                        "tag",

                        e.target.value

                      )

                    }

                    placeholder="Ex.: Mais pedido"

                    className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[var(--loja-primary)]"

                  />

                </div>



                <div>

                  <label className="block text-sm font-medium text-gray-700 mb-2">

                    Imagem do produto

                  </label>



                  <div className="flex flex-col gap-2">

                    <input

                      id="product-image-upload"

                      type="file"

                      accept="image/jpeg,image/png,image/webp,image/gif,image/*"

                      disabled={uploadingImage}

                      onChange={(e) => {

                        const file = e.target.files?.[0];



                        if (!file) return;



                        void handleImageUpload(file);



                        // Permite escolher a mesma foto novamente depois.

                        e.target.value = "";

                      }}

                      className="block w-full text-sm text-gray-700 file:mr-3 file:rounded-xl file:border-0 file:bg-[var(--loja-primary)] file:px-4 file:py-3 file:font-semibold file:text-white file:cursor-pointer disabled:opacity-50"

                    />



                    {uploadingImage && (

                      <p className="text-sm font-semibold text-[var(--loja-primary)]">

                        ⏳ Enviando e otimizando imagem...

                      </p>

                    )}

                  </div>



                  <p className="text-xs text-gray-500 mt-2">

                    Escolha uma foto do celular ou cole uma URL abaixo. Máximo: 50 MB. A foto é otimizada automaticamente antes do envio.

                  </p>



                  <input

                    type="text"

                    value={editingProduct.image_url || ""}

                    onChange={(e) =>

                      updateEditingProduct(

                        "image_url",

                        e.target.value

                      )

                    }

                    placeholder="https\://..."

                    className="w-full mt-2 rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[var(--loja-primary)]"

                  />

                </div>



                {editingProduct.image_url && (

                  <img

                    src={editingProduct.image_url}

                    alt={editingProduct.name}

                    className="w-full h-48 object-cover rounded-2xl"

                  />

                )}



                <label className="flex items-center justify-between gap-4 rounded-2xl border border-gray-100 p-4 cursor-pointer">

                  <div>

                    <p className="font-medium text-gray-800">

                      Produto disponível

                    </p>



                    <p className="text-sm text-gray-500">

                      Desative quando estiver esgotado.

                    </p>

                  </div>



                  <input

                    type="checkbox"

                    checked={!editingProduct.sold_out}

                    onChange={(e) =>

                      updateEditingProduct(

                        "sold_out",

                        !e.target.checked

                      )

                    }

                    className="w-5 h-5 accent-[var(--loja-primary)]"

                  />

                </label>



                <label className="flex items-center justify-between gap-4 rounded-2xl border border-gray-100 p-4 cursor-pointer">

                  <div>

                    <p className="font-medium text-gray-800">

                      ⭐ Destacar no topo do cardápio

                    </p>



                    <p className="text-sm text-gray-500">

                      Aparece na faixa de destaques lá em cima do cardápio. Promoção também entra sozinha.

                    </p>

                  </div>



                  <input

                    type="checkbox"

                    checked={editingProduct.featured}

                    onChange={(e) =>

                      updateEditingProduct(

                        "featured",

                        e.target.checked

                      )

                    }

                    className="w-5 h-5 accent-[var(--loja-primary)]"

                  />

                </label>

                <div className="rounded-2xl border border-[#f3dfe2] bg-[#fffafb] p-4 space-y-4">
                  <label className="flex items-center justify-between gap-4 cursor-pointer">
                    <div>
                      <p className="font-medium text-gray-800">🔥 Ativar promoção</p>
                      <p className="text-sm text-gray-500">Mostra o selo de promoção e o preço promocional no cardápio.</p>
                    </div>
                    <input type="checkbox" checked={editingProduct.promo_active} onChange={(e) => setEditingProduct((prev) => prev ? { ...prev, promo_active: e.target.checked, promo_price: e.target.checked ? prev.promo_price ?? prev.price : null } : prev)} className="w-5 h-5 accent-[#E85E69]" />
                  </label>
                  {editingProduct.promo_active && (
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">Preço promocional</label>
                      <input type="number" min="0.01" step="0.01" value={editingProduct.promo_price ?? ""} onChange={(e) => updateEditingProduct("promo_price", e.target.value === "" ? null : Number(e.target.value))} className="w-full rounded-xl border border-gray-200 px-4 py-3 outline-none focus:border-[var(--loja-primary)]" placeholder="Ex.: 9.90" />
                      <p className="text-xs text-gray-500 mt-2">O valor deve ser menor que o preço normal de {money(editingProduct.price)}.</p>
                    </div>
                  )}
                </div>

                <label className="flex items-center justify-between gap-4 rounded-2xl border border-gray-100 p-4 cursor-pointer">
                  <div>
                    <p className="font-medium text-gray-800">🆕 Marcar como “Novo”</p>
                    <p className="text-sm text-gray-500">Exibe o selo 🆕 Novo no cardápio.</p>
                  </div>
                  <input type="checkbox" checked={editingProduct.is_new} onChange={(e) => updateEditingProduct("is_new", e.target.checked)} className="w-5 h-5 accent-[#078E95]" />
                </label>

              </div>



              {/* BOTÕES */}

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 mt-8">

                <button

                  onClick={closeEdit}

                  className="rounded-xl border border-gray-200 px-5 py-3 font-semibold text-gray-700 hover:bg-gray-50"

                >

                  Cancelar

                </button>



                <button

                  onClick={saveProduct}

                  disabled={loadingProducts}

                  className="rounded-xl bg-[var(--loja-primary)] text-white px-5 py-3 font-semibold hover:opacity-90 disabled:opacity-50"

                >

                  {loadingProducts

                    ? creatingProduct

                      ? "Cadastrando..."

                      : "Salvando..."

                    : creatingProduct

                      ? "Cadastrar produto"

                      : "Salvar alterações"}

                </button>

              </div>

            </div>

          </div>

        )}

          </Panel>

      </div>

    </div>

  </div>

  );

}