"use client";

/** A parede de televisores: em cada ecrã, as presenças de cada partido no noticiário desse canal. Escolher um partido destaca-o em todos. */
import { useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { LogoCanal, temLogo } from "@/components/LogoCanal";
import { Seletor } from "@/components/Seletor";
import { SimboloPartido } from "@/components/SimboloPartido";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosTv, FORMACOES, horas, num, ordemPartidos, pct, somar, type Soma } from "@/lib/partidosTv";
import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

const FONTE = "ERC, relatórios do pluralismo político‑partidário", ORGAOS = ["gov", "pr"];
type Medida = "n" | "s";

/** O nome que cabe num televisor grande. */
const nome = (p: string) => (p === "pr" ? "Presidente" : ["IL", "BE", "PCP"].includes(p) ? p : FORMACOES[p].nome.replace(/ \(.*/, ""));

function Ecra({ canal, soma, linhas, medida, max, sel, aoEscolher, grande, k, ligado }: { canal: string; soma: ReturnType<typeof somar>; linhas: string[]; medida: Medida; max: number; sel: string | null; aoEscolher: (p: string) => void; grande?: boolean; k: number; ligado: boolean }) {
  const zero: Soma = { n: 0, s: 0 }, v = useAnimadoLista(linhas.map((p) => (soma.g[p] ?? zero)[medida]), 560), [ref, visto] = useVisto<HTMLDivElement>(0.2), total = medida === "n" ? soma.n : soma.s;
  const outras = Object.entries(soma.g).filter(([g]) => !linhas.includes(g)).reduce((s, [, x]) => s + x[medida], 0);
  return (
    <article className="ptv-tv" data-grande={grande || undefined} data-escolhido={ligado || undefined} ref={ref} data-ligada={visto || undefined} style={{ "--k": k } as React.CSSProperties}>
      <svg className="ptv-antena" viewBox="0 0 80 30" aria-hidden="true"><path d="M40 30 16 4M40 30 60 7" /><circle cx="16" cy="4" r="3.4" /><circle cx="60" cy="7" r="3.4" /></svg>
      <div className="ptv-ecra">
        <header><h3 data-logo={temLogo(canal) || undefined}><LogoCanal canal={canal} area={1500} largura={118} altura={30} /></h3><span>{medida === "n" ? num(total) : horas(total)}</span></header>
        <ul>
          {linhas.map((p, i) => { const x = soma.g[p] ?? zero, f = FORMACOES[p]; return (
            <li key={p} data-orgao={ORGAOS.includes(p) || undefined} data-fora={sel && sel !== p ? "" : undefined} style={{ "--c": f.cor } as React.CSSProperties}>
              <button type="button" aria-pressed={sel === p} onClick={() => aoEscolher(p)} data-dica={`${f.nome}, ${canal}\n${num(x.n)} presenças (${pct((x.n / soma.n) * 100)})\n${horas(x.s)} de notícias`}>
                <SimboloPartido sigla={p} largura={grande ? 38 : 27} altura={grande ? 21 : 15} /><b>{grande ? nome(p) : <><span className="ptv-breve">{f.curto}</span><span className="ptv-longo">{nome(p)}</span></>}</b><i><u style={{ width: `${(v[i] / max) * 100}%` }} /></i><span>{medida === "n" ? num(Math.round(v[i])) : num(v[i] / 3600, v[i] < 36000 ? 1 : 0)}</span>
              </button>
            </li>); })}
        </ul>
        <p>Outros: {medida === "n" ? num(outras) : horas(outras)}</p>
      </div>
    </article>
  );
}

/** Afasta posições já ordenadas até terem `d` entre si, mexendo o menos possível, sem sair de [de, ate]. */
function afastar(l: number[], d: number, de: number, ate: number): number[] {
  const g: { s: number; n: number }[] = [];
  l.forEach((y, i) => { g.push({ s: y - i * d, n: 1 }); while (g.length > 1 && g[g.length - 2].s / g[g.length - 2].n > g[g.length - 1].s / g[g.length - 1].n) { const x = g.pop()!; g[g.length - 1].s += x.s; g[g.length - 1].n += x.n; } });
  const r: number[] = []; for (const x of g) for (let k = 0; k < x.n; k++) r.push(x.s / x.n + r.length * d);
  const passa = Math.max(0, (r.at(-1) ?? 0) - ate); return r.map((y) => Math.max(y - passa, de));
}

/** Uma formação, canal a canal, ao longo dos anos: a percentagem de todas as presenças do canal. */
function Evolucao({ d, p, anos }: { d: DadosTv; p: string; anos: string[] }) {
  const [caixa, L] = useLargura<HTMLDivElement>(760, 260), curto = L < 560, canais = [...new Set(anos.flatMap((a) => Object.keys(d.anos[a])))], A = curto ? 300 : 340, m = { e: 40, d: curto ? 108 : 130, c: 14, b: 32 };
  const val = (a: string, c: string) => { const l = d.anos[a][c]; if (!l) return null; const s = somar([l]); return ((s.g[p]?.n ?? 0) / s.n) * 100; }, brutos = canais.flatMap((c) => anos.map((a) => val(a, c) ?? 0)), v = useAnimadoLista(brutos, 620), topo = Math.max(...brutos, 1) * 1.08;
  const X = (i: number) => m.e + ((L - m.e - m.d) * i) / (anos.length - 1), Y = (x: number) => m.c + (A - m.c - m.b) * (1 - x / topo), passo = [0.5, 1, 2, 5, 10, 20].find((q) => topo / q <= 6) ?? 20, f = FORMACOES[p], [foco, setFoco] = useState<string | null>(null);
  // Os nomes à direita, encostados ao fim da linha e sem se sobreporem; um canal que deixou de ser analisado tem o nome no último ano
  const fim = canais.flatMap((c, i) => { const u = anos.map((a, j) => (val(a, c) === null ? -1 : j)).reduce((x, y) => Math.max(x, y), -1); return u < 0 ? [] : [{ c, i, u, y: Y(v[i * anos.length + u]) }]; }).sort((a, b) => a.y - b.y);
  const vivos = fim.filter((x) => x.u === anos.length - 1), lugar = new Map(afastar(vivos.map((x) => x.y), 19, m.c, A - m.b + 2).map((y, k) => [vivos[k].c, y]));
  return (
    <div ref={caixa} className="ptv-evolucao" style={{ "--c": f.cor } as React.CSSProperties}>
      <svg viewBox={`0 0 ${L} ${A}`} width={L} height={A} role="img" aria-label={`${f.nome}: percentagem das presenças em cada canal, de ${anos[0]} a ${anos.at(-1)}`} onPointerLeave={() => setFoco(null)}>
        {Array.from({ length: Math.floor(topo / passo) + 1 }, (_, k) => k * passo).map((q) => <g key={q}><line x1={m.e} x2={L - m.d + 8} y1={Y(q)} y2={Y(q)} className="ptv-grade" /><text x={m.e - 8} y={Y(q) + 4.5} textAnchor="end" className="ptv-eixo">{num(q, passo < 1 ? 1 : 0)}{q + passo > topo ? "\u00a0%" : ""}</text></g>)}
        {anos.map((a, i) => <text key={a} x={X(i)} y={A - 8} textAnchor={i ? "middle" : "start"} className="ptv-eixo" data-ano="">{a}</text>)}
        {fim.map(({ c, i, u }) => { const pts = anos.flatMap((a, j) => (val(a, c) === null ? [] : [[X(j), Y(v[i * anos.length + j]), a] as const])), y = lugar.get(c); return (
          <g key={c} data-fora={foco && foco !== c ? "" : undefined} data-foco={foco === c ? "" : undefined} className="ptv-serie" onPointerEnter={() => setFoco(c)}>
            <path d={pts.map(([x, q], j) => `${j ? "L" : "M"}${x.toFixed(1)} ${q.toFixed(1)}`).join("")} /><path d={pts.map(([x, q], j) => `${j ? "L" : "M"}${x.toFixed(1)} ${q.toFixed(1)}`).join("")} className="ptv-toque" />
            {pts.map(([x, q, a]) => <circle key={a} cx={x} cy={q} r={5.5} data-dica={`${c}, ${a}\n${f.nome}: ${pct(val(a, c)!)}`} />)}
            {y === undefined ? <text x={X(u)} y={pts.at(-1)![1] - 13} textAnchor="middle">{c}</text> : <><path d={`M${X(u) + 8} ${Y(v[i * anos.length + u])}L${L - m.d + 15} ${y}`} className="ptv-ligacao" /><text x={L - m.d + 20} y={y + 5}>{c}</text></>}
          </g>); })}
      </svg>
    </div>
  );
}

export function ParedeTv({ d }: { d: DadosTv }) {
  const anos = Object.keys(d.anos).sort(), [k, setK] = useState(anos.length - 1), [medida, setMedida] = useState<Medida>("n"), [sel, setSel] = useState<string | null>(null), [ligado, setLigado] = useState<string | null>(null), ano = anos[k], canais = Object.keys(d.anos[ano]);
  const linhas = [...ordemPartidos(d, Object.values(d.anos[ano]).some((l) => l.some((x) => x[1] === "AD"))), ...ORGAOS], soma = canais.map((c) => somar([d.anos[ano][c]])), total = somar(canais.map((c) => d.anos[ano][c]));
  // A mesma escala em todos os canais do ano; no conjunto, a sua
  const maior = (l: ReturnType<typeof somar>[]) => Math.max(...l.flatMap((x) => linhas.map((p) => x.g[p]?.[medida] ?? 0))), max = maior(soma), maxT = maior([total]);
  // No telemóvel há um só televisor e os logótipos são o comando que muda de canal
  const noAr = ligado && canais.includes(ligado) ? ligado : null;
  const escolher = (p: string) => setSel(sel === p ? null : p), foco = sel ?? "gov", f = FORMACOES[foco];
  return (
    <>
      <section className="ptv-principal" aria-labelledby="ptv-canais">
        <TituloSeccao id="ptv-canais" fonte={FONTE}>
          Presenças em cada canal, {ano}
          <Info sobre="as presenças">
            <Ler>Cada televisor é um canal. As barras são o número de vezes em que cada partido, o Governo ou o Presidente da República apareceram ou foram referidos numa notícia do noticiário de horário nobre. Em cada ano, as barras dos canais têm todas a mesma escala. Escolha um partido para o destacar em todos os canais. No telemóvel, os logótipos por baixo do televisor mudam de canal.</Ler>
            {" "}A mesma notícia conta para todos os que nela aparecem. A duração é a das notícias em que cada um aparece, não é tempo de palavra. A contagem não diz se a notícia é favorável ou desfavorável, nem se a presença é por iniciativa do partido ou do canal.
            {" "}Os partidos estão pela ordem do número de deputados eleitos em 2025. As estruturas dos Açores e da Madeira contam com o partido; o PCP inclui a CDU. «Outros» reúne os outros partidos, as coligações autárquicas, os candidatos presidenciais e os governos regionais. A ERC deixou de analisar o Porto Canal em 2025, quando passou a canal de desporto. A RTP Notícias chamou‑se RTP3 até 12 de outubro de 2025.
          </Info>
        </TituloSeccao>
        <div className="ptv-comandos" data-sem-imagem=""><Seletor legenda="Medida" valor={medida} onMudar={(v) => setMedida(v as Medida)} opcoes={[{ valor: "n", rotulo: "Número de presenças", curto: "Presenças" }, { valor: "s", rotulo: "Duração das notícias, em horas", curto: "Horas" }]} /><Correr anos={anos} k={k} setK={setK} ms={1500} /></div>
        <div className="ptv-parede" data-sete={canais.length > 6 || undefined}>
          <Ecra canal="Todos os canais" soma={total} linhas={linhas} medida={medida} max={maxT} sel={sel} aoEscolher={escolher} grande k={0} ligado={noAr === null} />
          {canais.map((c, i) => <Ecra key={c} canal={c} soma={soma[i]} linhas={linhas} medida={medida} max={max} sel={sel} aoEscolher={escolher} k={i + 1} ligado={noAr === c} />)}
        </div>
        <div className="ptv-canais ptv-comando" role="group" aria-label="Canal" data-sem-imagem="">
          <button type="button" aria-pressed={noAr === null} onClick={() => setLigado(null)}><strong>Todos</strong></button>
          {canais.map((c) => <button key={c} type="button" aria-pressed={noAr === c} onClick={() => setLigado(c)}><LogoCanal canal={c} area={1600} largura={102} altura={31} /></button>)}
        </div>
      </section>
      <section className="ptv-seccao" aria-labelledby="ptv-anos">
        <TituloSeccao id="ptv-anos" fonte={FONTE}>
          {f.nome.replace(/ \(.*/, "")}: percentagem das presenças
          <Info sobre="a evolução"><Ler>Cada linha é um canal. A altura é a percentagem que o partido ou órgão escolhido tem no total de presenças do canal, em cada ano.</Ler>Como a percentagem é calculada dentro de cada canal, permite comparar canais com noticiários mais longos ou mais curtos. Escolha outro partido nos botões.</Info>
        </TituloSeccao>
        <div className="ptv-botoes" role="group" aria-label="Partido ou órgão" data-sem-imagem="">{[...ordemPartidos(d, false), ...ORGAOS].map((p) => <button key={p} type="button" aria-pressed={foco === p} onClick={() => setSel(p)} style={{ "--c": FORMACOES[p].cor } as React.CSSProperties}><SimboloPartido sigla={p} largura={ORGAOS.includes(p) ? 12 : p === "PSD" ? 38 : 22} altura={17} />{FORMACOES[p].curto === "CDS" ? "CDS‑PP" : FORMACOES[p].curto}</button>)}</div>
        <Evolucao d={d} p={foco === "AD" ? "PSD" : foco} anos={anos} />
      </section>
    </>
  );
}
