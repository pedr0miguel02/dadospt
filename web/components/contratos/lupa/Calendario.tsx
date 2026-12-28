"use client";

/** Um ano de contratos num calendário: um quadrado por dia, mais escuro quando se assinaram mais. */
import { useState } from "react";

import { SeletorPeriodo } from "@/components/SeletorPeriodo";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const DIA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const MESES = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
const LIMITES = [0, 100, 400, 700, 1000];

export function Calendario({ anos }: { anos: { ano: number; dias: number[] }[] }) {
  const [ano, setAno] = useState(String(anos[Math.max(anos.length - 2, 0)].ano));
  const [k, setK] = useState<number | null>(null);
  const a = anos.find((x) => String(x.ano) === ano)!;
  const dia = (i: number) => new Date(Date.UTC(a.ano, 0, 1 + i));
  const inicio = (dia(0).getUTCDay() + 6) % 7; // segunda-feira primeiro
  const semanas = Math.ceil((inicio + a.dias.length) / 7);
  const max = Math.max(...a.dias);
  const topo = a.dias.indexOf(max);
  const cl = (v: number) => LIMITES.filter((l) => v > l).length;
  const m = k ?? topo;
  const primeiros = MESES.map((_, i) => Math.floor((inicio + Math.round((Date.UTC(a.ano, i, 1) - Date.UTC(a.ano, 0, 1)) / 86400000)) / 7));
  return (
    <div className="cl mc">
      <div className="cd-topo">
        <SeletorPeriodo legenda="Ano" opcoes={anos.map((x) => ({ valor: String(x.ano), rotulo: String(x.ano) }))} valor={ano} onMudar={(v) => { setAno(v); setK(null); }} />
        <p className="mc-quadro" aria-live="polite"><b>{DIA.format(dia(m)).replace(/^./, (c) => c.toUpperCase())}</b><span>{n(a.dias[m])} contratos{k === null ? ", o dia com mais no ano" : ""}</span></p>
      </div>
      <div className="cl-rolo" tabIndex={0} role="region" aria-label="Calendário do ano">
        <div className="cl-meses" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${semanas}, minmax(0, 1fr))` }}>{MESES.map((t, i) => <span key={t} style={{ gridColumnStart: primeiros[i] + 1 }}>{t}</span>)}</div>
        <div className="cl-grelha" role="img" aria-label={`Contratos assinados em cada dia de ${a.ano}. O dia com mais foi ${DIA.format(dia(topo))}, com ${n(max)}.`} style={{ gridTemplateColumns: `repeat(${semanas}, minmax(0, 1fr))` }} onPointerLeave={() => setK(null)}
          onPointerMove={(e) => { const alvo = (e.target as HTMLElement).dataset.i; if (alvo) setK(Number(alvo)); }} onPointerDown={(e) => { const alvo = (e.target as HTMLElement).dataset.i; if (alvo) setK(Number(alvo)); }}>
          {Array.from({ length: inicio }, (_, i) => <i key={`v${i}`} className="cl-vazio" />)}
          {a.dias.map((v, i) => <i key={i} data-i={i} className={`mc-${cl(v)}${i === m ? " ativo" : ""}`} />)}
        </div>
      </div>
      <p className="mc-legenda"><span>Nenhum</span>{[0, 1, 2, 3, 4, 5].map((c) => <i key={c} className={`mc-${c}`} />)}<span>Mais de mil num dia</span></p>
    </div>
  );
}
