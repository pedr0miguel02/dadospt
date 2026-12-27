"use client";

/**
 * A fita dos anos: arrasta-se com o rato ou o dedo por baixo da agulha, com balanço, e encaixa no ano mais perto; um toque num ano leva
 * até lá. As barras são os nascimentos por mil habitantes, a faixa colorida é quem governava e as bandeiras marcam alguns anos.
 */
import { useCallback, useEffect, useRef, useState } from "react";

import type { DadosMaquina } from "@/lib/maquinaTipos";
import { useLargura } from "@/lib/useLargura";

export const MARCOS: { ano: number; rotulo: string }[] = [
  { ano: 1960, rotulo: "Censo" }, { ano: 1974, rotulo: "25 de Abril" }, { ano: 1986, rotulo: "Entrada na CEE" }, { ano: 1998, rotulo: "Expo 98" }, { ano: 2002, rotulo: "Notas de euro" }, { ano: 2011, rotulo: "Pedido de ajuda" }, { ano: 2020, rotulo: "Pandemia" },
];

const CURTO: Record<string, string> = { "Aníbal Cavaco Silva": "Cavaco Silva", "José Manuel Durão Barroso": "Durão Barroso", "Pedro Santana Lopes": "Santana Lopes", "Pedro Passos Coelho": "Passos Coelho", "Francisco Sá Carneiro": "Sá Carneiro", "Francisco Pinto Balsemão": "Balsemão", "Vasco Gonçalves": "V. Gonçalves" };
const curto = (n: string) => CURTO[n] ?? n.split(" ").at(-1)!;

export function Fita({ dados, ano, com, onAno }: { dados: DadosMaquina; ano: number; com: number; onAno: (a: number) => void }) {
  const [ref, L] = useLargura<HTMLDivElement>(1160);
  const { primeiro: min, ultimo: max } = dados;
  const PX = L < 620 ? 21 : 27;
  const [pos, setPos] = useState(ano);
  const vivo = useRef({ pos: ano, pedido: 0, arrasto: null as null | { x: number; p: number; t: number; v: number; mexeu: boolean; x0: number } });
  const [agarrada, setAgarrada] = useState(false);
  const por = useCallback((p: number) => {
    const q = Math.min(max, Math.max(min, p));
    vivo.current.pos = q;
    setPos(q);
    return Math.round(q);
  }, [min, max]);
  const ir = useCallback((alvo: number, avisa: boolean) => {
    cancelAnimationFrame(vivo.current.pedido);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { const a = por(alvo); if (avisa) onAno(a); return; }
    let antes = performance.now(), ultimo = Math.round(vivo.current.pos);
    const passo = (t: number) => {
      const dt = Math.min(48, t - antes); antes = t;
      const falta = alvo - vivo.current.pos;
      if (Math.abs(falta) < 0.012) { const a = por(alvo); if (avisa && a !== ultimo) onAno(a); return; }
      const a = por(vivo.current.pos + falta * (1 - Math.exp(-dt / 110)));
      if (avisa && a !== ultimo) { ultimo = a; onAno(a); }
      vivo.current.pedido = requestAnimationFrame(passo);
    };
    vivo.current.pedido = requestAnimationFrame(passo);
  }, [por, onAno]);
  // O ano pode mudar noutro sítio da página (um gráfico, as setas): a fita vai atrás
  useEffect(() => { if (!vivo.current.arrasto && Math.round(vivo.current.pos) !== ano) ir(ano, false); }, [ano, ir]);
  useEffect(() => () => cancelAnimationFrame(vivo.current.pedido), []);
  const nat = dados.series.find((s) => s.id === "pt.populacao.natalidade-taxa");
  const valor = (a: number) => (nat ? nat.v[a - nat.de] ?? null : null);
  const maxN = Math.max(...(nat?.v.filter((v): v is number => v !== null) ?? [1]));
  const anos = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  // Quem governou mais dias em cada ano, em troços seguidos
  const trocos: { de: number; ate: number; cor: string; pm: string }[] = [];
  const dias = (g: { de: string; ate: string | null }, a: number) => Math.max(0, (Math.min(Date.parse(g.ate ?? "2100-01-01"), Date.UTC(a + 1, 0, 1)) - Math.max(Date.parse(g.de), Date.UTC(a, 0, 1))) / 864e5);
  for (const a of anos) {
    const gs = dados.politica[a]?.governos ?? [];
    if (!gs.length) continue;
    const pms = new Map<string, { d: number; cor: string }>();
    for (const g of gs) { const q = pms.get(g.pm) ?? { d: 0, cor: g.partidos[0]?.cor ?? "var(--tinta-3)" }; q.d += dias(g, a); pms.set(g.pm, q); }
    const [pm, q] = [...pms].sort((x, y) => y[1].d - x[1].d)[0];
    const u = trocos.at(-1);
    if (u && u.pm === pm) u.ate = a; else trocos.push({ de: a, ate: a, cor: q.cor, pm });
  }
  const largar = (e: React.PointerEvent) => {
    const d = vivo.current.arrasto;
    if (!d) return;
    vivo.current.arrasto = null;
    setAgarrada(false);
    if (!d.mexeu) {
      const r = e.currentTarget.getBoundingClientRect();
      ir(Math.min(max, Math.max(min, Math.round(vivo.current.pos + (e.clientX - r.left - r.width / 2) / PX))), true);
      return;
    }
    const v = performance.now() - d.t < 90 ? d.v : 0; // anos por milissegundo
    ir(Math.min(max, Math.max(min, Math.round(vivo.current.pos + v * 260))), true);
  };
  return (
    <div className="mq-fita" ref={ref} data-agarrada={agarrada || undefined} data-sem-dica
      onPointerDown={(e) => {
        if (e.button) return;
        cancelAnimationFrame(vivo.current.pedido);
        e.currentTarget.setPointerCapture(e.pointerId);
        vivo.current.arrasto = { x: e.clientX, x0: e.clientX, p: vivo.current.pos, t: performance.now(), v: 0, mexeu: false };
        setAgarrada(true);
      }}
      onPointerMove={(e) => {
        const d = vivo.current.arrasto;
        if (!d) return;
        if (!d.mexeu && Math.abs(e.clientX - d.x0) < 5) return;
        d.mexeu = true;
        const dx = (e.clientX - d.x) / PX, t = performance.now(), dt = Math.max(1, t - d.t);
        d.v = d.v * 0.6 + (-dx / dt) * 0.4; d.x = e.clientX; d.t = t;
        const antes = Math.round(vivo.current.pos), a = por(vivo.current.pos - dx);
        if (a !== antes) onAno(a);
      }}
      onPointerUp={largar} onPointerCancel={largar}
    >
      <div className="mq-pista" style={{ transform: `translate3d(${L / 2 - (pos - min + 0.5) * PX}px, 0, 0)`, width: anos.length * PX }} aria-hidden="true">
        {MARCOS.map((m) => <span key={m.ano} className="mq-bandeira" style={{ left: (m.ano - min + 0.5) * PX }}>{m.rotulo}</span>)}
        {anos.map((a) => {
          const v = valor(a);
          return (
            <span key={a} className={`mq-ano${a === ano ? " ativo" : ""}${a === com ? " com" : ""}`} style={{ left: (a - min) * PX, width: PX }}>
              <i style={{ height: v === null ? 2 : `${(v / maxN) * 100}%` }} />
              {((a % 5 === 0 && Math.abs(a - ano) > 2) || a === ano) && <b>{a}</b>}
            </span>
          );
        })}
        {trocos.map((t) => <span key={t.de} className="mq-governo" style={{ left: (t.de - min) * PX, width: (t.ate - t.de + 1) * PX - 2, background: t.cor, color: ["#f0912b", "#e8731a"].includes(t.cor) ? "#1f1003" : undefined }}>{(t.ate - t.de + 1) * PX > curto(t.pm).length * 7 + 8 ? curto(t.pm) : ""}</span>)}
      </div>
      <span className="mq-agulha" aria-hidden="true" />
      <input className="mq-cursor" type="range" min={min} max={max} step={1} value={ano} aria-label="Ano" onChange={(e) => onAno(Number(e.target.value))} />
    </div>
  );
}
