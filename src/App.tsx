import { useEffect, useMemo, useRef, useState } from "react";
import Admin from "./Admin";
import logoUrl from "./imports/ChatGPT_Image_24_de_set._de_2026__16_49_11.png";
import boloFlamengo from "./imports/IMG_7341.jpeg";
import boloAniversario from "./imports/IMG_7342.jpeg";
import boloAzul from "./imports/IMG_7343.jpeg";
import { supabase } from "./lib/supabase";


const WHATSAPP_NUMBER = "5521966836434";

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

function Header({
  onCart,
  storeOpen,
}: {
  onCart: () => void;
  storeOpen: boolean;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E9DDD1]/80 bg-[#FFF9F2]/95 backdrop-blur-xl">
      <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <img
            src={logoUrl}
            alt="Maré de Doçuras"
            className="h-14 w-14 rounded-2xl object-cover shadow-[0_5px_18px_rgba(232,94,105,.14)]"
          />

          <div className="leading-none">
            <strong className="font-display text-[22px] font-semibold text-[#E85E69]">
              Maré
            </strong>

            <span className="block text-[11px] font-bold uppercase tracking-[0.16em] text-[#079FA6]">
              de Doçuras
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`hidden items-center gap-1.5 rounded-full px-3 py-2 text-[10px] font-extrabold sm:inline-flex ${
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
          </span>

          <a
            href="#produtos"
            className="hidden text-sm font-semibold text-[#675952] transition hover:text-[#E85E69] sm:block"
          >
            Cardápio
          </a>

          <button
            onClick={onCart}
            className="rounded-full bg-[#079FA6] p-3 text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#078c92]"
            aria-label="Abrir meu pedido"
          >
            <Icon name="bag" size={19} />
          </button>

          <a
            href={`https://wa.me/${WHATSAPP_NUMBER}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#20BD5A]"
          >
            <Icon name="whatsapp" size={18} />
            <span className="hidden sm:inline">WhatsApp</span>
          </a>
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
    <div className="flex h-11 items-center rounded-full border border-[#E5D8CB] bg-white shadow-sm">
      <button
        className="grid h-11 w-11 place-items-center text-[#E85E69] transition hover:bg-[#FFF1F1] disabled:opacity-35"
        onClick={() => onChange(value - 1)}
        disabled={value <= 1}
        aria-label="Diminuir quantidade"
      >
        <Icon name="minus" size={17} />
      </button>

      <span className="w-8 text-center text-sm font-bold">{value}</span>

      <button
        className="grid h-11 w-11 place-items-center text-[#E85E69] transition hover:bg-[#FFF1F1]"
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
}: {
  product: Product;
  onAdd: (product: Product) => void;
  storeOpen: boolean;
}) {
  const basePrice = getProductBasePrice(product);

  const isPromotion =
    product.promo_active &&
    product.promo_price !== null &&
    Number(product.promo_price) > 0;

  return (
    <article className="group overflow-hidden rounded-[24px] border border-[#EFE5DC] bg-white shadow-[0_7px_24px_rgba(112,78,59,0.07)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_14px_34px_rgba(112,78,59,0.12)]">
      <div className="relative aspect-[1.12] overflow-hidden bg-[#f3ece6]">
        <img
          src={product.image}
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
              <span className="rounded-full bg-[#E85E69] px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[.08em] text-white shadow-sm">
                🔥 Promoção
              </span>
            )}

            {product.featured && (
              <span className="rounded-full bg-[#FFF4D6] px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[.08em] text-[#9A6A00] shadow-sm">
                ⭐ Mais pedido
              </span>
            )}

            {product.is_new && (
              <span className="rounded-full bg-[#E8F8F7] px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[.08em] text-[#078E95] shadow-sm">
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
      </div>

      <div className="flex min-h-[202px] flex-col p-4 sm:p-5">
        <h3 className="font-display text-[21px] font-semibold leading-tight text-[#3F3530] sm:text-2xl">
          {product.name}
        </h3>

        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#7D6D64] sm:text-sm">
          {product.description}
        </p>

        <div className="mt-auto pt-4">
          <span className="block text-[10px] font-bold uppercase tracking-[.08em] text-[#9B8A80]">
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
                className={`block text-lg sm:text-xl ${
                  isPromotion ? "text-[#E85E69]" : "text-[#079FA6]"
                }`}
              >
                {money(basePrice)}
              </strong>
            </div>

            <button
              disabled={product.soldOut || !storeOpen}
              onClick={() => onAdd(product)}
              className="rounded-full bg-[#E85E69] px-3 py-2.5 text-[11px] font-extrabold text-white transition hover:-translate-y-0.5 hover:bg-[#d94f5b] disabled:cursor-not-allowed disabled:bg-[#D8CEC7] sm:px-5 sm:text-sm"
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#332824]/50 p-0 backdrop-blur-[3px] sm:items-center sm:p-6"
      onMouseDown={(event) =>
        event.target === event.currentTarget && onClose()
      }
    >
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-[30px] bg-[#FFF9F2] shadow-2xl sm:max-w-lg sm:rounded-[30px]">
        <div className="relative h-48 overflow-hidden sm:h-56">
          <img
            src={product.image}
            alt=""
            className="h-full w-full object-cover"
          />

          <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />

          {isPromotion && (
            <span className="absolute bottom-4 left-4 rounded-full bg-[#E85E69] px-3 py-2 text-xs font-extrabold text-white shadow-sm">
              🔥 Promoção
            </span>
          )}

          <button
            onClick={onClose}
            className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white text-[#4B403A] shadow-md transition hover:scale-105"
            aria-label="Fechar"
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="p-5 sm:p-7">
          <p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[#E85E69]">
            Monte do seu jeito
          </p>

          <h2 className="mt-1 font-display text-3xl font-semibold text-[#3F3530]">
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
                isPromotion ? "text-[#E85E69]" : "text-[#079FA6]"
              }`}
            >
              {money(basePrice)}
            </p>
          </div>

          {product.flavors && (
            <section className="mt-6">
              <h3 className="mb-3 text-sm font-extrabold text-[#4B403A]">
                Escolha o sabor
              </h3>

              <div className="space-y-2">
                {product.flavors.map((item) => (
                  <label
                    key={item.name}
                    className={`flex items-center justify-between rounded-2xl border p-3.5 transition ${
                      item.soldOut
                        ? "cursor-not-allowed bg-[#F3ECE6] opacity-55"
                        : flavor?.name === item.name
                        ? "border-[#E85E69] bg-[#FFF1F1]"
                        : "border-[#E7DBD1] bg-white hover:border-[#E9A5AA]"
                    }`}
                  >
                    <span className="flex items-center gap-3 text-sm font-semibold">
                      <input
                        type="radio"
                        name="flavor"
                        checked={flavor?.name === item.name}
                        disabled={item.soldOut}
                        onChange={() => setFlavor(item)}
                        className="accent-[#E85E69]"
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
              <h3 className="mb-3 text-sm font-extrabold text-[#4B403A]">
                Que tal um adicional?
              </h3>

              <div className="space-y-2">
                {product.addOns.map((item) => (
                  <label
                    key={item.name}
                    className={`flex cursor-pointer items-center justify-between rounded-2xl border p-3.5 transition ${
                      addOns.some((chosen) => chosen.name === item.name)
                        ? "border-[#079FA6] bg-[#EDFAF9]"
                        : "border-[#E7DBD1] bg-white hover:border-[#8DD5D3]"
                    }`}
                  >
                    <span className="flex items-center gap-3 text-sm font-semibold">
                      <input
                        type="checkbox"
                        checked={addOns.some(
                          (chosen) => chosen.name === item.name
                        )}
                        onChange={() => toggleAddOn(item)}
                        className="accent-[#079FA6]"
                      />

                      {item.name}
                    </span>

                    <span className="text-xs font-bold text-[#079FA6]">
                      + {money(item.price)}
                    </span>
                  </label>
                ))}
              </div>
            </section>
          )}

          <div className="mt-7 flex items-center justify-between">
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[#94837A]">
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
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[#94837A]">
                Total
              </span>

              <strong
                className={`text-2xl ${
                  isPromotion ? "text-[#E85E69]" : "text-[#079FA6]"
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
            className="mt-6 w-full rounded-full bg-[#E85E69] py-4 text-sm font-extrabold text-white shadow-[0_8px_20px_rgba(232,94,105,.25)] transition hover:-translate-y-0.5 hover:bg-[#d94f5b]"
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

const MARE_PENDING_ORDER_KEY = "mare_pending_order";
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
  orderId: number,
  extra?: Partial<Omit<PendingOrder, "orderId" | "createdAt">>
) {
  localStorage.setItem(
    MARE_PENDING_ORDER_KEY,
    JSON.stringify({
      orderId,
      createdAt: Date.now(),
      ...extra,
    } satisfies PendingOrder)
  );
}

function getPendingOrder(): PendingOrder | null {
  try {
    const raw = localStorage.getItem(MARE_PENDING_ORDER_KEY);
    if (!raw) return null;

    const saved = JSON.parse(raw) as PendingOrder;

    if (
      !saved?.orderId ||
      !saved?.createdAt ||
      Date.now() - saved.createdAt > MARE_PENDING_ORDER_TTL
    ) {
      localStorage.removeItem(MARE_PENDING_ORDER_KEY);
      return null;
    }

    return saved;
  } catch {
    localStorage.removeItem(MARE_PENDING_ORDER_KEY);
    return null;
  }
}

function getPendingOrderId(): number | null {
  const saved = getPendingOrder();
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

// Lê is_open + pix_dinamico_ativo; se a coluna do interruptor ainda não
// existir no banco, cai para a leitura antiga só de is_open.
async function fetchStoreSettings(): Promise<{
  isOpen: boolean;
  pixDinamicoAtivo: boolean;
} | null> {
  const withFlag = await supabase
    .from("store_settings")
    .select("is_open,pix_dinamico_ativo")
    .eq("id", 1)
    .single();

  if (!withFlag.error && withFlag.data) {
    return {
      isOpen: Boolean(withFlag.data.is_open),
      pixDinamicoAtivo: Boolean(
        (withFlag.data as { pix_dinamico_ativo?: boolean })
          .pix_dinamico_ativo
      ),
    };
  }

  const legacy = await supabase
    .from("store_settings")
    .select("is_open")
    .eq("id", 1)
    .single();

  if (legacy.error || !legacy.data) return null;

  return {
    isOpen: Boolean(legacy.data.is_open),
    pixDinamicoAtivo: false,
  };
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
  payerEmail: string
): Promise<DynamicPixResponse> {
  const { data, error } = await supabase.functions.invoke(
    "mercadopago-pix",
    {
      body: {
        order_id: orderId,
        amount,
        payer_email: payerEmail.trim(),
      },
    }
  );

  if (error) throw error;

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
  installments?: number | string;
  identificationType?: string;
  identificationNumber?: string;
  cardholderEmail?: string;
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

async function fetchCardPublicKey(): Promise<string> {
  const { data, error } = await supabase.functions.invoke(
    "mercadopago-public-config",
    { method: "GET" }
  );
  if (error || !data?.public_key) {
    throw new Error("Loja sem conta Mercado Pago conectada.");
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
  data: CardFormData
): Promise<CardPaymentResult> {
  const { data: result, error } = await supabase.functions.invoke(
    "mercadopago-card",
    {
      body: {
        order_id: orderId,
        token: data.token,
        payment_method_id: data.paymentMethodId,
        payment_type: paymentType,
        installments:
          paymentType === "debit_card"
            ? 1
            : Number(data.installments || 1),
        payer_email: data.cardholderEmail,
        identification_type: data.identificationType || "CPF",
        identification_number: data.identificationNumber,
      },
    }
  );
  if (error || !result?.status) {
    throw new Error("Não conseguimos processar o cartão agora.");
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
      "Parcelamento não aceito neste cartão. Tente em 1x ou pague com Pix.",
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

function clearPendingOrder() {
  localStorage.removeItem(MARE_PENDING_ORDER_KEY);
}

function createPixPayload(amount: number, orderId: number) {
  const pixKey = "+5521966836434";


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
}: {
  items: CartItem[];
  onClose: () => void;
  onQuantity: (key: string, quantity: number) => void;
  onRemove: (key: string) => void;
  storeOpen: boolean;
  pixDinamicoAtivo: boolean;
  storeSettingsLoaded: boolean;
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
      const saved = getPendingOrder();
      if (!saved) return;

      const savedOrderId = Number(saved.orderId);

      // Pix dinâmico pendente com interruptor ligado: consulta o status
      // antes de reabrir o modal (a leitura anon de pedidos é fechada).
      if (saved.dynamic && pixDinamicoAtivo) {
        const savedTotal = Number(saved.total || 0);
        const status = await fetchPaymentStatus(savedOrderId);

        if (cancelled) return;

        if (status?.paymentStatus === "paid") {
          clearPendingOrder();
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
        clearPendingOrder();
        return;
      }

      const savedTotal = Number(savedOrder.total || 0);
      const savedPayload = createPixPayload(
        savedTotal,
        Number(savedOrder.id)
      );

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
        clearPendingOrder();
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

  const total = subtotal + deliveryFee;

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

    const whatsappWindow = window.open("about:blank", "_blank");

    if (!whatsappWindow) {
      alert("Permita a abertura de nova janela para continuar pelo WhatsApp.");
      return;
    }

    setReceiptUploading(true);

    try {
      const originalExtension = receiptFile.name.split(".").pop() || "jpg";
      const safeExtension = originalExtension.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const filePath = `receipts/${pixPayment.orderId}/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}.${safeExtension}`;

const { data: authData } = await supabase.auth.getSession();

console.log("Sessão no upload:", {
  temSessao: !!authData.session,
  role: authData.session?.user?.role ?? "anon",
});

      const { error: uploadError } = await supabase.storage
        .from("order-receipts")
        .upload(filePath, receiptFile, {
          cacheControl: "3600",
          upsert: false,
          contentType: receiptFile.type,
        });

      if (uploadError) {
        console.error("ERRO AO ENVIAR COMPROVANTE:", uploadError);
        whatsappWindow.close();
        alert(
          "Não foi possível enviar o comprovante. Tente novamente. Se o problema continuar, avise a loja."
        );
        return;
      }

const { data: listData, error: listError } = await supabase.storage
  .from("order-receipts")
  .list(filePath.substring(0, filePath.lastIndexOf("/")));

console.log("Teste de leitura:", {
  caminhoTestado: filePath,
  arquivosEncontrados: listData?.map((f) => f.name),
  erro: listError?.message,
});



      const { data: signedUrlData, error: signedUrlError } =
        await supabase.functions.invoke("gerar-link-comprovante", {
          body: { filePath },
        });

      console.log("Teste link assinado:", {
        filePath,
        signedUrl: signedUrlData?.signedUrl ? "Gerado" : "Não gerado",
        erro: signedUrlError?.message ?? signedUrlData?.error,
      });

      if (signedUrlError || !signedUrlData?.signedUrl) {
        console.error("ERRO AO GERAR LINK DO COMPROVANTE:", {
          erro: signedUrlError?.message,
          resposta: signedUrlData,
        });
        whatsappWindow.close();
        alert(
          "O comprovante foi enviado, mas não foi possível gerar o link de visualização. Tente confirmar novamente ou avise a loja."
        );
        return;
      }

     


const emoji = (code: number) => String.fromCodePoint(code);

const message = `Olá! ${emoji(0x1F49A)} Fiz o pagamento via Pix do meu pedido na Maré de Doçuras.

${emoji(0x1F4CB)} PEDIDO #${pixPayment.orderId}
${emoji(0x1F4B0)} VALOR: ${money(pixPayment.total)}

${emoji(0x1F464)} Nome: ${fields.name}
${emoji(0x1F4E6)} Forma de recebimento: ${
  method === "delivery" ? "Entrega" : "Retirada"
}

${emoji(0x1F9FE)} Comprovante do Pix (link válido por 24 horas):
${signedUrlData.signedUrl}

Gostaria de confirmar o pagamento e o pedido. Obrigado! ${emoji(0x1F49A)}`;




     const WHATSAPP_NUMBER = "5521966836434";

whatsappWindow.location.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
  message
)}`;

      clearPendingOrder();
    } catch (error) {
      whatsappWindow.close();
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
    clearPendingOrder();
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
        payerEmail
      );

      savePendingOrder(orderId, {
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
                "Não conseguimos gerar o Pix agora. Tente de novo ou fale com a loja pelo WhatsApp.",
            }
          : current
      );
    }
  };

  // Reserva: volta ao Pix manual com comprovante, no mesmo pedido.
  const useManualPixReserve = () => {
    if (!pixPayment) return;

    savePendingOrder(pixPayment.orderId);
    setPixCopied(false);
    setPixPayment({
      orderId: pixPayment.orderId,
      total: pixPayment.total,
      payload: createPixPayload(pixPayment.total, pixPayment.orderId),
    });
  };

  const openWhatsAppAfterDynamicPix = () => {
    if (!pixPayment) return;

    const message = `Olá! Fiz o pagamento via Pix do meu pedido na Maré de Doçuras.\n\nPEDIDO #${pixPayment.orderId}\nVALOR: ${money(pixPayment.total)}\nNome: ${fields.name}\nForma de recebimento: ${
      method === "delivery" ? "Entrega" : "Retirada"
    }\n\nPagamento confirmado na tela. Aguardo a confirmação do pedido. Obrigado!`;

    window.open(
      `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  // Cria pedido + itens no banco. Usado pelo Pix, WhatsApp e cartão.
  const insertOrderRecord = async (): Promise<{ id: number } | null> => {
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

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert({
        customer_name: fields.name.trim(),
        customer_phone: "",
        order_type: method,
        status: "new",
        total,
        payment_method: paymentMethodLabels[paymentMethod],
        address: addressText,
      })
      .select("id")
      .single();

    if (orderError || !order) {
      console.error("ERRO AO CRIAR PEDIDO:", orderError);
      alert("Não foi possível registrar o pedido. Tente novamente.");
      return null;
    }

    const orderItems = items.map((item) => {
      const unitPrice =
        getProductBasePrice(item.product) +
        (item.flavor?.price || 0) +
        item.addOns.reduce((sum, addOn) => sum + addOn.price, 0);

      const options = [
        item.flavor?.name ? `Sabor: ${item.flavor.name}` : "",
        item.addOns.length
          ? `Adicionais: ${item.addOns
              .map((a) => a.name)
              .join(", ")}`
          : "",
        item.product.promo_active &&
        item.product.promo_price !== null
          ? `Promoção: de ${money(
              item.product.price
            )} por ${money(item.product.promo_price)}`
          : "",
      ]
        .filter(Boolean)
        .join(" — ");

      return {
        order_id: order.id,
        product_id: item.product.id,
        product_name: item.product.name,
        quantity: item.quantity,
        unit_price: unitPrice,
        options,
        subtotal: unitPrice * item.quantity,
      };
    });

    const { error: itemsError } = await supabase
      .from("order_items")
      .insert(orderItems);

    if (itemsError) {
      console.error("ERRO AO SALVAR ITENS DO PEDIDO:", itemsError);
      alert(
        "O pedido foi criado, mas não conseguimos salvar os itens. Tente novamente."
      );
      return null;
    }

    return { id: Number(order.id) };
  };

  const finishOrder = async () => {
    if (!items.length) return;

    if (!fields.name.trim()) {
      document.getElementById("customer-name")?.focus();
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

    const currentStoreStatus = await fetchStoreSettings();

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

        savePendingOrder(orderId, {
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
            payerEmail
          );

          savePendingOrder(orderId, {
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
              "Não conseguimos gerar o Pix agora. Tente gerar de novo ou use a opção Não consegui pagar.",
          });
        }

        return;
      }

      savePendingOrder(Number(order.id));

      const payload = createPixPayload(total, Number(order.id));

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

    const message = `Olá! Gostaria de fazer um pedido na Maré de Doçuras.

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
      `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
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
    fetchCardPublicKey()
      .then((key) => {
        if (!cancelled) setCardPublicKey(key);
      })
      .catch(() => {
        if (!cancelled) {
          setCardConfigError(
            "Pagamento com cartão indisponível agora. Você pode pagar com Pix."
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [cardCheckoutActive, cardPublicKey]);

  // Monta o CardForm (campos seguros do Mercado Pago). Remonta se o total
  // mudar, para as parcelas acompanharem o valor.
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
            cardholderEmail: {
              id: "form-checkout__cardholderEmail",
              placeholder: "Seu e-mail",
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
      .catch(() => {
        if (!cancelled) {
          setCardConfigError(
            "Pagamento com cartão indisponível agora. Você pode pagar com Pix."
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
    if (!isValidEmail(fields.email)) {
      document.getElementById("form-checkout__cardholderEmail")?.focus();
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

    const currentStoreStatus = await fetchStoreSettings();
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
        { ...data, cardholderEmail: fields.email.trim() }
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
    const payerEmail = fields.email.trim();
    setCardResult(null);
    setPaymentMethod("pix");
    savePendingOrder(orderId, {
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
      const dynamicPix = await requestDynamicPix(orderId, total, payerEmail);
      savePendingOrder(orderId, {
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
          "Não conseguimos gerar o Pix agora. Tente gerar de novo ou use a opção Não consegui pagar.",
      });
    }
  };

  const openWhatsAppAfterCard = () => {
    if (!cardResult) return;
    const message = `Olá! Fiz o pagamento via cartão do meu pedido na Maré de Doçuras.\n\nPEDIDO #${cardResult.orderId}\nVALOR: ${money(cardResult.total)}\nNome: ${fields.name}\nForma de recebimento: ${
      method === "delivery" ? "Entrega" : "Retirada"
    }\n\nPagamento confirmado na tela. Aguardo a confirmação do pedido. Obrigado!`;
    window.open(
      `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  if (cardResult) {
    const approved = cardResult.status === "approved";
    const pending = cardResult.status === "pending";
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#332824]/50 p-4 backdrop-blur-[3px]">
        <div className="max-h-[88dvh] w-full max-w-sm overflow-y-auto rounded-[20px] bg-[#FFF9F2] shadow-2xl sm:max-h-[90dvh] sm:max-w-lg sm:rounded-[30px]">
          <div className="flex items-center justify-between border-b border-[#E9DDD1] px-4 py-3 sm:px-7 sm:py-5">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[#079FA6]">
                Pagamento via cartão
              </p>
              <h2 className="font-display text-2xl font-semibold text-[#3F3530] sm:text-3xl">
                Pedido #{cardResult.orderId}
              </h2>
            </div>
            <button
              onClick={onClose}
              className="grid h-10 w-10 place-items-center rounded-full border border-[#E5D8CB] bg-white"
              aria-label="Fechar"
            >
              <Icon name="close" />
            </button>
          </div>

          <div className="space-y-2 p-2 sm:space-y-4 sm:p-5">
            <div className="rounded-lg border border-[#BFE3E1] bg-[#EDFAF9] px-2.5 py-1.5 text-center sm:rounded-2xl sm:p-3">
              <span className="text-[10px] font-extrabold uppercase tracking-[.1em] text-[#078E95]">
                Valor exato do pedido
              </span>
              <strong className="mt-0.5 block text-xl text-[#079FA6] sm:text-2xl">
                {money(cardResult.total)}
              </strong>
            </div>

            {approved ? (
              <div className="rounded-lg border border-[#BFE3E1] bg-[#EDFAF9] p-6 text-center sm:rounded-2xl">
                <p className="text-3xl">✅</p>
                <h3 className="mt-2 font-display text-2xl font-semibold text-[#3F3530]">
                  Pagamento confirmado!
                </h3>
                <p className="mt-1 text-sm text-[#6E5D55]">
                  {cardResult.message}
                </p>
                <button
                  type="button"
                  onClick={openWhatsAppAfterCard}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-2.5 text-[13px] font-extrabold text-white shadow-sm transition hover:bg-[#20BD5A]"
                >
                  <Icon name="whatsapp" />
                  Avisar a loja no WhatsApp
                </button>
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
                <p className="mt-1 text-xs leading-snug text-[#6E5D55]">
                  {cardResult.message}
                </p>
                {!pending && (
                  <>
                    <button
                      type="button"
                      onClick={() => setCardResult(null)}
                      className="mt-3 flex w-full items-center justify-center rounded-full bg-[#079FA6] px-4 py-2.5 text-[13px] font-extrabold text-white transition hover:bg-[#078c92]"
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
              className="w-full rounded-full border border-[#E5D8CB] bg-white px-3 py-3 text-xs font-bold text-[#6E5D55] sm:text-sm"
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
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#332824]/50 p-4 backdrop-blur-[3px]">
        <div className="max-h-[88dvh] w-full max-w-sm overflow-y-auto rounded-[20px] bg-[#FFF9F2] shadow-2xl sm:max-h-[90dvh] sm:max-w-lg sm:rounded-[30px]">
          <div className="flex items-center justify-between border-b border-[#E9DDD1] px-4 py-3 sm:px-7 sm:py-5">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[#079FA6]">
                Pagamento via Pix
              </p>
              <h2 className="font-display text-2xl font-semibold text-[#3F3530] sm:text-3xl">
                Pedido #{pixPayment.orderId}
              </h2>
            </div>

            <button
              onClick={onClose}
              className="grid h-10 w-10 place-items-center rounded-full border border-[#E5D8CB] bg-white"
              aria-label="Fechar"
            >
              <Icon name="close" />
            </button>
          </div>

          <div className="space-y-2 p-2 sm:space-y-4 sm:p-5">
            <div className="rounded-lg border border-[#BFE3E1] bg-[#EDFAF9] px-2.5 py-1.5 text-center sm:rounded-2xl sm:p-3">
              <span className="text-[10px] font-extrabold uppercase tracking-[.1em] text-[#078E95]">
                Valor exato do pedido
              </span>

              <strong className="mt-0.5 block text-xl text-[#079FA6] sm:text-2xl">
                {money(pixPayment.total)}
              </strong>
            </div>

            {pixPayment.status === "loading" && (
              <div className="rounded-lg border border-[#E6DAD0] bg-white p-6 text-center sm:rounded-2xl">
                <p className="text-sm font-extrabold text-[#443A35]">
                  Gerando seu Pix…
                </p>
                <p className="mt-1 text-xs text-[#817168]">
                  Só um instante, não feche esta tela.
                </p>
              </div>
            )}

            {pixPayment.status === "waiting" && (
              <div className="rounded-lg border border-[#E6DAD0] bg-white p-2 sm:rounded-2xl sm:p-3">
                <h3 className="text-[13px] font-extrabold text-[#443A35] sm:text-sm">
                  Pague com Pix
                </h3>

                <div className="mt-2 text-center">
                  <p className="text-[10px] leading-snug text-[#817168] sm:text-xs">
                    Escaneie o QR Code pelo aplicativo do seu banco ou
                    copie o Pix abaixo. Assim que o pagamento cair, esta
                    tela confirma sozinha — sem comprovante.
                  </p>

                  {remainingMs !== null && (
                    <p className="mt-2 text-xs font-extrabold text-[#E85E69]">
                      Este Pix expira em {formatCountdown(remainingMs)}
                    </p>
                  )}

                  {dynamicQrUrl && (
                    <div className="mx-auto mt-2 flex w-fit max-w-full rounded-lg border border-[#E6DAD0] bg-white p-1 shadow-sm sm:mt-3 sm:rounded-2xl sm:p-2">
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
                    className="mx-auto mt-2 flex w-full items-center justify-center rounded-full bg-[#079FA6] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#078c92] sm:mt-3 sm:py-3 sm:text-sm"
                  >
                    {pixCopied
                      ? "✅ Pix copia e cola copiado!"
                      : "📋 Copiar Pix copia e cola"}
                  </button>
                  {pixCopied && (
                    <p
                      role="status"
                      className="mt-1.5 text-center text-[11px] font-bold text-[#078E95]"
                    >
                      Pix copiado para a área de transferência.
                    </p>
                  )}

                  <p
                    role="status"
                    className="mt-3 text-center text-xs font-bold text-[#078E95]"
                  >
                    Aguardando pagamento…
                  </p>
                </div>
              </div>
            )}

            {pixPayment.status === "confirmed" && (
              <div className="rounded-lg border border-[#BFE3E1] bg-[#EDFAF9] p-6 text-center sm:rounded-2xl">
                <p className="text-3xl">✅</p>
                <h3 className="mt-2 font-display text-2xl font-semibold text-[#3F3530]">
                  Pagamento confirmado!
                </h3>
                <p className="mt-1 text-sm text-[#6E5D55]">
                  Recebemos seu Pix de {money(pixPayment.total)}. Seu
                  pedido #{pixPayment.orderId} já está com a loja.
                </p>

                <button
                  type="button"
                  onClick={openWhatsAppAfterDynamicPix}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 py-2.5 text-[13px] font-extrabold text-white shadow-sm transition hover:bg-[#20BD5A]"
                >
                  <Icon name="whatsapp" />
                  Avisar a loja no WhatsApp
                </button>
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
                  className="mt-3 flex w-full items-center justify-center rounded-full bg-[#079FA6] px-4 py-2.5 text-[13px] font-extrabold text-white transition hover:bg-[#078c92]"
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
                  className="w-full rounded-full border border-[#E5D8CB] bg-white px-3 py-3 text-xs font-bold text-[#6E5D55] sm:text-sm"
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
                className="w-full rounded-full border border-[#E5D8CB] bg-white px-3 py-3 text-xs font-bold text-[#6E5D55] sm:text-sm"
              >
                  Cancelar Pix e voltar
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-full border border-[#E5D8CB] bg-white px-3 py-3 text-xs font-bold text-[#6E5D55] sm:text-sm"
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
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#332824]/50 p-4 backdrop-blur-[3px]">
        <div className="max-h-[88dvh] w-full max-w-sm overflow-y-auto rounded-[20px] bg-[#FFF9F2] shadow-2xl sm:max-h-[90dvh] sm:max-w-lg sm:rounded-[30px]">
          <div className="flex items-center justify-between border-b border-[#E9DDD1] px-4 py-3 sm:px-7 sm:py-5">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[#079FA6]">
                Pagamento via Pix
              </p>
              <h2 className="font-display text-2xl font-semibold text-[#3F3530] sm:text-3xl">
                Pedido #{pixPayment.orderId}
              </h2>
            </div>

            <button
              onClick={onClose}
              className="grid h-10 w-10 place-items-center rounded-full border border-[#E5D8CB] bg-white"
              aria-label="Fechar"
            >
              <Icon name="close" />
            </button>
          </div>

          <div className="space-y-2 p-2 sm:space-y-4 sm:p-5">
            <div className="rounded-lg border border-[#BFE3E1] bg-[#EDFAF9] px-2.5 py-1.5 text-center sm:rounded-2xl sm:p-3">
              <span className="text-[10px] font-extrabold uppercase tracking-[.1em] text-[#078E95]">
                Valor exato do pedido
              </span>

              <strong className="mt-0.5 block text-xl text-[#079FA6] sm:text-2xl">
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
                <p className="mt-1.5 break-words rounded-lg bg-white p-1.5 text-xs font-semibold text-[#6E5D55]">
                  Selecionado: {receiptFile.name}
                </p>
              )}
              <p className="mt-1.5 text-[10px] text-[#6E625C]">JPG, PNG, WEBP ou PDF · Máximo 10 MB</p>
            </div>

            <div className="rounded-lg border border-[#E6DAD0] bg-white p-2 sm:rounded-2xl sm:p-3">
              <h3 className="text-[13px] font-extrabold text-[#443A35] sm:text-sm">
                Pague com Pix
              </h3>

              <div className="mt-2 text-center">
                <p className="text-[10px] leading-snug text-[#817168] sm:text-xs">
                  Escaneie o QR Code pelo aplicativo do seu banco ou copie o Pix abaixo.
                  O valor é {money(pixPayment.total)}.
                </p>

                <div className="mx-auto mt-2 flex w-fit max-w-full rounded-lg border border-[#E6DAD0] bg-white p-1 shadow-sm sm:mt-3 sm:rounded-2xl sm:p-2">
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
                  className="mx-auto mt-2 flex w-full items-center justify-center rounded-full bg-[#079FA6] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#078c92] sm:mt-3 sm:py-3 sm:text-sm"
                >
                  {pixCopied ? "✅ Pix copia e cola copiado!" : "📋 Copiar Pix copia e cola"}
                </button>
                {pixCopied && (
                  <p role="status" className="mt-1.5 text-center text-[11px] font-bold text-[#078E95]">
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
              {receiptUploading ? "Enviando comprovante..." : "Confirmar e enviar pelo WhatsApp"}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={cancelPendingPix}
                className="w-full rounded-full border border-[#E5D8CB] bg-white px-3 py-3 text-xs font-bold text-[#6E5D55] sm:text-sm"
              >
                Cancelar Pix e voltar
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-full border border-[#E5D8CB] bg-white px-3 py-3 text-xs font-bold text-[#6E5D55] sm:text-sm"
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
      className="fixed inset-0 z-50 flex justify-end bg-[#332824]/45 backdrop-blur-[2px]"
      onMouseDown={(event) =>
        event.target === event.currentTarget && onClose()
      }
    >
      <aside className="flex h-full w-full max-w-[470px] flex-col bg-[#FFF9F2] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E9DDD1] px-5 py-5 sm:px-7">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[#E85E69]">
              Maré de Doçuras
            </p>

            <h2 className="font-display text-3xl font-semibold text-[#3F3530]">
              Meu pedido
            </h2>
          </div>

          <button
            onClick={onClose}
            className="grid h-10 w-10 place-items-center rounded-full border border-[#E5D8CB] bg-white transition hover:bg-[#FFF1F1]"
            aria-label="Fechar pedido"
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7">
          {!items.length ? (
            <div className="grid min-h-64 place-items-center text-center">
              <div>
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#FBE4E4] text-[#E85E69]">
                  <Icon name="bag" size={28} />
                </div>

                <h3 className="mt-4 font-display text-2xl font-semibold">
                  Sua sacola está vazia
                </h3>

                <p className="mt-1 text-sm text-[#817168]">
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
                          <h3 className="font-bold text-[#443A35]">
                            {item.product.name}
                          </h3>

                          <button
                            onClick={() => onRemove(item.key)}
                            className="text-[#AB9990] transition hover:text-[#E85E69]"
                            aria-label="Remover item"
                          >
                            <Icon name="trash" size={18} />
                          </button>
                        </div>

                        {isPromotion && (
                          <p className="mt-0.5 text-xs font-bold text-[#E85E69]">
                            🔥 Preço promocional
                          </p>
                        )}

                        {item.flavor && (
                          <p className="mt-0.5 text-xs text-[#817168]">
                            Sabor: {item.flavor.name}
                          </p>
                        )}

                        {!!item.addOns.length && (
                          <p className="truncate text-xs text-[#817168]">
                            +{" "}
                            {item.addOns
                              .map((item) => item.name)
                              .join(", ")}
                          </p>
                        )}

                        <div className="mt-2 flex items-center justify-between">
                          <div className="flex items-center rounded-full border border-[#E6DAD0]">
                            <button
                              onClick={() =>
                                item.quantity === 1
                                  ? onRemove(item.key)
                                  : onQuantity(
                                      item.key,
                                      item.quantity - 1
                                    )
                              }
                              className="grid h-7 w-7 place-items-center text-[#E85E69]"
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
                              className="grid h-7 w-7 place-items-center text-[#E85E69]"
                            >
                              <Icon name="plus" size={13} />
                            </button>
                          </div>

                          <strong
                            className={`text-sm ${
                              isPromotion
                                ? "text-[#E85E69]"
                                : "text-[#079FA6]"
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
                <h3 className="font-display text-2xl font-semibold text-[#3F3530]">
                  Como você deseja receber?
                </h3>

                <div className="mt-3 grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setMethod("delivery")}
                    className={`rounded-2xl border p-4 text-left transition ${
                      method === "delivery"
                        ? "border-[#E85E69] bg-[#FFF0F0] shadow-sm"
                        : "border-[#E6DAD0] bg-white hover:border-[#E9A5AA]"
                    }`}
                  >
                    <span className="block text-sm font-extrabold">
                      🚚 Entrega
                    </span>

                    <span className="mt-1 block text-xs text-[#817168]">
                      Escolha seu bairro
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMethod("pickup")}
                    className={`rounded-2xl border p-4 text-left transition ${
                      method === "pickup"
                        ? "border-[#E85E69] bg-[#FFF0F0] shadow-sm"
                        : "border-[#E6DAD0] bg-white hover:border-[#E9A5AA]"
                    }`}
                  >
                    <span className="block text-sm font-extrabold">
                      🏪 Retirada
                    </span>

                    <span className="mt-1 block text-xs text-[#817168]">
                      Sem taxa
                    </span>
                  </button>
                </div>
              </section>

              <section className="mt-7">
                <h3 className="font-display text-2xl font-semibold text-[#3F3530]">
                  Forma de pagamento
                </h3>

                <p className="mt-1 text-xs text-[#817168]">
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
                  ).map(([value, title, description]) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setPaymentMethod(value)}
                      className={`rounded-2xl border p-4 text-left transition ${
                        paymentMethod === value
                          ? "border-[#079FA6] bg-[#EDFAF9] shadow-sm"
                          : "border-[#E6DAD0] bg-white hover:border-[#8DD5D3]"
                      }`}
                    >
                      <span className="block text-sm font-extrabold">
                        {title}
                      </span>

                      <span className="mt-1 block text-xs text-[#817168]">
                        {description}
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              {cardCheckoutActive && (
                <section className="mt-5 rounded-[20px] border border-[#E6DAD0] bg-white p-4">
                  <h3 className="text-sm font-extrabold text-[#443A35]">
                    💳 Dados do cartão
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#817168]">
                    Pagamento seguro dentro da tela, direto na conta da
                    loja. O número do cartão não passa pelo nosso sistema.
                  </p>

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
                    <p className="mt-3 text-xs font-bold text-[#817168]">
                      Abrindo pagamento seguro…
                    </p>
                  ) : (
                    <form id="form-checkout" className="mt-3 grid grid-cols-2 gap-3">
                      <label className="col-span-2 block">
                        <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-[#817168]">
                          Número do cartão
                        </span>
                        <div
                          id="form-checkout__cardNumber"
                          className="input mp-secure-field"
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-[#817168]">
                          Validade
                        </span>
                        <div
                          id="form-checkout__expirationDate"
                          className="input mp-secure-field"
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-[#817168]">
                          CVV
                        </span>
                        <div
                          id="form-checkout__securityCode"
                          className="input mp-secure-field"
                        />
                      </label>

                      <label className="col-span-2 block">
                        <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-[#817168]">
                          Nome impresso no cartão
                        </span>
                        <input
                          id="form-checkout__cardholderName"
                          className="input w-full"
                          autoComplete="cc-name"
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-[#817168]">
                          Documento
                        </span>
                        <select
                          id="form-checkout__identificationType"
                          className="input w-full"
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-[#817168]">
                          CPF do titular
                        </span>
                        <input
                          id="form-checkout__identificationNumber"
                          className="input w-full"
                          inputMode="numeric"
                          autoComplete="off"
                        />
                      </label>

                      <label className="col-span-2 block">
                        <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-[#817168]">
                          Seu e-mail
                        </span>
                        <input
                          id="form-checkout__cardholderEmail"
                          type="email"
                          className="input w-full"
                          autoComplete="email"
                          value={fields.email}
                          onChange={(e) =>
                            updateField("email", e.target.value)
                          }
                        />
                      </label>

                      {paymentMethod === "credit_card" && (
                        <label className="col-span-2 block">
                          <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-[#817168]">
                            Parcelas
                          </span>
                          <select
                            id="form-checkout__installments"
                            className="input w-full"
                          />
                        </label>
                      )}
                      {paymentMethod === "debit_card" && (
                        <select
                          id="form-checkout__installments"
                          className="hidden"
                          aria-hidden="true"
                          tabIndex={-1}
                        />
                      )}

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

              <section className="mt-7">
                <h3 className="font-display text-2xl font-semibold text-[#3F3530]">
                  {method === "delivery"
                    ? "Dados da entrega"
                    : "Dados para retirada"}
                </h3>

                <div className="mt-3 grid grid-cols-2 gap-3">
                  <input
                    id="customer-name"
                    className="input col-span-2"
                    placeholder="Nome *"
                    value={fields.name}
                    onChange={(e) =>
                      updateField("name", e.target.value)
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
                  <div className="mt-3 rounded-2xl border border-[#BFE3E1] bg-[#EDFAF9] p-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-semibold text-[#3F3530]">
                        🚚 Entrega para {fields.district}
                      </span>

                      <strong className="text-sm text-[#079FA6]">
                        {money(deliveryFee)}
                      </strong>
                    </div>
                  </div>
                )}
              </section>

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

              <section className="mt-7 rounded-[20px] bg-[#EAF8F7] p-5">
                <h3 className="text-xs font-extrabold uppercase tracking-[.12em] text-[#078E95]">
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

                <div className="mt-2 flex justify-between text-sm">
                  <span>Total</span>

                  <strong className="text-base text-[#079FA6]">
                    {money(total)}
                  </strong>
                </div>

                <div className="mt-2 flex justify-between gap-4 text-sm">
                  <span>Pagamento</span>

                  <strong className="text-right">
                    {paymentMethodLabels[paymentMethod]}
                  </strong>
                </div>

                <p className="mt-4 border-t border-[#BFE3E1] pt-4 text-xs leading-relaxed text-[#56706E]">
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
          <div className="border-t border-[#E9DDD1] bg-white p-5 sm:px-7">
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

    const path = `requests/${fileName}`;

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

    const { data } = supabase.storage
      .from("cake-references")
      .getPublicUrl(path);

    return data.publicUrl;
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
        `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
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
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#332824]/55 backdrop-blur-[3px] sm:items-center sm:p-6"
      onMouseDown={(event) =>
        event.target === event.currentTarget && onClose()
      }
    >
      <div className="max-h-[94vh] w-full overflow-y-auto rounded-t-[30px] bg-[#FFF9F2] shadow-2xl sm:max-w-2xl sm:rounded-[30px]">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E9DDD1] bg-[#FFF9F2]/95 px-5 py-5 backdrop-blur-xl sm:px-7">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[.14em] text-[#E85E69]">
              Maré de Doçuras
            </p>

            <h2 className="font-display text-3xl font-semibold text-[#3F3530]">
              Monte seu bolo 🎂
            </h2>
          </div>

          <button
            onClick={onClose}
            className="grid h-10 w-10 place-items-center rounded-full border border-[#E5D8CB] bg-white transition hover:bg-[#FFF1F1]"
            aria-label="Fechar configurador"
          >
            <Icon name="close" />
          </button>
        </div>

        <div className="space-y-7 p-5 sm:p-7">
          <div className="rounded-[22px] border border-[#F3C8C9] bg-[#FFF0F0] p-5">
            <p className="text-sm leading-relaxed text-[#765C57]">
              Escolha os detalhes do seu bolo e envie sua solicitação.
              <strong className="text-[#D95360]">
                {" "}
                O valor apresentado é apenas o preço-base.
              </strong>{" "}
              A equipe confirmará o valor final de acordo com a
              decoração e os adicionais.
            </p>
          </div>

          <section>
            <h3 className="font-display text-2xl font-semibold text-[#3F3530]">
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
                      ? "border-[#E85E69] bg-[#FFF0F0] shadow-sm"
                      : "border-[#E6DAD0] bg-white hover:border-[#E9A5AA]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <strong className="block text-sm text-[#443A35]">
                        {item.name}
                      </strong>

                      <span className="mt-1 block text-xs text-[#817168]">
                        {item.servings}
                      </span>
                    </div>

                    <strong className="text-sm text-[#E85E69]">
                      {money(item.price)}
                    </strong>
                  </div>
                </button>
              ))}
            </div>
          </section>

          <section>
            <h3 className="font-display text-2xl font-semibold text-[#3F3530]">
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
                      ? "border-[#079FA6] bg-[#EDFAF9] text-[#078E95]"
                      : "border-[#E6DAD0] bg-white hover:border-[#8DD5D3]"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </section>

          <section>
            <h3 className="font-display text-2xl font-semibold text-[#3F3530]">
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
                      ? "border-[#079FA6] bg-[#EDFAF9] text-[#078E95]"
                      : "border-[#E6DAD0] bg-white hover:border-[#8DD5D3]"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </section>

          <section>
            <h3 className="font-display text-2xl font-semibold text-[#3F3530]">
              4. Quer algum adicional?
            </h3>

            <div className="mt-3 space-y-2">
              {cakeAddOns.map((item) => (
                <label
                  key={item}
                  className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-4 transition ${
                    addOns.includes(item)
                      ? "border-[#079FA6] bg-[#EDFAF9]"
                      : "border-[#E6DAD0] bg-white"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={addOns.includes(item)}
                    onChange={() => toggleAddOn(item)}
                    className="h-5 w-5 accent-[#079FA6]"
                  />

                  <span className="text-sm font-semibold text-[#443A35]">
                    {item}
                  </span>
                </label>
              ))}
            </div>
          </section>

          <section>
            <h3 className="font-display text-2xl font-semibold text-[#3F3530]">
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
                      ? "border-[#E85E69] bg-[#FFF0F0] text-[#D95360]"
                      : "border-[#E6DAD0] bg-white hover:border-[#E9A5AA]"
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
            <h3 className="font-display text-2xl font-semibold text-[#3F3530]">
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

            <p className="mt-2 text-xs leading-relaxed text-[#817168]">
              A data será analisada pela equipe antes da confirmação.
            </p>
          </section>

          <section>
            <h3 className="font-display text-2xl font-semibold text-[#3F3530]">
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
            <h3 className="font-display text-2xl font-semibold text-[#3F3530]">
              8. Foto de referência
            </h3>

            <p className="mt-1 text-xs leading-relaxed text-[#817168]">
              Se tiver uma inspiração, você pode enviar uma foto.
              É opcional.
            </p>

            <label className="mt-3 flex cursor-pointer flex-col items-center justify-center rounded-[22px] border-2 border-dashed border-[#E2D4C9] bg-white p-6 text-center transition hover:border-[#E9A5AA]">
              <span className="text-3xl">🖼️</span>

              <span className="mt-2 text-sm font-extrabold text-[#443A35]">
                Escolher imagem
              </span>

              <span className="mt-1 text-xs text-[#817168]">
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
              <div className="relative mt-4 overflow-hidden rounded-[22px] border border-[#E6DAD0] bg-white">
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
                  className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white text-[#443A35] shadow-md"
                >
                  <Icon name="close" size={17} />
                </button>
              </div>
            )}
          </section>

          <section>
            <h3 className="font-display text-2xl font-semibold text-[#3F3530]">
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

          <section className="rounded-[24px] bg-[#EAF8F7] p-5">
            <h3 className="text-xs font-extrabold uppercase tracking-[.12em] text-[#078E95]">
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

              <div className="mt-4 border-t border-[#BFE3E1] pt-4">
                <div className="flex items-center justify-between gap-4">
                  <span className="font-bold">
                    Preço-base
                  </span>

                  <strong className="text-xl text-[#079FA6]">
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
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#E85E69] py-4 text-sm font-extrabold text-white shadow-[0_8px_20px_rgba(232,94,105,.25)] transition hover:-translate-y-0.5 hover:bg-[#d94f5b] disabled:cursor-wait disabled:opacity-60"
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



export default function App() {
  if (window.location.pathname === "/admin") {
    return <Admin />;
  }

  const [category, setCategory] = useState("Todos");

  const [selectedProduct, setSelectedProduct] =
    useState<Product | null>(null);

  const [cartOpen, setCartOpen] = useState(() =>
    Boolean(getPendingOrderId())
  );

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cakeCustomizerOpen, setCakeCustomizerOpen] =
  useState(false);

  const [products, setProducts] =
    useState<Product[]>(fallbackProducts);

  const [storeOpen, setStoreOpen] = useState(true);

  const [pixDinamicoAtivo, setPixDinamicoAtivo] = useState(false);

  const [loadingStoreStatus, setLoadingStoreStatus] =
    useState(true);

  useEffect(() => {
    let cancelled = false;

    const loadStoreStatus = async () => {
      const settings = await fetchStoreSettings();

      if (!settings) {
        console.warn(
          "Não foi possível carregar o status da loja. Mantendo loja aberta."
        );

        if (!cancelled) {
          setStoreOpen(true);
          setPixDinamicoAtivo(false);
        }
      } else if (!cancelled) {
        setStoreOpen(settings.isOpen);
        setPixDinamicoAtivo(settings.pixDinamicoAtivo);
      }

      if (!cancelled) setLoadingStoreStatus(false);
    };

    loadStoreStatus();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadProducts = async () => {
      const { data: productRows, error: productsError } =
        await supabase
          .from("products")
          .select(
            "id,name,description,price,promo_active,promo_price,image_url,category,tag,sold_out,featured,is_new,sort_order"
          )
          .order("sort_order", { ascending: true })
          .order("id", { ascending: true });

      if (productsError || !productRows?.length) {
        if (productsError) {
          console.warn(
            "Não foi possível carregar produtos do Supabase. Usando os produtos locais.",
            productsError
          );
        }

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
        const localFallback = fallbackProducts.find(
          (item) => item.id === row.id
        );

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
            "https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=1000&q=90",

          category: row.category || "Doces",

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
  }, []);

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
  }, [products]);

  useEffect(() => {
    if (!categories.includes(category)) {
      setCategory("Todos");
    }
  }, [categories, category]);

  const visibleProducts = useMemo(
    () =>
      category === "Todos"
        ? products
        : category === "Mais pedidos"
        ? products.filter((product) => product.featured)
        : products.filter(
            (product) => product.category === category
          ),
    [category, products]
  );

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

    setSelectedProduct(null);
  };

  return (
    <div className="min-h-screen bg-[#FFF9F2] text-[#493E38]">
      <Header
        onCart={() => setCartOpen(true)}
        storeOpen={storeOpen}
      />

      <main>
        {!loadingStoreStatus && !storeOpen && (
          <div className="border-b border-red-100 bg-red-50 px-4 py-3 text-center text-sm font-semibold text-red-700">
            🔴 A loja está fechada no momento. Você pode consultar o
            cardápio, mas novos pedidos estão temporariamente
            indisponíveis.
          </div>
        )}

        {/* =========================================================
            TOPO 3 — HERO EDITORIAL COM COLAGEM DE FOTOS
           ========================================================= */}
        <section className="relative overflow-hidden border-b border-[#E9DDD1] bg-[#FFF9F2]">
          <div className="pointer-events-none absolute -left-28 -top-28 h-80 w-80 rounded-full bg-[#FFD9D8]/55 blur-3xl" />

          <div className="pointer-events-none absolute -bottom-32 -right-20 h-96 w-96 rounded-full bg-[#CBEFEC]/55 blur-3xl" />

          <div className="relative mx-auto grid max-w-7xl items-center gap-8 px-4 py-8 sm:px-6 sm:py-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12 lg:py-14">
            <div className="relative z-10 max-w-xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#F3C8C9] bg-[#FFF0F0] px-3.5 py-2 text-[10px] font-extrabold uppercase tracking-[.13em] text-[#D95360] shadow-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-[#E85E69]" />
                Feito com amor, coragem e dedicação
              </span>

              <h1 className="mt-5 font-display text-5xl font-semibold leading-[0.92] tracking-[-0.035em] text-[#3F3530] sm:text-6xl lg:text-[76px]">
                Nosso
                <span className="block text-[#E85E69]">
                  Cardápio
                </span>
              </h1>

              <p className="mt-5 max-w-md text-base leading-relaxed text-[#75655D] sm:text-lg">
                Escolha seus doces favoritos e transforme um momento
                comum em uma lembrança especial.
                <span className="ml-1 text-[#E85E69]">♥</span>
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href="#produtos"
                  className="rounded-full bg-[#E85E69] px-6 py-3.5 text-sm font-extrabold text-white shadow-[0_8px_22px_rgba(232,94,105,.22)] transition hover:-translate-y-0.5 hover:bg-[#d94f5b]"
                >
                  Ver nossas doçuras
                </a>

                <span className="rounded-full border border-[#E4D7CC] bg-white/80 px-4 py-3 text-xs font-bold text-[#786860]">
                  Preparado com carinho
                </span>
              </div>

              <div className="mt-7 flex items-center gap-3">
                <div className="h-px w-10 bg-[#E85E69]" />

                <span className="text-[10px] font-extrabold uppercase tracking-[.13em] text-[#9A8880]">
                  Maré de Doçuras
                </span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[620px]">
              <div className="relative grid grid-cols-2 gap-3 sm:gap-4">
                <div className="group relative aspect-square overflow-hidden rounded-[28px] border-[5px] border-white bg-[#eee5de] shadow-[0_18px_45px_rgba(82,58,46,.16)] transition duration-500 hover:-translate-y-1">
                  <img
                    src={boloFlamengo}
                    alt="Bolo decorado do Flamengo"
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  />

                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-white/5" />

                  <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-[.1em] text-[#4B403A] shadow-sm">
                    Feito para celebrar
                  </span>
                </div>

                <div className="group relative aspect-square overflow-hidden rounded-[28px] border-[5px] border-white bg-[#eee5de] shadow-[0_18px_45px_rgba(82,58,46,.16)] transition duration-500 hover:-translate-y-1">
                  <img
                    src={boloAniversario}
                    alt="Bolo de aniversário"
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  />

                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-white/5" />

                  <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-[.1em] text-[#4B403A] shadow-sm">
                    Momentos especiais
                  </span>
                </div>

                <div className="group relative aspect-square overflow-hidden rounded-[28px] border-[5px] border-white bg-[#eee5de] shadow-[0_18px_45px_rgba(82,58,46,.16)] transition duration-500 hover:-translate-y-1">
                  <img
                    src={boloAzul}
                    alt="Bolo azul decorado"
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  />

                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-white/5" />

                  <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-[.1em] text-[#4B403A] shadow-sm">
                    No seu jeitinho
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setCakeCustomizerOpen(true)}
                  className="group relative flex aspect-square flex-col justify-between overflow-hidden rounded-[28px] border border-[#F3C8C9] bg-gradient-to-br from-[#FFF0F0] via-[#FFF9F2] to-[#EDFAF9] p-5 text-left shadow-[0_18px_45px_rgba(82,58,46,.12)] transition duration-500 hover:-translate-y-1 hover:shadow-[0_20px_48px_rgba(82,58,46,.18)] sm:p-7"
                >
                  <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full border-[18px] border-[#E85E69]/10" />
                  <div className="pointer-events-none absolute -bottom-12 -left-12 h-32 w-32 rounded-full bg-[#FFD9D8]/40 blur-2xl" />

                  <div className="relative">
                    <span className="inline-flex items-center rounded-full bg-[#E85E69] px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-[.12em] text-white shadow-sm">
                      🎂 Bolo personalizado
                    </span>
                  </div>

                  <div className="relative">
                    <h2 className="font-display text-2xl font-semibold leading-[1.05] text-[#3F3530] sm:text-3xl">
                      Monte seu bolo do seu jeito.
                    </h2>

                    <p className="mt-3 text-xs leading-relaxed text-[#75655D] sm:text-sm">
                      Escolha tamanho, massa, recheio e decoração e conte para a gente como você imaginou.
                    </p>
                  </div>

                  <span className="relative inline-flex w-fit items-center rounded-full bg-[#E85E69] px-4 py-2.5 text-[11px] font-extrabold text-white shadow-[0_8px_18px_rgba(232,94,105,.2)] transition group-hover:bg-[#d94f5b]">
                    🎨 Montar meu bolo →
                  </span>
                </button>
              </div>

              <div className="pointer-events-none absolute -bottom-3 -right-3 hidden h-16 w-16 rounded-full border border-[#E85E69]/30 sm:block" />

              <div className="pointer-events-none absolute -left-3 top-1/2 hidden h-6 w-6 -translate-y-1/2 rounded-full bg-[#E85E69] shadow-lg sm:block" />
            </div>
          </div>
        </section>

        <section
          id="produtos"
          className="mx-auto max-w-7xl px-4 py-6 pb-32 sm:px-6 sm:py-9"
        >
{category === "Bolos" && (
  <div className="mb-5 overflow-hidden rounded-[28px] border border-[#F3C8C9] bg-gradient-to-br from-[#FFF0F0] via-[#FFF9F2] to-[#EDFAF9] shadow-[0_10px_30px_rgba(112,78,59,.08)]">
    <div className="relative p-5 sm:p-7">
      <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full border-[18px] border-[#E85E69]/10" />
      <div className="pointer-events-none absolute -bottom-12 -left-8 h-24 w-24 rounded-full bg-[#079FA6]/10" />

      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-xl">
          <span className="inline-flex items-center rounded-full bg-[#E85E69] px-3.5 py-2 text-[10px] font-extrabold uppercase tracking-[.14em] text-white shadow-sm">
            ✨ Faça do seu jeito
          </span>

          <h2 className="mt-3 font-display text-2xl font-semibold leading-tight text-[#3F3530] sm:text-3xl">
            🎂 Monte seu bolo personalizado
          </h2>

          <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#75655D]">
            Escolha tamanho, massa, recheio, decoração e conte para a gente como você imaginou seu bolo.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCakeCustomizerOpen(true)}
          className="relative shrink-0 rounded-full bg-[#E85E69] px-6 py-3.5 text-sm font-extrabold text-white shadow-[0_8px_20px_rgba(232,94,105,.22)] transition hover:-translate-y-0.5 hover:bg-[#d94f5b]"
        >
          🎨 Montar meu bolo
        </button>
      </div>
    </div>
  </div>
)}
          
          <div className="-mx-4 overflow-x-auto px-4 pb-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
            <div className="flex w-max gap-2">
              {categories.map((item) => (
                <button
                  key={item}
                  onClick={() => setCategory(item)}
                  className={`rounded-full px-4 py-2.5 text-xs font-extrabold transition sm:px-5 sm:text-sm ${
                    category === item
                      ? "bg-[#E85E69] text-white shadow-[0_6px_15px_rgba(232,94,105,.2)]"
                      : "border border-[#E6D9CD] bg-white text-[#75655D] hover:border-[#E9A5AA] hover:text-[#E85E69]"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-5 mt-2 flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-[.11em] text-[#9B8980]">
              {visibleProducts.length}{" "}
              {visibleProducts.length === 1
                ? "doçura"
                : "doçuras"}
            </p>

            <span className="ml-4 h-px flex-1 bg-[#EADFD5]" />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
            {visibleProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onAdd={setSelectedProduct}
                storeOpen={storeOpen}
              />
            ))}
          </div>
        </section>
      </main>

      {itemCount > 0 && !cartOpen && (
        <div className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-24px)] max-w-xl -translate-x-1/2">
          <button
            onClick={() => setCartOpen(true)}
            className="flex w-full items-center gap-3 rounded-[20px] bg-[#079FA6] p-3 text-left text-white shadow-[0_12px_35px_rgba(3,90,94,.35)] transition hover:-translate-y-0.5"
          >
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/15">
              <Icon name="bag" />
            </span>

            <span className="min-w-0 flex-1">
              <strong className="block text-sm">
                Meu pedido
              </strong>

              <span className="text-xs text-white/75">
                {itemCount}{" "}
                {itemCount === 1 ? "item" : "itens"} ·{" "}
                {money(total)}
              </span>
            </span>

            <span className="flex items-center gap-1 rounded-full bg-white px-4 py-2.5 text-xs font-extrabold text-[#078E95]">
              Ver pedido
              <Icon name="chevron" size={14} />
            </span>
          </button>
        </div>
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
          storeSettingsLoaded={!loadingStoreStatus}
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
      {cakeCustomizerOpen && (
  <CakeCustomizer
    onClose={() => setCakeCustomizerOpen(false)}
  />
)}
    </div>
  );
}