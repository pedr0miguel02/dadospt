"use client";

/**
 * Todas as áreas de um mapa numa escala: um ponto por concelho (ou distrito, ou região), com a cor que tem no mapa. Serve de legenda e
 * mostra onde está a maior parte. Passar por um ponto acende a área no mapa, e o contrário também.
 */
import { useMemo } from "react";

import "./enxame.css";

const W = 480, M = 10;

export function Enxame({ linhas, classe, classes, formatar, ativo, onAtivo, onEscolher, referencia, unidade }: {
  linhas: { codigo: string; nome: string; valor: number }[];
  classe: Map<string, number>;
  classes: { indice: number; rotulo: string }[];
  formatar: (v: number) => string;
  ativo: string | null;
  onAtivo: (c: string | null) => void;
  onEscolher: (c: string) => void;
  /** O valor do país (ou do continente), assinalado na escala. */
  referencia: { nome: string; valor: number } | null;
  unidade: string;
}) {
  const g = useMemo(() => {
    const vs = linhas.map((l) => l.valor);
    if (vs.length < 5) return null;
    const lo = Math.min(...vs), hi = Math.max(...vs), ord = [...vs].sort((a, b) => a - b), med = ord[Math.floor(ord.length / 2)];
    if (hi === lo) return null;
    // Quando poucas áreas têm valores muito maiores do que as outras (a população, por exemplo), a escala é logarítmica
    // Os zeros (valores pequenos que a fonte arredonda, por exemplo) ficam encostados ao princípio
    const menor = ord.find((v) => v > 0) ?? 1, zeros = ord.filter((v) => v === 0).length;
    const log = lo >= 0 && hi / (med || menor) > 7 && zeros < vs.length * 0.4, z = zeros ? 0.07 : 0;
    const t = (v: number) => (log ? (v <= 0 ? 0 : z + (1 - z) * (Math.log(v / menor) / Math.log(hi / menor))) : (v - lo) / (hi - lo));
    const r = vs.length > 150 ? 3.7 : vs.length > 40 ? 4.8 : 7;
    const x = (v: number) => M + t(v) * (W - 2 * M);
    // Cada ponto fica o mais perto possível da linha, sem tapar os que já lá estão
    const postos: { codigo: string; nome: string; valor: number; x: number; y: number }[] = [];
    for (const l of [...linhas].sort((a, b) => a.valor - b.valor)) {
      const px = x(l.valor), perto = postos.filter((p) => Math.abs(p.x - px) < 2 * r + 0.4);
      let y = 0;
      for (let k = 0; k < 400; k++) {
        const c = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * r * 0.5;
        if (perto.every((p) => (p.x - px) ** 2 + (p.y - c) ** 2 >= (2 * r + 0.4) ** 2)) { y = c; break; }
      }
      postos.push({ ...l, x: px, y });
    }
    const alto = Math.min(150, Math.max(40, Math.max(...postos.map((p) => Math.abs(p.y))) * 2 + 2 * r + 6));
    const cheio = Math.max(...postos.map((p) => Math.abs(p.y))) || 1, aperta = Math.min(1, (alto / 2 - r - 2) / cheio);
    const ticks = (() => {
      if (log) return Array.from({ length: 4 }, (_, i) => { const v = menor * (hi / menor) ** (i / 3), p = 10 ** Math.floor(Math.log10(v)); return i === 0 ? menor : i === 3 ? hi : Math.round(v / p) * p; });
      const b = (hi - lo) / 3, p = 10 ** Math.floor(Math.log10(b)), passo = [1, 2, 2.5, 5, 10].map((m) => m * p).find((q) => q >= b) ?? b, out: number[] = [];
      for (let v = Math.ceil(lo / passo) * passo; v <= hi + 1e-9; v += passo) out.push(Math.round(v * 1e6) / 1e6);
      return out;
    })();
    return { postos, r, alto, aperta, x, ticks: log && zeros ? [0, ...ticks.slice(1)] : ticks, log, lo, hi };
  }, [linhas]);
  if (!g) return null;
  const meio = g.alto / 2 + 16, a = ativo ? g.postos.find((p) => p.codigo === ativo) : null;
  const ref = referencia && referencia.valor >= g.lo && referencia.valor <= g.hi ? g.x(referencia.valor) : null;
  return (
    <figure className="exm">
      <svg viewBox={`0 0 ${W} ${g.alto + 42}`} role="img" aria-label={`Distribuição das ${linhas.length} áreas, de ${formatar(g.lo)} a ${formatar(g.hi)}`} onPointerLeave={() => onAtivo(null)}>
        {ref !== null && <><line x1={ref.toFixed(1)} x2={ref.toFixed(1)} y1={14} y2={g.alto + 18} className="exm-ref" /><text x={ref.toFixed(1)} y={10} className="exm-ref-nome" textAnchor={ref < 60 ? "start" : ref > W - 60 ? "end" : "middle"}>{referencia!.nome}</text></>}
        {g.postos.map((p) => (
          <circle key={p.codigo} cx={p.x.toFixed(1)} cy={(meio + p.y * g.aperta).toFixed(1)} r={g.r} className={`exm-p mapa-${(classe.get(p.codigo) ?? 0) + 1}`} data-fora={(ativo && ativo !== p.codigo) || undefined}
            onPointerEnter={(e) => { if (e.pointerType === "mouse") onAtivo(p.codigo); }} onClick={() => onEscolher(p.codigo)} data-dica={`${p.nome}: ${formatar(p.valor)} ${unidade}`} />
        ))}
        {a && <circle cx={a.x} cy={meio + a.y * g.aperta} r={g.r + 3} className="exm-ativo" />}
        <line x1={M} x2={W - M} y1={g.alto + 20} y2={g.alto + 20} className="exm-eixo" />
        {g.ticks.map((v, i) => { const x = g.x(v); return <text key={v} x={x.toFixed(1)} y={g.alto + 37} textAnchor={x < 34 ? "start" : x > W - 34 ? "end" : "middle"}>{i === 0 || i === g.ticks.length - 1 || g.ticks.length < 7 ? formatar(v) : ""}</text>; })}
      </svg>
      <ul className="exm-legenda">{classes.map((c) => <li key={c.indice}><i className={`mapa-${c.indice + 1}`} />{c.rotulo}</li>)}</ul>
      {g.log && <figcaption>Escala logarítmica: distâncias iguais correspondem a multiplicações iguais.</figcaption>}
    </figure>
  );
}
