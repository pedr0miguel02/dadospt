"use client";

/** A média ou as negativas de cada disciplina desde 2008, numa folha quadriculada: um lápis desenha a linha da disciplina escolhida. */
import { useEffect, useMemo, useState } from "react";

import { ListaEscolha } from "@/components/ListaEscolha";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { curto, n0, n1, NIVEL, type Nivel, type NivelExame, nota } from "@/lib/examesTipos";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

type Medida = "media" | "neg";
type Ponto = { ano: number; v: number };

export function Evolucao({ d, nivel, prova, aoEscolher, opcoes }: { d: Nivel; nivel: NivelExame; prova: string; aoEscolher: (c: string) => void; opcoes: { valor: string; rotulo: string }[] }) {
  const q = NIVEL[nivel], [medida, setMedida] = useState<Medida>("media");
  const [caixa, W] = useLargura<HTMLDivElement>(1100), [alvo, visto] = useVisto<HTMLDivElement>(0.35), [p, setP] = useState(1);
  const pontos = (c: string): Ponto[] => (d.serie[c] ?? []).flatMap(([ano, n, m, neg]) => { const v = medida === "media" ? m : neg === null ? null : (neg / n) * 100; return v === null ? [] : [{ ano, v }]; });
  const meus = useMemo(() => pontos(prova), [prova, medida, d]); // eslint-disable-line react-hooks/exhaustive-deps
  const outras = useMemo(() => Object.keys(d.serie).filter((c) => c !== prova && d.serie[c].length > 9 && d.serie[c].at(-1)![1] >= 2000).map((c) => [c, pontos(c)] as const), [prova, medida, d]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!visto || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let id = 0; const t0 = performance.now(), dura = 1700;
    const passo = (t: number) => { const k = Math.min(1, (t - t0) / dura); setP(k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2); if (k < 1) id = requestAnimationFrame(passo); };
    setP(0); id = requestAnimationFrame(passo); return () => cancelAnimationFrame(id);
  }, [visto, prova, medida, nivel]);

  const estreito = W < 620, A = estreito ? 330 : 430, E = estreito ? 30 : 42, D = estreito ? 46 : 62, T = 30, B = 34, a0 = 2008, a1 = d.ano;
  const todos = [...meus, ...outras.flatMap(([, l]) => l)].map((z) => z.v), salto = medida === "neg" ? 20 : nivel === "s" ? 2 : 10;
  const lo = Math.max(0, Math.floor((Math.min(...todos) - salto * 0.15) / salto) * salto), hi = Math.ceil((Math.max(...todos) + salto * 0.9) / salto) * salto;
  const x = (a: number) => E + ((a - a0) / (a1 - a0)) * (W - E - D), y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (A - T - B), quad = (x(a0 + 1) - x(a0)) / 2;
  const trocos = (l: Ponto[]) => l.reduce<Ponto[][]>((g, z) => { const u = g.at(-1); if (u && z.ano - u.at(-1)!.ano === 1) u.push(z); else g.push([z]); return g; }, []);
  const linha = (l: Ponto[]) => trocos(l).map((t) => t.map((z, i) => `${i ? "L" : "M"}${x(z.ano).toFixed(1)} ${y(z.v).toFixed(1)}`).join("")).join("");
  const saltos = trocos(meus).slice(1).map((t, i) => { const u = trocos(meus)[i].at(-1)!; return `M${x(u.ano)} ${y(u.v)}L${x(t[0].ano)} ${y(t[0].v)}`; }).join("");
  const ini = meus[0], ult = meus.at(-1)!, xp = x(ini.ano) + (x(ult.ano) - x(ini.ano)) * p, k = Math.max(0, meus.findIndex((z) => x(z.ano) >= xp - 0.01)), b = meus[k], a = meus[Math.max(0, k - 1)];
  const yp = a === b ? y(b.v) : y(a.v) + (y(b.v) - y(a.v)) * ((xp - x(a.ano)) / (x(b.ano) - x(a.ano)));
  const alto = meus.reduce((u, z) => (z.v > u.v ? z : u)), baixo = meus.reduce((u, z) => (z.v < u.v ? z : u)), escrever = (v: number) => (medida === "neg" ? `${n0(v)} %` : nota(v, nivel));
  const marcados = [...new Map([alto, baixo, ult].map((z) => [z.ano, z])).values()], anos = Array.from({ length: a1 - a0 + 1 }, (_, i) => a0 + i);
  // O nome do limite fica onde não haja um valor assinalado por perto; sem lugar livre, fica por cima da linha
  const livre = [a0, a0 + 4, a0 + 8, a0 + 13].find((n) => marcados.every((z) => z.ano < n - 1 || z.ano > n + (estreito ? 5 : 3)));
  const sem = anos.filter((n) => !(d.serie[prova] ?? []).some((z) => z[0] === n));
  const rot = (c: string) => d.nomes[c];
  return (
    <section aria-labelledby="exn-evolucao">
      <TituloSeccao id="exn-evolucao" ler={<>A linha azul é a disciplina escolhida e as cinzentas são as outras{nivel === "s" ? ", com 2000 provas ou mais no último ano" : ""}. Os círculos vermelhos marcam o valor mais alto e o mais baixo. {medida === "media" ? `A linha vermelha é o limite da positiva: ${nota(q.positiva, nivel)} ${q.unidade}. ` : "Negativas são as provas abaixo do limite da positiva. "}Cada ano tem um {nivel === "s" ? "exame" : "enunciado"} diferente, com outro grau de dificuldade: uma subida ou uma descida não mostra, por si só, que os alunos sabiam mais ou menos. {nivel === "s" ? "Em 2020, os exames passaram a ter perguntas em que só contam as respostas com melhor pontuação." : "Em 2020 e 2021 não houve provas, por causa da pandemia. De 2009 a 2011, a fonte só tem os níveis, de 1 a 5, e não a média em pontos."}</>}>
        {medida === "media" ? "Média" : "Negativas"} em {rot(prova)}, de {ini.ano} a {ult.ano}
      </TituloSeccao>
      <div className="exn-comandos" data-sem-imagem>
        <label>{nivel === "s" ? "Exame" : "Prova"} <ListaEscolha rotulo="Disciplina" valor={prova} onEscolher={aoEscolher} opcoes={opcoes} /></label>
        <Seletor legenda="Mostrar" valor={medida} onMudar={(v) => setMedida(v as Medida)} opcoes={[{ valor: "media", rotulo: "Média" }, { valor: "neg", rotulo: "Negativas" }]} />
      </div>
      <div className="exn-quadriculado" ref={alvo}>
        <div ref={caixa}>
          <svg data-denso data-sem-movimento width={W} height={A} viewBox={`0 0 ${W} ${A}`} role="img" aria-label={`${medida === "media" ? "Média" : "Percentagem de negativas"} em ${rot(prova)}: ${escrever(ini.v)} em ${ini.ano} e ${escrever(ult.v)} em ${ult.ano}`}>
            <defs>
              <pattern id="exn-q" width={quad} height={quad} patternUnits="userSpaceOnUse" x={E} y={T}><path d={`M${quad} 0H0V${quad}`} fill="none" className="q" /></pattern>
              <clipPath id="exn-c"><rect x={0} y={-20} width={xp + 1} height={A + 40} /></clipPath>
            </defs>
            <rect width={W} height={A} fill="url(#exn-q)" />
            {Array.from({ length: Math.round((hi - lo) / salto) + 1 }, (_, i) => lo + i * salto).map((v) => <text key={v} className="eixo" x={E - 8} y={y(v) + 4} textAnchor="end">{v}</text>)}
            {anos.filter((n) => (estreito ? (a1 - n) % 4 === 0 : (a1 - n) % 2 === 0)).map((n) => <text key={n} className="eixo" x={x(n)} y={A - 9} textAnchor="middle">{n}</text>)}
            {medida === "media" && q.positiva > lo && <g className="limite"><line x1={E} x2={W - D + 10} y1={y(q.positiva)} y2={y(q.positiva)} /><text x={x(livre ?? a0) + 6} y={y(q.positiva) + (livre === undefined ? -6 : 15)}>positiva: {nota(q.positiva, nivel)}</text></g>}
            {nivel === "b" && a1 > 2021 && <text className="nota" x={x(2020.5)} y={T + 2} textAnchor="middle">sem provas</text>}
            {nivel === "s" && a1 > 2020 && <g className="marco"><line x1={x(2020)} x2={x(2020)} y1={T - 8} y2={A - B} /><text x={x(2020) + (estreito || W - x(2020) > 345 ? 6 : -6)} y={T + 2} textAnchor={estreito || W - x(2020) > 345 ? "start" : "end"}>{estreito ? "novas regras" : "em parte do exame, só contam as melhores respostas"}</text></g>}
            {outras.map(([c, l]) => <path key={c} d={linha(l)} className="outra" onClick={() => aoEscolher(c)} data-dica={rot(c)} />)}
            <g clipPath="url(#exn-c)"><path d={saltos} className="salto" /><path d={linha(meus)} className="minha" />{meus.map((z) => <circle key={z.ano} cx={x(z.ano)} cy={y(z.v)} r={estreito ? 2.8 : 3.6} className="pt" />)}</g>
            {p === 1 && marcados.map((z) => { const cima = z === baixo ? y(z.v) + 38 > A - B : z === alto || y(z.v) > A / 2; return (
              <g key={`${prova}${medida}${z.ano}`} className="anota">
                {z !== ult && <path d={`M${x(z.ano) + 11} ${y(z.v) - 9}c-9 -7 -24 -3 -25 8c-1 12 12 15 22 12c12 -4 13 -20 1 -24c-5 -2 -12 -1 -17 2`} pathLength={1} />}
                <text x={z === ult ? x(z.ano) + 9 : z === ini ? x(z.ano) - 2 : x(z.ano)} y={z === ult ? y(z.v) + 5 : y(z.v) + (cima ? -19 : 31)} textAnchor={z === ult || z === ini ? "start" : "middle"}>{escrever(z.v)}</text>
              </g>); })}
            {p < 1 && <g transform={`translate(${xp} ${yp}) rotate(38)`} className="lapis"><path d="M0 0L-5.5 -17H5.5Z" fill="#ecca97" /><path d="M0 0L-2 -6.2H2Z" fill="#1d3f9e" /><rect x={-5.5} y={-96} width={11} height={79} fill="#f5b81c" /><rect x={-5.5} y={-96} width={3.7} height={79} fill="#fff" opacity={0.3} /><rect x={1.8} y={-96} width={3.7} height={79} fill="#000" opacity={0.15} /><rect x={-5.5} y={-103} width={11} height={7} fill="#b9c2cd" /><rect x={-5.5} y={-112} width={11} height={10} rx={3} fill="#e58a8a" /></g>}
            {anos.map((n) => { const z = (d.serie[prova] ?? []).find((s) => s[0] === n); return <rect key={n} x={x(n) - quad} y={T} width={quad * 2} height={A - T - B} className="toque" data-dica={z ? `${n}\n${z[2] === null ? "Média em pontos: sem dados" : `Média: ${nota(z[2], nivel)} ${q.unidade}`}\n${z[3] === null ? "Negativas: sem dados" : `Negativas: ${n1((z[3] / z[1]) * 100)} %`}\n${n0(z[1])} provas` : `${n}\n${nivel === "b" && (n === 2020 || n === 2021) ? "Não houve provas" : "Sem dados"}`} />; })}
          </svg>
        </div>
      </div>
      {outras.length > 1 && <p className="exn-outras" data-sem-imagem>{outras.slice(0, 14).map(([c]) => <button key={c} type="button" onClick={() => aoEscolher(c)}>{curto(d, c)}</button>)}</p>}
      {sem.length > 6 && <p className="exn-pequena">A fonte tem dados desta disciplina desde {ini.ano}.</p>}
    </section>
  );
}
