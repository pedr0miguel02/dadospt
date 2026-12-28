"use client";

/**
 * O triângulo do voto: cada partido está mais perto do canto do que mais fez (a favor, contra ou abstenção). No meio, um terço de
 * cada. Escolhe-se de quem são as propostas, e os partidos mudam de sítio.
 */
import { useMemo, useState } from "react";

import { ListaPendente } from "@/components/ListaPendente";

import { SIMBOLO_GP, SimboloGrupo } from "./SimboloGrupo";

type Trio = [number, number, number];
const L = 720, A = 610;
/** Com menos votações, as percentagens mudariam muito com um só voto: em vez do triângulo, diz-se quantas há. */
const MINIMO = 10;
const [FAV, CON, ABS] = [[L - 70, A - 60], [70, A - 60], [L / 2, 52]] as const;

export function Triangulo({ partidos, por, autores, inicial = "todos" }: { partidos: { sigla: string; nome: string }[]; por: Record<string, Record<string, Trio>>; autores: { valor: string; rotulo: string }[]; inicial?: string }) {
  const [autor, setAutor] = useState(inicial);
  const [ativo, setAtivo] = useState<string | null>(null);
  const pontos = useMemo(() => {
    const ps = partidos.filter((p) => p.sigla !== autor).flatMap((p) => {
      const t = por[autor]?.[p.sigla] ?? [0, 0, 0];
      const n = t[0] + t[1] + t[2];
      if (n < MINIMO) return [];
      const [f, a, c] = t.map((x) => x / n);
      const x = f * FAV[0] + c * CON[0] + a * ABS[0], y = f * FAV[1] + c * CON[1] + a * ABS[1];
      return [{ ...p, t, n, f, a, c, x0: x, y0: y, x, y }];
    });
    // Afastar os símbolos que ficariam uns por cima dos outros; um traço liga cada um ao seu lugar exato
    for (let v = 0; v < 160; v++) for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const [p, q] = [ps[i], ps[j]];
      const dx = q.x - p.x || 0.1 * (j - i), dy = q.y - p.y || 0.1, d = Math.hypot(dx, dy);
      if (d < 50) { const k = ((50 - d) / d) * 0.25; p.x -= dx * k; p.y = Math.min(p.y - dy * k, FAV[1] - 2); q.x += dx * k; q.y = Math.min(q.y + dy * k, FAV[1] - 2); }
    }
    return ps.map((p) => ({ ...p, x: +Math.max(26, Math.min(L - 26, p.x)).toFixed(1), y: +Math.max(26, Math.min(FAV[1] - 2, p.y)).toFixed(1) }));
  }, [partidos, por, autor]);
  const e = pontos.find((p) => p.sigla === ativo);
  const pc = (v: number) => `${Math.round(v * 100)} %`;
  if (!pontos.length) {
    const ha = Math.max(0, ...Object.values(por[autor] ?? {}).map((t) => t[0] + t[1] + t[2]));
    return (
      <div className="tv">
        {autores.length > 1 && <div className="tv-topo"><ListaPendente rotulo="Propostas de" valor={autor} opcoes={autores} onMudar={(v) => { setAutor(v); setAtivo(null); }} /></div>}
        <p className="tv-vazio">{ha === 0 ? "Ainda não foi votada nenhuma destas propostas." : `${ha === 1 ? "Só foi votada uma destas propostas" : `Só foram votadas ${ha} destas propostas`}.`} O gráfico aparece quando houver, pelo menos, {MINIMO} votações.</p>
      </div>
    );
  }
  const linha = (a: readonly [number, number], b: readonly [number, number], t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return (
    <div className="tv">
      <div className="tv-topo">
        {autores.length > 1 && <ListaPendente rotulo="Propostas de" valor={autor} opcoes={autores} onMudar={(v) => { setAutor(v); setAtivo(null); }} />}
        <p className="mc-quadro" aria-live="polite">{e ? <><b>{e.nome}</b><span>a favor {pc(e.f)}, abstenção {pc(e.a)}, contra {pc(e.c)}, em {e.n.toLocaleString("pt-PT", { useGrouping: "always" })} votações</span></> : <span>Cada partido está mais próximo do sentido de voto mais frequente. Passe o rato ou toque num para ver os valores.</span>}</p>
      </div>
      <div className="tv-corpo">
      <svg viewBox={`0 0 ${L} ${A}`} role="group" aria-label={`Como votou cada partido: ${pontos.map((p) => `${p.sigla}, a favor ${pc(p.f)}, abstenção ${pc(p.a)}, contra ${pc(p.c)}`).join("; ")}`} onPointerLeave={() => setAtivo(null)}>
        <defs><linearGradient id="tv-f" x1="0" x2="1"><stop offset="0" stopColor="#c8363a" stopOpacity="0.2" /><stop offset="0.5" stopColor="#8d98a6" stopOpacity="0.12" /><stop offset="1" stopColor="#1a7f4b" stopOpacity="0.22" /></linearGradient></defs>
        <path d={`M${FAV.join(" ")}L${CON.join(" ")}L${ABS.join(" ")}z`} className="tv-area" fill="url(#tv-f)" />
        {[0.25, 0.5, 0.75].map((t) => <g key={t} className="tv-grelha">{[[CON, FAV, ABS], [FAV, ABS, CON], [ABS, CON, FAV]].map(([a, b, c], k) => { const [p, q] = [linha(a, c, t), linha(b, c, t)]; return <line key={k} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} />; })}</g>)}
        <text x={FAV[0]} y={FAV[1] + 48} textAnchor="end" className="tv-canto tv-favor">Vota a favor</text>
        <text x={CON[0]} y={CON[1] + 48} className="tv-canto tv-contra">Vota contra</text>
        <text x={ABS[0]} y={ABS[1] - 18} textAnchor="middle" className="tv-canto">Abstém-se</text>
        {pontos.map((p) => Math.hypot(p.x - p.x0, p.y - p.y0) > 8 && <g key={p.sigla} data-gp={p.sigla} className="tv-fio"><line x1={p.x0} y1={p.y0} x2={p.x} y2={p.y} /><circle cx={p.x0} cy={p.y0} r={4.5} /></g>)}
        {pontos.map((p) => { const s = SIMBOLO_GP[p.sigla]; return (
          <g key={p.sigla} data-gp={p.sigla} className="orb-no" style={{ transform: `translate(${p.x}px, ${p.y}px)` }} tabIndex={0} role="img" aria-label={`${p.nome}: a favor ${pc(p.f)}, abstenção ${pc(p.a)}, contra ${pc(p.c)}`} onFocus={() => setAtivo(p.sigla)} onPointerEnter={() => setAtivo(p.sigla)}>
            <circle r={23} className="orb-bola" />
            {s && <image href={`/partidos/${s}.png`} x={-14} y={-14} width={28} height={28} preserveAspectRatio="xMidYMid meet" />}
          </g>); })}
      </svg>
      <ul className="tv-lista" onPointerLeave={() => setAtivo(null)}>
        {[...pontos].sort((p, q) => q.f - p.f).map((p) => (
          <li key={p.sigla} data-ativo={ativo === p.sigla ? "" : undefined} onPointerEnter={() => setAtivo(p.sigla)}>
            <span><SimboloGrupo sigla={p.sigla} altura={20} /><b>{p.sigla}</b><em>{pc(p.f)}</em></span>
            <i aria-hidden="true"><u style={{ width: `${p.f * 100}%` }} /><u style={{ width: `${p.a * 100}%` }} /><u style={{ width: `${p.c * 100}%` }} /></i>
          </li>
        ))}
      </ul>
      </div>
      <p className="tv-chave"><span><i />A favor</span><span><i />Abstenção</span><span><i />Contra</span></p>
    </div>
  );
}
