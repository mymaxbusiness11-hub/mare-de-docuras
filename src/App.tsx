import { useEffect, useMemo, useRef, useState } from "react";
import Admin from "./Admin";
import Convite from "./Convite";
// Fotos do hero da Maré são as fotos dos bolos dela (correção dele
// 24/12 22:44 — não trocar por foto de produto). Arquivos reais no
// repo via Git LFS; a Vercel resolve no build de produção.
import boloHero1 from "./imports/IMG_7341.jpeg";
import boloHero2 from "./imports/IMG_7342.jpeg";
import boloHero3 from "./imports/IMG_7343.jpeg";
import { supabase } from "./lib/supabase";

const FOTOS_BOLOS_MARE = [
  { image: boloHero1, name: "Bolo personalizado da Maré de Doçuras" },
  { image: boloHero2, name: "Bolo de aniversário da Maré de Doçuras" },
  { image: boloHero3, name: "Bolo decorado da Maré de Doçuras" },
];


// Rota por loja (Etapa 4, 21/12/2026): "/" continua sendo a Maré,
// "/<slug>" é o cardápio da loja daquele slug; "/admin" e "/convite"
// intactos. Slug inexistente mostra "loja não encontrada" — nunca cai
// na Maré fingindo ser outra loja.
const LOJA_PADRAO_SLUG = "mare-de-docuras";
// Trava declarada do módulo doceria: bolo personalizado só aparece pra
// Maré enquanto não existir coluna de módulo por loja no banco.
const slugTemBoloPersonalizado = (slug: string) => slug === LOJA_PADRAO_SLUG;
const WHATSAPP_MARE = "5521966836434";
const NOME_MARE = "Maré de Doçuras";
const PRODUTO_SEM_FOTO =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="700"><rect width="100%" height="100%" fill="#efe9e4"/><text x="50%" y="52%" font-family="sans-serif" font-size="34" fill="#9a8a83" text-anchor="middle">Sem foto</text></svg>'
  );

function resolveStoreSlug(pathname: string): { slug: string; valid: boolean } {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/") return { slug: LOJA_PADRAO_SLUG, valid: true };
  const segment = path.slice(1);
  let decoded = segment;
  try {
    decoded = decodeURIComponent(segment);
  } catch {
    return { slug: segment, valid: false };
  }
  const slug = decoded.toLowerCase();
  return { slug, valid: /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) };
}

function normalizeWhatsapp(value: string | null | undefined): string | null {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (digits.length >= 12 && digits.length <= 13) return digits;
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return null;
}

// Imagem leve (acabamento 24/12): foto do Storage do Supabase sai em WebP
// no tamanho da tela (167 KB -> ~14 KB medido); outra origem fica como está
// e o onError volta pra original se a transformação falhar.
function imagemLeve(url: string | null | undefined, largura: number): string {
  if (!url) return "";
  const marcador = "/storage/v1/object/public/";
  const i = url.indexOf(marcador);
  if (i < 0) return url;
  const base = url.slice(0, i) + "/storage/v1/render/image/public/" + url.slice(i + marcador.length);
  return `${base}${base.includes("?") ? "&" : "?"}width=${largura}&quality=75`;
}
function fotoFallback(original: string | null | undefined) {
  return (e: { currentTarget: HTMLImageElement }) => {
    if (original && e.currentTarget.src !== original) e.currentTarget.src = original;
  };
}
const semAcento = (v: string) =>
  v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function slugLabel(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

type Option = { name: string; price?: number; soldOut?: boolean };
type AddOn = { name: string; price: number };

type PaymentMethod =
  | "pix"
  | "credit_card"
  | "debit_card"
  | "cash";

const paymentMethodLabels: Record<PaymentMethod, string> = {
  pix: "Pix",
  credit_card: "Cartão de crédito",
  debit_card: "Cartão de débito",
  cash: "Dinheiro",
};

type DeliveryArea = {
  name: string;
  fee: number;
};

const deliveryAreas: DeliveryArea[] = [
  { name: "Nova Holanda", fee: 2 },
  { name: "Parque União", fee: 3 },
  { name: "Ramos", fee: 5 },
  { name: "Baixa do Sapateiro", fee: 3 },
  { name: "Vila do João", fee: 3 },
];

type Product = {
  id: number;
  name: string;
  description: string;
  price: number;

  promo_active: boolean;
  promo_price: number | null;

  featured: boolean;
  is_new: boolean;

  image: string;
  category: string;
  tag?: string;
  soldOut?: boolean;
  flavors?: Option[];
  addOns?: AddOn[];
};

type CartItem = {
  key: string;
  product: Product;
  quantity: number;
  flavor?: Option;
  addOns: AddOn[];
};
type CakeSize = {
  name: string;
  servings: string;
  price: number;
};

const cakeSizes: CakeSize[] = [
  {
    name: "Naked Cake — 10 cm",
    servings: "Não informado",
    price: 60,
  },
  {
    name: "10 cm",
    servings: "7–8 fatias",
    price: 100,
  },
  {
    name: "15 cm",
    servings: "15–20 fatias",
    price: 170,
  },
  {
    name: "20 cm",
    servings: "25–30 fatias",
    price: 240,
  },
  {
    name: "25 cm",
    servings: "40–45 fatias",
    price: 340,
  },
  {
    name: "30 cm",
    servings: "55–60 fatias",
    price: 420,
  },
];

const cakeFlavors = [
  "Baunilha",
  "Chocolate",
  "Coco",
  "Red Velvet",
];

const cakeFillings = [
  "Ninho",
  "Ninho com gotas",
  "Chocolate 50%",
  "Coco",
  "Doce de leite",
  "Mousse de chocolate",
  "Mousse de morango",
  "Mousse de ninho",
];

const cakeAddOns = [
  "Frutas frescas",
  "Geleia de morango",
  "Compota de abacaxi",
  "Nutella",
  "Outros adicionais",
];

const cakeDecorations = [
  "Topo simples incluso",
  "Topo 3D",
  "Flores",
  "Outros adicionais",
];
const fallbackProducts: Product[] = [
  {
    id: 1,
    name: "Bolo de Pote",
    description: "Camadas cremosas, massa fofinha e muito afeto.",
    price: 13.9,
    promo_active: false,
    promo_price: null,
    featured: true,
    is_new: false,
    image:
      "https://images.unsplash.com/photo-1611293388250-580b08c4a145?auto=format&fit=crop&w=1000&q=90",
    category: "Bolos",
    tag: "Mais pedido",
    flavors: [
      { name: "Chocolate" },
      { name: "Ninho" },
      { name: "Morango", soldOut: true },
      { name: "Ninho com Nutella", price: 3 },
    ],
    addOns: [
      { name: "Nutella", price: 3 },
      { name: "Morango", price: 2 },
      { name: "Granulado", price: 1 },
    ],
  },
  {
    id: 2,
    name: "Brownie Belga",
    description: "Casquinha crocante e interior intenso e macio.",
    price: 12.9,
    promo_active: false,
    promo_price: null,
    featured: false,
    is_new: false,
    image:
      "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=1000&q=90",
    category: "Brownies",
    tag: "Queridinho",
    addOns: [
      { name: "Nutella", price: 3 },
      { name: "Morango", price: 2 },
    ],
  },
  {
    id: 3,
    name: "Fatia Red Velvet",
    description: "Massa aveludada com creme suave de baunilha.",
    price: 16.9,
    promo_active: false,
    promo_price: null,
    featured: false,
    is_new: false,
    image:
      "https://images.unsplash.com/photo-1602663491496-73f07481dbea?auto=format&fit=crop&w=1000&q=90",
    category: "Bolos",
    flavors: [
      { name: "Tradicional" },
      { name: "Com morangos", price: 2 },
    ],
  },
  {
    id: 4,
    name: "Caixa de Brigadeiros",
    description: "6 brigadeiros artesanais para presentear ou dividir.",
    price: 24.9,
    promo_active: false,
    promo_price: null,
    featured: false,
    is_new: false,
    image:
      "https://images.unsplash.com/photo-1575377427642-087cf684f29d?auto=format&fit=crop&w=1000&q=90",
    category: "Kits",
    tag: "Presenteável",
    flavors: [
      { name: "Chocolate belga" },
      { name: "Meio a meio" },
      { name: "Ninho" },
    ],
  },
  {
    id: 5,
    name: "Cupcake da Maré",
    description: "Massa de chocolate e cobertura cremosa artesanal.",
    price: 9.9,
    promo_active: false,
    promo_price: null,
    featured: false,
    is_new: false,
    image:
      "https://images.unsplash.com/photo-1576618148400-a5f1a7d7e1a1?auto=format&fit=crop&w=1000&q=90",
    category: "Doces",
    soldOut: true,
  },
  {
    id: 6,
    name: "Combo Doce Pausa",
    description: "2 brownies e 2 doces selecionados pela nossa cozinha.",
    price: 39.9,
    promo_active: false,
    promo_price: null,
    featured: false,
    is_new: false,
    image:
      "https://images.unsplash.com/photo-1515037893149-de7f840978e2?auto=format&fit=crop&w=1000&q=90",
    category: "Combos",
  },
];

const money = (value: number) =>
  value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

/* ============================================================
   INTERATIVIDADE DO CARDÁPIO (24/12/2026, pedido do Guilherme)
   Peças no espírito das bibliotecas MIT já aprovadas — Magic UI
   (Blur Fade, Number Ticker, Confetti), Spell UI (Copy Button) e
   shadcn (toast) — recriadas leves, sem biblioteca nova pesada:
   só CSS/WAAPI/IntersectionObserver, cores da loja (--loja-*),
   prefers-reduced-motion respeitado em todas.
   ============================================================ */
const semMovimento = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* Contador animado (Magic UI Number Ticker, recriado) */
function NumeroAnimado({ value, format }: { value: number; format: (v: number) => string }) {
  const [shown, setShown] = useState(value);
  const fromRef = useRef(value);
  useEffect(() => {
    const from = fromRef.current;
    if (semMovimento() || from === value) { setShown(value); fromRef.current = value; return; }
    const start = performance.now(); const dur = 550; let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / dur);
      const eased = 1 - Math.pow(1 - k, 3);
      setShown(from + (value - from) * eased);
      if (k < 1) raf = requestAnimationFrame(tick); else fromRef.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span className="tabular-nums">{format(shown)}</span>;
}

/* Confete nas cores da loja ao confirmar pagamento (Magic UI Confetti,
   recriado em canvas próprio — ~zero peso no cardápio, sem biblioteca). */
function ConfeteSucesso() {
  useEffect(() => {
    if (semMovimento()) return;
    const root = getComputedStyle(document.documentElement);
    const cores = [
      root.getPropertyValue("--loja-primary").trim() || "#E85E69",
      root.getPropertyValue("--loja-secondary").trim() || "#079FA6",
      "#ffffff", "#f6c453",
    ];
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:fixed;inset:0;z-index:9999;pointer-events:none";
    canvas.width = window.innerWidth; canvas.height = window.innerHeight;
    document.body.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    if (!ctx) { canvas.remove(); return; }
    type P = { x: number; y: number; vx: number; vy: number; s: number; r: number; vr: number; c: string };
    const partes: P[] = [];
    const jato = (ox: number, oy: number, ang: number) => {
      for (let i = 0; i < 55; i++) {
        const a = ang + (Math.random() - 0.5) * 1.15;
        const v = 7 + Math.random() * 7;
        partes.push({
          x: ox * canvas.width, y: oy * canvas.height,
          vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          s: 5 + Math.random() * 6, r: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 0.3,
          c: cores[i % cores.length],
        });
      }
    };
    jato(0.5, 0.68, -Math.PI / 2);
    const t1 = setTimeout(() => jato(0.02, 0.82, -Math.PI / 3), 180);
    const t2 = setTimeout(() => jato(0.98, 0.82, (-2 * Math.PI) / 3), 320);
    let raf = 0; const inicio = performance.now();
    const desenha = (t: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const q of partes) {
        q.vy += 0.22; q.vx *= 0.99; q.x += q.vx; q.y += q.vy; q.r += q.vr;
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.r);
        ctx.fillStyle = q.c; ctx.fillRect(-q.s / 2, -q.s / 4, q.s, q.s / 2);
        ctx.restore();
      }
      if (t - inicio < 2400) raf = requestAnimationFrame(desenha);
      else canvas.remove();
    };
    raf = requestAnimationFrame(desenha);
    return () => { cancelAnimationFrame(raf); clearTimeout(t1); clearTimeout(t2); canvas.remove(); };
  }, []);
  return null;
}

/* Compartilhar/copiar link da loja (Spell UI Copy Button, recriado) */
function BotaoCompartilharLoja({ storeName }: { storeName: string }) {
  const [estado, setEstado] = useState<"idle" | "copiado" | "erro">("idle");
  const agir = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: storeName, text: `Cardápio digital da ${storeName}`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setEstado("copiado");
    } catch {
      try { await navigator.clipboard.writeText(url); setEstado("copiado"); }
      catch { setEstado("erro"); }
    }
    setTimeout(() => setEstado("idle"), 2400);
  };
  return (
    <button type="button" onClick={() => void agir()} aria-live="polite"
      className="toque inline-flex items-center gap-1.5 rounded-full border border-[var(--loja-line)] bg-white px-4 py-2.5 text-sm font-bold text-[var(--loja-primary)] shadow-sm transition hover:-translate-y-0.5">
      {estado === "copiado" ? "✅ Link copiado!" : estado === "erro" ? "Não deu pra copiar" : "🔗 Compartilhar cardápio"}
    </button>
  );
}

/* Bolinha com a foto do produto voando até a sacola (microinteração) */
function voarParaSacola(imagem: string | null | undefined) {
  if (semMovimento()) return;
  const origem = document.activeElement instanceof HTMLElement
    ? document.activeElement.getBoundingClientRect() : null;
  const destino = document.getElementById("sacola-topo")?.getBoundingClientRect();
  if (!origem || !destino) return;
  const bolinha = document.createElement("div");
  bolinha.setAttribute("aria-hidden", "true");
  bolinha.style.cssText = [
    "position:fixed", "z-index:9998", "pointer-events:none",
    "width:44px", "height:44px", "border-radius:9999px",
    "border:3px solid #fff", "box-shadow:0 10px 24px rgba(0,0,0,.25)",
    `left:${origem.left + origem.width / 2 - 22}px`,
    `top:${origem.top + origem.height / 2 - 22}px`,
    imagem
      ? `background:url("${imagemLeve(imagem, 160)}") center/cover`
      : "background:var(--loja-primary)",
  ].join(";");
  document.body.appendChild(bolinha);
  const dx = destino.left + destino.width / 2 - (origem.left + origem.width / 2);
  const dy = destino.top + destino.height / 2 - (origem.top + origem.height / 2);
  const anim = bolinha.animate([
    { transform: "translate(0,0) scale(1)", opacity: 1 },
    { transform: `translate(${dx * 0.55}px,${dy - 90}px) scale(.82)`, opacity: 1, offset: 0.55 },
    { transform: `translate(${dx}px,${dy}px) scale(.18)`, opacity: 0.55 },
  ], { duration: 680, easing: "cubic-bezier(.22,1,.36,1)" });
  anim.onfinish = () => bolinha.remove();
  setTimeout(() => bolinha.remove(), 900);
}

function getProductBasePrice(product: Product) {
  if (
    product.promo_active &&
    product.promo_price !== null &&
    Number(product.promo_price) > 0
  ) {
    return Number(product.promo_price);
  }

  return Number(product.price);
}

function getDeliveryFee(district: string) {
  const area = deliveryAreas.find(
    (item) =>
      item.name.toLocaleLowerCase("pt-BR") ===
      district.trim().toLocaleLowerCase("pt-BR")
  );

  return area?.fee ?? 0;
}

function Icon({
  name,
  size = 20,
}: {
  name:
    | "bag"
    | "whatsapp"
    | "minus"
    | "plus"
    | "trash"
    | "close"
    | "chevron";
  size?: number;
}) {
  const paths = {
    bag: (
      <>
        <path d="M6 8h12l-1 12H7L6 8Z" />
        <path d="M9 9V6a3 3 0 0 1 6 0v3" />
      </>
    ),
    whatsapp: (
      <>
        <path d="M20 11.5a8.5 8.5 0 0 1-12.5 7.48L3 20l1.1-4.24A8.5 8.5 0 1 1 20 11.5Z" />
        <path d="M8.4 7.7c.2-.45.4-.46.7-.47h.6c.18 0 .3.07.4.35l.72 1.73c.08.2.04.35-.08.52l-.55.7c-.13.15-.25.3-.1.56.17.27.75 1.2 1.82 1.94 1.28.88 2.14 1.16 2.48 1.3.25.1.42.08.57-.1l.9-1.04c.18-.22.35-.17.57-.1l1.76.84c.25.12.4.18.45.29.05.1.05.6-.15 1.15-.2.55-1.16 1.05-1.62 1.1-.44.04-1.02.2-3.35-.77-2.83-1.18-4.66-4.1-4.8-4.28-.13-.2-1.15-1.52-1.15-2.9 0-.7.37-1.43.83-1.82Z" />
      </>
    ),
    minus: <path d="M5 12h14" />,
    plus: (
      <>
        <path d="M5 12h14" />
        <path d="M12 5v14" />
      </>
    ),
    trash: (
      <>
        <path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5" />
      </>
    ),
    close: (
      <>
        <path d="m6 6 12 12M18 6 6 18" />
      </>
    ),
    chevron: <path d="m9 18 6-6-6-6" />,
  };


return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

// Animação do topo (24/12/2026, correção dele: tirou a vitrine que
// "empiriquitou" — nada de comprar/pedir aqui, isso já tem promoção/
// destaque embaixo). Só movimento: palavra girando na headline
// (aparece, sai, entra), sublinhado desenhando e formas flutuando
// nas cores da loja. Leve, reduced-motion parado.
function PalavraGirando({ palavras }: { palavras: string[] }) {
  return (
    <span className="palavra-gira" aria-label={palavras[0]}>
      <span className="palavra-gira-trilho" aria-hidden="true">
        {[...palavras, palavras[0]].map((palavra, i) => (
          <span key={i} className="palavra-gira-item">{palavra}</span>
        ))}
      </span>
    </span>
  );
}

// Foto principal do hero passando sozinha (pedido dele 24/12 22:37):
// carrossel automático suave das fotos reais dos produtos, pausa ao
// toque/hover e parado com reduced-motion.
function FotoHeroCarrossel({ fotos }: { fotos: { image: string; name: string }[] }) {
  const [atual, setAtual] = useState(0);
  const [pausado, setPausado] = useState(false);
  const retomaRef = useRef<number | null>(null);

  useEffect(() => {
    if (fotos.length < 2 || pausado || semMovimento()) return;
    const t = window.setInterval(() => {
      if (!document.hidden) setAtual((i) => (i + 1) % fotos.length);
    }, 3500);
    return () => window.clearInterval(t);
  }, [fotos.length, pausado]);

  useEffect(() => () => {
    if (retomaRef.current) window.clearTimeout(retomaRef.current);
  }, []);

  const pausar = () => {
    if (retomaRef.current) window.clearTimeout(retomaRef.current);
    setPausado(true);
  };
  const retomarDepois = () => {
    if (retomaRef.current) window.clearTimeout(retomaRef.current);
    retomaRef.current = window.setTimeout(() => setPausado(false), 4000);
  };

  if (!fotos.length) {
    return (
      <span aria-hidden="true" className="grid h-full w-full place-items-center bg-[var(--loja-soft)] font-display text-5xl text-[var(--loja-primary)]">♥</span>
    );
  }

  return (
    <div
      className="absolute inset-0"
      onTouchStart={pausar}
      onTouchEnd={retomarDepois}
      onMouseEnter={pausar}
      onMouseLeave={retomarDepois}
    >
      {fotos.map((foto, i) => (
        <img
          key={`${foto.image}-${i}`}
          src={imagemLeve(foto.image, 640)}
          onError={fotoFallback(foto.image)}
          alt={i === atual ? foto.name : ""}
          aria-hidden={i !== atual}
          loading={i === 0 ? "eager" : "lazy"}
          className={`absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-1000 ease-out ${
            i === atual ? "scale-[1.05] opacity-100" : "scale-100 opacity-0"
          }`}
        />
      ))}
      {fotos.length > 1 && (
        <div className="absolute bottom-3 right-3 z-10 flex items-center gap-1.5" aria-hidden="true">
          {fotos.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full bg-white shadow-sm transition-all duration-500 ${
                i === atual ? "w-4 opacity-100" : "w-1.5 opacity-60"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function FormasFlutuando() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <span className="flutua flutua-1">♥</span>
      <span className="flutua flutua-2" />
      <span className="flutua flutua-3">✦</span>
      <span className="flutua flutua-4" />
      <span className="flutua flutua-5">♥</span>
      <span className="flutua flutua-6" />
    </div>
  );
}

function Header({
  onCart,
  storeOpen,
  storeSettings,
  storeName,
  storeLogo,
  whatsappNumber,
  isMare,
  itemCount,
}: {
  onCart: () => void;
  itemCount: number;
  storeOpen: boolean;
  storeSettings: PublicStoreSettings | null;
  storeName: string;
  storeLogo: string | null;
  whatsappNumber: string | null;
  isMare: boolean;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--loja-line)] bg-[color-mix(in_srgb,var(--loja-bg)_95%,transparent)] backdrop-blur-xl">
      <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          {storeLogo ? (
            <img
              src={imagemLeve(storeLogo, 160)}
              onError={fotoFallback(storeLogo)}
              alt={storeName}
              className="h-14 w-14 shrink-0 rounded-full border-2 border-white object-cover shadow-[0_5px_18px_rgba(232,94,105,.2)]"
            />
          ) : (
            <span
              aria-hidden="true"
              className="grid h-14 w-14 shrink-0 place-items-center rounded-full border-2 border-white bg-[var(--loja-primary)] font-display text-2xl font-semibold text-white shadow-[0_5px_18px_rgba(0,0,0,.14)]"
            >
              {storeName.trim().charAt(0).toUpperCase() || "L"}
            </span>
          )}

          <div className="min-w-0 leading-none">
            {isMare && storeName === NOME_MARE ? (
              <>
                <strong className="font-display text-[24px] font-bold leading-none tracking-tight text-[var(--loja-primary)]">
                  Maré
                </strong>

                <span className="block text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--loja-secondary)]">
                  de Doçuras
                </span>
              </>
            ) : (
              <strong className="block max-w-[38vw] truncate font-display text-[24px] font-bold leading-none tracking-tight text-[var(--loja-primary)] sm:max-w-[320px]">
                {storeName}
              </strong>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`hidden items-center gap-1.5 rounded-full px-3 py-2 text-[11px] font-extrabold sm:inline-flex ${
              storeOpen
                ? "bg-green-50 text-green-700"
                : "bg-red-50 text-red-700"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                storeOpen ? "bg-green-500" : "bg-red-500"
              }`}
            />

            {storeOpen ? "Loja aberta" : "Loja fechada"}
            {storeSettings && storeOpen && <> · ⏱️ {storeSettings.prepMinutes} min</>}
            {storeSettings && todayHoursLabel(storeSettings.openingHours) ? ` · ${todayHoursLabel(storeSettings.openingHours)}` : ""}
          </span>

          <a
            href="#produtos"
            className="hidden text-sm font-semibold text-[var(--loja-muted)] transition hover:text-[var(--loja-primary)] sm:block"
          >
            Cardápio
          </a>

          <button
            id="sacola-topo"
            onClick={onCart}
            className="toque relative rounded-full bg-[var(--loja-secondary)] p-3 text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[color-mix(in_srgb,var(--loja-secondary)_88%,black)]"
            aria-label={itemCount > 0 ? `Abrir meu pedido, ${itemCount} ${itemCount === 1 ? "item" : "itens"}` : "Abrir meu pedido"}
          >
            <Icon name="bag" size={19} />
            {itemCount > 0 && (
              <span key={itemCount} className="pop absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full border-2 border-white bg-[var(--loja-primary)] px-1 text-[11px] font-extrabold leading-none text-white">
                {itemCount}
              </span>
            )}
          </button>

          {whatsappNumber && (
            <a
              href={`https://wa.me/${whatsappNumber}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#20BD5A]"
            >
              <Icon name="whatsapp" size={18} />
              <span className="hidden sm:inline">WhatsApp</span>
            </a>
          )}
        </div>
      </div>
    </header>
  );
}

function QuantitySelector({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex h-11 items-center rounded-full border border-[var(--loja-line)] bg-white shadow-sm">
      <button
        className="toque grid h-11 w-11 place-items-center text-[var(--loja-primary)] transition hover:bg-[color-mix(in_srgb,var(--loja-primary)_8%,white)] disabled:opacity-35"
        onClick={() => onChange(value - 1)}
        disabled={value <= 1}
        aria-label="Diminuir quantidade"
      >
        <Icon name="minus" size={17} />
      </button>

      <span key={value} className="pop w-8 text-center text-sm font-bold tabular-nums">{value}</span>

      <button
        className="toque grid h-11 w-11 place-items-center text-[var(--loja-primary)] transition hover:bg-[color-mix(in_srgb,var(--loja-primary)_8%,white)]"
        onClick={() => onChange(value + 1)}
        aria-label="Aumentar quantidade"
      >
        <Icon name="plus" size={17} />
      </button>
    </div>
  );
}

function ProductCard({
  product,
  onAdd,
  storeOpen,
  index = 0,
}: {
  product: Product;
  onAdd: (product: Product) => void;
  storeOpen: boolean;
  index?: number;
}) {
  const basePrice = getProductBasePrice(product);

  const isPromotion =
    product.promo_active &&
    product.promo_price !== null &&
    Number(product.promo_price) > 0;

  return (
    <article
      className="reveal group overflow-hidden rounded-[24px] border border-[var(--loja-line)] bg-white shadow-[0_7px_24px_rgba(112,78,59,0.07)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_14px_34px_rgba(112,78,59,0.12)]"
      style={{ transitionDelay: `${(index % 8) * 45}ms` }}
    >
      <button
        type="button"
        disabled={product.soldOut || !storeOpen}
        onClick={() => onAdd(product)}
        aria-label={`Ver ${product.name}`}
        className="relative block aspect-[1.12] w-full overflow-hidden bg-[var(--loja-soft)] text-left disabled:cursor-not-allowed"
      >
        <img
          src={imagemLeve(product.image, 640)}
          onError={fotoFallback(product.image)}
          loading="lazy"
          alt={product.name}
          className={`h-full w-full object-cover transition duration-700 group-hover:scale-[1.06] ${
            product.soldOut ? "grayscale-[.35] opacity-70" : ""
          }`}
        />

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/10 via-transparent to-white/5" />

        {/* =====================================================
            SELOS DOS PRODUTOS
            🔥 Promoção
            ⭐ Mais pedido
            🆕 Novo
           ===================================================== */}
        {!product.soldOut && (
          <div className="absolute left-3 top-3 z-10 flex max-w-[calc(100%-24px)] flex-wrap gap-2">
            {isPromotion && (
              <span className="rounded-full bg-[var(--loja-primary)] px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[.08em] text-white shadow-sm">
                🔥 Promoção
              </span>
            )}

            {product.featured && (
              <span className="rounded-full bg-[#FFF4D6] px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[.08em] text-[#9A6A00] shadow-sm">
                ⭐ Mais pedido
              </span>
            )}

            {product.is_new && (
              <span className="rounded-full bg-[#E8F8F7] px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[.08em] text-[color-mix(in_srgb,var(--loja-secondary)_88%,black)] shadow-sm">
                🆕 Novo
              </span>
            )}
          </div>
        )}

        {product.soldOut && (
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#403733]/90 px-4 py-2 text-xs font-extrabold tracking-[.12em] text-white">
            ESGOTADO
          </span>
        )}
      </button>

      <div className="flex min-h-[202px] flex-col p-4 sm:p-5">
        <h3 className="font-display text-[22px] font-bold leading-[1.05] tracking-tight text-[var(--loja-ink)] sm:text-[26px]">
          {product.name}
        </h3>

        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--loja-muted)] sm:text-sm">
          {product.description}
        </p>

        <div className="mt-auto pt-4">
          <span className="block text-[11px] font-bold uppercase tracking-[.08em] text-[var(--loja-muted)]">
            a partir de
          </span>

          <div className="mt-1 flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              {isPromotion && (
                <p className="text-sm text-gray-400 line-through">
                  {money(product.price)}
                </p>
              )}

              <strong
                className={`block text-xl font-extrabold tracking-tight sm:text-2xl ${
                  isPromotion ? "text-[var(--loja-primary)]" : "text-[var(--loja-secondary)]"
                }`}
              >
                {money(basePrice)}
              </strong>
            </div>

            <button
              disabled={product.soldOut || !storeOpen}
              onClick={() => onAdd(product)}
              className="toque rounded-full bg-[var(--loja-primary)] px-3 py-2.5 text-[11px] font-extrabold text-white shadow-[0_8px_18px_-8px_var(--loja-primary)] transition hover:-translate-y-0.5 hover:bg-[color-mix(in_srgb,var(--loja-primary)_88%,black)] disabled:cursor-not-allowed disabled:bg-[#D8CEC7] sm:px-5 sm:text-sm"
            >
              {product.soldOut ? "Indisponível" : "Adicionar"}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

function ProductModal({
  product,
  onClose,
  onConfirm,
}: {
  product: Product;
  onClose: () => void;
  onConfirm: (item: Omit<CartItem, "key">) => void;
}) {
  const [quantity, setQuantity] = useState(1);

  const availableFlavor = product.flavors?.find(
    (flavor) => !flavor.soldOut
  );

  const [flavor, setFlavor] = useState<Option | undefined>(
    availableFlavor
  );

  const [addOns, setAddOns] = useState<AddOn[]>([]);

  const basePrice = getProductBasePrice(product);

  const isPromotion =
    product.promo_active &&
    product.promo_price !== null &&
    Number(product.promo_price) > 0;

  const unitPrice =
    basePrice +
    (flavor?.price || 0) +
    addOns.reduce((sum, item) => sum + item.price, 0);

  useEffect(() => {
    const close = (event: KeyboardEvent) =>
      event.key === "Escape" && onClose();

    document.addEventListener("keydown", close);

    return () => document.removeEventListener("keydown", close);
  }, [onClose]);

  const toggleAddOn = (addOn: AddOn) =>
    setAddOns((items) =>
      items.some((item) => item.name === addOn.name)
        ? items.filter((item) => item.name !== addOn.name)
        : [...items, addOn]
    );

  return (
    <div
      className="fundo-esmaece fixed inset-0 z-50 flex items-end justify-center bg-[var(--loja-ink)]/50 p-0 backdrop-blur-[3px] sm:items-center sm:p-6"
      onMouseDown={(event) =>
        event.target === event.currentTarget && onClose()
      }
    >
      <div className="sobe max-h-[92vh] w-full overflow-y-auto rounded-t-[30px] bg-[var(--loja-bg)] shadow-2xl sm:max-w-lg sm:rounded-[30px]">
        <div className="relative h-48 overflow-hidden sm:h-56">
          <img
            src={imagemLeve(product.image, 900)}
            alt=""
            className="h-full w-full object-cover"
          />

          <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />

          {isPromotion && (
            <span className="absolute bottom-4 left-4 rounded-full bg-[var(--loja-primary)] px-3 py-2 text-xs font-extrabold text-white shadow-sm">
              🔥 Promoção
            </span>
          )}

          <button
            onClick={onClose}
            className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white text-[var(--loja-ink)] shadow-md transition hover:scale-105"
            aria-label="Fechar"
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="p-5 sm:p-7">
          <p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[var(--loja-primary)]">
            Monte do seu jeito
          </p>

          <h2 className="mt-1 font-display text-3xl font-semibold text-[var(--loja-ink)]">
            {product.name}
          </h2>

          <p className="mt-2 text-sm leading-relaxed text-[#776860]">
            {product.description}
          </p>

          <div className="mt-4">
            {isPromotion && (
              <p className="text-sm text-gray-400 line-through">
                De {money(product.price)}
              </p>
            )}

            <p
              className={`text-2xl font-extrabold ${
                isPromotion ? "text-[var(--loja-primary)]" : "text-[var(--loja-secondary)]"
              }`}
            >
              {money(basePrice)}
            </p>
          </div>

          {product.flavors && (
            <section className="mt-6">
              <h3 className="mb-3 text-sm font-extrabold text-[var(--loja-ink)]">
                Escolha o sabor
              </h3>

              <div className="space-y-2">
                {product.flavors.map((item) => (
                  <label
                    key={item.name}
                    className={`flex items-center justify-between rounded-2xl border p-3.5 transition ${
                      item.soldOut
                        ? "cursor-not-allowed bg-[var(--loja-soft)] opacity-55"
                        : flavor?.name === item.name
                        ? "border-[var(--loja-primary)] bg-[color-mix(in_srgb,var(--loja-primary)_8%,white)]"
                        : "border-[var(--loja-line)] bg-white hover:border-[color-mix(in_srgb,var(--loja-primary)_52%,white)]"
                    }`}
                  >
                    <span className="flex items-center gap-3 text-sm font-semibold">
                      <input
                        type="radio"
                        name="flavor"
                        checked={flavor?.name === item.name}
                        disabled={item.soldOut}
                        onChange={() => setFlavor(item)}
                        className="accent-[var(--loja-primary)]"
                      />

                      {item.name}
                    </span>

                    <span className="text-xs font-bold text-[#8B7A71]">
                      {item.soldOut
                        ? "ESGOTADO"
                        : item.price
                        ? `+ ${money(item.price)}`
                        : ""}
                    </span>
                  </label>
                ))}
              </div>
            </section>
          )}

          {product.addOns && (
            <section className="mt-6">
              <h3 className="mb-3 text-sm font-extrabold text-[var(--loja-ink)]">
                Que tal um adicional?
              </h3>

              <div className="space-y-2">
                {product.addOns.map((item) => (
                  <label
                    key={item.name}
                    className={`flex cursor-pointer items-center justify-between rounded-2xl border p-3.5 transition ${
                      addOns.some((chosen) => chosen.name === item.name)
                        ? "border-[var(--loja-secondary)] bg-[color-mix(in_srgb,var(--loja-secondary)_8%,white)]"
                        : "border-[var(--loja-line)] bg-white hover:border-[color-mix(in_srgb,var(--loja-secondary)_45%,white)]"
                    }`}
                  >
                    <span className="flex items-center gap-3 text-sm font-semibold">
                      <input
                        type="checkbox"
                        checked={addOns.some(
                          (chosen) => chosen.name === item.name
                        )}
                        onChange={() => toggleAddOn(item)}
                        className="accent-[var(--loja-secondary)]"
                      />

                      {item.name}
                    </span>

                    <span className="text-xs font-bold text-[var(--loja-secondary)]">
                      + {money(item.price)}
                    </span>
                  </label>
                ))}
              </div>
            </section>
          )}

          <div className="mt-7 flex items-center justify-between">
            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--loja-muted)]">
                Quantidade
              </span>

              <div className="mt-1">
                <QuantitySelector
                  value={quantity}
                  onChange={setQuantity}
                />
              </div>
            </div>

            <div className="text-right">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--loja-muted)]">
                Total
              </span>

              <strong
                className={`text-2xl ${
                  isPromotion ? "text-[var(--loja-primary)]" : "text-[var(--loja-secondary)]"
                }`}
              >
                {money(unitPrice * quantity)}
              </strong>
            </div>
          </div>

          <button
            onClick={() =>
              onConfirm({
                product,
                quantity,
                flavor,
                addOns,
              })
            }
            className="mt-6 w-full rounded-full bg-[var(--loja-primary)] py-4 text-sm font-extrabold text-white shadow-[0_8px_20px_rgba(232,94,105,.25)] transition hover:-translate-y-0.5 hover:bg-[color-mix(in_srgb,var(--loja-primary)_88%,black)]"
          >
            Adicionar ao pedido
          </button>
        </div>
      </div>
    </div>
  );
}

function formatPixAmount(value: number) {
  return value.toFixed(2);
}

function tlv(id: string, value: string) {
  return `${id}${String(value.length).padStart(2, "0")}${value}`;
}

function crc16Ccitt(payload: string) {
  let crc = 0xffff;

  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;

    for (let bit = 0; bit < 8; bit++) {
      crc =
        (crc & 0x8000)
          ? ((crc << 1) ^ 0x1021) & 0xffff
          : (crc << 1) & 0xffff;
    }
  }

  return crc.toString(16).toUpperCase().padStart(4, "0");
}

// Pedido pendente é por loja: o Pix pendente da Maré não reabre no
// cardápio de outra loja (a chave antiga da Maré fica como está).
const pendingOrderKey = (slug: string) =>
  slug === LOJA_PADRAO_SLUG ? "mare_pending_order" : `pending_order_${slug}`;
const MARE_PENDING_ORDER_TTL = 2 * 60 * 60 * 1000;

type PendingOrder = {
  orderId: number;
  createdAt: number;
  // Pix dinâmico (Fase 2): presentes só quando o interruptor está ligado.
  dynamic?: boolean;
  expiresAt?: string | null;
  total?: number;
  payerEmail?: string;
  payload?: string;
  qrCodeBase64?: string | null;
};

function savePendingOrder(
  slug: string,
  orderId: number,
  extra?: Partial<Omit<PendingOrder, "orderId" | "createdAt">>
) {
  localStorage.setItem(
    pendingOrderKey(slug),
    JSON.stringify({
      orderId,
      createdAt: Date.now(),
      ...extra,
    } satisfies PendingOrder)
  );
}

function getPendingOrder(slug: string): PendingOrder | null {
  try {
    const raw = localStorage.getItem(pendingOrderKey(slug));
    if (!raw) return null;

    const saved = JSON.parse(raw) as PendingOrder;

    if (
      !saved?.orderId ||
      !saved?.createdAt ||
      Date.now() - saved.createdAt > MARE_PENDING_ORDER_TTL
    ) {
      localStorage.removeItem(pendingOrderKey(slug));
      return null;
    }

    return saved;
  } catch {
    localStorage.removeItem(pendingOrderKey(slug));
    return null;
  }
}

function getPendingOrderId(slug: string): number | null {
  const saved = getPendingOrder(slug);
  return saved ? Number(saved.orderId) : null;
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

function formatCountdown(ms: number) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

// Configurações públicas da loja (view public_store_status): aberto/fechado,
// horário, preparo, dinheiro/maquininha e chave Pix fixa cadastrados no painel.
export type PublicStoreSettings = {
  storeId: string | null;
  slug: string;
  name: string | null;
  whatsapp: string | null;
  logoUrl: string | null;
  coverUrl: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  backgroundColor: string | null;
  fontFamily: string | null;
  isOpen: boolean; pixDinamicoAtivo: boolean; prepMinutes: number;
  acceptsCash: boolean; acceptsCardOnDelivery: boolean;
  pixKey: string | null; openingHours: Record<string, { open: string; close: string; closed: boolean }> | null;
  schedulingEnabled: boolean; schedulingSlots: Record<string, boolean> | null;
};

// "not-found" (slug sem loja) é diferente de "error" (rede/banco): o
// primeiro mostra "loja não encontrada", o segundo nunca finge outra loja.
type FetchStoreResult =
  | { status: "ok"; settings: PublicStoreSettings }
  | { status: "not-found" }
  | { status: "error" };

async function fetchStoreSettings(slug: string): Promise<FetchStoreResult> {
  const base =
    "store_id,is_open,pix_dinamico_ativo,prep_minutes,accepts_cash,accepts_card_on_delivery,pix_key,opening_hours,scheduling_enabled,scheduling_slots";
  const identity =
    "slug,name,whatsapp,logo_url,cover_url,primary_color,secondary_color,background_color,font_family";
  const query = (columns: string) =>
    supabase.from("public_store_status").select(columns).eq("slug", slug).maybeSingle();

  let { data, error } = await query(`${base},${identity}`);
  if (error?.code === "PGRST116") return { status: "not-found" };
  if (error) {
    // A identidade pode não existir na view de algum ambiente: tenta só a
    // base antes de declarar erro (sem dado, a Maré mantém o visual atual).
    const retry = await query(base);
    data = retry.data;
    error = retry.error;
  }
  if (error?.code === "PGRST116") return { status: "not-found" };
  if (error) return { status: "error" };
  if (!data) return { status: "not-found" };

  const row = data as Record<string, any>;
  return {
    status: "ok",
    settings: {
      storeId: row.store_id ?? null,
      slug,
      name: row.name ?? null,
      whatsapp: normalizeWhatsapp(row.whatsapp),
      logoUrl: row.logo_url ?? null,
      coverUrl: row.cover_url ?? null,
      primaryColor: row.primary_color ?? null,
      secondaryColor: row.secondary_color ?? null,
      backgroundColor: row.background_color ?? null,
      fontFamily: row.font_family ?? null,
      isOpen: Boolean(row.is_open), pixDinamicoAtivo: Boolean(row.pix_dinamico_ativo),
      prepMinutes: Number(row.prep_minutes ?? 40),
      acceptsCash: row.accepts_cash ?? true,
      acceptsCardOnDelivery: row.accepts_card_on_delivery ?? true,
      pixKey: row.pix_key ?? null, openingHours: row.opening_hours ?? null,
      schedulingEnabled: Boolean(row.scheduling_enabled), schedulingSlots: row.scheduling_slots ?? null,
    },
  };
}

async function fetchStoreSettingsOrNull(slug: string): Promise<PublicStoreSettings | null> {
  const result = await fetchStoreSettings(slug);
  return result.status === "ok" ? result.settings : null;
}

// Veste o cardápio com a identidade da loja (cores/fundo/fonte/logo da aba).
// Sem dado no banco, nada muda: o padrão do CSS é o visual atual da Maré.
function applyStoreIdentity(settings: PublicStoreSettings) {
  const root = document.documentElement.style;
  const hex = (value: string | null) =>
    value && /^#[0-9a-fA-F]{6}$/.test(value.trim()) ? value.trim() : null;
  const primary = hex(settings.primaryColor);
  const secondary = hex(settings.secondaryColor);
  const background = hex(settings.backgroundColor);

  if (primary) {
    root.setProperty("--loja-primary", primary);
    root.setProperty("--loja-soft", `color-mix(in srgb, ${primary} 10%, white)`);
    root.setProperty("--loja-border", `color-mix(in srgb, ${primary} 28%, white)`);
    root.setProperty("--loja-ink", `color-mix(in srgb, ${primary} 20%, #241d1a)`);
    root.setProperty("--loja-muted", `color-mix(in srgb, ${primary} 28%, #6f6259)`);
    root.setProperty("--loja-line", `color-mix(in srgb, ${primary} 22%, white)`);
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", primary);
  }
  if (secondary) root.setProperty("--loja-secondary", secondary);
  if (background) {
    root.setProperty("--loja-bg", background);
    document.documentElement.style.background = background;
    document.body.style.background = background;
  }
  if (settings.fontFamily?.trim()) {
    root.setProperty("--loja-font", `"${settings.fontFamily.trim()}", sans-serif`);
  }
  aplicarFaviconRedonda(settings.logoUrl, settings.name, primary);
}

// Favicon redonda pra toda loja (24/12): logo recortada em círculo sobre
// fundo da cor da loja; sem logo (ou se ela falhar), inicial da loja.
function aplicarFaviconRedonda(
  logoUrl: string | null,
  nome: string | null,
  cor: string | null
) {
  const desenhar = (img: HTMLImageElement | null) => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.beginPath();
    ctx.arc(64, 64, 64, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = cor || "#E85E69";
    ctx.fillRect(0, 0, 128, 128);
    if (img) {
      const escala = Math.max(128 / img.naturalWidth, 128 / img.naturalHeight);
      const w = img.naturalWidth * escala;
      const h = img.naturalHeight * escala;
      ctx.drawImage(img, (128 - w) / 2, (128 - h) / 2, w, h);
    } else {
      ctx.fillStyle = "#fff";
      ctx.font = "700 64px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText((nome?.trim().charAt(0) || "L").toUpperCase(), 64, 68);
    }
    const href = c.toDataURL("image/png");
    document.querySelector('link[rel="icon"]')?.setAttribute("href", href);
    document
      .querySelector('link[rel="apple-touch-icon"]')
      ?.setAttribute("href", href);
  };
  if (!logoUrl) return desenhar(null);
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => desenhar(img);
  img.onerror = () => desenhar(null);
  img.src = logoUrl;
}
export function todayHoursLabel(hours: PublicStoreSettings["openingHours"]): string | null {
  if (!hours) return null;
  const key = ["dom", "seg", "ter", "qua", "qui", "sex", "sab"][new Date().getDay()];
  const d = hours[key]; if (!d) return null;
  return d.closed ? "Fechado hoje" : `Hoje ${d.open} às ${d.close}`;
}

type DynamicPixResponse = {
  payload: string;
  qrCodeBase64: string | null;
  expiresAt: string;
};

// Aceita o contrato combinado e os formatos alternativos da Orders API.
function parseDynamicPixResponse(
  data: Record<string, unknown> | null
): DynamicPixResponse | null {
  if (!data || data.success === false) return null;

  const payload = String(
    data.qr_code ??
      data.qrCode ??
      data.payload ??
      data.pix_copy_paste ??
      data.copy_paste ??
      ""
  );

  if (!payload) return null;

  const qrRaw = String(
    data.qr_code_base64 ?? data.qrCodeBase64 ?? data.qr_base64 ?? ""
  );

  const expiresRaw = String(
    data.expires_at ??
      data.expiration_date ??
      data.date_of_expiration ??
      data.payment_expires_at ??
      ""
  );

  const expiresAt =
    expiresRaw && !Number.isNaN(Date.parse(expiresRaw))
      ? new Date(expiresRaw).toISOString()
      : new Date(Date.now() + 30 * 60 * 1000).toISOString();

  return {
    payload,
    qrCodeBase64: qrRaw
      ? qrRaw.startsWith("data:")
        ? qrRaw
        : `data:image/png;base64,${qrRaw}`
      : null,
    expiresAt,
  };
}

async function requestDynamicPix(
  orderId: number,
  amount: number,
  payerEmail: string,
  storeId?: string | null
): Promise<DynamicPixResponse> {
  const { data, error } = await supabase.functions.invoke(
    "mercadopago-pix",
    {
      body: {
        order_id: orderId,
        store_id: storeId ?? undefined,
        amount,
        payer_email: payerEmail.trim(),
      },
    }
  );

  if (error) {
    // 409 = loja sem Mercado Pago conectado: mensagem clara, e o
    // cardápio mantém a saída do Pix manual no mesmo pedido.
    const status = (error as { context?: Response }).context?.status;
    if (status === 409) {
      throw new Error(
        "A loja ainda não conectou o Mercado Pago, então o Pix automático não está ativo. Use o Pix manual."
      );
    }
    throw error;
  }

  const parsed = parseDynamicPixResponse(
    data as Record<string, unknown> | null
  );

  if (!parsed) {
    throw new Error("Resposta do Pix dinâmico sem QR code.");
  }

  return parsed;
}

// --- Cartão dentro da tela (Fase 4.4) ---
// CardForm do MercadoPago.js tokeniza no navegador com a public key da
// loja; o número do cartão nunca passa pelo nosso servidor.
type CardFormData = {
  token?: string;
  paymentMethodId?: string;
  issuerId?: string;
  identificationType?: string;
  identificationNumber?: string;
};

type MercadoPagoCardForm = {
  getCardFormData: () => CardFormData;
  unmount?: () => void;
};

declare global {
  interface Window {
    MercadoPago?: new (
      publicKey: string,
      options?: { locale?: string }
    ) => {
      cardForm: (config: Record<string, unknown>) => MercadoPagoCardForm;
    };
  }
}

let mercadoPagoSdkPromise: Promise<void> | null = null;

function loadMercadoPagoSdk(): Promise<void> {
  if (window.MercadoPago) return Promise.resolve();
  if (!mercadoPagoSdkPromise) {
    mercadoPagoSdkPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://sdk.mercadopago.com/js/v2";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () =>
        reject(new Error("Não foi possível carregar o pagamento seguro."));
      document.head.appendChild(script);
    });
  }
  return mercadoPagoSdkPromise;
}

async function fetchCardPublicKey(storeId?: string | null): Promise<string> {
  if (!storeId) throw new Error("Loja sem conta Mercado Pago conectada.");
  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/mercadopago-public-config?store_id=${encodeURIComponent(storeId)}`,
    {
      headers: {
        apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
      },
    }
  );
  const data = await response.json().catch(() => null);
  if (response.status === 409) {
    // Sem conexão MP o cartão nem acende; o Pix (manual) continua.
    throw new Error(
      "Cartão online indisponível: a loja ainda não conectou o Mercado Pago. Você pode pagar com Pix."
    );
  }
  if (!response.ok || !data?.public_key) {
    throw new Error("Pagamento com cartão indisponível agora. Você pode pagar com Pix.");
  }
  return String(data.public_key);
}

type CardPaymentResult = {
  status: "approved" | "rejected" | "pending";
  statusDetail: string;
};

async function requestCardPayment(
  orderId: number,
  paymentType: "credit_card" | "debit_card",
  data: CardFormData,
  storeId?: string | null
): Promise<CardPaymentResult> {
  const { data: result, error } = await supabase.functions.invoke(
    "mercadopago-card",
    {
      body: {
        order_id: orderId,
        store_id: storeId ?? undefined,
        token: data.token,
        payment_method_id: data.paymentMethodId,
        payment_type: paymentType,
        // Sem parcelamento: cartão sempre à vista.
        installments: 1,
        // Sem campo de e-mail na tela: o Mercado Pago exige e-mail do
        // pagador, então vai um interno gerado por pedido.
        payer_email: `pedido-${orderId}@maximomenu.com.br`,
        identification_type: data.identificationType || "CPF",
        identification_number: data.identificationNumber,
      },
    }
  );
  if (error || !result?.status) {
    const status = (error as { context?: Response } | null)?.context?.status;
    throw new Error(
      status === 409
        ? "Cartão online indisponível: a loja ainda não conectou o Mercado Pago. Pague com Pix."
        : "Não conseguimos processar o cartão agora."
    );
  }
  return {
    status: result.status,
    statusDetail: String(result.status_detail ?? ""),
  };
}

// Motivos de recusa do Mercado Pago em português claro para a cliente.
function cardRejectionMessage(statusDetail: string): string {
  const messages: Record<string, string> = {
    cc_rejected_insufficient_amount:
      "Saldo ou limite insuficiente neste cartão.",
    cc_rejected_bad_filled_card_number:
      "Confira o número do cartão e tente de novo.",
    cc_rejected_bad_filled_date:
      "Confira a validade do cartão e tente de novo.",
    cc_rejected_bad_filled_security_code:
      "Confira o código de segurança (CVV) e tente de novo.",
    cc_rejected_bad_filled_other:
      "Confira os dados do cartão e tente de novo.",
    cc_rejected_card_disabled:
      "Este cartão está bloqueado. Ligue para o banco ou use outro cartão.",
    cc_rejected_card_error:
      "Não conseguimos validar este cartão. Tente outro ou pague com Pix.",
    cc_rejected_duplicated_payment:
      "Este pagamento já foi feito. Confira antes de tentar de novo.",
    cc_rejected_high_risk:
      "O banco recusou por segurança. Tente outro cartão ou pague com Pix.",
    cc_rejected_invalid_installments:
      "Pagamento à vista não aceito neste cartão. Tente outro cartão ou pague com Pix.",
    cc_rejected_max_attempts:
      "Muitas tentativas neste cartão. Aguarde um pouco ou pague com Pix.",
    cc_rejected_other_reason:
      "O banco recusou o pagamento. Tente outro cartão ou pague com Pix.",
    invalid_card_data:
      "Dados do cartão inválidos ou expirados. Confira e tente de novo.",
  };
  return (
    messages[statusDetail] ||
    "O pagamento não foi aprovado. Tente outro cartão ou pague com Pix."
  );
}

async function fetchPaymentStatus(orderId: number): Promise<{
  paymentStatus: string;
  paidAt: string | null;
} | null> {
  const { data, error } = await supabase.functions.invoke(
    "payment-status",
    { body: { order_id: orderId } }
  );

  if (error || !data) return null;

  return {
    paymentStatus: String(
      data.payment_status ?? data.paymentStatus ?? ""
    ),
    paidAt: (data.paid_at ?? data.paidAt ?? null) as string | null,
  };
}

function clearPendingOrder(slug: string) {
  localStorage.removeItem(pendingOrderKey(slug));
}

function createPixPayload(
  amount: number,
  orderId: number,
  configuredKey?: string | null,
  slug: string = LOJA_PADRAO_SLUG
) {
  const pixKey =
    configuredKey?.trim() ||
    (slug === LOJA_PADRAO_SLUG ? "+5521966836434" : "");


  const merchantAccountInformation =
    tlv("00", "br.gov.bcb.pix") +
    tlv("01", pixKey);

  const additionalData =
    tlv(
      "05",
      `PEDIDO${String(orderId).replace(/[^A-Za-z0-9]/g, "")}`.slice(
        0,
        25
      )
    );

  const payloadWithoutCrc =
    tlv("00", "01") +
    tlv("01", "12") +
    tlv("26", merchantAccountInformation) +
    tlv("52", "0000") +
    tlv("53", "986") +
    tlv("54", formatPixAmount(amount)) +
    tlv("58", "BR") +
    tlv("59", "MARE DE DOCURAS") +
    tlv("60", "RIO DE JANEIRO") +
    tlv("62", additionalData) +
    "6304";

  return `${payloadWithoutCrc}${crc16Ccitt(payloadWithoutCrc)}`;
}

type PixPaymentData = {
  orderId: number;
  total: number;
  payload: string;
  // Ausente = manual (fluxo atual). "dynamic" = Pix dinâmico (Fase 2).
  mode?: "manual" | "dynamic";
  qrCodeBase64?: string | null;
  expiresAt?: string | null;
  payerEmail?: string;
  status?: "loading" | "waiting" | "confirmed" | "expired" | "error";
  errorMessage?: string;
};

function Cart({
  items,
  onClose,
  onQuantity,
  onRemove,
  storeOpen,
  pixDinamicoAtivo,
  storeSettingsLoaded,
  storeSettings,
  storeSlug,
  storeName,
  whatsappNumber,
}: {
  items: CartItem[];
  onClose: () => void;
  onQuantity: (key: string, quantity: number) => void;
  onRemove: (key: string) => void;
  storeOpen: boolean;
  pixDinamicoAtivo: boolean;
  storeSettingsLoaded: boolean;
  storeSettings: PublicStoreSettings | null;
  storeSlug: string;
  storeName: string;
  whatsappNumber: string | null;
}) {
  const [method, setMethod] = useState<"delivery" | "pickup">(
    "delivery"
  );

  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("pix");

  const [pixPayment, setPixPayment] =
    useState<PixPaymentData | null>(null);

  const [cardPublicKey, setCardPublicKey] = useState<string | null>(null);
  const [cardConfigError, setCardConfigError] = useState("");
  const [cardPaying, setCardPaying] = useState(false);
  const [cardResult, setCardResult] = useState<{
    orderId: number;
    total: number;
    status: "approved" | "rejected" | "pending" | "error";
    message: string;
  } | null>(null);
  const cardFormRef = useRef<MercadoPagoCardForm | null>(null);
  const cardOrderRef = useRef<{ id: number; total: number } | null>(null);
  const cardSubmitRef = useRef<(event: Event) => void>(() => {});

  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptUploading, setReceiptUploading] = useState(false);
  const [pixCopied, setPixCopied] = useState(false);

  const [fields, setFields] = useState({
    name: "",
    whatsapp: "",
    email: "",
    address: "",
    number: "",
    complement: "",
    district: "",
    reference: "",
  });

  useEffect(() => {
    if (!storeSettingsLoaded) return;

    let cancelled = false;

    const restorePendingPixOrder = async () => {
      const saved = getPendingOrder(storeSlug);
      if (!saved) return;

      const savedOrderId = Number(saved.orderId);

      // Pix dinâmico pendente com interruptor ligado: consulta o status
      // antes de reabrir o modal (a leitura anon de pedidos é fechada).
      if (saved.dynamic && pixDinamicoAtivo) {
        const savedTotal = Number(saved.total || 0);
        const status = await fetchPaymentStatus(savedOrderId);

        if (cancelled) return;

        if (status?.paymentStatus === "paid") {
          clearPendingOrder(storeSlug);
          setPixPayment({
            orderId: savedOrderId,
            total: savedTotal,
            payload: saved.payload || "",
            mode: "dynamic",
            status: "confirmed",
            payerEmail: saved.payerEmail,
          });
          return;
        }

        const expired =
          status?.paymentStatus === "expired" ||
          (saved.expiresAt
            ? Date.parse(saved.expiresAt) <= Date.now()
            : false);

        setFields((current) => ({
          ...current,
          email: saved.payerEmail || current.email,
        }));

        setPixPayment({
          orderId: savedOrderId,
          total: savedTotal,
          payload: saved.payload || "",
          mode: "dynamic",
          qrCodeBase64: saved.qrCodeBase64 ?? null,
          expiresAt: saved.expiresAt ?? null,
          payerEmail: saved.payerEmail,
          status: expired ? "expired" : "waiting",
        });
        return;
      }

      const { data: savedOrder, error } = await supabase
        .from("orders")
        .select("id,customer_name,total,order_type,payment_method")
        .eq("id", savedOrderId)
        .maybeSingle();

      if (cancelled) return;

      if (error || !savedOrder) {
        clearPendingOrder(storeSlug);
        return;
      }

      const savedTotal = Number(savedOrder.total || 0);
      const savedPayload = createPixPayload(savedTotal, Number(savedOrder.id), storeSettings?.pixKey, storeSlug);

      setFields((current) => ({
        ...current,
        name: savedOrder.customer_name || current.name,
      }));

      setMethod(
        savedOrder.order_type === "pickup" ? "pickup" : "delivery"
      );

      setPixPayment({
        orderId: Number(savedOrder.id),
        total: savedTotal,
        payload: savedPayload,
      });
    };

    void restorePendingPixOrder();

    return () => {
      cancelled = true;
    };
    // Roda uma vez, quando as configurações da loja terminam de carregar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeSettingsLoaded]);

  // Contagem regressiva do Pix dinâmico.
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (
      pixPayment?.mode !== "dynamic" ||
      pixPayment.status !== "waiting"
    ) {
      return;
    }

    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [pixPayment?.mode, pixPayment?.status]);

  useEffect(() => {
    if (
      pixPayment?.mode === "dynamic" &&
      pixPayment.status === "waiting" &&
      pixPayment.expiresAt &&
      Date.parse(pixPayment.expiresAt) <= nowMs
    ) {
      setPixPayment((current) =>
        current ? { ...current, status: "expired" } : current
      );
    }
  }, [nowMs, pixPayment?.mode, pixPayment?.status, pixPayment?.expiresAt]);

  // Polling da confirmação automática a cada 4s enquanto aguarda.
  useEffect(() => {
    if (
      pixPayment?.mode !== "dynamic" ||
      pixPayment.status !== "waiting"
    ) {
      return;
    }

    const orderId = pixPayment.orderId;
    let cancelled = false;

    const check = async () => {
      const status = await fetchPaymentStatus(orderId);
      if (cancelled || !status) return;

      if (status.paymentStatus === "paid") {
        clearPendingOrder(storeSlug);
        setPixPayment((current) =>
          current && current.orderId === orderId
            ? { ...current, status: "confirmed" }
            : current
        );
      } else if (
        ["expired", "failed", "cancelled", "refunded"].includes(
          status.paymentStatus
        )
      ) {
        setPixPayment((current) =>
          current && current.orderId === orderId
            ? {
                ...current,
                status:
                  status.paymentStatus === "expired"
                    ? "expired"
                    : "error",
                errorMessage:
                  status.paymentStatus === "expired"
                    ? undefined
                    : "O pagamento não foi concluído. Gere um novo Pix ou fale com a loja.",
              }
            : current
        );
      }
    };

    void check();
    const timer = window.setInterval(() => void check(), 4000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [pixPayment?.mode, pixPayment?.status, pixPayment?.orderId]);

  const subtotal = items.reduce(
    (sum, item) =>
      sum +
      (getProductBasePrice(item.product) +
        (item.flavor?.price || 0) +
        item.addOns.reduce((s, addOn) => s + addOn.price, 0)) *
        item.quantity,
    0
  );

  const deliveryFee =
    method === "delivery" ? getDeliveryFee(fields.district) : 0;

  const [couponCode, setCouponCode] = useState("");
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponMessage, setCouponMessage] = useState("");
  const [scheduledFor, setScheduledFor] = useState("");
  const scheduleOptions = (() => {
    if (!storeSettings?.schedulingEnabled) return [] as { value: string; label: string }[];
    const keys = ["dom","seg","ter","qua","qui","sex","sab"];
    const out: { value: string; label: string }[] = [];
    for (let d = 0; d < 7 && out.length < 24; d++) {
      const day = new Date(); day.setDate(day.getDate() + d);
      const key = keys[day.getDay()];
      if (storeSettings.schedulingSlots?.[key] === false) continue;
      const hours = storeSettings.openingHours?.[key];
      if (hours?.closed) continue;
      const [oh] = (hours?.open ?? "10:00").split(":").map(Number);
      const [ch] = (hours?.close ?? "19:00").split(":").map(Number);
      for (let h = oh; h <= ch && out.length < 24; h++) {
        const when = new Date(day); when.setHours(h, 0, 0, 0);
        if (when.getTime() <= Date.now() + 30 * 60000) continue;
        out.push({ value: when.toISOString(), label: when.toLocaleString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) });
      }
    }
    return out;
  })();

  const applyCoupon = async () => {
    setCouponMessage("");
    setCouponDiscount(0);
    if (!couponCode.trim()) return;
    const { data, error } = await supabase.rpc("validate_coupon", {
      p_store_slug: storeSlug,
      p_code: couponCode.trim(),
      p_subtotal: subtotal,
      p_whatsapp: fields.whatsapp || null,
    });
    if (error) {
      setCouponMessage("Cupom inválido ou não vale para este pedido.");
      return;
    }
    setCouponDiscount(Number((data as { discount?: number })?.discount || 0));
    setCouponMessage("Cupom aplicado! 🎉");
  };

  const total = Math.max(subtotal - couponDiscount, 0) + deliveryFee;

  const updateField = (name: string, value: string) =>
    setFields((current) => ({
      ...current,
      [name]: value,
    }));

  const openWhatsAppAfterPix = async () => {
    if (!pixPayment) return;

    if (!receiptFile) {
      alert("Anexe o comprovante do Pix antes de confirmar o pedido.");
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];

    if (!allowedTypes.includes(receiptFile.type)) {
      alert("Envie o comprovante em JPG, PNG, WEBP ou PDF.");
      return;
    }

    if (receiptFile.size > 10 * 1024 * 1024) {
      alert("O comprovante deve ter no máximo 10 MB.");
      return;
    }

    const whatsappWindow = whatsappNumber
      ? window.open("about:blank", "_blank")
      : null;

    if (whatsappNumber && !whatsappWindow) {
      alert("Permita a abertura de nova janela para continuar pelo WhatsApp.");
      return;
    }

    setReceiptUploading(true);

    try {
      if (!storeSettings?.storeId) {
        whatsappWindow?.close();
        alert("Não consegui identificar a loja. Recarregue a página e tente de novo.");
        return;
      }
      const originalExtension = receiptFile.name.split(".").pop() || "jpg";
      const safeExtension = originalExtension.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const filePath = `${storeSettings.storeId}/receipts/${pixPayment.orderId}/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}.${safeExtension}`;

      const { error: uploadError } = await supabase.storage
        .from("order-receipts")
        .upload(filePath, receiptFile, {
          cacheControl: "3600",
          upsert: false,
          contentType: receiptFile.type,
        });

      if (uploadError) {
        console.error("ERRO AO ENVIAR COMPROVANTE:", uploadError);
        whatsappWindow?.close();
        alert(
          "Não foi possível enviar o comprovante. Tente novamente. Se o problema continuar, avise a loja."
        );
        return;
      }

      // Anexa ao pedido no servidor: o comprovante fica privado e a loja
      // abre pelo painel com link assinado (nada de link público no WhatsApp).
      const { error: attachError } = await supabase.rpc("attach_order_receipt", {
        p_order_id: pixPayment.orderId,
        p_path: filePath,
      });

      if (attachError) {
        console.error("ERRO AO ANEXAR COMPROVANTE:", attachError);
        whatsappWindow?.close();
        alert(
          "O comprovante foi enviado, mas não foi possível anexar ao pedido. Tente confirmar novamente ou avise a loja."
        );
        return;
      }

const emoji = (code: number) => String.fromCodePoint(code);

const message = `Olá! ${emoji(0x1F49A)} Fiz o pagamento via Pix do meu pedido na ${storeName}.

${emoji(0x1F4CB)} PEDIDO #${pixPayment.orderId}
${emoji(0x1F4B0)} VALOR: ${money(pixPayment.total)}

${emoji(0x1F464)} Nome: ${fields.name}
${emoji(0x1F4E6)} Forma de recebimento: ${
  method === "delivery" ? "Entrega" : "Retirada"
}

${emoji(0x1F9FE)} Comprovante do Pix enviado e anexado ao pedido no painel da loja.

Gostaria de confirmar o pagamento e o pedido. Obrigado! ${emoji(0x1F49A)}`;


if (whatsappWindow && whatsappNumber) {
        whatsappWindow.location.href = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
          message
        )}`;
      } else {
        alert("Comprovante enviado! Seu pedido já está com a loja.");
      }

      clearPendingOrder(storeSlug);
    } catch (error) {
      whatsappWindow?.close();
      console.error("ERRO INESPERADO AO ENVIAR COMPROVANTE:", error);
      alert("Ocorreu um erro ao enviar o comprovante. Tente novamente.");
    } finally {
      setReceiptUploading(false);
    }
  };

  const copyPix = async () => {
    if (!pixPayment) return;

    let copied = false;

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(pixPayment.payload);
        copied = true;
      }
    } catch {
      // Usa a alternativa abaixo em navegadores que bloqueiam a Clipboard API.
    }

    if (!copied) {
      const temporaryInput = document.createElement("textarea");
      temporaryInput.value = pixPayment.payload;
      temporaryInput.setAttribute("readonly", "");
      temporaryInput.style.position = "fixed";
      temporaryInput.style.opacity = "0";
      temporaryInput.style.pointerEvents = "none";
      document.body.appendChild(temporaryInput);
      temporaryInput.select();
      temporaryInput.setSelectionRange(0, temporaryInput.value.length);
      copied = document.execCommand("copy");
      temporaryInput.remove();
    }

    if (copied) {
      setPixCopied(true);
      window.setTimeout(() => setPixCopied(false), 2200);
    } else {
      alert("Não foi possível copiar automaticamente neste navegador. Toque e segure o código Pix para copiá-lo.");
    }
  };

  const cancelPendingPix = () => {
    clearPendingOrder(storeSlug);
    setPixPayment(null);
    setReceiptFile(null);
    setPixCopied(false);
  };

  // Gera um novo Pix dinâmico no mesmo pedido (erro ou expiração).
  const regenerateDynamicPix = async () => {
    if (!pixPayment || pixPayment.mode !== "dynamic") return;

    const payerEmail = (
      pixPayment.payerEmail ||
      fields.email ||
      ""
    ).trim();

    if (!isValidEmail(payerEmail)) {
      setPixPayment((current) =>
        current
          ? {
              ...current,
              status: "error",
              errorMessage:
                "Informe um e-mail válido no fechamento para gerar o Pix.",
            }
          : current
      );
      return;
    }

    const { orderId, total: orderTotal } = pixPayment;

    setPixCopied(false);
    setPixPayment((current) =>
      current
        ? { ...current, status: "loading", errorMessage: undefined }
        : current
    );

    try {
      const dynamicPix = await requestDynamicPix(
        orderId,
        orderTotal,
        payerEmail,
        storeSettings?.storeId
      );

      savePendingOrder(storeSlug, orderId, {
        dynamic: true,
        total: orderTotal,
        payerEmail,
        expiresAt: dynamicPix.expiresAt,
        payload: dynamicPix.payload,
        qrCodeBase64: dynamicPix.qrCodeBase64,
      });

      setPixPayment({
        orderId,
        total: orderTotal,
        payload: dynamicPix.payload,
        mode: "dynamic",
        qrCodeBase64: dynamicPix.qrCodeBase64,
        expiresAt: dynamicPix.expiresAt,
        payerEmail,
        status: "waiting",
      });
    } catch (dynamicError) {
      console.error("ERRO AO REGERAR PIX DINÂMICO:", dynamicError);

      setPixPayment((current) =>
        current
          ? {
              ...current,
              status: "error",
              errorMessage:
                "Não conseguimos gerar o Pix automático agora. Toque em \"Não consegui pagar\" para usar o Pix manual no mesmo pedido, ou tente gerar de novo.",
            }
          : current
      );
    }
  };

  // Reserva: volta ao Pix manual com comprovante, no mesmo pedido.
  const useManualPixReserve = () => {
    if (!pixPayment) return;

    savePendingOrder(storeSlug, pixPayment.orderId);
    setPixCopied(false);
    setPixPayment({
      orderId: pixPayment.orderId,
      total: pixPayment.total,
      payload: createPixPayload(pixPayment.total, pixPayment.orderId, storeSettings?.pixKey, storeSlug),
    });
  };

  const openWhatsAppAfterDynamicPix = () => {
    if (!pixPayment || !whatsappNumber) return;

    const message = `Olá! Fiz o pagamento via Pix do meu pedido na ${storeName}.\n\nPEDIDO #${pixPayment.orderId}\nVALOR: ${money(pixPayment.total)}\nNome: ${fields.name}\nForma de recebimento: ${
      method === "delivery" ? "Entrega" : "Retirada"
    }\n\nPagamento confirmado na tela. Aguardo a confirmação do pedido. Obrigado!`;

    window.open(
      `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  // Cria o pedido pela função segura no servidor: total recalculado lá,
  // cupom validado lá, cliente gravado por loja+WhatsApp.
  const insertOrderRecord = async (): Promise<{ id: number; total: number } | null> => {
    const addressText =
      method === "delivery"
        ? `${fields.address}, ${fields.number}${
            fields.complement ? ` — ${fields.complement}` : ""
          }, ${fields.district}${
            fields.reference
              ? ` — Referência: ${fields.reference}`
              : ""
          }`
        : "Retirada";

    const { data, error } = await supabase.rpc("create_order_secure", {
      p_store_slug: storeSlug,
      p_items: items.map((item) => ({
        product_id: item.product.id,
        quantity: item.quantity,
        options: [
          ...(item.flavor?.name ? [{ name: item.flavor.name }] : []),
          ...item.addOns.map((a) => ({ name: a.name })),
        ],
      })),
      p_customer_name: fields.name.trim(),
      p_customer_whatsapp: fields.whatsapp.trim(),
      p_coupon_code: couponCode.trim() || null,
      p_order_type: method,
      p_payment_method: paymentMethodLabels[paymentMethod],
      p_address: addressText,
      p_delivery_area: method === "delivery" ? fields.district : null,
      p_client_total: total,
      p_scheduled_for: scheduledFor || null,
    });

    if (error || !data) {
      console.error("ERRO AO CRIAR PEDIDO:", error);
      alert(
        error?.message?.includes("cupom")
          ? "Esse cupom não vale para este pedido. Confira e tente de novo."
          : error?.message?.includes("agendamento") || error?.message?.includes("horario_")
          ? "Esse horário não está liberado pela loja. Escolha outro ou peça para o quanto antes."
          : error?.message?.includes("whatsapp")
          ? "Confira seu WhatsApp com DDD e tente de novo."
          : "Não foi possível registrar o pedido. Tente novamente."
      );
      return null;
    }

    const result = data as { order_id: number; total: number };
    return { id: Number(result.order_id), total: Number(result.total) };
  };

  const finishOrder = async () => {
    if (!items.length) return;

    if (!fields.name.trim()) {
      document.getElementById("customer-name")?.focus();
      return;
    }

    if (fields.whatsapp.replace(/\D/g, "").length < 10) {
      document.getElementById("customer-whatsapp")?.focus();
      alert("Informe seu WhatsApp com DDD para a loja te chamar.");
      return;
    }

    if (
      paymentMethod === "pix" &&
      !pixDinamicoAtivo &&
      storeSlug !== LOJA_PADRAO_SLUG &&
      !storeSettings?.pixKey?.trim()
    ) {
      alert(
        "Esta loja ainda não cadastrou a chave Pix para pagamento manual. Escolha outra forma de pagamento ou fale com a loja."
      );
      return;
    }

    if (
      paymentMethod === "pix" &&
      pixDinamicoAtivo &&
      !isValidEmail(fields.email)
    ) {
      document.getElementById("customer-email")?.focus();
      return;
    }

    if (
      method === "delivery" &&
      (!fields.address.trim() ||
        !fields.number.trim() ||
        !fields.district.trim())
    ) {
      document.getElementById("customer-address")?.focus();
      return;
    }

    if (method === "delivery" && deliveryFee <= 0) {
      alert("Selecione uma localidade de entrega válida.");
      return;
    }

    const currentStoreStatus = await fetchStoreSettingsOrNull(storeSlug);

    if (!currentStoreStatus?.isOpen) {
      alert(
        "A loja está fechada no momento. Tente novamente mais tarde."
      );
      return;
    }

    const selectedDeliveryArea =
      method === "delivery"
        ? deliveryAreas.find(
            (item) =>
              item.name.toLocaleLowerCase("pt-BR") ===
              fields.district.trim().toLocaleLowerCase("pt-BR")
          )
        : null;

    const order = await insertOrderRecord();
    if (!order) return;

    if (paymentMethod === "pix") {
      if (pixDinamicoAtivo) {
        const orderId = Number(order.id);
        const payerEmail = fields.email.trim();

        savePendingOrder(storeSlug, orderId, {
          dynamic: true,
          total,
          payerEmail,
          expiresAt: null,
        });

        setPixPayment({
          orderId,
          total,
          payload: "",
          mode: "dynamic",
          status: "loading",
          payerEmail,
        });

        try {
          const dynamicPix = await requestDynamicPix(
            orderId,
            total,
            payerEmail,
            currentStoreStatus?.storeId ?? storeSettings?.storeId
          );

          savePendingOrder(storeSlug, orderId, {
            dynamic: true,
            total,
            payerEmail,
            expiresAt: dynamicPix.expiresAt,
            payload: dynamicPix.payload,
            qrCodeBase64: dynamicPix.qrCodeBase64,
          });

          setPixPayment({
            orderId,
            total,
            payload: dynamicPix.payload,
            mode: "dynamic",
            qrCodeBase64: dynamicPix.qrCodeBase64,
            expiresAt: dynamicPix.expiresAt,
            payerEmail,
            status: "waiting",
          });
        } catch (dynamicError) {
          console.error(
            "ERRO AO GERAR PIX DINÂMICO:",
            dynamicError
          );

          setPixPayment({
            orderId,
            total,
            payload: "",
            mode: "dynamic",
            payerEmail,
            status: "error",
            errorMessage:
              "Não conseguimos gerar o Pix automático agora. Use a opção \"Não consegui pagar\" para pagar com o Pix manual no mesmo pedido.",
          });
        }

        return;
      }

      savePendingOrder(storeSlug, Number(order.id));

      const payload = createPixPayload(total, Number(order.id), storeSettings?.pixKey, storeSlug);

      setPixPayment({
        orderId: Number(order.id),
        total,
        payload,
      });

      return;
    }

    const lines = items.map((item) => {
      const details = [
        item.flavor?.name && `Sabor ${item.flavor.name}`,
        item.addOns.length &&
          `Adicionais: ${item.addOns
            .map((a) => a.name)
            .join(", ")}`,
        item.product.promo_active &&
        item.product.promo_price !== null
          ? `🔥 Promoção — de ${money(
              item.product.price
            )} por ${money(item.product.promo_price)}`
          : "",
      ]
        .filter(Boolean)
        .join(" — ");

      const unit =
        getProductBasePrice(item.product) +
        (item.flavor?.price || 0) +
        item.addOns.reduce((s, addOn) => s + addOn.price, 0);

      return `${item.quantity}x ${item.product.name}${
        details ? ` — ${details}` : ""
      } — ${money(unit * item.quantity)}`;
    });

    const address =
      method === "delivery"
        ? `\nEndereço: ${fields.address}, ${fields.number}${
            fields.complement ? ` — ${fields.complement}` : ""
          }\nBairro: ${fields.district}${
            fields.reference
              ? `\nReferência: ${fields.reference}`
              : ""
          }`
        : "";

    const deliveryLine =
      method === "delivery"
        ? `\nEntrega: ${money(deliveryFee)}`
        : `\nEntrega: ${money(0)}`;

    const message = `Olá! Gostaria de fazer um pedido na ${storeName}.

PEDIDO #${order.id}

MEU PEDIDO:
${lines.join("\n")}

Subtotal: ${money(subtotal)}
Forma de recebimento: ${
      method === "delivery" ? "Entrega" : "Retirada"
    }${deliveryLine}
Total: ${money(total)}
Forma de pagamento: ${paymentMethodLabels[paymentMethod]}
Nome: ${fields.name}${address}

Aguardo a confirmação da disponibilidade${
      method === "delivery"
        ? ` e da entrega para ${selectedDeliveryArea?.name}`
        : ""
    }.`;

    window.open(
      `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
        message
      )}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  // --- Cartão na tela (Fase 4.4) ---
  const cardCheckoutActive =
    pixDinamicoAtivo &&
    (paymentMethod === "credit_card" || paymentMethod === "debit_card");

  // Busca a public key da loja só quando o cartão está selecionado.
  useEffect(() => {
    if (!cardCheckoutActive || cardPublicKey) return;
    let cancelled = false;
    setCardConfigError("");
    fetchCardPublicKey(storeSettings?.storeId)
      .then((key) => {
        if (!cancelled) setCardPublicKey(key);
      })
      .catch((err) => {
        if (!cancelled) {
          setCardConfigError(
            err instanceof Error && err.message
              ? err.message
              : "Pagamento com cartão indisponível agora. Você pode pagar com Pix."
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [cardCheckoutActive, cardPublicKey, storeSettings?.storeId]);

  // Monta o CardForm (campos seguros do Mercado Pago). Remonta se o total
  // mudar, para o valor cobrado acompanhar o pedido.
  useEffect(() => {
    if (!cardCheckoutActive || !cardPublicKey) return;
    let cancelled = false;
    let form: MercadoPagoCardForm | null = null;

    loadMercadoPagoSdk()
      .then(() => {
        if (cancelled || !window.MercadoPago) return;
        const mp = new window.MercadoPago(cardPublicKey, {
          locale: "pt-BR",
        });
        form = mp.cardForm({
          amount: total.toFixed(2),
          iframe: true,
          form: {
            id: "form-checkout",
            cardNumber: {
              id: "form-checkout__cardNumber",
              placeholder: "Número do cartão",
            },
            expirationDate: {
              id: "form-checkout__expirationDate",
              placeholder: "MM/AA",
            },
            securityCode: {
              id: "form-checkout__securityCode",
              placeholder: "CVV",
            },
            cardholderName: {
              id: "form-checkout__cardholderName",
              placeholder: "Nome impresso no cartão",
            },
            issuer: { id: "form-checkout__issuer" },
            installments: { id: "form-checkout__installments" },
            identificationType: {
              id: "form-checkout__identificationType",
            },
            identificationNumber: {
              id: "form-checkout__identificationNumber",
              placeholder: "CPF do titular",
            },
            // Nó oculto exigido pelo CardForm; e-mail interno, sem
            // campo visível para a cliente.
            cardholderEmail: {
              id: "form-checkout__cardholderEmail",
            },
          },
          callbacks: {
            onFormMounted: (error: unknown) => {
              if (error && !cancelled) {
                setCardConfigError(
                  "Não conseguimos abrir o formulário seguro do cartão. Você pode pagar com Pix."
                );
              }
            },
            onSubmit: (event: Event) => cardSubmitRef.current(event),
          },
        });
        cardFormRef.current = form;
      })
      .catch((err) => {
        if (!cancelled) {
          setCardConfigError(
            err instanceof Error && err.message
              ? err.message
              : "Pagamento com cartão indisponível agora. Você pode pagar com Pix."
          );
        }
      });

    return () => {
      cancelled = true;
      form?.unmount?.();
      if (cardFormRef.current === form) cardFormRef.current = null;
    };
  }, [cardCheckoutActive, cardPublicKey, total]);

  const validateCheckoutBasics = (): boolean => {
    if (!items.length) return false;
    if (!fields.name.trim()) {
      document.getElementById("customer-name")?.focus();
      return false;
    }
    if (fields.whatsapp.replace(/\D/g, "").length < 10) {
      document.getElementById("customer-whatsapp")?.focus();
      alert("Informe seu WhatsApp com DDD para a loja te chamar.");
      return false;
    }
    if (
      method === "delivery" &&
      (!fields.address.trim() ||
        !fields.number.trim() ||
        !fields.district.trim())
    ) {
      document.getElementById("customer-address")?.focus();
      return false;
    }
    if (method === "delivery" && deliveryFee <= 0) {
      alert("Selecione uma localidade de entrega válida.");
      return false;
    }
    return true;
  };

  // Submit do CardForm: o cartão já foi tokenizado pelo Mercado Pago.
  // Cria o pedido (ou reusa o da tentativa recusada), cobra e mostra o
  // resultado. Token é de uso único: nova tentativa gera token novo.
  const handleCardSubmit = async (event: Event) => {
    event.preventDefault();
    if (cardPaying || !cardFormRef.current) return;
    if (!validateCheckoutBasics()) return;

    const currentStoreStatus = await fetchStoreSettingsOrNull(storeSlug);
    if (!currentStoreStatus?.isOpen) {
      alert("A loja está fechada no momento. Tente novamente mais tarde.");
      return;
    }

    setCardPaying(true);
    setCardResult(null);

    try {
      let orderId = cardOrderRef.current?.id;
      if (!orderId || cardOrderRef.current?.total !== total) {
        const order = await insertOrderRecord();
        if (!order) return;
        orderId = order.id;
        cardOrderRef.current = { id: orderId, total };
      }

      const data = cardFormRef.current.getCardFormData();
      if (!data.token || !data.paymentMethodId) {
        setCardResult({
          orderId,
          total,
          status: "rejected",
          message:
            "Confira os dados do cartão e tente de novo, ou pague com Pix.",
        });
        return;
      }

      const result = await requestCardPayment(
        orderId,
        paymentMethod === "debit_card" ? "debit_card" : "credit_card",
        data,
        storeSettings?.storeId
      );

      if (result.status === "approved") {
        cardOrderRef.current = null;
        setCardResult({
          orderId,
          total,
          status: "approved",
          message: `Recebemos seu pagamento de ${money(total)} no cartão. Seu pedido #${orderId} já está com a loja.`,
        });
        return;
      }

      if (result.status === "pending") {
        // Confirmação pode levar alguns segundos: consulta antes de
        // deixar a cliente sem resposta.
        for (let attempt = 0; attempt < 8; attempt++) {
          await new Promise((resolve) => setTimeout(resolve, 4000));
          const status = await fetchPaymentStatus(orderId);
          if (status?.paymentStatus === "paid") {
            cardOrderRef.current = null;
            setCardResult({
              orderId,
              total,
              status: "approved",
              message: `Recebemos seu pagamento de ${money(total)} no cartão. Seu pedido #${orderId} já está com a loja.`,
            });
            return;
          }
        }
        setCardResult({
          orderId,
          total,
          status: "pending",
          message:
            "O banco ainda está confirmando o pagamento. Não pague de novo: a loja recebe a confirmação automaticamente e seu pedido já está guardado.",
        });
        return;
      }

      setCardResult({
        orderId,
        total,
        status: "rejected",
        message: cardRejectionMessage(result.statusDetail),
      });
    } catch (cardError) {
      console.error("ERRO AO PAGAR COM CARTÃO:", cardError);
      setCardResult({
        orderId: cardOrderRef.current?.id ?? 0,
        total,
        status: "error",
        message:
          "Não conseguimos processar o cartão agora. Tente de novo ou pague com Pix.",
      });
    } finally {
      setCardPaying(false);
    }
  };

  cardSubmitRef.current = (event: Event) => {
    void handleCardSubmit(event);
  };

  // Saída da recusa: Pix dinâmico no mesmo pedido já criado.
  const payCardOrderWithPix = async () => {
    const orderId = cardResult?.orderId || cardOrderRef.current?.id;
    if (!orderId) return;
    // Mesmo e-mail interno do cartão: sem pedir e-mail à cliente.
    const payerEmail =
      fields.email.trim() || `pedido-${orderId}@maximomenu.com.br`;
    setCardResult(null);
    setPaymentMethod("pix");
    savePendingOrder(storeSlug, orderId, {
      dynamic: true,
      total,
      payerEmail,
      expiresAt: null,
    });
    setPixPayment({
      orderId,
      total,
      payload: "",
      mode: "dynamic",
      status: "loading",
      payerEmail,
    });
    try {
      const dynamicPix = await requestDynamicPix(orderId, total, payerEmail, storeSettings?.storeId);
      savePendingOrder(storeSlug, orderId, {
        dynamic: true,
        total,
        payerEmail,
        expiresAt: dynamicPix.expiresAt,
        payload: dynamicPix.payload,
        qrCodeBase64: dynamicPix.qrCodeBase64,
      });
      setPixPayment({
        orderId,
        total,
        payload: dynamicPix.payload,
        mode: "dynamic",
        qrCodeBase64: dynamicPix.qrCodeBase64,
        expiresAt: dynamicPix.expiresAt,
        payerEmail,
        status: "waiting",
      });
    } catch {
      setPixPayment({
        orderId,
        total,
        payload: "",
        mode: "dynamic",
        payerEmail,
        status: "error",
        errorMessage:
          "Não conseguimos gerar o Pix automático agora. Use a opção \"Não consegui pagar\" para pagar com o Pix manual no mesmo pedido.",
      });
    }
  };

  const openWhatsAppAfterCard = () => {
    if (!cardResult || !whatsappNumber) return;
    const message = `Olá! Fiz o pagamento via cartão do meu pedido na ${storeName}.\n\nPEDIDO #${cardResult.orderId}\nVALOR: ${money(cardResult.total)}\nNome: ${fields.name}\nForma de recebimento: ${
      method === "delivery" ? "Entrega" : "Retirada"
    }\n\nPagamento confirmado na tela. Aguardo a confirmação do pedido. Obrigado!`;
    window.open(
      `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  if (cardResult) {
    const approved = cardResult.status === "approved";
    const pending = cardResult.status === "pending";
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--loja-ink)]/50 p-4 backdrop-blur-[3px]">
        <div className="max-h-[88dvh] w-full max-w-sm overflow-y-auto rounded-[20px] bg-[var(--loja-bg)] shadow-2xl sm:max-h-[90dvh] sm:max-w-lg sm:rounded-[30px]">
          <div className="flex items-center justify-between border-b border-[var(--loja-line)] px-4 py-3 sm:px-7 sm:py-5">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[var(--loja-secondary)]">
                Pagamento via cartão
              </p>
              <h2 className="font-display text-2xl font-semibold text-[var(--loja-ink)] sm:text-3xl">
                Pedido #{cardResult.orderId}
              </h2>
            </div>
            <button
              onClick={onClose}
              className="grid h-10 w-10 place-items-center rounded-full border border-[var(--loja-line)] bg-white"
              aria-label="Fechar"
            >
              <Icon name="close" />
            </button>
          </div>

          <div className="space-y-2 p-2 sm:space-y-4 sm:p-5">
            <div className="rounded-lg border border-[color-mix(in_srgb,var(--loja-secondary)_30%,white)] bg-[color-mix(in_srgb,var(--loja-secondary)_8%,white)] px-2.5 py-1.5 text-center sm:rounded-2xl sm:p-3">
              <span className="text-[11px] font-extrabold uppercase tracking-[.1em] text-[color-mix(in_srgb,var(--loja-secondary)_88%,black)]">
                Valor exato do pedido
              </span>
              <strong className="mt-0.5 block text-xl text-[var(--loja-secondary)] sm:text-2xl">
                {money(cardResult.total)}
              </strong>
            </div>

            {approved ? (
              <div className="rounded-lg border border-[color-mix(in_srgb,var(--loja-secondary)_30%,white)] bg-[color-mix(in_srgb,var(--loja-secondary)_8%,white)] p-6 text-center sm:rounded-2xl">
                <ConfeteSucesso />
                <p className="pop text-4xl">✅</p>
                <h3 className="mt-2 font-display text-2xl font-semibold text-[var(--loja-ink)]">
                  Pagamento confirmado!
                </h3>
                <p className="mt-1 text-sm text-[var(--loja-muted)]">
                  {cardResult.message}
                </p>
                {whatsappNumber && (
                <button
                  type="button"
                  onClick={openWhatsAppAfterCard}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-2.5 text-[13px] font-extrabold text-white shadow-sm transition hover:bg-[#20BD5A]"
                >
                  <Icon name="whatsapp" />
                  Avisar a loja no WhatsApp
                </button>
                )}
              </div>
            ) : (
              <div
                className={`rounded-lg border-2 p-4 text-center sm:rounded-2xl ${
                  pending
                    ? "border-[#E9C46A] bg-[#FFF8E6]"
                    : "border-[#E53935] bg-[#FFF0E8]"
                }`}
              >
                <h3
                  className={`text-sm font-extrabold ${
                    pending ? "text-[#8A6D00]" : "text-[#C62828]"
                  }`}
                >
                  {pending
                    ? "Confirmando com o banco…"
                    : "Pagamento não aprovado"}
                </h3>
                <p className="mt-1 text-xs leading-snug text-[var(--loja-muted)]">
                  {cardResult.message}
                </p>
                {!pending && (
                  <>
                    <button
                      type="button"
                      onClick={() => setCardResult(null)}
                      className="mt-3 flex w-full items-center justify-center rounded-full bg-[var(--loja-secondary)] px-4 py-2.5 text-[13px] font-extrabold text-white transition hover:bg-[color-mix(in_srgb,var(--loja-secondary)_88%,black)]"
                    >
                      Tentar outro cartão
                    </button>
                    <button
                      type="button"
                      onClick={() => void payCardOrderWithPix()}
                      className="mt-2 flex w-full items-center justify-center rounded-full bg-[#1EAD72] px-4 py-2.5 text-[13px] font-extrabold text-white transition hover:bg-[#189762]"
                    >
                      🟢 Pagar com Pix
                    </button>
                  </>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-full border border-[var(--loja-line)] bg-white px-3 py-3 text-xs font-bold text-[var(--loja-muted)] sm:text-sm"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (pixPayment?.mode === "dynamic") {
    const dynamicQrUrl =
      pixPayment.qrCodeBase64 ||
      (pixPayment.payload
        ? `https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=12&data=${encodeURIComponent(
            pixPayment.payload
          )}`
        : null);

    const remainingMs = pixPayment.expiresAt
      ? Date.parse(pixPayment.expiresAt) - nowMs
      : null;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--loja-ink)]/50 p-4 backdrop-blur-[3px]">
        <div className="max-h-[88dvh] w-full max-w-sm overflow-y-auto rounded-[20px] bg-[var(--loja-bg)] shadow-2xl sm:max-h-[90dvh] sm:max-w-lg sm:rounded-[30px]">
          <div className="flex items-center justify-between border-b border-[var(--loja-line)] px-4 py-3 sm:px-7 sm:py-5">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[var(--loja-secondary)]">
                Pagamento via Pix
              </p>
              <h2 className="font-display text-2xl font-semibold text-[var(--loja-ink)] sm:text-3xl">
                Pedido #{pixPayment.orderId}
              </h2>
            </div>

            <button
              onClick={onClose}
              className="grid h-10 w-10 place-items-center rounded-full border border-[var(--loja-line)] bg-white"
              aria-label="Fechar"
            >
              <Icon name="close" />
            </button>
          </div>

          <div className="space-y-2 p-2 sm:space-y-4 sm:p-5">
            <div className="rounded-lg border border-[color-mix(in_srgb,var(--loja-secondary)_30%,white)] bg-[color-mix(in_srgb,var(--loja-secondary)_8%,white)] px-2.5 py-1.5 text-center sm:rounded-2xl sm:p-3">
              <span className="text-[11px] font-extrabold uppercase tracking-[.1em] text-[color-mix(in_srgb,var(--loja-secondary)_88%,black)]">
                Valor exato do pedido
              </span>

              <strong className="mt-0.5 block text-xl text-[var(--loja-secondary)] sm:text-2xl">
                {money(pixPayment.total)}
              </strong>
            </div>

            {pixPayment.status === "loading" && (
              <div className="rounded-lg border border-[var(--loja-line)] bg-white p-6 text-center sm:rounded-2xl">
                <p className="text-sm font-extrabold text-[var(--loja-ink)]">
                  Gerando seu Pix…
                </p>
                <p className="mt-1 text-xs text-[var(--loja-muted)]">
                  Só um instante, não feche esta tela.
                </p>
              </div>
            )}

            {pixPayment.status === "waiting" && (
              <div className="rounded-lg border border-[var(--loja-line)] bg-white p-2 sm:rounded-2xl sm:p-3">
                <h3 className="text-[13px] font-extrabold text-[var(--loja-ink)] sm:text-sm">
                  Pague com Pix
                </h3>

                <div className="mt-2 text-center">
                  <p className="text-[11px] leading-snug text-[var(--loja-muted)] sm:text-xs">
                    Escaneie o QR Code pelo aplicativo do seu banco ou
                    copie o Pix abaixo. Assim que o pagamento cair, esta
                    tela confirma sozinha — sem comprovante.
                  </p>

                  {remainingMs !== null && (
                    <p className="mt-2 text-xs font-extrabold text-[var(--loja-primary)]">
                      Este Pix expira em {formatCountdown(remainingMs)}
                    </p>
                  )}

                  {dynamicQrUrl && (
                    <div className="mx-auto mt-2 flex w-fit max-w-full rounded-lg border border-[var(--loja-line)] bg-white p-1 shadow-sm sm:mt-3 sm:rounded-2xl sm:p-2">
                      <img
                        src={dynamicQrUrl}
                        alt="QR Code Pix"
                        width={190}
                        height={190}
                        className="block aspect-square h-auto w-[min(43vw,170px)] max-w-full object-contain"
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={copyPix}
                    className="mx-auto mt-2 flex w-full items-center justify-center rounded-full bg-[var(--loja-secondary)] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[color-mix(in_srgb,var(--loja-secondary)_88%,black)] sm:mt-3 sm:py-3 sm:text-sm"
                  >
                    {pixCopied
                      ? "✅ Pix copia e cola copiado!"
                      : "📋 Copiar Pix copia e cola"}
                  </button>
                  {pixCopied && (
                    <p
                      role="status"
                      className="mt-1.5 text-center text-[11px] font-bold text-[color-mix(in_srgb,var(--loja-secondary)_88%,black)]"
                    >
                      Pix copiado para a área de transferência.
                    </p>
                  )}

                  <p
                    role="status"
                    className="mt-3 text-center text-xs font-bold text-[color-mix(in_srgb,var(--loja-secondary)_88%,black)]"
                  >
                    Aguardando pagamento…
                  </p>
                </div>
              </div>
            )}

            {pixPayment.status === "confirmed" && (
              <div className="rounded-lg border border-[color-mix(in_srgb,var(--loja-secondary)_30%,white)] bg-[color-mix(in_srgb,var(--loja-secondary)_8%,white)] p-6 text-center sm:rounded-2xl">
                <ConfeteSucesso />
                <p className="pop text-4xl">✅</p>
                <h3 className="mt-2 font-display text-2xl font-semibold text-[var(--loja-ink)]">
                  Pagamento confirmado!
                </h3>
                <p className="mt-1 text-sm text-[var(--loja-muted)]">
                  Recebemos seu Pix de {money(pixPayment.total)}. Seu
                  pedido #{pixPayment.orderId} já está com a loja.
                </p>

                {whatsappNumber && (
                <button
                  type="button"
                  onClick={openWhatsAppAfterDynamicPix}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-2.5 text-[13px] font-extrabold text-white shadow-sm transition hover:bg-[#20BD5A]"
                >
                  <Icon name="whatsapp" />
                  Avisar a loja no WhatsApp
                </button>
                )}
              </div>
            )}

            {(pixPayment.status === "expired" ||
              pixPayment.status === "error") && (
              <div className="rounded-lg border-2 border-[#E53935] bg-[#FFF0E8] p-4 text-center sm:rounded-2xl">
                <h3 className="text-sm font-extrabold text-[#C62828]">
                  {pixPayment.status === "expired"
                    ? "Este Pix expirou"
                    : "Algo deu errado"}
                </h3>
                <p className="mt-1 text-xs leading-snug text-[#7F1D1D]">
                  {pixPayment.errorMessage ||
                    "O tempo para pagar acabou, mas seu pedido continua guardado. Gere um novo Pix para concluir."}
                </p>

                <button
                  type="button"
                  onClick={() => void regenerateDynamicPix()}
                  className="mt-3 flex w-full items-center justify-center rounded-full bg-[var(--loja-secondary)] px-4 py-2.5 text-[13px] font-extrabold text-white transition hover:bg-[color-mix(in_srgb,var(--loja-secondary)_88%,black)]"
                >
                  Gerar novo Pix
                </button>
              </div>
            )}

            {pixPayment.status !== "confirmed" &&
              pixPayment.status !== "loading" && (
                <button
                  type="button"
                  onClick={useManualPixReserve}
                  className="w-full rounded-full border border-[var(--loja-line)] bg-white px-3 py-3 text-xs font-bold text-[var(--loja-muted)] sm:text-sm"
                >
                  Não consegui pagar
                </button>
              )}

            <div
              className={`grid gap-2 ${
                pixPayment.status === "confirmed"
                  ? "grid-cols-1"
                  : "grid-cols-2"
              }`}
            >
              {pixPayment.status !== "confirmed" && (
                <button
                  type="button"
                  onClick={cancelPendingPix}
                className="w-full rounded-full border border-[var(--loja-line)] bg-white px-3 py-3 text-xs font-bold text-[var(--loja-muted)] sm:text-sm"
              >
                  Cancelar Pix e voltar
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-full border border-[var(--loja-line)] bg-white px-3 py-3 text-xs font-bold text-[var(--loja-muted)] sm:text-sm"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (pixPayment) {
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=12&data=${encodeURIComponent(
      pixPayment.payload
    )}`;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--loja-ink)]/50 p-4 backdrop-blur-[3px]">
        <div className="max-h-[88dvh] w-full max-w-sm overflow-y-auto rounded-[20px] bg-[var(--loja-bg)] shadow-2xl sm:max-h-[90dvh] sm:max-w-lg sm:rounded-[30px]">
          <div className="flex items-center justify-between border-b border-[var(--loja-line)] px-4 py-3 sm:px-7 sm:py-5">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[var(--loja-secondary)]">
                Pagamento via Pix
              </p>
              <h2 className="font-display text-2xl font-semibold text-[var(--loja-ink)] sm:text-3xl">
                Pedido #{pixPayment.orderId}
              </h2>
            </div>

            <button
              onClick={onClose}
              className="grid h-10 w-10 place-items-center rounded-full border border-[var(--loja-line)] bg-white"
              aria-label="Fechar"
            >
              <Icon name="close" />
            </button>
          </div>

          <div className="space-y-2 p-2 sm:space-y-4 sm:p-5">
            <div className="rounded-lg border border-[color-mix(in_srgb,var(--loja-secondary)_30%,white)] bg-[color-mix(in_srgb,var(--loja-secondary)_8%,white)] px-2.5 py-1.5 text-center sm:rounded-2xl sm:p-3">
              <span className="text-[11px] font-extrabold uppercase tracking-[.1em] text-[color-mix(in_srgb,var(--loja-secondary)_88%,black)]">
                Valor exato do pedido
              </span>

              <strong className="mt-0.5 block text-xl text-[var(--loja-secondary)] sm:text-2xl">
                {money(pixPayment.total)}
              </strong>
            </div>

            <div className="rounded-lg border-2 border-[#E53935] bg-[#FFF0E8] p-1.5 text-sm text-[#7F1D1D] shadow-sm">
              <div className="flex items-center gap-2">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#E53935] text-white">📎</span>
                <div className="min-w-0 flex-1">
                  <strong className="block text-sm font-extrabold text-[#C62828]">
                    Envie o comprovante
                  </strong>
                  <p className="text-xs leading-snug">
                    Após pagar, selecione o print ou PDF para enviar o pedido pelo WhatsApp.
                  </p>
                </div>
              </div>

              <label className="mt-1.5 flex min-h-8 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-[#E53935] bg-white px-3 py-1.5 text-center text-[13px] font-extrabold text-[#C62828] transition hover:bg-[#FFE4D6]">
                <Icon name="plus" />
                {receiptFile ? "Trocar comprovante" : "Selecionar comprovante"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0] || null;
                    setReceiptFile(file);
                  }}
                />
              </label>

              {receiptFile && (
                <p className="mt-1.5 break-words rounded-lg bg-white p-1.5 text-xs font-semibold text-[var(--loja-muted)]">
                  Selecionado: {receiptFile.name}
                </p>
              )}
              <p className="mt-1.5 text-[11px] text-[#6E625C]">JPG, PNG, WEBP ou PDF · Máximo 10 MB</p>
            </div>

            <div className="rounded-lg border border-[var(--loja-line)] bg-white p-2 sm:rounded-2xl sm:p-3">
              <h3 className="text-[13px] font-extrabold text-[var(--loja-ink)] sm:text-sm">
                Pague com Pix
              </h3>

              <div className="mt-2 text-center">
                <p className="text-[11px] leading-snug text-[var(--loja-muted)] sm:text-xs">
                  Escaneie o QR Code pelo aplicativo do seu banco ou copie o Pix abaixo.
                  O valor é {money(pixPayment.total)}.
                </p>

                <div className="mx-auto mt-2 flex w-fit max-w-full rounded-lg border border-[var(--loja-line)] bg-white p-1 shadow-sm sm:mt-3 sm:rounded-2xl sm:p-2">
                  <img
                    src={qrUrl}
                    alt="QR Code Pix"
                    width={190}
                    height={190}
                    className="block aspect-square h-auto w-[min(43vw,170px)] max-w-full object-contain"
                  />
                </div>

                <button
                  type="button"
                  onClick={copyPix}
                  className="mx-auto mt-2 flex w-full items-center justify-center rounded-full bg-[var(--loja-secondary)] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[color-mix(in_srgb,var(--loja-secondary)_88%,black)] sm:mt-3 sm:py-3 sm:text-sm"
                >
                  {pixCopied ? "✅ Pix copia e cola copiado!" : "📋 Copiar Pix copia e cola"}
                </button>
                {pixCopied && (
                  <p role="status" className="mt-1.5 text-center text-[11px] font-bold text-[color-mix(in_srgb,var(--loja-secondary)_88%,black)]">
                    Pix copiado para a área de transferência.
                  </p>
                )}
              </div>
            </div>



            <button
              type="button"
              onClick={openWhatsAppAfterPix}
              disabled={receiptUploading}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-2.5 text-[13px] font-extrabold text-white shadow-sm transition hover:bg-[#20BD5A] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Icon name="whatsapp" />
              {receiptUploading
                ? "Enviando comprovante..."
                : whatsappNumber
                  ? "Confirmar e enviar pelo WhatsApp"
                  : "Confirmar e enviar comprovante"}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={cancelPendingPix}
                className="w-full rounded-full border border-[var(--loja-line)] bg-white px-3 py-3 text-xs font-bold text-[var(--loja-muted)] sm:text-sm"
              >
                Cancelar Pix e voltar
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-full border border-[var(--loja-line)] bg-white px-3 py-3 text-xs font-bold text-[var(--loja-muted)] sm:text-sm"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[var(--loja-ink)]/45 backdrop-blur-[2px]"
      onMouseDown={(event) =>
        event.target === event.currentTarget && onClose()
      }
    >
      <aside className="desliza flex h-full w-full max-w-[470px] flex-col bg-[var(--loja-bg)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--loja-line)] px-5 py-5 sm:px-7">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[var(--loja-primary)]">
              {storeName}
            </p>

            <h2 className="font-display text-3xl font-semibold text-[var(--loja-ink)]">
              Meu pedido
            </h2>
          </div>

          <button
            onClick={onClose}
            className="grid h-10 w-10 place-items-center rounded-full border border-[var(--loja-line)] bg-white transition hover:bg-[color-mix(in_srgb,var(--loja-primary)_8%,white)]"
            aria-label="Fechar pedido"
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7">
          {!items.length ? (
            <div className="grid min-h-64 place-items-center text-center">
              <div>
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[color-mix(in_srgb,var(--loja-primary)_14%,white)] text-[var(--loja-primary)]">
                  <Icon name="bag" size={28} />
                </div>

                <h3 className="mt-4 font-display text-2xl font-semibold">
                  Sua sacola está vazia
                </h3>

                <p className="mt-1 text-sm text-[var(--loja-muted)]">
                  Escolha uma doçura para começar.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {items.map((item) => {
                  const unit =
                    getProductBasePrice(item.product) +
                    (item.flavor?.price || 0) +
                    item.addOns.reduce(
                      (sum, addOn) => sum + addOn.price,
                      0
                    );

                  const isPromotion =
                    item.product.promo_active &&
                    item.product.promo_price !== null;

                  return (
                    <div
                      key={item.key}
                      className="flex gap-3 rounded-[20px] border border-[#EAE0D7] bg-white p-3 shadow-sm"
                    >
                      <img
                        src={item.product.image}
                        alt=""
                        className="h-24 w-20 rounded-[14px] object-cover"
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-bold text-[var(--loja-ink)]">
                            {item.product.name}
                          </h3>

                          <button
                            onClick={() => onRemove(item.key)}
                            className="text-[#AB9990] transition hover:text-[var(--loja-primary)]"
                            aria-label="Remover item"
                          >
                            <Icon name="trash" size={18} />
                          </button>
                        </div>

                        {isPromotion && (
                          <p className="mt-0.5 text-xs font-bold text-[var(--loja-primary)]">
                            🔥 Preço promocional
                          </p>
                        )}

                        {item.flavor && (
                          <p className="mt-0.5 text-xs text-[var(--loja-muted)]">
                            Sabor: {item.flavor.name}
                          </p>
                        )}

                        {!!item.addOns.length && (
                          <p className="truncate text-xs text-[var(--loja-muted)]">
                            +{" "}
                            {item.addOns
                              .map((item) => item.name)
                              .join(", ")}
                          </p>
                        )}

                        <div className="mt-2 flex items-center justify-between">
                          <div className="flex items-center rounded-full border border-[var(--loja-line)]">
                            <button
                              onClick={() =>
                                item.quantity === 1
                                  ? onRemove(item.key)
                                  : onQuantity(
                                      item.key,
                                      item.quantity - 1
                                    )
                              }
                              className="grid h-7 w-7 place-items-center text-[var(--loja-primary)]"
                            >
                              <Icon name="minus" size={13} />
                            </button>

                            <span className="w-5 text-center text-xs font-bold">
                              {item.quantity}
                            </span>

                            <button
                              onClick={() =>
                                onQuantity(
                                  item.key,
                                  item.quantity + 1
                                )
                              }
                              className="grid h-7 w-7 place-items-center text-[var(--loja-primary)]"
                            >
                              <Icon name="plus" size={13} />
                            </button>
                          </div>

                          <strong
                            className={`text-sm ${
                              isPromotion
                                ? "text-[var(--loja-primary)]"
                                : "text-[var(--loja-secondary)]"
                            }`}
                          >
                            {money(unit * item.quantity)}
                          </strong>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <section className="mt-7">
                <h3 className="font-display text-2xl font-semibold text-[var(--loja-ink)]">
                  Como você deseja receber?
                </h3>

                <div className="mt-3 grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setMethod("delivery")}
                    className={`rounded-2xl border p-4 text-left transition ${
                      method === "delivery"
                        ? "border-[var(--loja-primary)] bg-[color-mix(in_srgb,var(--loja-primary)_8%,white)] shadow-sm"
                        : "border-[var(--loja-line)] bg-white hover:border-[color-mix(in_srgb,var(--loja-primary)_52%,white)]"
                    }`}
                  >
                    <span className="block text-sm font-extrabold">
                      🚚 Entrega
                    </span>

                    <span className="mt-1 block text-xs text-[var(--loja-muted)]">
                      Escolha seu bairro
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMethod("pickup")}
                    className={`rounded-2xl border p-4 text-left transition ${
                      method === "pickup"
                        ? "border-[var(--loja-primary)] bg-[color-mix(in_srgb,var(--loja-primary)_8%,white)] shadow-sm"
                        : "border-[var(--loja-line)] bg-white hover:border-[color-mix(in_srgb,var(--loja-primary)_52%,white)]"
                    }`}
                  >
                    <span className="block text-sm font-extrabold">
                      🏪 Retirada
                    </span>

                    <span className="mt-1 block text-xs text-[var(--loja-muted)]">
                      Sem taxa
                    </span>
                  </button>
                </div>
              </section>

              <section className="mt-7">
                <h3 className="font-display text-2xl font-semibold text-[var(--loja-ink)]">
                  Forma de pagamento
                </h3>

                <p className="mt-1 text-xs text-[var(--loja-muted)]">
                  Escolha como deseja pagar seu pedido.
                </p>

                <div className="mt-3 grid grid-cols-2 gap-3">
                  {(
                    [
                      ["pix", "🟢 Pix", "Pagamento via Pix"],
                      [
                        "credit_card",
                        "💳 Crédito",
                        "Cartão de crédito",
                      ],
                      [
                        "debit_card",
                        "💳 Débito",
                        "Cartão de débito",
                      ],
                      ["cash", "💵 Dinheiro", "Pagamento em dinheiro"],
                    ] as const
                  ).filter(([value]) =>
                    value === "pix" ||
                    (value === "cash" ? (storeSettings?.acceptsCash ?? true)
                      : (storeSettings?.acceptsCardOnDelivery ?? true) || pixDinamicoAtivo)
                  ).map(([value, title, description]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setPaymentMethod(value)}
                      className={`rounded-2xl border p-4 text-left transition ${
                        paymentMethod === value
                          ? "border-[var(--loja-secondary)] bg-[color-mix(in_srgb,var(--loja-secondary)_8%,white)] shadow-sm"
                          : "border-[var(--loja-line)] bg-white hover:border-[color-mix(in_srgb,var(--loja-secondary)_45%,white)]"
                      }`}
                    >
                      <span className="block text-sm font-extrabold">
                        {title}
                      </span>

                      <span className="mt-1 block text-xs text-[var(--loja-muted)]">
                        {description}
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              {cardCheckoutActive && (
                <section className="mt-5 rounded-[20px] border border-[var(--loja-line)] bg-white p-4">
                  <h3 className="text-sm font-extrabold text-[var(--loja-ink)]">
                    💳 Dados do cartão
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--loja-muted)]">
                    Pagamento seguro dentro da tela, direto na conta da
                    loja. O número do cartão não passa pelo nosso sistema.
                  </p>

                  <label className="mt-3 block">
                    <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-[var(--loja-muted)]">
                      Seu nome
                    </span>
                    <input
                      id="customer-name"
                      className="input w-full"
                      placeholder="Nome *"
                      autoComplete="name"
                      value={fields.name}
                      onChange={(e) =>
                        updateField("name", e.target.value)
                      }
                    />
                  </label>

                  <label className="mt-3 block">
                    <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-[var(--loja-muted)]">
                      Seu WhatsApp com DDD
                    </span>
                    <input
                      id="customer-whatsapp"
                      type="tel"
                      autoComplete="tel"
                      className="input w-full"
                      placeholder="(21) 90000-0000 *"
                      value={fields.whatsapp}
                      onChange={(e) =>
                        updateField("whatsapp", e.target.value)
                      }
                    />
                  </label>

                  {cardConfigError ? (
                    <div className="mt-3 rounded-2xl border border-red-100 bg-red-50 p-4">
                      <p className="text-xs font-bold leading-relaxed text-red-700">
                        {cardConfigError}
                      </p>
                      <button
                        type="button"
                        onClick={() => setPaymentMethod("pix")}
                        className="mt-3 flex w-full items-center justify-center rounded-full bg-[#1EAD72] px-4 py-2.5 text-[13px] font-extrabold text-white"
                      >
                        🟢 Pagar com Pix
                      </button>
                    </div>
                  ) : !cardPublicKey ? (
                    <p className="mt-3 text-xs font-bold text-[var(--loja-muted)]">
                      Abrindo pagamento seguro…
                    </p>
                  ) : (
                    <form id="form-checkout" className="mt-3 grid grid-cols-2 gap-3">
                      <label className="col-span-2 block">
                        <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-[var(--loja-muted)]">
                          Número do cartão
                        </span>
                        <div
                          id="form-checkout__cardNumber"
                          className="input mp-secure-field"
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-[var(--loja-muted)]">
                          Validade
                        </span>
                        <div
                          id="form-checkout__expirationDate"
                          className="input mp-secure-field"
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-[var(--loja-muted)]">
                          CVV
                        </span>
                        <div
                          id="form-checkout__securityCode"
                          className="input mp-secure-field"
                        />
                      </label>

                      <label className="col-span-2 block">
                        <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-[var(--loja-muted)]">
                          Nome impresso no cartão
                        </span>
                        <input
                          id="form-checkout__cardholderName"
                          className="input w-full"
                          autoComplete="cc-name"
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-[var(--loja-muted)]">
                          Documento
                        </span>
                        <select
                          id="form-checkout__identificationType"
                          className="input w-full"
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-[var(--loja-muted)]">
                          CPF do titular
                        </span>
                        <input
                          id="form-checkout__identificationNumber"
                          className="input w-full"
                          inputMode="numeric"
                          autoComplete="off"
                        />
                      </label>

                      {/* Sem campo de e-mail: nó oculto do CardForm com
                          e-mail interno; o cobro usa pedido-<id>@... */}
                      <input
                        id="form-checkout__cardholderEmail"
                        type="hidden"
                        value="pedido@maximomenu.com.br"
                        readOnly
                      />

                      {/* Sem parcelamento: nó oculto exigido pelo CardForm. */}
                      <select
                        id="form-checkout__installments"
                        className="hidden"
                        aria-hidden="true"
                        tabIndex={-1}
                      />

                      <select
                        id="form-checkout__issuer"
                        className="hidden"
                        aria-hidden="true"
                        tabIndex={-1}
                      />
                    </form>
                  )}
                </section>
              )}

              {(!cardCheckoutActive || method === "delivery") && (
              <section className="mt-7">
                <h3 className="font-display text-2xl font-semibold text-[var(--loja-ink)]">
                  {method === "delivery"
                    ? "Dados da entrega"
                    : "Dados para retirada"}
                </h3>

                <div className="mt-3 grid grid-cols-2 gap-3">
                  {!cardCheckoutActive && (
                    <input
                      id="customer-name"
                      className="input col-span-2"
                      placeholder="Nome *"
                      value={fields.name}
                      onChange={(e) =>
                        updateField("name", e.target.value)
                      }
                    />
                  )}

                  <input
                    id="customer-whatsapp"
                    type="tel"
                    autoComplete="tel"
                    className="input col-span-2"
                    placeholder="Seu WhatsApp com DDD *"
                    value={fields.whatsapp}
                    onChange={(e) =>
                      updateField("whatsapp", e.target.value)
                    }
                  />

                  {paymentMethod === "pix" && pixDinamicoAtivo && (
                    <input
                      id="customer-email"
                      type="email"
                      autoComplete="email"
                      className="input col-span-2"
                      placeholder="Seu e-mail para o Pix *"
                      value={fields.email}
                      onChange={(e) =>
                        updateField("email", e.target.value)
                      }
                    />
                  )}

                  {method === "delivery" && (
                    <>
                      <input
                        id="customer-address"
                        className="input col-span-2"
                        placeholder="Endereço *"
                        value={fields.address}
                        onChange={(e) =>
                          updateField("address", e.target.value)
                        }
                      />

                      <input
                        className="input"
                        placeholder="Número *"
                        value={fields.number}
                        onChange={(e) =>
                          updateField("number", e.target.value)
                        }
                      />

                      <input
                        className="input"
                        placeholder="Complemento"
                        value={fields.complement}
                        onChange={(e) =>
                          updateField("complement", e.target.value)
                        }
                      />

                      <select
                        className="input col-span-2"
                        value={fields.district}
                        onChange={(e) =>
                          updateField("district", e.target.value)
                        }
                      >
                        <option value="">
                          Selecione seu bairro *
                        </option>

                        {deliveryAreas.map((area) => (
                          <option
                            key={area.name}
                            value={area.name}
                          >
                            {area.name} — {money(area.fee)}
                          </option>
                        ))}
                      </select>

                      <input
                        className="input col-span-2"
                        placeholder="Ponto de referência"
                        value={fields.reference}
                        onChange={(e) =>
                          updateField("reference", e.target.value)
                        }
                      />
                    </>
                  )}
                </div>

                {method === "delivery" && fields.district && (
                  <div className="mt-3 rounded-2xl border border-[color-mix(in_srgb,var(--loja-secondary)_30%,white)] bg-[color-mix(in_srgb,var(--loja-secondary)_8%,white)] p-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-semibold text-[var(--loja-ink)]">
                        🚚 Entrega para {fields.district}
                      </span>

                      <strong className="text-sm text-[var(--loja-secondary)]">
                        {money(deliveryFee)}
                      </strong>
                    </div>
                  </div>
                )}
              </section>
              )}

              {!storeOpen && (
                <section className="mt-7 rounded-[20px] border border-red-100 bg-red-50 p-5">
                  <h3 className="text-sm font-extrabold text-red-700">
                    🔴 Loja fechada no momento
                  </h3>

                  <p className="mt-1 text-xs leading-relaxed text-red-600">
                    Os produtos continuam disponíveis para consulta, mas
                    não estamos recebendo novos pedidos agora.
                  </p>
                </section>
              )}

              {scheduleOptions.length > 0 && (
                <section className="mt-5 rounded-[20px] border border-[var(--loja-line)] bg-white p-4">
                  <h3 className="text-sm font-extrabold text-[var(--loja-ink)]">🗓️ Quando você quer?</h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" onClick={() => setScheduledFor("")}
                      className={`rounded-full px-4 py-2 text-xs font-extrabold ${!scheduledFor ? "bg-[var(--loja-secondary)] text-white" : "bg-[var(--loja-soft)] text-[var(--loja-ink)]"}`}>
                      O quanto antes
                    </button>
                    {scheduleOptions.map((o) => (
                      <button key={o.value} type="button" onClick={() => setScheduledFor(o.value)}
                        className={`rounded-full px-4 py-2 text-xs font-extrabold ${scheduledFor === o.value ? "bg-[var(--loja-secondary)] text-white" : "bg-[var(--loja-soft)] text-[var(--loja-ink)]"}`}>
                        {o.label}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              <section className="mt-7 rounded-[20px] bg-[color-mix(in_srgb,var(--loja-secondary)_8%,white)] p-5">
                <h3 className="text-xs font-extrabold uppercase tracking-[.12em] text-[color-mix(in_srgb,var(--loja-secondary)_88%,black)]">
                  Resumo do pedido
                </h3>

                <div className="mt-3 flex justify-between text-sm">
                  <span>Subtotal</span>
                  <strong>{money(subtotal)}</strong>
                </div>

                <div className="mt-2 flex justify-between text-sm">
                  <span>Entrega</span>

                  <strong>
                    {method === "delivery"
                      ? fields.district
                        ? money(deliveryFee)
                        : "Selecione o bairro"
                      : money(0)}
                  </strong>
                </div>

                <div className="mt-3 flex gap-2">
                  <input
                    className="input flex-1 uppercase"
                    placeholder="Cupom de desconto"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={applyCoupon}
                    className="rounded-full bg-[var(--loja-secondary)] px-4 text-xs font-extrabold text-white"
                  >
                    Aplicar
                  </button>
                </div>
                {couponMessage && (
                  <p className="mt-1 text-xs font-bold text-[color-mix(in_srgb,var(--loja-secondary)_88%,black)]">{couponMessage}</p>
                )}
                {couponDiscount > 0 && (
                  <div className="mt-2 flex justify-between text-sm text-[#1EAD72]">
                    <span>Desconto do cupom</span>
                    <strong>-{money(couponDiscount)}</strong>
                  </div>
                )}

                <div className="mt-2 flex justify-between text-sm">
                  <span>Total</span>

                  <strong className="text-base text-[var(--loja-secondary)]">
                    {money(total)}
                  </strong>
                </div>

                <div className="mt-2 flex justify-between gap-4 text-sm">
                  <span>Pagamento</span>

                  <strong className="text-right">
                    {paymentMethodLabels[paymentMethod]}
                  </strong>
                </div>

                <p className="mt-4 border-t border-[color-mix(in_srgb,var(--loja-secondary)_30%,white)] pt-4 text-xs leading-relaxed text-[#56706E]">
                  {paymentMethod === "pix"
                    ? "Ao finalizar, o QR Code e o Pix copia e cola serão exibidos com o valor exato do pedido."
                    : cardCheckoutActive
                    ? "Ao pagar, o cartão é cobrado na hora dentro da tela e a confirmação aparece aqui, sem comprovante."
                    : `Seu pedido será enviado pelo WhatsApp após ${
                        method === "delivery"
                          ? "verificarmos a disponibilidade e os dados da entrega"
                          : "verificarmos a disponibilidade"
                      }.`}
                </p>
              </section>
            </>
          )}
        </div>

        {!!items.length && (
          <div className="border-t border-[var(--loja-line)] bg-white p-5 sm:px-7">
            {cardCheckoutActive ? (
              <button
                type="submit"
                form="form-checkout"
                onClick={(event) => {
                  if (!validateCheckoutBasics()) event.preventDefault();
                }}
                disabled={
                  !storeOpen ||
                  cardPaying ||
                  !cardPublicKey ||
                  !!cardConfigError ||
                  (method === "delivery" &&
                    (!fields.district || deliveryFee <= 0))
                }
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#1EAD72] py-4 text-sm font-extrabold text-white shadow-[0_8px_20px_rgba(30,173,114,.2)] transition hover:-translate-y-0.5 hover:bg-[#189762] disabled:cursor-not-allowed disabled:bg-[#D8CEC7] disabled:shadow-none"
              >
                {cardPaying
                  ? "Processando pagamento…"
                  : `💳 Pagar ${money(total)} no cartão`}
              </button>
            ) : (
              <button
                onClick={finishOrder}
                disabled={
                  !storeOpen ||
                  (method === "delivery" &&
                    (!fields.district || deliveryFee <= 0))
                }
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#1EAD72] py-4 text-sm font-extrabold text-white shadow-[0_8px_20px_rgba(30,173,114,.2)] transition hover:-translate-y-0.5 hover:bg-[#189762] disabled:cursor-not-allowed disabled:bg-[#D8CEC7] disabled:shadow-none"
              >
                {paymentMethod === "pix" ? "🟢 Gerar pagamento Pix" : (
                  <>
                    <Icon name="whatsapp" />
                    Finalizar pelo WhatsApp
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

function CakeCustomizer({
  onClose,
}: {
  onClose: () => void;
}) {
  const [size, setSize] = useState<CakeSize | null>(null);
  const [flavor, setFlavor] = useState("");
  const [filling, setFilling] = useState("");
  const [addOns, setAddOns] = useState<string[]>([]);
  const [decoration, setDecoration] = useState("");
  const [theme, setTheme] = useState("");
  const [desiredDate, setDesiredDate] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [notes, setNotes] = useState("");

  const [referenceImage, setReferenceImage] =
    useState<File | null>(null);

  const [referencePreview, setReferencePreview] =
    useState("");

  const [sending, setSending] = useState(false);

  const toggleAddOn = (item: string) => {
    setAddOns((current) =>
      current.includes(item)
        ? current.filter((value) => value !== item)
        : [...current, item]
    );
  };

  const handleReferenceImage = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Selecione uma imagem válida.");
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      alert("A imagem deve ter no máximo 15 MB.");
      return;
    }

    setReferenceImage(file);

    const previewUrl = URL.createObjectURL(file);
    setReferencePreview(previewUrl);
  };

  const uploadReferenceImage = async () => {
    if (!referenceImage) return null;

    const extension =
      referenceImage.name.split(".").pop() || "jpg";

    const fileName = `bolo-${Date.now()}-${Math.random()
      .toString(36)
      .substring(2, 8)}.${extension}`;

    const settings = await fetchStoreSettingsOrNull(LOJA_PADRAO_SLUG);
    if (!settings?.storeId) throw new Error("Não consegui identificar a loja.");
    const path = `${settings.storeId}/requests/${fileName}`;

    const { error } = await supabase.storage
      .from("cake-references")
      .upload(path, referenceImage, {
        cacheControl: "3600",
        upsert: false,
      });

    if (error) {
      console.error(
        "ERRO AO ENVIAR REFERÊNCIA:",
        error
      );

      throw new Error(
        "Não foi possível enviar a imagem de referência."
      );
    }

    // Bucket privado: guarda o caminho; o painel abre com link assinado.
    return path;
  };

  const submitRequest = async () => {
    if (!size) {
      alert("Escolha o tamanho do bolo.");
      return;
    }

    if (!flavor) {
      alert("Escolha a massa do bolo.");
      return;
    }

    if (!filling) {
      alert("Escolha o recheio.");
      return;
    }

    if (!decoration) {
      alert("Escolha uma opção de decoração.");
      return;
    }

    if (!desiredDate) {
      alert("Informe a data desejada.");
      return;
    }

    if (!customerName.trim()) {
      alert("Informe seu nome.");
      return;
    }

    if (!customerPhone.trim()) {
      alert("Informe seu WhatsApp.");
      return;
    }

    setSending(true);

    try {
      const referenceImageUrl =
        await uploadReferenceImage();
      const cakeSettings = await fetchStoreSettingsOrNull(LOJA_PADRAO_SLUG);

      const decorationText = [
        decoration,
        theme.trim()
          ? `Tema: ${theme.trim()}`
          : "",
      ]
        .filter(Boolean)
        .join(" — ");

      const notesText = [
        notes.trim()
          ? `Observações: ${notes.trim()}`
          : "",
        addOns.length
          ? `Adicionais: ${addOns.join(", ")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n");

    const { data, error } = await supabase
  .from("cake_requests")
  .insert({
    store_id: cakeSettings?.storeId ?? null,
    customer_name: customerName.trim(),
    customer_phone: customerPhone.trim(),
    desired_date: desiredDate,
    size: size.name,
    servings: size.servings,
    base_price: size.price,
    flavor,
    filling,
    add_ons: addOns,
    decoration: decorationText,
    reference_image_url: referenceImageUrl,
    status: "pending",
    notes: notesText || null,
  })
  .select("id")
  .single();
      if (error || !data) {
  console.error(
    "ERRO AO CRIAR SOLICITAÇÃO DE BOLO:",
    {
      error,
      message: error?.message,
      details: error?.details,
      hint: error?.hint,
      code: error?.code,
    }
  );

        alert(
          "Não foi possível enviar sua solicitação. Tente novamente."
        );

        return;
      }

      const message = `Olá! Gostaria de solicitar um orçamento para um bolo personalizado na Maré de Doçuras. 🎂

SOLICITAÇÃO DE BOLO #${data.id}

📏 TAMANHO
${size.name}
${size.servings}

🍰 MASSA
${flavor}

🥄 RECHEIO
${filling}

✨ ADICIONAIS
${
  addOns.length
    ? addOns.join(", ")
    : "Nenhum adicional selecionado"
}

🎨 DECORAÇÃO
${decoration}

🎉 TEMA
${theme.trim() || "Não informado"}

📅 DATA DESEJADA
${new Date(
  `${desiredDate}T12:00:00`
).toLocaleDateString("pt-BR")}

👤 NOME
${customerName.trim()}

📱 WHATSAPP
${customerPhone.trim()}

💰 PREÇO-BASE
${money(size.price)}

⚠️ O valor final será confirmado pela equipe de acordo com a decoração e os adicionais escolhidos.

${
  notes.trim()
    ? `📝 OBSERVAÇÕES\n${notes.trim()}\n`
    : ""
}

${
  referenceImageUrl
    ? `🖼️ Enviei também uma imagem de referência pelo formulário.\n`
    : ""
}

Aguardo o orçamento e a confirmação da disponibilidade da data. ❤️`;

      window.open(
        `https://wa.me/${WHATSAPP_MARE}?text=${encodeURIComponent(
          message
        )}`,
        "_blank",
        "noopener,noreferrer"
      );

      alert(
        "Solicitação enviada! Agora vamos continuar pelo WhatsApp."
      );

      onClose();
    } catch (error) {
      console.error(error);

      alert(
        error instanceof Error
          ? error.message
          : "Não foi possível enviar a solicitação."
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[var(--loja-ink)]/55 backdrop-blur-[3px] sm:items-center sm:p-6"
      onMouseDown={(event) =>
        event.target === event.currentTarget && onClose()
      }
    >
      <div className="max-h-[94vh] w-full overflow-y-auto rounded-t-[30px] bg-[var(--loja-bg)] shadow-2xl sm:max-w-2xl sm:rounded-[30px]">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--loja-line)] bg-[color-mix(in_srgb,var(--loja-bg)_95%,transparent)] px-5 py-5 backdrop-blur-xl sm:px-7">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[var(--loja-primary)]">
              Maré de Doçuras
            </p>

            <h2 className="font-display text-3xl font-semibold text-[var(--loja-ink)]">
              Monte seu bolo 🎂
            </h2>
          </div>

          <button
            onClick={onClose}
            className="grid h-10 w-10 place-items-center rounded-full border border-[var(--loja-line)] bg-white transition hover:bg-[color-mix(in_srgb,var(--loja-primary)_8%,white)]"
            aria-label="Fechar configurador"
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="space-y-7 p-5 sm:p-7">
          <div className="rounded-[22px] border border-[color-mix(in_srgb,var(--loja-primary)_32%,white)] bg-[color-mix(in_srgb,var(--loja-primary)_8%,white)] p-5">
            <p className="text-sm leading-relaxed text-[#765C57]">
              Escolha os detalhes do seu bolo e envie sua solicitação.
              <strong className="text-[color-mix(in_srgb,var(--loja-primary)_92%,black)]">
                {" "}
                O valor apresentado é apenas o preço-base.
              </strong>{" "}
              A equipe confirmará o valor final de acordo com a
              decoração e os adicionais.
            </p>
          </div>

          <section>
            <h3 className="font-display text-2xl font-semibold text-[var(--loja-ink)]">
              1. Escolha o tamanho
            </h3>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {cakeSizes.map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => setSize(item)}
                  className={`rounded-2xl border p-4 text-left transition ${
                    size?.name === item.name
                      ? "border-[var(--loja-primary)] bg-[color-mix(in_srgb,var(--loja-primary)_8%,white)] shadow-sm"
                      : "border-[var(--loja-line)] bg-white hover:border-[color-mix(in_srgb,var(--loja-primary)_52%,white)]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <strong className="block text-sm text-[var(--loja-ink)]">
                        {item.name}
                      </strong>

                      <span className="mt-1 block text-xs text-[var(--loja-muted)]">
                        {item.servings}
                      </span>
                    </div>

                    <strong className="text-sm text-[var(--loja-primary)]">
                      {money(item.price)}
                    </strong>
                  </div>
                </button>
              ))}
            </div>
          </section>

          <section>
            <h3 className="font-display text-2xl font-semibold text-[var(--loja-ink)]">
              2. Escolha a massa
            </h3>

            <div className="mt-3 grid grid-cols-2 gap-3">
              {cakeFlavors.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFlavor(item)}
                  className={`rounded-2xl border p-4 text-left text-sm font-bold transition ${
                    flavor === item
                      ? "border-[var(--loja-secondary)] bg-[color-mix(in_srgb,var(--loja-secondary)_8%,white)] text-[color-mix(in_srgb,var(--loja-secondary)_88%,black)]"
                      : "border-[var(--loja-line)] bg-white hover:border-[color-mix(in_srgb,var(--loja-secondary)_45%,white)]"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </section>

          <section>
            <h3 className="font-display text-2xl font-semibold text-[var(--loja-ink)]">
              3. Escolha o recheio
            </h3>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {cakeFillings.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFilling(item)}
                  className={`rounded-2xl border p-4 text-left text-sm font-bold transition ${
                    filling === item
                      ? "border-[var(--loja-secondary)] bg-[color-mix(in_srgb,var(--loja-secondary)_8%,white)] text-[color-mix(in_srgb,var(--loja-secondary)_88%,black)]"
                      : "border-[var(--loja-line)] bg-white hover:border-[color-mix(in_srgb,var(--loja-secondary)_45%,white)]"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </section>

          <section>
            <h3 className="font-display text-2xl font-semibold text-[var(--loja-ink)]">
              4. Quer algum adicional?
            </h3>

            <div className="mt-3 space-y-2">
              {cakeAddOns.map((item) => (
                <label
                  key={item}
                  className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-4 transition ${
                    addOns.includes(item)
                      ? "border-[var(--loja-secondary)] bg-[color-mix(in_srgb,var(--loja-secondary)_8%,white)]"
                      : "border-[var(--loja-line)] bg-white"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={addOns.includes(item)}
                    onChange={() => toggleAddOn(item)}
                    className="h-5 w-5 accent-[var(--loja-secondary)]"
                  />

                  <span className="text-sm font-semibold text-[var(--loja-ink)]">
                    {item}
                  </span>
                </label>
              ))}
            </div>
          </section>

          <section>
            <h3 className="font-display text-2xl font-semibold text-[var(--loja-ink)]">
              5. Como você quer decorar?
            </h3>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {cakeDecorations.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setDecoration(item)}
                  className={`rounded-2xl border p-4 text-left text-sm font-bold transition ${
                    decoration === item
                      ? "border-[var(--loja-primary)] bg-[color-mix(in_srgb,var(--loja-primary)_8%,white)] text-[color-mix(in_srgb,var(--loja-primary)_92%,black)]"
                      : "border-[var(--loja-line)] bg-white hover:border-[color-mix(in_srgb,var(--loja-primary)_52%,white)]"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>

            <input
              className="input mt-3"
              placeholder="Tema do bolo (ex.: Flamengo, aniversário, princesa...)"
              value={theme}
              onChange={(event) =>
                setTheme(event.target.value)
              }
            />
          </section>

          <section>
            <h3 className="font-display text-2xl font-semibold text-[var(--loja-ink)]">
              6. Quando você precisa do bolo?
            </h3>

            <input
              type="date"
              className="input mt-3"
              value={desiredDate}
              min={new Date().toISOString().split("T")[0]}
              onChange={(event) =>
                setDesiredDate(event.target.value)
              }
            />

            <p className="mt-2 text-xs leading-relaxed text-[var(--loja-muted)]">
              A data será analisada pela equipe antes da confirmação.
            </p>
          </section>

          <section>
            <h3 className="font-display text-2xl font-semibold text-[var(--loja-ink)]">
              7. Seus dados
            </h3>

            <div className="mt-3 space-y-3">
              <input
                className="input"
                placeholder="Seu nome *"
                value={customerName}
                onChange={(event) =>
                  setCustomerName(event.target.value)
                }
              />

              <input
                className="input"
                type="tel"
                placeholder="Seu WhatsApp *"
                value={customerPhone}
                onChange={(event) =>
                  setCustomerPhone(event.target.value)
                }
              />
            </div>
          </section>

          <section>
            <h3 className="font-display text-2xl font-semibold text-[var(--loja-ink)]">
              8. Foto de referência
            </h3>

            <p className="mt-1 text-xs leading-relaxed text-[var(--loja-muted)]">
              Se tiver uma inspiração, você pode enviar uma foto.
              É opcional.
            </p>

            <label className="mt-3 flex cursor-pointer flex-col items-center justify-center rounded-[22px] border-2 border-dashed border-[#E2D4C9] bg-white p-6 text-center transition hover:border-[color-mix(in_srgb,var(--loja-primary)_52%,white)]">
              <span className="text-3xl">🖼️</span>

              <span className="mt-2 text-sm font-extrabold text-[var(--loja-ink)]">
                Escolher imagem
              </span>

              <span className="mt-1 text-xs text-[var(--loja-muted)]">
                JPG, PNG ou WEBP · até 15 MB
              </span>

              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleReferenceImage}
              />
            </label>

            {referencePreview && (
              <div className="relative mt-4 overflow-hidden rounded-[22px] border border-[var(--loja-line)] bg-white">
                <img
                  src={referencePreview}
                  alt="Prévia da referência"
                  className="max-h-64 w-full object-cover"
                />

                <button
                  type="button"
                  onClick={() => {
                    setReferenceImage(null);
                    setReferencePreview("");
                  }}
                  className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white text-[var(--loja-ink)] shadow-md"
                >
                  <Icon name="close" size={17} />
                </button>
              </div>
            )}
          </section>

          <section>
            <h3 className="font-display text-2xl font-semibold text-[var(--loja-ink)]">
              9. Alguma observação?
            </h3>

            <textarea
              className="input mt-3 min-h-28 resize-none"
              placeholder="Conte algum detalhe importante para o seu bolo..."
              value={notes}
              onChange={(event) =>
                setNotes(event.target.value)
              }
            />
          </section>

          <section className="rounded-[24px] bg-[color-mix(in_srgb,var(--loja-secondary)_8%,white)] p-5">
            <h3 className="text-xs font-extrabold uppercase tracking-[.12em] text-[color-mix(in_srgb,var(--loja-secondary)_88%,black)]">
              Resumo da solicitação
            </h3>

            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <span>Tamanho</span>
                <strong className="text-right">
                  {size?.name || "Não escolhido"}
                </strong>
              </div>

              <div className="flex justify-between gap-4">
                <span>Massa</span>
                <strong>
                  {flavor || "Não escolhida"}
                </strong>
              </div>

              <div className="flex justify-between gap-4">
                <span>Recheio</span>
                <strong className="text-right">
                  {filling || "Não escolhido"}
                </strong>
              </div>

              <div className="flex justify-between gap-4">
                <span>Data</span>
                <strong>
                  {desiredDate
                    ? new Date(
                        `${desiredDate}T12:00:00`
                      ).toLocaleDateString("pt-BR")
                    : "Não escolhida"}
                </strong>
              </div>

              <div className="mt-4 border-t border-[color-mix(in_srgb,var(--loja-secondary)_30%,white)] pt-4">
                <div className="flex items-center justify-between gap-4">
                  <span className="font-bold">
                    Preço-base
                  </span>

                  <strong className="text-xl text-[var(--loja-secondary)]">
                    {money(size?.price || 0)}
                  </strong>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-[#56706E]">
                  O preço final será confirmado pela Maré de Doçuras
                  após análise da decoração e dos adicionais.
                </p>
              </div>
            </div>
          </section>

          <button
            type="button"
            onClick={submitRequest}
            disabled={sending}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[var(--loja-primary)] py-4 text-sm font-extrabold text-white shadow-[0_8px_20px_rgba(232,94,105,.25)] transition hover:-translate-y-0.5 hover:bg-[color-mix(in_srgb,var(--loja-primary)_88%,black)] disabled:cursor-wait disabled:opacity-60"
          >
            {sending
              ? "Enviando solicitação..."
              : "Solicitar orçamento pelo WhatsApp"}
          </button>
        </div>
      </div>
    </div>
  );
}



// Slug sem loja (ou formato inválido): tela honesta, sem cair na Maré.
function LojaNaoEncontrada({ slug }: { slug: string }) {
  useEffect(() => {
    document.title = "Loja não encontrada";
  }, []);
  return (
    <div className="grid min-h-dvh place-items-center bg-[var(--loja-soft)] px-4 text-[var(--loja-ink)]">
      <main className="w-full max-w-md rounded-[28px] border border-[var(--loja-line)] bg-white p-7 text-center shadow-[0_18px_45px_rgba(82,58,46,.10)] sm:p-9">
        <span
          aria-hidden="true"
          className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#fff1e6] text-3xl"
        >
          🔎
        </span>
        <h1 className="mt-5 font-display text-3xl font-semibold">
          Loja não encontrada
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--loja-muted)]">
          Não encontramos nenhuma loja no endereço{" "}
          <strong className="break-all text-[var(--loja-ink)]">/{slug}</strong>.
          Confira o link que você recebeu e tente de novo.
        </p>
      </main>
    </div>
  );
}

// Banco/rede fora do ar numa loja que não é a Maré: erro honesto com
// nova tentativa, nunca o cardápio de outra loja no lugar.
function LojaErro() {
  useEffect(() => {
    document.title = "Cardápio indisponível";
  }, []);
  return (
    <div className="grid min-h-dvh place-items-center bg-[var(--loja-soft)] px-4 text-[var(--loja-ink)]">
      <main className="w-full max-w-md rounded-[28px] border border-[var(--loja-line)] bg-white p-7 text-center shadow-[0_18px_45px_rgba(82,58,46,.10)] sm:p-9">
        <span
          aria-hidden="true"
          className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#fff1e6] text-3xl"
        >
          📡
        </span>
        <h1 className="mt-5 font-display text-3xl font-semibold">
          Não consegui carregar esta loja
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--loja-muted)]">
          Algo falhou na conexão com o cardápio. Confira sua internet e
          tente de novo em instantes.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 rounded-full bg-[#ff6a00] px-6 py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:-translate-y-0.5"
        >
          Tentar de novo
        </button>
      </main>
    </div>
  );
}

export default function App() {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  if (path === "/admin") {
    return <Admin />;
  }
  if (path === "/convite") {
    return <Convite />;
  }

  const { slug: storeSlug, valid: slugValid } = resolveStoreSlug(
    window.location.pathname
  );
  const isMare = storeSlug === LOJA_PADRAO_SLUG;
  const temBoloPersonalizado = slugTemBoloPersonalizado(storeSlug);

  const [category, setCategory] = useState("Todos");
  const [busca, setBusca] = useState("");
  const [legalAberto, setLegalAberto] = useState<"privacidade" | "cookies" | "termos" | null>(null);

  const [selectedProduct, setSelectedProduct] =
    useState<Product | null>(null);

  const [cartOpen, setCartOpen] = useState(() =>
    Boolean(getPendingOrderId(storeSlug))
  );

  const [cart, setCart] = useState<CartItem[]>([]);
  const [toast, setToast] = useState<{ id: number; texto: string } | null>(null);
  const [sacolaPulso, setSacolaPulso] = useState(0);
  const [mostrarTopo, setMostrarTopo] = useState(false);
  const [cakeCustomizerOpen, setCakeCustomizerOpen] =
  useState(false);

  const [products, setProducts] =
    useState<Product[]>([]);
  // Anti-flash (bug 21/12): produto de reserva não aparece antes da carga
  // real terminar — enquanto carrega, esqueleto neutro nas cores da loja.
  const [productsLoaded, setProductsLoaded] = useState(false);

  const [storeOpen, setStoreOpen] = useState(true);

  const [pixDinamicoAtivo, setPixDinamicoAtivo] = useState(false);
  const [storeSettings, setStoreSettings] = useState<PublicStoreSettings | null>(null);

  const [loadingStoreStatus, setLoadingStoreStatus] =
    useState(true);
  const [storeState, setStoreState] = useState<
    "loading" | "ok" | "not-found" | "error"
  >("loading");

  useEffect(() => {
    let cancelled = false;

    const loadStoreStatus = async () => {
      if (!slugValid) {
        if (!cancelled) {
          setStoreState("not-found");
          setLoadingStoreStatus(false);
        }
        return;
      }

      // Título provisório sem fingir a Maré em outra loja.
      if (!isMare) document.title = "Cardápio digital";

      const result = await fetchStoreSettings(storeSlug);
      if (cancelled) return;

      if (result.status === "not-found") {
        setStoreState("not-found");
      } else if (result.status === "error") {
        console.warn("Não foi possível carregar o status da loja.");
        setStoreState("error");
        if (isMare) {
          // Raiz/Maré mantém o comportamento de sempre em falha de rede.
          setStoreOpen(true);
          setPixDinamicoAtivo(false);
        }
      } else {
        const settings = result.settings;
        setStoreState("ok");
        setStoreOpen(settings.isOpen);
        setPixDinamicoAtivo(settings.pixDinamicoAtivo);
        setStoreSettings(settings);
        applyStoreIdentity(settings);
        const name = settings.name?.trim();
        document.title = name
          ? isMare && name === NOME_MARE
            ? "Maré de Doçuras | Doces artesanais"
            : `${name} | Cardápio digital`
          : isMare
            ? "Maré de Doçuras | Doces artesanais"
            : "Cardápio digital";
      }

      setLoadingStoreStatus(false);
    };

    loadStoreStatus();

    return () => {
      cancelled = true;
    };
  }, [storeSlug, slugValid, isMare]);

  useEffect(() => {
    let cancelled = false;

    const loadProducts = async () => {
      if (!slugValid) {
        if (!cancelled) setProductsLoaded(true);
        return;
      }

      const { data: storeRow } = await supabase
        .from("public_store_status").select("store_id")
        .eq("slug", storeSlug).maybeSingle();

      if (!storeRow?.store_id) {
        // Loja não resolvida: reserva local só pra Maré; outra loja
        // mostra estado vazio honesto (a tela de erro/não encontrada
        // assume quando o status confirmar).
        if (!cancelled) {
          setProducts(isMare ? fallbackProducts : []);
          setProductsLoaded(true);
        }
        return;
      }

      const { data: productRows, error: productsError } = await supabase
        .from("products")
        .select(
          "id,name,description,price,promo_active,promo_price,image_url,category,tag,sold_out,featured,is_new,sort_order"
        )
        .eq("store_id", storeRow.store_id)
        .order("sort_order", { ascending: true })
        .order("id", { ascending: true });

      if (!cancelled) setProductsLoaded(true);
      if (productsError || !productRows?.length) {
        if (productsError) {
          console.warn(
            "Não foi possível carregar produtos do Supabase.",
            productsError
          );
        }

        // Produtos de reserva são da Maré; outra loja sem produto
        // mostra o estado vazio, nunca o cardápio da Maré.
        if (!cancelled) setProducts(isMare ? fallbackProducts : []);
        return;
      }

      const productIds = productRows.map((row) => row.id);

      const { data: optionRows, error: optionsError } =
        await supabase
          .from("product_options")
          .select(
            "id,product_id,name,type,price_delta,available"
          )
          .in("product_id", productIds)
          .order("id", { ascending: true });

      if (optionsError) {
        console.warn(
          "Não foi possível carregar as opções dos produtos.",
          optionsError
        );
      }

      const mappedProducts: Product[] = productRows.map((row) => {
        // Reserva local (foto/sabores/adicionais) só completa a Maré.
        const localFallback = isMare
          ? fallbackProducts.find((item) => item.id === row.id)
          : undefined;

        const options = (optionRows || []).filter(
          (option) => option.product_id === row.id
        );

        const flavors: Option[] = options
          .filter((option) => option.type === "flavor")
          .map((option) => ({
            name: option.name,
            price: Number(option.price_delta || 0),
            soldOut: !option.available,
          }));

        const addOns: AddOn[] = options
          .filter(
            (option) =>
              option.type === "addon" && option.available
          )
          .map((option) => ({
            name: option.name,
            price: Number(option.price_delta || 0),
          }));

        return {
          id: row.id,
          name: row.name,
          description: row.description || "",
          price: Number(row.price || 0),

          promo_active: Boolean(row.promo_active),

          promo_price:
            row.promo_price !== null &&
            row.promo_price !== undefined
              ? Number(row.promo_price)
              : null,

          featured: Boolean(row.featured),

          is_new: Boolean(row.is_new),

          image:
            row.image_url ||
            localFallback?.image ||
            (isMare
              ? "https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=1000&q=90"
              : PRODUTO_SEM_FOTO),

          category: row.category || (isMare ? "Doces" : "Cardápio"),

          tag: row.tag || undefined,

          soldOut: Boolean(row.sold_out),

          flavors: flavors.length
            ? flavors
            : localFallback?.flavors,

          addOns: addOns.length
            ? addOns
            : localFallback?.addOns,
        };
      });

      if (!cancelled) {
        setProducts(mappedProducts);
      }
    };

    loadProducts();

    return () => {
      cancelled = true;
    };
  }, [storeSlug, slugValid, isMare]);

  const categories = useMemo(() => {
    const uniqueCategories = Array.from(
      new Set(
        products
          .map((product) => product.category?.trim())
          .filter(
            (category): category is string => Boolean(category)
          )
      )
    );

    if (!isMare) {
      return [
        "Todos",
        ...(products.some((product) => product.featured)
          ? ["Mais pedidos"]
          : []),
        ...uniqueCategories.filter(
          (category) =>
            category !== "Todos" && category !== "Mais pedidos"
        ),
      ];
    }

    return [
      "Todos",
      "Mais pedidos",
      "Bolos",
      ...uniqueCategories.filter(
        (category) =>
          category !== "Todos" &&
          category !== "Mais pedidos" &&
          category !== "Bolos"
      ),
    ];
  }, [products, isMare]);

  useEffect(() => {
    if (!categories.includes(category)) {
      setCategory("Todos");
    }
  }, [categories, category]);

  const visibleProducts = useMemo(() => {
    const base =
      category === "Todos"
        ? products
        : category === "Mais pedidos"
        ? products.filter((product) => product.featured)
        : products.filter(
            (product) => product.category === category
          );
    const termo = semAcento(busca.trim());
    if (!termo) return base;
    return base.filter((product) =>
      semAcento(`${product.name} ${product.description} ${product.category}`).includes(termo)
    );
  }, [category, products, busca]);

  // Faixa de DESTAQUE (decisão dele 24/12 22:57): a loja escolhe no
  // painel o que destacar (featured); promoção continua entrando.
  const destaquesTopo = useMemo(() => products.filter(
    (p) => !p.soldOut && (p.featured || (p.promo_active && p.promo_price && p.price > p.promo_price))
  ), [products]);
  const destaquesRef = useRef<HTMLDivElement | null>(null);
  const [destaqueAtivo, setDestaqueAtivo] = useState(0);
  const destaquePausaRef = useRef(0);
  useEffect(() => {
    if (destaquesTopo.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      if (Date.now() < destaquePausaRef.current) return;
      const el = destaquesRef.current; if (!el) return;
      const prox = (destaqueAtivo + 1) % destaquesTopo.length;
      el.scrollTo({ left: prox * el.clientWidth, behavior: "smooth" });
    }, 4000);
    return () => window.clearInterval(id);
  }, [destaquesTopo.length, destaqueAtivo]);
  const mostrarVitrine = category === "Todos" && !busca.trim() && productsLoaded;

  const itemCount = cart.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  const total = cart.reduce(
    (sum, item) =>
      sum +
      (getProductBasePrice(item.product) +
        (item.flavor?.price || 0) +
        item.addOns.reduce(
          (s, addOn) => s + addOn.price,
          0
        )) *
        item.quantity,
    0
  );

  // Entrada suave dos cards ao entrar na tela (Magic UI Blur Fade):
  // observa só o que ainda não apareceu; sem movimento, tudo visível.
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>(".reveal:not(.reveal-visivel)"));
    if (!els.length) return;
    if (semMovimento() || !("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("reveal-visivel"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("reveal-visivel"); io.unobserve(e.target); }
      }),
      { threshold: 0.06, rootMargin: "0px 0px -32px 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [visibleProducts, productsLoaded]);

  useEffect(() => {
    const aoRolar = () => setMostrarTopo(window.scrollY > 720);
    aoRolar();
    window.addEventListener("scroll", aoRolar, { passive: true });
    return () => window.removeEventListener("scroll", aoRolar);
  }, []);

  useEffect(() => {
    document.body.style.overflow =
      selectedProduct || cartOpen ? "hidden" : "";

    return () => {
      document.body.style.overflow = "";
    };
  }, [selectedProduct, cartOpen]);

  const addToCart = (item: Omit<CartItem, "key">) => {
    if (!storeOpen) {
      alert("A loja está fechada no momento.");
      return;
    }

    const key = `${item.product.id}-${
      item.flavor?.name || "base"
    }-${item.addOns
      .map((addOn) => addOn.name)
      .sort()
      .join("-")}`;

    setCart((current) => {
      const existing = current.find(
        (cartItem) => cartItem.key === key
      );

      return existing
        ? current.map((cartItem) =>
            cartItem.key === key
              ? {
                  ...cartItem,
                  quantity:
                    cartItem.quantity + item.quantity,
                }
              : cartItem
          )
        : [
            ...current,
            {
              ...item,
              key,
            },
          ];
    });

    voarParaSacola(item.product.image);
    setSacolaPulso((n) => n + 1);
    setToast({
      id: Date.now(),
      texto: `${item.quantity > 1 ? `${item.quantity}× ` : ""}${item.product.name} no pedido`,
    });
    setSelectedProduct(null);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // Identidade pública: nome/logo/WhatsApp do banco; sem dado, o visual
  // atual só pra Maré — outra loja usa o nome do endereço até carregar.
  const storeName =
    storeSettings?.name?.trim() || (isMare ? NOME_MARE : slugLabel(storeSlug));
  const storeLogo = storeSettings?.logoUrl || null;
  const storeWhatsapp =
    storeSettings?.whatsapp || (isMare ? WHATSAPP_MARE : null);

  if (!slugValid || storeState === "not-found") {
    return <LojaNaoEncontrada slug={storeSlug} />;
  }
  if (storeState === "error" && !isMare) {
    return <LojaErro />;
  }

  return (
    <div className="loja-fundo min-h-screen text-[var(--loja-ink)]">
      <Header
        onCart={() => setCartOpen(true)}
        storeOpen={storeOpen}
        storeSettings={storeSettings}
        storeName={storeName}
        storeLogo={storeLogo}
        whatsappNumber={storeWhatsapp}
        isMare={isMare}
        itemCount={itemCount}
      />

      <main>
        {!loadingStoreStatus && !storeOpen && (
          <div className="border-b border-red-100 bg-red-50 px-4 py-3 text-center text-sm font-semibold text-red-700">
            🔴 A loja está fechada no momento. Você pode consultar o
            cardápio, mas novos pedidos estão temporariamente
            indisponíveis.
          </div>
        )}

        {isMare ? (
        <>
        {/* =========================================================
            TOPO 3 — HERO EDITORIAL COM COLAGEM DE FOTOS (Maré)
           ========================================================= */}
        <section className="relative overflow-hidden border-b border-[var(--loja-line)]">
          <FormasFlutuando />
          <div className="pointer-events-none absolute -left-28 -top-28 h-80 w-80 rounded-full bg-[color-mix(in_srgb,var(--loja-primary)_34%,transparent)] blur-3xl" />

          <div className="pointer-events-none absolute -bottom-32 -right-20 h-96 w-96 rounded-full bg-[color-mix(in_srgb,var(--loja-secondary)_30%,transparent)] blur-3xl" />

          <div className="relative mx-auto grid max-w-7xl items-center gap-5 px-4 py-5 sm:gap-8 sm:px-6 sm:py-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12 lg:py-14">
            <div className="relative z-10 max-w-xl">
              <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--loja-primary)_32%,white)] bg-[color-mix(in_srgb,var(--loja-primary)_8%,white)] px-3 py-1.5 text-[10px] font-extrabold uppercase leading-tight tracking-[.07em] text-[color-mix(in_srgb,var(--loja-primary)_92%,black)] shadow-sm sm:px-3.5 sm:py-2 sm:text-[11px] sm:tracking-[.13em]">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--loja-primary)]" />
                <span className="min-w-0">Feito com amor, coragem e dedicação</span>
              </span>

              <h1 className="hero-entra mt-3 font-display text-[40px] font-bold leading-[0.98] tracking-[-0.035em] text-[var(--loja-ink)] sm:mt-5 sm:text-6xl lg:text-[76px]">
                Nosso
                <span className="hero-sublinhado block text-[var(--loja-primary)]">
                  Cardápio
                </span>
                <span className="mt-1 block text-[0.52em] font-semibold text-[var(--loja-secondary)]">
                  feito pra <PalavraGirando palavras={["celebrar", "adoçar o dia", "presentear", "se apaixonar"]} />
                </span>
              </h1>

              <p className="hero-entra hero-entra-2 mt-3 max-w-md text-[15px] leading-relaxed text-[var(--loja-muted)] sm:mt-5 sm:text-lg">
                Escolha seus doces favoritos e transforme um momento
                comum em uma lembrança especial.
                <span className="ml-1 text-[var(--loja-primary)]">♥</span>
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-3 sm:mt-6">
                <a
                  href="#produtos"
                  className="rounded-full bg-[var(--loja-primary)] px-6 py-3.5 text-sm font-extrabold text-white shadow-[0_8px_22px_rgba(232,94,105,.22)] transition hover:-translate-y-0.5 hover:bg-[color-mix(in_srgb,var(--loja-primary)_88%,black)]"
                >
                  Ver nossas doçuras
                </a>

                <span className="rounded-full border border-[var(--loja-line)] bg-white/80 px-4 py-3 text-xs font-bold text-[var(--loja-muted)]">
                  Preparado com carinho
                </span>
              </div>


              <div className="mt-5 hidden items-center gap-3 sm:flex">
                <div className="h-px w-10 bg-[var(--loja-primary)]" />

                <span className="text-[11px] font-extrabold uppercase tracking-[.13em] text-[var(--loja-muted)]">
                  Maré de Doçuras
                </span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[620px]">
              <div className="relative grid grid-cols-2 gap-3 sm:gap-4">
                <div className="group relative aspect-square overflow-hidden rounded-[28px] border-[5px] border-white bg-[var(--loja-soft)] shadow-[0_18px_45px_rgba(82,58,46,.16)] transition duration-500 hover:-translate-y-1">
                  <FotoHeroCarrossel fotos={FOTOS_BOLOS_MARE} />

                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-white/5" />

                  <span className="absolute bottom-3 left-3 max-w-[calc(100%-1rem)] truncate whitespace-nowrap rounded-full bg-white/95 px-1.5 py-1.5 text-[7.5px] font-extrabold uppercase tracking-normal min-[381px]:px-2.5 min-[381px]:text-[9px] min-[381px]:tracking-[.06em] sm:px-3 sm:text-[11px] sm:tracking-[.1em] text-[var(--loja-ink)] shadow-sm">
                    Feito para celebrar
                  </span>
                </div>

                <div className="group relative hidden aspect-square overflow-hidden rounded-[28px] border-[5px] border-white bg-[var(--loja-soft)] shadow-[0_18px_45px_rgba(82,58,46,.16)] transition duration-500 hover:-translate-y-1 sm:block">
                  {FOTOS_BOLOS_MARE[1] ? (
                    <img
                      src={FOTOS_BOLOS_MARE[1].image}
                      alt={FOTOS_BOLOS_MARE[1].name}
                      className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                    />
                  ) : (
                    <span aria-hidden="true" className="grid h-full w-full place-items-center bg-[var(--loja-soft)] font-display text-5xl text-[var(--loja-primary)]">♥</span>
                  )}

                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-white/5" />

                  <span className="absolute bottom-3 left-3 max-w-[calc(100%-1rem)] truncate whitespace-nowrap rounded-full bg-white/95 px-1.5 py-1.5 text-[7.5px] font-extrabold uppercase tracking-normal min-[381px]:px-2.5 min-[381px]:text-[9px] min-[381px]:tracking-[.06em] sm:px-3 sm:text-[11px] sm:tracking-[.1em] text-[var(--loja-ink)] shadow-sm">
                    Momentos especiais
                  </span>
                </div>

                <div className="group relative hidden aspect-square overflow-hidden rounded-[28px] border-[5px] border-white bg-[var(--loja-soft)] shadow-[0_18px_45px_rgba(82,58,46,.16)] transition duration-500 hover:-translate-y-1 sm:block">
                  {FOTOS_BOLOS_MARE[2] ? (
                    <img
                      src={FOTOS_BOLOS_MARE[2].image}
                      alt={FOTOS_BOLOS_MARE[2].name}
                      className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                    />
                  ) : (
                    <span aria-hidden="true" className="grid h-full w-full place-items-center bg-[var(--loja-soft)] font-display text-5xl text-[var(--loja-primary)]">♥</span>
                  )}

                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-white/5" />

                  <span className="absolute bottom-3 left-3 max-w-[calc(100%-1rem)] truncate whitespace-nowrap rounded-full bg-white/95 px-1.5 py-1.5 text-[7.5px] font-extrabold uppercase tracking-normal min-[381px]:px-2.5 min-[381px]:text-[9px] min-[381px]:tracking-[.06em] sm:px-3 sm:text-[11px] sm:tracking-[.1em] text-[var(--loja-ink)] shadow-sm">
                    No seu jeitinho
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setCakeCustomizerOpen(true)}
                  className="group relative flex aspect-square flex-col justify-between overflow-hidden rounded-[28px] border border-[color-mix(in_srgb,var(--loja-primary)_32%,white)] bg-gradient-to-br from-[color-mix(in_srgb,var(--loja-primary)_8%,white)] via-[var(--loja-bg)] to-[color-mix(in_srgb,var(--loja-secondary)_8%,white)] p-4 text-left shadow-[0_18px_45px_rgba(82,58,46,.12)] transition duration-500 hover:-translate-y-1 hover:shadow-[0_20px_48px_rgba(82,58,46,.18)] sm:p-7"
                >
                  <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full border-[18px] border-[color-mix(in_srgb,var(--loja-primary)_10%,transparent)]" />
                  <div className="pointer-events-none absolute -bottom-12 -left-12 h-32 w-32 rounded-full bg-[color-mix(in_srgb,var(--loja-primary)_14%,transparent)] blur-2xl" />

                  <div className="relative">
                    <span className="inline-flex max-w-full items-center whitespace-nowrap rounded-full bg-[var(--loja-primary)] px-1.5 py-1.5 text-[8px] font-extrabold uppercase tracking-normal text-white shadow-sm min-[381px]:px-2 min-[381px]:text-[9px] sm:px-2.5 sm:text-[11px] sm:tracking-wide">
                      <span className="max-[380px]:hidden">🎂 </span>Bolo personalizado
                    </span>
                  </div>

                  <div className="relative">
                    <h2 className="font-display text-[19px] font-bold leading-[1.08] text-[var(--loja-ink)] sm:text-3xl">
                      Monte seu bolo do seu jeito.
                    </h2>

                    <p className="mt-3 hidden text-xs leading-relaxed text-[var(--loja-muted)] sm:block sm:text-sm">
                      Escolha tamanho, massa, recheio e decoração e conte para a gente como você imaginou.
                    </p>
                  </div>

                  <span className="relative inline-flex w-full items-center justify-center whitespace-nowrap rounded-full bg-[var(--loja-primary)] px-1.5 py-2.5 text-[9px] font-extrabold text-white shadow-[0_8px_18px_rgba(232,94,105,.2)] transition group-hover:bg-[color-mix(in_srgb,var(--loja-primary)_88%,black)] min-[381px]:px-2 min-[381px]:text-[10px] sm:w-fit sm:px-4 sm:text-[11px]">
                    <span className="max-[380px]:hidden">🎨 </span>Montar meu bolo<span className="max-[380px]:hidden"> →</span>
                  </span>
                </button>
              </div>

              <div className="pointer-events-none absolute -bottom-3 -right-3 hidden h-16 w-16 rounded-full border border-[color-mix(in_srgb,var(--loja-primary)_30%,transparent)] sm:block" />

              <div className="pointer-events-none absolute -left-3 top-1/2 hidden h-6 w-6 -translate-y-1/2 rounded-full bg-[var(--loja-primary)] shadow-lg sm:block" />
            </div>
          </div>
        </section>
        </>
        ) : (
        <section className="relative overflow-hidden border-b border-[var(--loja-line)]">
          <FormasFlutuando />
          <div className="pointer-events-none absolute -left-28 -top-28 h-80 w-80 rounded-full bg-[color-mix(in_srgb,var(--loja-primary)_34%,transparent)] blur-3xl" />
          <div className="pointer-events-none absolute -bottom-32 -right-20 h-96 w-96 rounded-full bg-[color-mix(in_srgb,var(--loja-secondary)_30%,transparent)] blur-3xl" />

          <div className="relative mx-auto grid max-w-7xl items-center gap-5 px-4 py-5 sm:gap-8 sm:px-6 sm:py-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12 lg:py-14">
            <div className="relative z-10 max-w-xl">
              <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--loja-primary)_32%,white)] bg-[color-mix(in_srgb,var(--loja-primary)_8%,white)] px-3.5 py-2 text-[11px] font-extrabold uppercase tracking-[.13em] text-[color-mix(in_srgb,var(--loja-primary)_92%,black)] shadow-sm">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--loja-primary)]" />
                <span className="truncate">{storeName}</span>
              </span>

              <h1 className="hero-entra mt-3 font-display text-[40px] font-bold leading-[0.98] tracking-[-0.035em] text-[var(--loja-ink)] sm:mt-5 sm:text-6xl lg:text-[76px]">
                Nosso
                <span className="hero-sublinhado block text-[var(--loja-primary)]">
                  Cardápio
                </span>
                <span className="mt-1 block text-[0.52em] font-semibold text-[var(--loja-secondary)]">
                  feito pra <PalavraGirando palavras={["você", "celebrar", "presentear", "aproveitar"]} />
                </span>
              </h1>

              <p className="hero-entra hero-entra-2 mt-3 max-w-md text-[15px] leading-relaxed text-[var(--loja-muted)] sm:mt-5 sm:text-lg">
                Escolha seus favoritos e faça seu pedido direto por aqui.
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-3 sm:mt-6">
                <a
                  href="#produtos"
                  className="rounded-full bg-[var(--loja-primary)] px-6 py-3.5 text-sm font-extrabold text-white shadow-[0_8px_22px_rgba(0,0,0,.18)] transition hover:-translate-y-0.5 hover:bg-[color-mix(in_srgb,var(--loja-primary)_88%,black)]"
                >
                  Ver cardápio
                </a>

                <span className="rounded-full border border-[var(--loja-line)] bg-white/80 px-4 py-3 text-xs font-bold text-[var(--loja-muted)]">
                  Peça pelo cardápio
                </span>
              </div>


              <div className="mt-5 hidden items-center gap-3 sm:flex">
                <div className="h-px w-10 bg-[var(--loja-primary)]" />

                <span className="max-w-[70vw] truncate text-[11px] font-extrabold uppercase tracking-[.13em] text-[var(--loja-muted)]">
                  {storeName}
                </span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[620px]">
              {storeSettings?.coverUrl || storeLogo ? (
                <img
                  src={imagemLeve(storeSettings?.coverUrl || storeLogo || "", 1200)}
                  onError={fotoFallback(storeSettings?.coverUrl || storeLogo)}
                  alt={storeName}
                  className="aspect-[16/9] w-full rounded-[28px] sm:aspect-[4/3] border-[5px] border-white object-cover shadow-[0_18px_45px_rgba(82,58,46,.16)]"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="grid aspect-[16/9] w-full place-items-center rounded-[28px] sm:aspect-[4/3] border-[5px] border-white bg-[var(--loja-primary)] font-display text-8xl font-semibold text-white shadow-[0_18px_45px_rgba(82,58,46,.16)]"
                >
                  {storeName.trim().charAt(0).toUpperCase() || "L"}
                </div>
              )}
            </div>
          </div>
        </section>
        )}

        {mostrarVitrine && destaquesTopo.length > 0 && (
          <section className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 sm:pt-7" aria-label="Destaques da loja">
            <div ref={destaquesRef}
              onScroll={(e) => { const el=e.currentTarget; setDestaqueAtivo(Math.round(el.scrollLeft/el.clientWidth)); }}
              onTouchStart={() => { destaquePausaRef.current = Date.now()+6000; }}
              className="flex snap-x snap-mandatory overflow-x-auto rounded-[26px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {destaquesTopo.map((product) => {
                const promo = product.promo_active && product.promo_price && product.price > product.promo_price;
                const selo = promo ? "🔥 Promoção" : product.is_new ? "✨ Novidade" : "⭐ Destaque";
                return (
                <button key={product.id} type="button" onClick={() => setSelectedProduct(product)}
                  className="group relative flex w-full shrink-0 snap-center items-center gap-4 overflow-hidden bg-gradient-to-r from-[var(--loja-primary)] to-[var(--loja-secondary)] p-4 text-left text-white sm:gap-6 sm:p-6">
                  <img src={imagemLeve(product.image, 320)} onError={fotoFallback(product.image)} alt={product.name}
                    className="h-20 w-20 shrink-0 rounded-[18px] border-2 border-white/60 object-cover sm:h-24 sm:w-24" />
                  <span className="min-w-0 flex-1">
                    <span className="inline-flex rounded-full bg-white px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-[var(--loja-primary)]">{selo}</span>
                    <strong className="mt-2 block truncate font-display text-2xl font-bold leading-tight sm:text-3xl">{product.name}</strong>
                    <span className="mt-1 block text-sm font-semibold text-white/85">
                      {promo ? <><s className="mr-2 opacity-75">{money(product.price)}</s>{money(product.promo_price as number)}</> : money(product.price)} · toque pra pedir
                    </span>
                  </span>
                  <span aria-hidden="true" className="hidden shrink-0 text-3xl font-bold transition group-hover:translate-x-1 sm:block">→</span>
                </button>);})}
            </div>
            {destaquesTopo.length > 1 && (
              <div className="mt-2 flex justify-center gap-1.5" aria-hidden="true">
                {destaquesTopo.map((p,i)=>(<span key={p.id} className={`h-1.5 rounded-full transition-all ${i===destaqueAtivo?"w-5 bg-[var(--loja-primary)]":"w-1.5 bg-[var(--loja-primary)]/30"}`} />))}
              </div>)}
          </section>
        )}

        <section
          id="produtos"
          className="mx-auto max-w-7xl px-4 py-6 pb-32 sm:px-6 sm:py-9"
        >
{temBoloPersonalizado && category === "Bolos" && (
  <div className="mb-5 overflow-hidden rounded-[28px] border border-[color-mix(in_srgb,var(--loja-primary)_32%,white)] bg-gradient-to-br from-[color-mix(in_srgb,var(--loja-primary)_8%,white)] via-[var(--loja-bg)] to-[color-mix(in_srgb,var(--loja-secondary)_8%,white)] shadow-[0_10px_30px_rgba(112,78,59,.08)]">
    <div className="relative p-5 sm:p-7">
      <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full border-[18px] border-[color-mix(in_srgb,var(--loja-primary)_10%,transparent)]" />
      <div className="pointer-events-none absolute -bottom-12 -left-8 h-24 w-24 rounded-full bg-[color-mix(in_srgb,var(--loja-secondary)_10%,transparent)]" />

      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-xl">
          <span className="inline-flex items-center rounded-full bg-[var(--loja-primary)] px-3.5 py-2 text-[11px] font-extrabold uppercase tracking-[.14em] text-white shadow-sm">
            ✨ Faça do seu jeito
          </span>

          <h2 className="mt-3 font-display text-2xl font-semibold leading-tight text-[var(--loja-ink)] sm:text-3xl">
            🎂 Monte seu bolo personalizado
          </h2>

          <p className="mt-2 max-w-lg text-sm leading-relaxed text-[var(--loja-muted)]">
            Escolha tamanho, massa, recheio, decoração e conte para a gente como você imaginou seu bolo.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCakeCustomizerOpen(true)}
          className="relative shrink-0 rounded-full bg-[var(--loja-primary)] px-6 py-3.5 text-sm font-extrabold text-white shadow-[0_8px_20px_rgba(232,94,105,.22)] transition hover:-translate-y-0.5 hover:bg-[color-mix(in_srgb,var(--loja-primary)_88%,black)]"
        >
          🎨 Montar meu bolo
        </button>
      </div>
    </div>
  </div>
)}
          
          <div className="sticky top-[76px] z-20 -mx-4 border-b border-[var(--loja-line)] bg-[color-mix(in_srgb,var(--loja-bg)_94%,transparent)] px-4 pb-3 pt-3 backdrop-blur-xl sm:-mx-6 sm:px-6">
            <label className="flex items-center gap-2.5 rounded-full border border-[var(--loja-line)] bg-white px-4 py-3 shadow-sm focus-within:border-[var(--loja-primary)]">
              <span aria-hidden="true" className="text-base">🔎</span>
              <input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder={isMare ? "Buscar uma doçura…" : "Buscar no cardápio…"}
                aria-label="Buscar no cardápio"
                className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-[var(--loja-ink)] outline-none placeholder:text-[var(--loja-muted)]"
              />
              {busca && (
                <button type="button" onClick={() => setBusca("")} aria-label="Limpar busca"
                  className="shrink-0 rounded-full bg-[var(--loja-soft)] px-2.5 py-1 text-xs font-extrabold text-[var(--loja-primary)]">
                  Limpar
                </button>
              )}
            </label>
            <div className="mt-3 overflow-x-auto [scrollbar-width:none]">
            <div className="flex w-max gap-2">
              {categories.map((item) => {
                const qtd = item === "Todos"
                  ? products.length
                  : item === "Mais pedidos"
                    ? products.filter((p) => p.featured).length
                    : products.filter((p) => p.category === item).length;
                return (
                <button
                  key={item}
                  onClick={(e) => {
                    setCategory(item);
                    e.currentTarget.scrollIntoView({ behavior: semMovimento() ? "auto" : "smooth", inline: "center", block: "nearest" });
                  }}
                  aria-pressed={category === item}
                  className={`toque whitespace-nowrap rounded-full px-4 py-2.5 text-xs font-extrabold transition sm:px-5 sm:text-sm ${
                    category === item
                      ? "scale-[1.04] bg-[var(--loja-primary)] text-white shadow-[0_6px_15px_rgba(232,94,105,.2)]"
                      : "border border-[#E6D9CD] bg-white text-[var(--loja-muted)] hover:border-[color-mix(in_srgb,var(--loja-primary)_52%,white)] hover:text-[var(--loja-primary)]"
                  }`}
                >
                  {item}
                  {qtd > 0 && (
                    <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
                      category === item ? "bg-white/25 text-white" : "bg-[var(--loja-soft)] text-[var(--loja-primary)]"
                    }`}>
                      {qtd}
                    </span>
                  )}
                </button>
                );
              })}
            </div>
            </div>
          </div>

          <div className="mb-5 mt-4 flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-[.11em] text-[var(--loja-muted)]">
              {visibleProducts.length}{" "}
              {isMare
                ? visibleProducts.length === 1
                  ? "doçura"
                  : "doçuras"
                : visibleProducts.length === 1
                  ? "item"
                  : "itens"}
            </p>

            <span className="ml-4 h-px flex-1 bg-[var(--loja-line)]" />
          </div>

          {!productsLoaded ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4" role="status" aria-label="Carregando cardápio">
              {[0,1,2,3].map((i) => (
                <div key={i} className="rounded-[24px] border border-[var(--loja-line)] bg-white p-3">
                  <div className="esqueleto aspect-square rounded-[18px]" style={{ background: "var(--loja-soft)" }} />
                  <div className="esqueleto mt-3 h-4 rounded-full" style={{ background: "var(--loja-border)" }} />
                  <div className="esqueleto mt-2 h-4 w-2/3 rounded-full" style={{ background: "var(--loja-soft)" }} />
                </div>
              ))}
            </div>
          ) : visibleProducts.length === 0 ? (
            <div className="rounded-[28px] border border-dashed border-[var(--loja-line)] bg-white/70 px-5 py-12 text-center">
              <span aria-hidden="true" className="text-4xl">
                🧺
              </span>
              <h2 className="mt-4 font-display text-2xl font-semibold text-[var(--loja-ink)]">
                {products.length === 0
                  ? "Cardápio em preparação"
                  : "Nada por aqui ainda"}
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[var(--loja-muted)]">
                {products.length === 0
                  ? isMare
                    ? "Nenhuma doçura disponível no momento. Volte daqui a pouco."
                    : "Esta loja ainda não cadastrou produtos no cardápio. Volte daqui a pouco."
                  : busca.trim()
                    ? `Nada encontrado para “${busca.trim()}”. Tente outro nome ou limpe a busca.`
                    : "Nenhum item nesta categoria por enquanto. Veja as outras categorias do cardápio."}
              </p>
            </div>
          ) : (
          <>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
            {(mostrarVitrine ? visibleProducts.slice(0, 8) : visibleProducts).map((product, i) => (
              <ProductCard
                key={product.id}
                product={product}
                onAdd={setSelectedProduct}
                storeOpen={storeOpen}
                index={i}
              />
            ))}
          </div>

          {mostrarVitrine && visibleProducts.length > 8 && (
            <aside className="reveal relative my-7 overflow-hidden rounded-[28px] border border-[color-mix(in_srgb,var(--loja-primary)_30%,white)] bg-gradient-to-br from-[color-mix(in_srgb,var(--loja-primary)_10%,white)] via-white to-[color-mix(in_srgb,var(--loja-secondary)_10%,white)] p-6 shadow-[0_14px_36px_-18px_var(--loja-primary)] sm:p-8" aria-label={`Sobre ${storeName}`}>
              <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-[color-mix(in_srgb,var(--loja-secondary)_16%,transparent)] blur-2xl" />
              <div className="relative flex flex-col items-start gap-5 sm:flex-row sm:items-center">
                {storeLogo ? (
                  <img src={imagemLeve(storeLogo, 240)} onError={fotoFallback(storeLogo)} alt={storeName}
                    className="h-20 w-20 shrink-0 rounded-full border-4 border-white object-cover shadow-md" />
                ) : (
                  <span aria-hidden="true" className="grid h-20 w-20 shrink-0 place-items-center rounded-full border-4 border-white bg-[var(--loja-primary)] font-display text-3xl font-bold text-white shadow-md">
                    {storeName.trim().charAt(0).toUpperCase() || "L"}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <span className="text-[11px] font-extrabold uppercase tracking-[.14em] text-[var(--loja-secondary)]">Conheça a loja</span>
                  <h2 className="mt-1 font-display text-3xl font-bold leading-tight text-[var(--loja-ink)]">{storeName}</h2>
                  <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[var(--loja-muted)]">
                    {isMare
                      ? "Doces artesanais feitos com amor, coragem e dedicação — escolha, peça por aqui e receba sem bagunça no WhatsApp."
                      : "Peça direto pelo cardápio: escolha, monte seu pedido e acompanhe tudo organizado, sem bagunça."}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs font-extrabold">
                    <span className={`rounded-full px-3 py-1.5 ${storeOpen ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
                      {storeOpen ? "🟢 Aberta agora" : "🔴 Fechada no momento"}
                      {storeOpen && storeSettings ? ` · preparo ~${storeSettings.prepMinutes} min` : ""}
                    </span>
                    {storeSettings && todayHoursLabel(storeSettings.openingHours) && (
                      <span className="rounded-full bg-white px-3 py-1.5 text-[var(--loja-muted)]">🕐 {todayHoursLabel(storeSettings.openingHours)}</span>
                    )}
                    <span className="rounded-full bg-white px-3 py-1.5 text-[var(--loja-muted)]">🛵 Entrega e retirada</span>
                    {(pixDinamicoAtivo || storeSettings?.pixKey) && (
                      <span className="rounded-full bg-white px-3 py-1.5 text-[var(--loja-muted)]">💠 Pix</span>
                    )}
                  </div>
                </div>
                {storeWhatsapp && (
                  <a href={`https://wa.me/${storeWhatsapp}`} target="_blank" rel="noreferrer"
                    className="shrink-0 rounded-full bg-[#25D366] px-5 py-3 text-sm font-extrabold text-white shadow-sm transition hover:-translate-y-0.5">
                    Falar com a loja
                  </a>
                )}
              </div>
            </aside>
          )}

          {mostrarVitrine && visibleProducts.length > 8 && (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
              {visibleProducts.slice(8).map((product, i) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onAdd={setSelectedProduct}
                  storeOpen={storeOpen}
                  index={i}
                />
              ))}
            </div>
          )}
          </>
          )}
        </section>

        <footer className="border-t border-[var(--loja-line)] bg-[color-mix(in_srgb,var(--loja-primary)_6%,white)]">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
            <div>
              <div className="flex items-center gap-3">
                {storeLogo ? (
                  <img src={imagemLeve(storeLogo, 160)} onError={fotoFallback(storeLogo)} alt={storeName}
                    className="h-12 w-12 rounded-full border-2 border-white object-cover shadow-sm" />
                ) : (
                  <span aria-hidden="true" className="grid h-12 w-12 place-items-center rounded-full border-2 border-white bg-[var(--loja-primary)] font-display text-xl font-bold text-white shadow-sm">
                    {storeName.trim().charAt(0).toUpperCase() || "L"}
                  </span>
                )}
                <strong className="font-display text-2xl font-bold leading-none tracking-tight text-[var(--loja-primary)]">{storeName}</strong>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[var(--loja-muted)]">
                {isMare
                  ? "Doces artesanais feitos com amor, coragem e dedicação."
                  : "Cardápio digital da loja: peça direto por aqui, sem bagunça."}
              </p>
              <p className="mt-2 text-sm font-semibold text-[var(--loja-muted)]">
                {storeOpen ? "🟢 Loja aberta" : "🔴 Loja fechada"}
                {storeSettings && todayHoursLabel(storeSettings.openingHours) ? ` · ${todayHoursLabel(storeSettings.openingHours)}` : ""}
                {storeOpen && storeSettings ? ` · preparo ~${storeSettings.prepMinutes} min` : ""}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <BotaoCompartilharLoja storeName={storeName} />
                {storeWhatsapp && (
                  <a href={`https://wa.me/${storeWhatsapp}`} target="_blank" rel="noreferrer"
                    className="inline-flex rounded-full bg-[#25D366] px-4 py-2.5 text-sm font-bold text-white transition hover:-translate-y-0.5">
                    WhatsApp da loja
                  </a>
                )}
              </div>
            </div>

            <nav aria-label="Ajuda">
              <h3 className="text-xs font-extrabold uppercase tracking-[.13em] text-[var(--loja-secondary)]">Ajuda</h3>
              <ul className="mt-3 space-y-2 text-sm font-semibold text-[var(--loja-muted)]">
                <li><a href="#produtos" className="hover:text-[var(--loja-primary)]">Como pedir</a></li>
                <li><a href="#produtos" className="hover:text-[var(--loja-primary)]">Ver o cardápio</a></li>
                {storeWhatsapp && (
                  <li><a href={`https://wa.me/${storeWhatsapp}`} target="_blank" rel="noreferrer" className="hover:text-[var(--loja-primary)]">Falar com a loja</a></li>
                )}
                <li><button type="button" onClick={() => setLegalAberto("termos")} className="hover:text-[var(--loja-primary)]">Termos de uso</button></li>
              </ul>
            </nav>

            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-[.13em] text-[var(--loja-secondary)]">Informações</h3>
              {isMare ? (
                <ul className="mt-3 space-y-1.5 text-sm font-semibold text-[var(--loja-muted)]">
                  {deliveryAreas.map((a) => (
                    <li key={a.name}>🛵 {a.name} · {money(a.fee)}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm font-semibold text-[var(--loja-muted)]">Entrega e retirada combinadas no pedido.</p>
              )}
              <ul className="mt-3 space-y-1.5 text-sm font-semibold text-[var(--loja-muted)]">
                {(pixDinamicoAtivo || storeSettings?.pixKey) && <li>💠 Pagamento no Pix</li>}
                {storeSettings?.acceptsCardOnDelivery !== false && <li>💳 Cartão na entrega</li>}
                {storeSettings?.acceptsCash !== false && <li>💵 Dinheiro</li>}
              </ul>
            </div>

            <nav aria-label="Legal e Máximo Menu">
              <h3 className="text-xs font-extrabold uppercase tracking-[.13em] text-[var(--loja-secondary)]">Legal</h3>
              <ul className="mt-3 space-y-2 text-sm font-semibold text-[var(--loja-muted)]">
                <li><button type="button" onClick={() => setLegalAberto("privacidade")} className="hover:text-[var(--loja-primary)]">Política de privacidade</button></li>
                <li><button type="button" onClick={() => setLegalAberto("cookies")} className="hover:text-[var(--loja-primary)]">Cookies</button></li>
                <li><button type="button" onClick={() => setLegalAberto("termos")} className="hover:text-[var(--loja-primary)]">Termos de uso</button></li>
              </ul>
              <a href="https://maximo-menu.pages.dev/" target="_blank" rel="noreferrer"
                className="mt-5 inline-flex items-center gap-2.5 rounded-2xl bg-[#111] px-4 py-3 text-left text-white shadow-sm transition hover:-translate-y-0.5">
                <img src="/maximo-menu-logo.svg" alt="Máximo Menu" className="h-9 w-9 rounded-full object-cover" />
                <span className="leading-tight">
                  <span className="block text-[10px] font-bold uppercase tracking-[.13em] text-white/60">Cardápio digital feito por</span>
                  <strong className="block text-sm font-extrabold">Máximo <span className="text-[#FF6A00]">Menu</span></strong>
                </span>
              </a>
              <p className="mt-2.5 text-sm font-semibold">
                <a href="https://instagram.com/maximomenu" target="_blank" rel="noreferrer" className="text-[var(--loja-primary)] hover:underline">
                  📷 @maximomenu no Instagram
                </a>
              </p>
            </nav>
          </div>
          <div className="border-t border-[var(--loja-line)] px-4 pb-28 pt-4 text-center text-xs font-semibold text-[var(--loja-muted)] sm:px-6">
            © {new Date().getFullYear()} {storeName} · Cardápio digital{" "}
            <a href="https://maximo-menu.pages.dev/" target="_blank" rel="noreferrer" className="font-extrabold text-[var(--loja-primary)] hover:underline">Máximo Menu</a>
          </div>
        </footer>
      </main>

      {itemCount > 0 && !cartOpen && (
        <div className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-24px)] max-w-xl -translate-x-1/2">
          <button
            key={sacolaPulso}
            onClick={() => setCartOpen(true)}
            className={`${sacolaPulso ? "sacola-pulso " : ""}toque flex w-full items-center gap-3 rounded-[20px] bg-[var(--loja-secondary)] p-3 text-left text-white shadow-[0_12px_35px_rgba(3,90,94,.35)] transition hover:-translate-y-0.5`}
          >
            <span className="relative grid h-11 w-11 place-items-center rounded-xl bg-white/15">
              <Icon name="bag" />
              <span key={itemCount} className="pop absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-[var(--loja-secondary)] bg-white px-1 text-[11px] font-extrabold leading-none text-[var(--loja-secondary)]">
                {itemCount}
              </span>
            </span>

            <span className="min-w-0 flex-1">
              <strong className="block text-sm">
                Meu pedido
              </strong>

              <span className="text-xs text-white/75">
                {itemCount}{" "}
                {itemCount === 1 ? "item" : "itens"} ·{" "}
                <NumeroAnimado value={total} format={money} />
              </span>
            </span>

            <span className="flex items-center gap-1 rounded-full bg-white px-4 py-2.5 text-xs font-extrabold text-[color-mix(in_srgb,var(--loja-secondary)_88%,black)]">
              Ver pedido
              <Icon name="chevron" size={14} />
            </span>
          </button>
        </div>
      )}

      {toast && !cartOpen && (
        <div key={toast.id} role="status" aria-live="polite"
          className="toast-entra fixed bottom-24 left-1/2 z-50 flex w-[calc(100%-32px)] max-w-md -translate-x-1/2 items-center gap-3 rounded-full bg-[var(--loja-ink)] py-2.5 pl-4 pr-2.5 text-white shadow-2xl">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-green-500 text-sm font-extrabold">✓</span>
          <span className="min-w-0 flex-1 truncate text-sm font-bold">{toast.texto}</span>
          <button type="button" onClick={() => { setToast(null); setCartOpen(true); }}
            className="toque shrink-0 rounded-full bg-white px-3.5 py-2 text-xs font-extrabold text-[var(--loja-ink)]">
            Ver pedido
          </button>
        </div>
      )}

      {mostrarTopo && !cartOpen && !selectedProduct && (
        <button type="button" aria-label="Voltar ao topo"
          onClick={() => window.scrollTo({ top: 0, behavior: semMovimento() ? "auto" : "smooth" })}
          className="toast-entra toque fixed bottom-24 right-4 z-40 grid h-11 w-11 place-items-center rounded-full border border-[var(--loja-line)] bg-white text-lg font-extrabold text-[var(--loja-primary)] shadow-lg">
          ↑
        </button>
      )}

      {selectedProduct && (
        <ProductModal
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
          onConfirm={addToCart}
        />
      )}

      {cartOpen && (
        <Cart
          items={cart}
          storeOpen={storeOpen}
          pixDinamicoAtivo={pixDinamicoAtivo}
          storeSettings={storeSettings}
          storeSettingsLoaded={!loadingStoreStatus}
          storeSlug={storeSlug}
          storeName={storeName}
          whatsappNumber={storeWhatsapp}
          onClose={() => setCartOpen(false)}
          onQuantity={(key, quantity) =>
            setCart((current) =>
              current.map((item) =>
                item.key === key
                  ? {
                      ...item,
                      quantity,
                    }
                  : item
              )
            )
          }
          onRemove={(key) =>
            setCart((current) =>
              current.filter((item) => item.key !== key)
            )
          }
        />
      )}
      {legalAberto && (
        <div className="fixed inset-0 z-50 grid place-items-end bg-black/45 p-0 sm:place-items-center sm:p-6" role="dialog" aria-modal="true"
          onClick={() => setLegalAberto(null)}>
          <div className="max-h-[86dvh] w-full max-w-lg overflow-y-auto rounded-t-[26px] bg-white p-6 shadow-2xl sm:rounded-[26px]"
            onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-display text-2xl font-bold text-[var(--loja-ink)]">
                {legalAberto === "privacidade" && "Política de privacidade"}
                {legalAberto === "cookies" && "Cookies"}
                {legalAberto === "termos" && "Termos de uso"}
              </h2>
              <button type="button" onClick={() => setLegalAberto(null)} aria-label="Fechar"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--loja-soft)] font-extrabold text-[var(--loja-primary)]">✕</button>
            </div>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-[var(--loja-muted)]">
              {legalAberto === "privacidade" && (<>
                <p>Os dados que você informa no pedido (nome, WhatsApp e endereço de entrega) são usados só para preparar, entregar e falar sobre o seu pedido nesta loja.</p>
                <p>Não vendemos seus dados. Pagamentos no Pix ou cartão são processados pelo provedor de pagamento da loja; a loja não guarda os dados do seu cartão.</p>
                <p>Para pedir correção ou exclusão dos seus dados, fale com a loja pelo WhatsApp{storeWhatsapp ? <> (<a className="font-bold text-[var(--loja-primary)]" href={`https://wa.me/${storeWhatsapp}`} target="_blank" rel="noreferrer">chamar agora</a>)</> : ""}.</p>
              </>)}
              {legalAberto === "cookies" && (<>
                <p>Este cardápio usa apenas o armazenamento essencial do navegador para funcionar — por exemplo, manter você conectado no painel e lembrar preferências do aparelho.</p>
                <p>Não usamos cookies de publicidade nem rastreamento de terceiros neste cardápio.</p>
              </>)}
              {legalAberto === "termos" && (<>
                <p>Ao fazer um pedido por este cardápio, você confirma os itens, valores e forma de entrega ou retirada mostrados na tela antes de concluir.</p>
                <p>Preços e disponibilidade podem mudar sem aviso; vale o que estiver no cardápio no momento do pedido. Com a loja fechada, novos pedidos ficam indisponíveis.</p>
                <p>Problemas com um pedido devem ser tratados direto com a loja pelo WhatsApp.</p>
              </>)}
            </div>
          </div>
        </div>
      )}
      {temBoloPersonalizado && cakeCustomizerOpen && (
  <CakeCustomizer
    onClose={() => setCakeCustomizerOpen(false)}
  />
)}
    </div>
  );
}