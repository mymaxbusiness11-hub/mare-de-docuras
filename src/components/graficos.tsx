/*
 * Gráficos shadcn Chart (Recharts), MIT — ver aviso em componentes15.tsx.
 * Arquivo separado pra carregar só na Gestão (não pesa a abertura).
 */
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/* ---------- 1/2/3 · shadcn Chart (Recharts) nas cores da loja ---------- */
function ChartTip({ active, payload, label, money = true }: any) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  return (
    <div className="rounded-xl border border-[var(--loja-border)] bg-white px-3 py-2 text-xs shadow-lg">
      <p className="font-extrabold">{label ?? p.name}</p>
      <p className="text-[#7a6a63]">{money ? brl(Number(p.value)) : `${p.value}×`}
        {p.payload?.total != null && !money ? ` · ${brl(Number(p.payload.total))}` : ""}</p>
    </div>
  );
}
export function SalesAreaChart({ data }: { data: { label: string; total: number }[] }) {
  return (
    <div className="h-44 lg:h-56 min-w-0" role="img" aria-label="Gráfico de área das vendas por dia">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 6, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="lojaArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--loja-primary)" stopOpacity={0.45} />
              <stop offset="100%" stopColor="var(--loja-primary)" stopOpacity={0.04} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--loja-border)" strokeDasharray="3 5" />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#9a8a83" }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={28} />
          <YAxis tick={{ fontSize: 11, fill: "#9a8a83" }} axisLine={false} tickLine={false} width={44}
            tickFormatter={(v: number) => v >= 1000 ? `${(v / 1000).toLocaleString("pt-BR")}k` : String(v)} />
          <Tooltip content={<ChartTip />} />
          <Area type="monotone" dataKey="total" name="Vendeu" stroke="var(--loja-primary)" strokeWidth={3}
            fill="url(#lojaArea)" dot={false} activeDot={{ r: 5, fill: "var(--loja-primary)", stroke: "#fff", strokeWidth: 2 }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
export function BestSellersBarChart({ data }: { data: { name: string; qty: number; total: number }[] }) {
  const rows = data.slice(0, 5).map((d) => ({ ...d, curto: d.name.length > 18 ? d.name.slice(0, 17) + "…" : d.name }));
  return (
    <div className="h-44 min-w-0" role="img" aria-label="Gráfico de barras dos mais vendidos">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 28, bottom: 0, left: 0 }}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="curto" width={104} tick={{ fontSize: 11, fill: "#7a6a63" }} axisLine={false} tickLine={false} />
          <Tooltip content={<ChartTip money={false} />} cursor={{ fill: "var(--loja-soft)" }} />
          <Bar dataKey="qty" name="Vendidos" radius={[0, 8, 8, 0]} barSize={18}
            label={{ position: "right", fontSize: 11, fontWeight: 800, fill: "#7a6a63", formatter: (v: any) => `${v}×` }}>
            {rows.map((_, i) => <Cell key={i} fill={i === 0 ? "var(--loja-primary)" : "var(--loja-secondary)"} fillOpacity={i === 0 ? 1 : 0.55 + (rows.length - i) * 0.08} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
const DONUT_COLORS = ["var(--loja-primary)", "var(--loja-secondary)",
  "color-mix(in srgb,var(--loja-primary) 45%,white)", "color-mix(in srgb,var(--loja-secondary) 45%,white)", "#c9b8b0"];
export function PaymentDonutChart({ data }: { data: { name: string; value: number }[] }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <div className="flex flex-wrap items-center gap-3 min-w-0">
      <div className="relative h-40 w-40 shrink-0 mx-auto sm:mx-0" role="img" aria-label="Gráfico donut de como pagam">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Tooltip content={<ChartTip />} />
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={52} outerRadius={76}
              paddingAngle={3} cornerRadius={7} stroke="#fff" strokeWidth={2}>
              {data.map((_, i) => <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />)}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 grid place-items-center pointer-events-none text-center">
          <div><p className="text-[11px] font-bold text-[#9a8a83]">TOTAL</p>
          <p className="font-extrabold text-sm">{brl(total)}</p></div>
        </div>
      </div>
      <ul className="flex-1 min-w-[150px] space-y-1.5 text-sm">
        {data.map((d, i) => (
          <li key={d.name} className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full shrink-0" style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />
            <span className="truncate">{d.name}</span>
            <b className="ml-auto whitespace-nowrap">{brl(d.value)} · {total ? Math.round(d.value / total * 100) : 0}%</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

