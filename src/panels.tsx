import { useState, type ReactNode } from "react";
import type { StoreInfo } from "./Intermediario";
import { CopyButton, NumberTicker } from "./components/componentes15";
import { toast } from "sonner";

// Três painéis separados por plano: shell, navegação e entrada próprios.
// A roupa (logo/cores/fonte) é sempre da loja; a estrutura é que evolui.
// Lógica e dados são reaproveitados por dentro — visual, não.

export type PanelSection = "products" | "orders" | "cakes" | "settings" | "gestao" | "crescimento" | "maximomenu";
type NavItem = { key: PanelSection; icon: string; label: string; badge?: number };
type ShellProps = {
  store: StoreInfo | null;
  section: PanelSection;
  onNavigate: (s: PanelSection) => void;
  gestaoTab?: GestaoTab;
  onGestaoTab?: (t: GestaoTab) => void;
  newOrders: number;
  pendingCakes: number;
  children: ReactNode;
};

function StoreHeader({ store, selo }: { store: StoreInfo | null; selo: string }) {
  return (
    <div className="flex items-center justify-between gap-3 min-w-0">
      <div className="flex items-center gap-3 min-w-0">
        {store?.logo_url
          ? <img src={store.logo_url} alt="" className="h-11 w-11 rounded-2xl object-cover shrink-0 border border-[var(--loja-border)]" />
          : <div className="h-11 w-11 rounded-2xl shrink-0 bg-[var(--loja-primary)] text-white grid place-items-center font-extrabold">{(store?.name ?? "L")[0]}</div>}
        <div className="min-w-0">
          <p className="font-extrabold truncate text-[#3F3530]">{store?.name ?? "Sua loja"}</p>
          <p className="text-[11px] uppercase tracking-wide font-bold text-[var(--loja-primary)]">{selo}</p>
        </div>
      </div>
    </div>
  );
}

function BottomNav({ items, section, onNavigate }: { items: NavItem[]; section: PanelSection; onNavigate: (s: PanelSection) => void }) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur border-t border-[var(--loja-border)]"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div className="mx-auto w-full max-w-[1760px] grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0,1fr))` }}>
        {items.map((it) => (
          <button key={it.key} onClick={() => onNavigate(it.key)}
            className={`relative py-2.5 text-[11px] font-bold min-w-0 ${section === it.key ? "text-[var(--loja-primary)]" : "text-gray-500"}`}>
            <span className="block text-lg leading-none">{it.icon}</span>
            <span className="block mt-1 truncate px-0.5">{it.label}</span>
            {!!it.badge && <span className="absolute top-1 right-1/2 translate-x-5 min-w-5 h-5 px-1 inline-flex items-center justify-center rounded-full bg-red-500 text-white text-[11px]">{it.badge}</span>}
            {section === it.key && <span className="absolute top-0 left-1/2 -translate-x-1/2 h-1 w-10 rounded-full bg-[var(--loja-primary)]" />}
          </button>
        ))}
      </div>
    </nav>
  );
}

// BÁSICO: painel enxuto, entrada em Produtos, menu simples no topo.
export function BasicoPanel({ store, section, onNavigate, newOrders, pendingCakes, children }: ShellProps) {
  const items: NavItem[] = [
    { key: "products", icon: "📦", label: "Produtos" },
    { key: "orders", icon: "🛍️", label: "Pedidos", badge: newOrders },
    { key: "cakes", icon: "🎂", label: "Bolos", badge: pendingCakes },
    { key: "settings", icon: "⚙️", label: "Configurações" },
    { key: "maximomenu", icon: "🦊", label: "Máximo Menu" },
  ];
  const lojaUrl = store?.slug && typeof window !== "undefined" ? window.location.origin + "/" + store.slug : "";
  return (
    <div className="min-w-0">
      <div className="mb-4"><StoreHeader store={store} selo="Painel da loja" /></div>
      {/* Resumo simples do Básico: contador animado + copiar link (sem gráfico — isso é do Intermediário) */}
      <div className="entrada-suave grid grid-cols-2 gap-2 sm:gap-3 mb-4">
        <div className="rounded-2xl border border-[var(--loja-border)] bg-[var(--loja-soft)] p-3 sm:p-4 min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-gray-500">Pedidos novos</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-[var(--loja-primary)] leading-tight"><NumberTicker value={newOrders} /></p>
          <p className="text-xs text-gray-500">esperando serem vistos</p>
        </div>
        <div className="rounded-2xl border border-[var(--loja-border)] bg-[var(--loja-soft)] p-3 sm:p-4 min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-gray-500">Bolos aguardando</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-[var(--loja-primary)] leading-tight"><NumberTicker value={pendingCakes} /></p>
          <p className="text-xs text-gray-500">pedidos de bolo personalizado</p>
        </div>
        {lojaUrl && (
          <div className="col-span-2 flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--loja-border)] bg-white p-3 sm:p-4 min-w-0">
            <p className="min-w-0 flex-1 text-sm font-bold break-all">🔗 {lojaUrl}</p>
            <CopyButton text={lojaUrl} label="Copiar link da loja" className="shrink-0"
              onCopied={() => toast.success("Link da loja copiado.")}
              onError={() => toast.error("O navegador não deixou copiar o link.")} />
          </div>
        )}
      </div>
      <div className="entrada-suave entrada-suave-2 grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-3 lg:gap-4 mb-6 lg:mb-8">
        {items.map((it) => (
          <button key={it.key} onClick={() => onNavigate(it.key)}
            className={`rounded-2xl px-2 py-3 text-[15px] sm:px-3 sm:py-4 lg:py-5 lg:text-base font-bold transition ${section === it.key ? "bg-[var(--loja-primary)] text-white shadow-sm" : "bg-[var(--loja-soft)] text-gray-700 border border-[var(--loja-border)]"}`}>
            {it.icon}<span className="block mt-1">{it.label}</span>
            {!!it.badge && <span className="inline-flex mt-1 min-w-5 h-5 items-center justify-center rounded-full bg-red-500 text-white text-[11px] px-1">{it.badge}</span>}
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}

// INTERMEDIÁRIO: idêntico à prévia aprovada — dark preto/laranja Máximo Menu,
// roupa da loja (--loja-*) por cima, sidebar agrupada no desktop,
// topbar + bottom nav (Dashboard/Pedidos/Finanças/Clientes/Mais) no celular.
export type GestaoTab = "dashboard"|"relatorio"|"financas"|"clientes"|"cupons"|"fidelidade"|"agendamento"|"meta"|"cuidado"|"comanda"|"funcionarios";
const GRUPOS: [string,[string,string,PanelSection|GestaoTab][]][] = [
 ["Gestão",[["📊","Dashboard","dashboard"],["🛍️","Pedidos","orders"],["📈","Relatório de vendas","relatorio"],["💰","Finanças","financas"],["🎯","Meta do mês","meta"],["👥","Clientes","clientes"]]],
 ["Vender mais",[["🦊","Máximo Menu","maximomenu"],["🎟️","Cupons","cupons"],["⭐","Fidelidade","fidelidade"],["🗓️","Agendamento","agendamento"],["🧡","Cuidado R$ 39/mês","cuidado"]]],
 ["A loja (Básico)",[["📦","Produtos","products"],["🎂","Bolos personalizados","cakes"],["🖨️","Imprimir comanda","comanda"],["🧑‍🤝‍🧑","Funcionários","funcionarios"],["⚙️","Configurações","settings"]]],
];
function DarkShell({store,section,onNavigate,newOrders,pendingCakes,children,selo,premium,gestaoTab:gestaoTabProp,onGestaoTab}:ShellProps&{selo:string;premium?:boolean}){
 const [mais,setMais]=useState(false);
 const [gestaoTabInterna,setGestaoTabInterna]=useState<GestaoTab>("dashboard");
 // Aba da Gestão controlada pelo Admin: o clique grava a aba ANTES de montar
 // o Intermediario. Antes era CustomEvent disparado antes do listener existir
 // e o 1o clique em Imprimir comanda caía na Dashboard (bug 21/12).
 const gestaoTab=gestaoTabProp??gestaoTabInterna;
 const setGestaoTab=(t:GestaoTab)=>{ setGestaoTabInterna(t); onGestaoTab?.(t); };
 const act=(t:PanelSection|GestaoTab)=>{ setMais(false); if(["products","orders","cakes","settings","maximomenu"].includes(t)) onNavigate(t as PanelSection); else { setGestaoTab(t as GestaoTab); onNavigate("gestao"); } };
 const isActive=(t:string)=> section===t || (section==="gestao"&&gestaoTab===t);
 return (<div className="painel-previa pb-24 lg:pb-6">
  <div className="lg:grid lg:grid-cols-[272px_minmax(0,1fr)] xl:grid-cols-[288px_minmax(0,1fr)] lg:gap-6 xl:gap-8 items-start">
   <aside className="hidden lg:block sticky top-8 self-start max-h-[calc(100dvh-4rem)] overflow-y-auto rounded-3xl border border-[var(--loja-border)] bg-white/90 p-5">
     <StoreHeader store={store} selo={selo}/>
     <span className="pv-pill mt-3 bg-[rgba(255,106,0,.13)] border border-[rgba(255,106,0,.35)] text-[#ff8a2a] uppercase">{premium?"Plano Premium":"Plano Intermediário"}</span>
     {premium&&<button onClick={()=>onNavigate("crescimento")} className={`mt-4 w-full text-left rounded-xl px-3 py-2.5 text-sm font-bold ${section==="crescimento"?"bg-[var(--loja-primary)] text-white":"text-[#7a6a63]"}`}>🚀 Crescimento</button>}
     {GRUPOS.map(([g,items])=>(<div key={g} className="mt-5"><p className="text-[11px] uppercase tracking-[.12em] text-[#9a8a83] font-bold mb-1">{g}</p>
       {items.map(([icon,label,key])=>(<button key={key} onClick={()=>act(key)} className={`w-full flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-bold text-left ${isActive(key)?"bg-[var(--loja-primary)] text-white shadow":"text-[#7a6a63]"}`}>{icon} {label}{key==="orders"&&!!newOrders&&<span className="ml-auto rounded-full bg-[var(--loja-primary)] text-white text-[11px] px-2">{newOrders}</span>}</button>))}
     </div>))}
     <div className="mt-6 rounded-2xl border border-dashed border-[var(--loja-border)] p-3 text-xs text-[#7a6a63]"><b className="text-[#3f3530]">Máximo Menu</b><br/>Tudo do Básico continua aqui — o Intermediário só soma gestão por cima.</div>
   </aside>
   <div className="min-w-0">
     <div className="lg:hidden flex items-center justify-between gap-3 mb-5"><StoreHeader store={store} selo={selo}/><span className="pv-pill bg-[rgba(255,106,0,.13)] border border-[rgba(255,106,0,.35)] text-[#ff8a2a] uppercase whitespace-nowrap">{premium?"Premium":"Intermediário"}</span></div>
     {children}
   </div>
  </div>
  <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--loja-border)] bg-white/95 backdrop-blur" style={{paddingBottom:"env(safe-area-inset-bottom)"}}>
   <div className="grid grid-cols-5">
    {([["📊","Dashboard","dashboard"],["🛍️","Pedidos","orders"],["💰","Finanças","financas"],["👥","Clientes","clientes"]] as [string,string,PanelSection|GestaoTab][]).map(([icon,label,key])=>(
     <button key={key} onClick={()=>act(key)} className={`relative py-2.5 text-[10px] leading-tight tracking-tight font-bold px-0 whitespace-nowrap ${isActive(key)?"text-[var(--loja-primary)]":"text-[#7a6a63]"}`}><span className="block text-xl">{icon}</span>{label}{key==="orders"&&!!newOrders&&<span className="absolute top-1 right-1/2 translate-x-5 min-w-5 h-5 px-1 inline-flex items-center justify-center rounded-full bg-[var(--loja-primary)] text-white text-[11px]">{newOrders}</span>}</button>))}
    <button onClick={()=>setMais(true)} className="py-2.5 text-[11px] font-bold text-[#7a6a63]"><span className="block text-xl">☰</span>Mais</button>
   </div>
  </nav>
  {mais&&(<div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end" onClick={()=>setMais(false)}>
    <div className="w-full max-w-[520px] mx-auto rounded-t-3xl bg-white border border-[var(--loja-border)] p-5 max-h-[85vh] overflow-y-auto" onClick={(e)=>e.stopPropagation()}>
     <h3 className="text-lg font-extrabold">Menu do painel</h3><p className="text-sm text-[#7a6a63] mb-4">Tudo do Básico + a gestão do Intermediário</p>
     <div className="grid grid-cols-3 gap-2">
      {premium&&<button onClick={()=>{setMais(false);onNavigate("crescimento");}} className="rounded-2xl bg-[var(--loja-soft)] border border-[var(--loja-border)] p-3 text-xs font-bold text-[#3f3530]"><span className="block text-2xl mb-1">🚀</span>Crescimento</button>}
      {GRUPOS.flatMap(([,items])=>items).map(([icon,label,key])=>(<button key={key} onClick={()=>act(key)} className={`rounded-2xl border p-3 text-xs font-bold ${isActive(key)?"bg-[var(--loja-primary)] text-white border-transparent":"bg-[var(--loja-soft)] border-[var(--loja-border)] text-[#3f3530]"}`}><span className="block text-2xl mb-1">{icon}</span>{label}</button>))}
     </div>
    </div></div>)}
 </div>);
}
export function IntermediarioPanel(props:ShellProps){ return <DarkShell {...props} selo="Gestão e dinheiro"/>; }
export function PremiumPanel(props:ShellProps){ return <DarkShell {...props} selo="Premium · Crescimento" premium/>; }
