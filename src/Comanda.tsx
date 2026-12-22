import { createPortal } from "react-dom";

// Comanda 58mm pelo navegador (21/12/2026, só teste): área imprimível
// oculta na tela; ao imprimir, @media print mostra só ela em bobina de
// 58mm, margem 0, fonte mono legível pra cozinha/balcão.
// Funciona com qualquer impressora que o navegador enxerga (USB/rede no
// PC, impressora instalada no Android). Não promete Bluetooth no iPhone:
// lá o caminho é imprimir pelo PC/Android ou impressora de rede.

export type ComandaItem = {
  id?: number;
  product_name: string;
  quantity: number;
  unit_price: number;
  options?: string | null;
  subtotal?: number | null;
};

export type ComandaOrder = {
  id: number;
  created_at: string;
  customer_name: string;
  customer_phone?: string | null;
  order_type?: string | null;
  status?: string | null;
  total: number;
  payment_method?: string | null;
  payment_status?: string | null;
  address?: string | null;
  discount_amount?: number | null;
  delivery_fee?: number | null;
  scheduled_for?: string | null;
  // Pedido hoje não tem coluna de observações; se um dia tiver (notes/
  // observations), a comanda mostra sem precisar mudar aqui.
  notes?: string | null;
  observations?: string | null;
  order_items?: ComandaItem[] | null;
};

const brl = (v: number) =>
  `R$ ${Number(v || 0).toFixed(2).replace(".", ",")}`;

function dataHora(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("pt-BR", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function whats(raw: string) {
  const d = raw.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return raw;
}

// CSS da comanda. Na tela ela some (.comanda-print); na impressão, só ela
// aparece — e só quando o painel marcou body.comanda-imprimindo (pedido
// montado), pra um Ctrl+P comum não sair em branco.
export const COMANDA_CSS = `
.comanda-print{display:none}
.comanda-papel{width:58mm;max-width:58mm;margin:0 auto;background:#fff;color:#000;
  font-family:"JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,"Courier New",monospace;
  font-size:12px;line-height:1.4;padding:3mm 2.5mm 5mm;box-sizing:border-box;
  overflow-wrap:break-word}
.comanda-papel *{box-sizing:border-box}
.comanda-papel p{margin:0 0 1.4mm}
.comanda-loja{text-align:center;font-size:15px;font-weight:800;text-transform:uppercase}
.comanda-titulo{text-align:center;font-size:13px;font-weight:800;margin-top:1mm}
.comanda-centro{text-align:center}
.comanda-linha{border-top:1px dashed #000;margin:2.5mm 0}
.comanda-linha-forte{border-top:2px solid #000;margin:2.5mm 0}
.comanda-item{display:flex;justify-content:space-between;gap:2mm}
.comanda-item-nome{flex:1;min-width:0;font-weight:700}
.comanda-opcao{padding-left:4mm;font-size:11px}
.comanda-total{display:flex;justify-content:space-between;gap:2mm;
  font-size:16px;font-weight:800}
.comanda-pago{text-align:center;font-size:14px;font-weight:800;
  border:2px solid #000;padding:1.5mm;margin-top:2.5mm;text-transform:uppercase}
.comanda-cancelado{text-align:center;font-size:16px;font-weight:800;
  border:3px double #000;padding:2mm;margin:2.5mm 0;text-transform:uppercase}
@page{size:58mm auto;margin:0}
@media print{
  html,body{background:#fff!important;margin:0!important;padding:0!important}
  body.comanda-imprimindo>*:not(.comanda-print){display:none!important}
  .comanda-print{display:block!important;position:static;width:58mm;margin:0}
  .comanda-papel{margin:0}
}
`;

function Papel({ order, storeName, via }: { order: ComandaOrder; storeName: string; via?: string }) {
  const items = order.order_items ?? [];
  const subtotal = items.reduce(
    (s, i) => s + Number(i.subtotal ?? i.quantity * i.unit_price), 0);
  const desconto = Number(order.discount_amount ?? 0);
  const taxa = Number(order.delivery_fee ?? 0);
  const entrega = order.order_type === "delivery";
  const pago = order.payment_status === "paid";
  const obs = (order.notes || order.observations || "").trim();

  return (
    <div className="comanda-papel">
      <p className="comanda-loja">{storeName}</p>
      <p className="comanda-titulo">COMANDA · PEDIDO #{order.id}{via ? ` · ${via}` : ""}</p>
      <p className="comanda-centro">{dataHora(order.created_at)}</p>
      {order.status === "cancelled" && <p className="comanda-cancelado">Cancelado</p>}
      <div className="comanda-linha" />
      <p><b>Cliente:</b> {order.customer_name}</p>
      {order.customer_phone && <p><b>WhatsApp:</b> {whats(order.customer_phone)}</p>}
      <p><b>{entrega ? "ENTREGA" : "RETIRADA NO BALCÃO"}</b></p>
      {entrega && order.address && order.address !== "Retirada" && (
        <p>{order.address}</p>
      )}
      {order.scheduled_for && (
        <p><b>AGENDADO PARA:</b> {dataHora(order.scheduled_for)}</p>
      )}
      <div className="comanda-linha" />
      {items.map((item, idx) => (
        <div key={item.id ?? idx}>
          <div className="comanda-item">
            <span className="comanda-item-nome">
              {item.quantity}x {item.product_name}
            </span>
            <span>{brl(Number(item.subtotal ?? item.quantity * item.unit_price))}</span>
          </div>
          {item.quantity > 1 && (
            <p className="comanda-opcao">{brl(item.unit_price)} cada</p>
          )}
          {item.options && <p className="comanda-opcao">+ {item.options}</p>}
        </div>
      ))}
      {!items.length && <p>Sem itens registrados.</p>}
      <div className="comanda-linha" />
      {(desconto > 0 || taxa > 0) && (
        <>
          <div className="comanda-item"><span>Subtotal</span><span>{brl(subtotal)}</span></div>
          {desconto > 0 && (
            <div className="comanda-item"><span>Desconto</span><span>-{brl(desconto)}</span></div>
          )}
          {taxa > 0 && (
            <div className="comanda-item"><span>Taxa de entrega</span><span>{brl(taxa)}</span></div>
          )}
        </>
      )}
      <div className="comanda-total"><span>TOTAL</span><span>{brl(order.total)}</span></div>
      <div className="comanda-linha-forte" />
      <p><b>Pagamento:</b> {order.payment_method || "Não informado"}</p>
      <p className="comanda-pago">{pago ? "Pago" : "A pagar"}</p>
      {obs && (
        <>
          <div className="comanda-linha" />
          <p><b>Observações:</b> {obs}</p>
        </>
      )}
      <div className="comanda-linha" />
      <p className="comanda-centro">Obrigado!</p>
    </div>
  );
}

// Área imprimível: portal direto no body, oculta na tela. O painel monta
// o pedido, marca body.comanda-imprimindo e chama window.print().
// copies=2 (segunda via ligada): via da cozinha + 2ª via pra entrega na
// mesma impressão, separadas por corte/página.
export default function Comanda({ order, storeName, copies = 1 }: {
  order: ComandaOrder | null;
  storeName: string;
  copies?: number;
}) {
  if (!order) return null;
  return createPortal(
    <div className="comanda-print" aria-hidden="true">
      <style>{COMANDA_CSS}</style>
      <Papel order={order} storeName={storeName} via={copies > 1 ? "VIA DA COZINHA" : undefined} />
      {copies > 1 && (
        <div style={{ breakBefore: "page", pageBreakBefore: "always" }}>
          <Papel order={order} storeName={storeName} via="2ª VIA · ENTREGA" />
        </div>
      )}
    </div>,
    document.body,
  );
}

// Prévia visível na tela (aba Imprimir comanda): mesmo papel, sem portal.
export function ComandaPreview({ order, storeName }: {
  order: ComandaOrder;
  storeName: string;
}) {
  return (
    <div className="rounded-xl shadow-[0_10px_30px_-18px_rgba(0,0,0,.45)] overflow-hidden w-fit mx-auto max-w-full">
      <style>{COMANDA_CSS}</style>
      <Papel order={order} storeName={storeName} />
    </div>
  );
}
