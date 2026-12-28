"use client";

/** O PISA num caderno quadriculado: a mesma disciplina em todas as páginas, com os traços feitos à mão. */
import { curveCatmullRom, line } from "d3-shape";
import { useEffect, useMemo, useRef, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { Info } from "@/components/Info";
import { CORPO_HOMEM, CORPO_MULHER } from "@/components/Pictogramas";
import { TituloSeccao } from "@/components/TituloSeccao";
import { DISCIPLINAS, n0, tremor, type DadosPisa, type Disciplina } from "@/lib/pisaTipos";
import { useAnimado } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";
import { ListaEscolha } from "@/components/ListaEscolha";

const Q = 22; // o lado de cada quadrado do papel, em píxeis
type P = [number, number];
/** Um traço à mão por uma lista de pontos: passa por eles, mas treme um pouco pelo caminho. */
function aMao(l: P[], semente: number, forca = 1.5): string {
  const o: P[] = []; l.forEach((p, i) => { if (i) { const a = l[i - 1], n = Math.max(1, Math.round(Math.hypot(p[0] - a[0], p[1] - a[1]) / 46)); for (let j = 1; j < n; j++) { const t = j / n; o.push([a[0] + (p[0] - a[0]) * t + tremor(semente + i * 9 + j, 1) * forca * 0.6, a[1] + (p[1] - a[1]) * t + tremor(semente + i * 9 + j, 2) * forca]); } } o.push(p); });
  return line<P>().curve(curveCatmullRom.alpha(0.6)).digits(1)(o) ?? "";
}
/** Um círculo de caneta, dado em volta e meia, como o de quem corrige um teste. */
const circulo = (rx: number, ry: number, s = 3) => aMao(Array.from({ length: 22 }, (_, i) => { const a = -2.3 + (i / 21) * 2 * Math.PI * 1.12, k = 1 + tremor(i, s) * 0.035 + i * 0.004; return [Math.cos(a) * rx * k, Math.sin(a) * ry * k] as P; }), s, 0);

function Separadores({ d, setD }: { d: Disciplina; setD: (x: Disciplina) => void }) {
  return <div className="ps-separadores" role="radiogroup" aria-label="Disciplina" data-sem-imagem="">{(Object.keys(DISCIPLINAS) as Disciplina[]).map((k) => <button key={k} type="button" role="radio" aria-checked={k === d} data-d={k} onClick={() => setD(k)}>{DISCIPLINAS[k].nome}</button>)}</div>;
}

export function Caderno({ dados, fonte, children }: { dados: DadosPisa; fonte: React.ReactNode; children: React.ReactNode }) {
  const [d, setD] = useState<Disciplina>("leitura");
  return <div className="ps-caderno" data-d={d}><header className="ps-cabeca">{children}</header><Evolucao {...{ dados, d, setD, fonte }} /><Turmas {...{ dados, d, setD, fonte }} /><Dentro {...{ dados, d, setD, fonte }} /><Pauta {...{ dados, d, setD, fonte }} /></div>;
}

interface Pagina { dados: DadosPisa; d: Disciplina; setD: (x: Disciplina) => void; fonte: React.ReactNode }

function Evolucao({ dados, d, setD, fonte }: Pagina) {
  const { ciclos, nomes, notas } = dados, m = notas[d].media, [mais, setMais] = useState<string[]>([]), [ref, W] = useLargura<HTMLDivElement>(1100), [caixa, visto] = useVisto<HTMLDivElement>(0.25), [k, setK] = useState(ciclos.length - 1), largo = W >= 760;
  const linhas = [{ c: "PT", cor: "var(--ps-caneta)" }, { c: "OCDE23", cor: "var(--ps-grafite)" }, ...mais.map((c, i) => ({ c, cor: `var(--ps-lapis${i + 1})` }))].filter((l) => m[l.c]), vals = linhas.flatMap((l) => m[l.c].filter((v): v is number => v !== null));
  // Cada quadrado vale cinco pontos; em cima e em baixo sobra papel
  const lo = Math.floor(Math.min(...vals) / 10) * 10 - 10, hi = Math.ceil(Math.max(...vals) / 10) * 10 + 10, passo = hi - lo > 130 ? 10 : 5, H = ((hi - lo) / passo) * Q, esq = Q * 2, dir = largo ? Q * 7 : Q, x0 = ciclos[0], larg = W - esq - dir;
  const x = (a: number) => esq + ((a - x0) / (ciclos.at(-1)! - x0)) * larg, y = (v: number) => ((hi - v) / passo) * Q, pt = m.PT, comPt = ciclos.map((_, i) => i).filter((i) => pt[i] !== null), melhor = comPt.reduce((a, b) => (pt[b]! > pt[a]! ? b : a)), u = ciclos.length - 1, nota = useAnimado(pt[u]!, 700);
  const perto = (e: React.PointerEvent) => { const b = e.currentTarget.getBoundingClientRect(), px = e.clientX - b.left; setK(comPt.reduce((a, i) => (Math.abs(x(ciclos[i]) - px) < Math.abs(x(ciclos[a]) - px) ? i : a), comPt[0])); };
  // Os nomes no fim das linhas afastam‑se para não se taparem
  const fins = linhas.map((l) => ({ ...l, v: m[l.c].at(-1) ?? null })).filter((l) => l.v !== null).sort((a, b) => b.v! - a.v!).map((l) => ({ ...l, y: y(l.v!) })); for (let i = 1; i < fins.length; i++) fins[i].y = Math.max(fins[i].y, fins[i - 1].y + 21);
  const nome = (c: string) => (c === "OCDE23" ? "23 países da OCDE" : nomes[c]), escolher = Object.entries(nomes).filter(([c]) => !c.startsWith("OCDE") && c !== "PT" && m[c] && !mais.includes(c)).sort((a, b) => a[1].localeCompare(b[1], "pt"));
  return (
    <section className="ps-evolucao" aria-labelledby="ps-evolucao" ref={ref}>
      <TituloSeccao id="ps-evolucao" ler={<>O número a vermelho é a nota média de Portugal na última edição. No gráfico, a linha azul é Portugal e a cinzenta é a média de 23 países da OCDE: quanto mais alta, melhor a nota. Pode acrescentar até três países.</>}>{`Resultado de Portugal ${DISCIPLINAS[d].a}`}</TituloSeccao>
      <Separadores d={d} setD={setD} />
      <div className="ps-topo"><p className="ps-nota"><svg viewBox="-110 -70 220 140" aria-hidden="true"><path key={d} d={circulo(98, 58)} pathLength={1} /></svg><b>{n0(nota)}</b><span className="sr-only">pontos em {ciclos[u]}</span></p>
        <p className="ps-frase">Em {ciclos[u]}. A nota mais alta foi a de {ciclos[melhor]}, com {n0(pt[melhor]!)} pontos{melhor !== u && <>, uma diferença de menos {n0(pt[melhor]! - pt[u]!)}</>}. A média de todos os países da OCDE é {n0(m.OCDE.at(-1)!)}.<Info sobre="as notas">A escala do PISA foi definida com média de 500 e desvio de 100 nos países da OCDE, na primeira edição de cada disciplina. São médias de uma amostra: em Portugal, em {ciclos[u]}, a margem de erro {DISCIPLINAS[d].a} é de cerca de {n0((notas[d].erro.PT ?? 0) * 1.96)} pontos para cada lado. A linha cinzenta é a média dos 23 países da OCDE com notas comparáveis em todas as edições; em {ciclos[u]} é {n0(m.OCDE23.at(-1)!)}.</Info></p></div>
      <div className="ps-papel" ref={caixa} data-visto={visto ? "" : undefined}>
        <svg data-denso width={W} height={H + Q * 2} viewBox={`0 0 ${W} ${H + Q * 2}`} role="slider" tabIndex={0} aria-label="Edição do PISA" aria-valuemin={ciclos[0]} aria-valuemax={ciclos[u]} aria-valuenow={ciclos[k]} aria-valuetext={`${ciclos[k]}: ${linhas.map((l) => `${nome(l.c)} ${m[l.c][k] === null ? "sem dados" : n0(m[l.c][k]!)}`).join("; ")}`} onPointerMove={perto} onPointerDown={perto}
          onKeyDown={(e) => { const p = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (p) { e.preventDefault(); setK((v) => { const i = comPt.indexOf(v) + p; return comPt[Math.max(0, Math.min(comPt.length - 1, i))]; }); } }}>
          {Array.from({ length: Math.floor((hi - lo) / (passo * 4)) + 1 }, (_, i) => lo + i * passo * 4).filter((v) => v > lo && v < hi).map((v) => <g key={v} className="ps-regua"><line x1={esq} x2={W - dir} y1={y(v)} y2={y(v)} /><text x={esq - 8} y={y(v) + 5} textAnchor="end">{v}</text></g>)}
          {ciclos.map((a, i) => <text key={a} className="ps-ano" data-aqui={i === k ? "" : undefined} x={x(a)} y={H + Q * 1.2} textAnchor="middle">{largo || i === 0 || i === u ? a : `’${String(a).slice(2)}`}</text>)}
          {pt[k] !== null && <line className="ps-cursor" x1={x(ciclos[k])} x2={x(ciclos[k])} y1={y(pt[k]!)} y2={H} />}
          {[...linhas].reverse().map((l, li) => { const pts = ciclos.flatMap((a, i) => (m[l.c][i] === null ? [] : [[x(a), y(m[l.c][i]!)] as P])), eu = l.c === "PT"; return <g key={`${l.c}-${d}`} data-pt={eu ? "" : undefined} data-ocde={l.c === "OCDE23" ? "" : undefined} style={{ color: l.cor }}>
            <path className="ps-traco" d={aMao(pts, li * 40 + 7)} pathLength={1} />{(eu || l.c === "OCDE23") && <path className="ps-traco ps-segundo" d={aMao(pts, li * 40 + 90, 2.4)} pathLength={1} />}
            {pts.map(([px, py], i) => <circle key={i} cx={px} cy={py} r={eu ? 5.5 : 3.4} style={{ "--d": `${200 + i * 130}ms` } as React.CSSProperties} />)}</g>; })}
          {pt[k] !== null && <g className="ps-balao" transform={`translate(${Math.max(esq + 26, Math.min(W - dir - (largo ? 30 : 8), x(ciclos[k])))} ${y(pt[k]!) + (k === u ? 38 : -20)})`}><rect x={-27} y={-21} width={54} height={29} rx={7} /><text textAnchor="middle">{n0(pt[k]!)}</text></g>}
          {largo && fins.map((l) => <text key={l.c} className="ps-fim" x={W - dir + 14} y={l.y + 5} style={{ fill: l.cor }} data-pt={l.c === "PT" ? "" : undefined}>{nome(l.c).slice(0, 18)}</text>)}
        </svg>
      </div>
      {!largo && <ul className="ps-legenda">{linhas.map((l) => <li key={l.c}><i style={{ background: l.cor }} />{nome(l.c)}<b>{m[l.c][k] === null ? "–" : n0(m[l.c][k]!)}</b></li>)}</ul>}
      <div className="ps-comparar" data-sem-imagem="">{mais.map((c, i) => <button key={c} type="button" onClick={() => setMais((l) => l.filter((q) => q !== c))} aria-label={`Tirar ${nomes[c]}`} style={{ "--c": `var(--ps-lapis${i + 1})` } as React.CSSProperties}><BandeiraPais pais={c} largura={22} redonda />{nomes[c]}<span aria-hidden="true">×</span></button>)}
        {mais.length < 3 && <ListaEscolha rotulo="Acrescentar um país" convite="Acrescentar um país" valor="" onEscolher={(c) => { if (c) setMais((l) => [...l, c]); }} opcoes={escolher.map(([valor, rotulo]) => ({ valor, rotulo }))} />}</div>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}

/** Cem alunos como os do país: quantos não chegam ao nível 2, quantos ficam no meio e quantos chegam aos dois níveis mais altos. */
function Turma({ nome, iso, v, visto }: { nome: string; iso: string | null; v: [number, number] | null; visto: boolean }) {
  const baixo = v ? Math.round(v[0]) : 0, alto = v ? Math.round(v[1]) : 0;
  return <div className="ps-turma"><h3>{iso && <BandeiraPais pais={iso} largura={28} redonda />}{nome}</h3>
    <div data-visto={visto ? "" : undefined} role="img" aria-label={v ? `${nome}: ${baixo} em cem abaixo do nível 2, ${100 - baixo - alto} entre os níveis 2 e 4, ${alto} nos níveis 5 e 6` : `${nome} não participou nesta edição`}>{v ? Array.from({ length: 100 }, (_, i) => <svg key={i} viewBox="-2 -9 28 58" data-n={i < alto ? "alto" : i < 100 - baixo ? "meio" : "baixo"} style={{ "--d": `${(i % 10) * 26 + Math.floor(i / 10) * 40}ms`, "--g": `${(tremor(i) * 4).toFixed(1)}deg` } as React.CSSProperties}><circle cx="12" cy="5.6" r="4.9" /><path d={(i * 7) % 11 < 6 ? CORPO_MULHER : CORPO_HOMEM} /><path className="ps-estrela" d="M12-8.6l1.7 3.4 3.8.5-2.8 2.6.7 3.8L12 0l-3.4 1.7.7-3.8-2.8-2.6 3.8-.5z" /></svg>) : <p>Não participou nesta edição.</p>}</div>
    {v && <dl><div data-n="alto"><dt>Níveis 5 e 6</dt><dd>{alto}</dd></div><div data-n="meio"><dt>Níveis 2 a 4</dt><dd>{100 - baixo - alto}</dd></div><div data-n="baixo"><dt>Abaixo do nível 2</dt><dd>{baixo}</dd></div></dl>}</div>;
}

function Turmas({ dados, d, setD, fonte }: Pagina) {
  const { ciclos, nomes, notas } = dados, e = notas[d].extremos, u = ciclos.length - 1, [k, setK] = useState(u), [outro, setOutro] = useState("OCDE23"), [caixa, visto] = useVisto<HTMLDivElement>(0.2), com = ciclos.map((_, i) => i).filter((i) => e.PT[i]), q = com.includes(k) ? k : u;
  const lista = Object.entries(nomes).filter(([c]) => c !== "PT" && c !== "OCDE" && c !== "OCDE23" && e[c]).sort((a, b) => a[1].localeCompare(b[1], "pt"));
  return (
    <section className="ps-turmas" aria-labelledby="ps-turmas">
      <TituloSeccao id="ps-turmas" ler={<>Cada lado representa cem alunos. Os mais escuros, com estrela, atingem os dois níveis mais altos; os que só têm contorno estão abaixo do nível 2, considerado o mínimo pela OCDE. Escolha o país da direita e a edição.</>}>{`Níveis de desempenho em cada cem alunos ${DISCIPLINAS[d].a}, em ${ciclos[q]}`}</TituloSeccao>
      <Separadores d={d} setD={setD} />
      <p className="ps-abre">Distribuição de cem alunos de 15 anos pelos níveis de desempenho.<Info sobre="os níveis">O PISA divide as notas em seis níveis. A OCDE considera o nível 2 o mínimo para participar na vida em sociedade: identificar a ideia principal de um texto de extensão média ou representar matematicamente, sem instruções, uma situação simples, como comparar a distância de dois percursos. Os níveis 5 e 6 correspondem à resolução de problemas complexos e novos.</Info></p>
      <div className="ps-duas" ref={caixa}><Turma key={`pt${d}${q}`} nome="Portugal" iso="PT" v={e.PT[q]} visto={visto} /><div><Turma key={`o${outro}${d}${q}`} nome={outro === "OCDE23" ? "Média de 23 países da OCDE" : nomes[outro]} iso={outro === "OCDE23" ? null : outro} v={e[outro]?.[q] ?? null} visto={visto} />
        <span data-sem-imagem=""><ListaEscolha rotulo="Comparar com" valor={outro} onEscolher={setOutro} opcoes={[{ valor: "OCDE23", rotulo: "23 países da OCDE" }, ...lista.map(([valor, rotulo]) => ({ valor, rotulo }))]} /></span></div></div>
      <div className="ps-anos" role="radiogroup" aria-label="Edição" data-sem-imagem="">{com.map((i) => <button key={i} type="button" role="radio" aria-checked={i === q} onClick={() => setK(i)}>{ciclos[i]}</button>)}</div>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}

function Dentro({ dados, d, setD, fonte }: Pagina) {
  const { ciclos, notas } = dados, n = notas[d], cs = ciclos.map((a, i) => ({ a, i })).filter(({ i }) => n.raparigas[i] !== null && n.origem[i]), u = cs.length - 1, [ref, W] = useLargura<HTMLDivElement>(520), [caixa, visto] = useVisto<HTMLDivElement>(0.2);
  const ra = n.raparigas[cs[u].i]!, ro = n.rapazes[cs[u].i]!, o = n.origem[cs[u].i]!, o0 = n.origem[cs[0].i]!, dif = Math.round(ra - ro);
  const grafico = (series: { nome: string; v: number[]; cor: string }[], semente: number) => {
    const vs = series.flatMap((s) => s.v), lo = Math.floor(Math.min(...vs) / 10) * 10 - 10, hi = Math.ceil(Math.max(...vs) / 10) * 10 + 10, passo = hi - lo > 110 ? 10 : 5, H = ((hi - lo) / passo) * Q, esq = Q * 2, dir = Q * 2, x = (i: number) => esq + (i / u) * (W - esq - dir), y = (v: number) => ((hi - v) / passo) * Q;
    return <svg data-denso width={W} height={H + Q * 1.6} viewBox={`0 0 ${W} ${H + Q * 1.6}`} role="img" aria-label={series.map((s) => `${s.nome}: ${s.v.map((v, i) => `${cs[i].a}, ${n0(v)}`).join("; ")}`).join(". ")}>
      {cs.map(({ a }, i) => <text key={a} className="ps-ano" x={x(i)} y={H + Q * 1.1} textAnchor="middle">{a}</text>)}
      {series.map((s, si) => { const p = s.v.map((v, i) => [x(i), y(v)] as P), perto = series.some((t) => t !== s && t.v[u] > s.v[u] && y(s.v[u]) - y(t.v[u]) < 34); return <g key={s.nome + d} style={{ color: s.cor }} data-pt=""><path className="ps-traco" d={aMao(p, semente + si * 30)} pathLength={1} />{p.map(([a, b], i) => <g key={i}><circle cx={a} cy={b} r={4.6} style={{ "--d": `${200 + i * 200}ms` } as React.CSSProperties} />{(i === 0 || i === u) && <text className="ps-valor" x={a} y={b + (perto || (i === u && s.v[u] < s.v[u - 1] && !series.some((t) => t !== s && t.v[u] < s.v[u] && y(t.v[u]) - b < 44)) ? 23 : -12)} textAnchor="middle">{n0(s.v[i])}</text>}</g>)}</g>; })}</svg>;
  };
  const quartos = ["Menos recursos", "Segundo quarto", "Terceiro quarto", "Mais recursos"], cores = ["var(--ps-lapis2)", "var(--ps-lapis3)", "var(--ps-lapis1)", "var(--ps-caneta)"];
  return (
    <section className="ps-dentro" aria-labelledby="ps-dentro">
      <TituloSeccao id="ps-dentro" ler={<>Cada linha é um grupo de alunos e a altura é a nota média. Quanto mais afastadas as linhas, maior a diferença entre os grupos. «Recursos em casa» combina a escolaridade e a profissão dos pais com os bens e os livros existentes em casa.</>}>{`Diferenças entre grupos de alunos ${DISCIPLINAS[d].a}`}</TituloSeccao>
      <Separadores d={d} setD={setD} />
      <div className="ps-dois" ref={caixa} data-visto={visto ? "" : undefined}>
        <div ref={ref}><h3>Raparigas e rapazes</h3><p>{Math.abs(dif) < 2 ? `Em ${cs[u].a}, a nota é quase igual.` : `Em ${cs[u].a}, ${dif > 0 ? "as raparigas" : "os rapazes"} têm mais ${Math.abs(dif)} pontos.`}</p>
          {grafico([{ nome: "Raparigas", v: cs.map(({ i }) => n.raparigas[i]!), cor: "var(--ps-lapis1)" }, { nome: "Rapazes", v: cs.map(({ i }) => n.rapazes[i]!), cor: "var(--ps-caneta)" }], 300)}
          <ul className="ps-legenda"><li><i style={{ background: "var(--ps-lapis1)" }} />Raparigas<b>{n0(ra)}</b></li><li><i style={{ background: "var(--ps-caneta)" }} />Rapazes<b>{n0(ro)}</b></li></ul></div>
        <div><h3>Recursos em casa</h3><p>Entre o quarto dos alunos com mais recursos em casa e o quarto com menos há uma diferença de {n0(o[3] - o[0])} pontos. Em {cs[0].a} eram {n0(o0[3] - o0[0])}.<Info sobre="a origem dos alunos">O índice do PISA combina a escolaridade e a profissão dos pais com os recursos existentes em casa: livros, um quarto próprio, um computador para estudar. Os alunos de cada país dividem‑se em quatro grupos do mesmo tamanho.</Info></p>
          {grafico(quartos.map((nome, q) => ({ nome, v: cs.map(({ i }) => n.origem[i]![q]), cor: cores[q] })), 500)}
          <ul className="ps-legenda">{[3, 2, 1, 0].map((q) => <li key={q}><i style={{ background: cores[q] }} />{quartos[q]}<b>{n0(o[q])}</b></li>)}</ul></div>
      </div>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}

function Pauta({ dados, d, setD, fonte }: Pagina) {
  const { ocde, nomes, notas, reserva, ciclos } = dados, [so, setSo] = useState(true), m = notas[d].media, u = ciclos.length - 1, [lista, W] = useLargura<HTMLOListElement>(1100), [caixa, visto] = useVisto<HTMLDivElement>(0.15), colunas = W >= 960 ? 3 : W >= 540 ? 2 : 1, faixa = (W - 44 * (colunas - 1)) / colunas;
  const pauta = useMemo(() => Object.entries(m).filter(([c, v]) => v[u] !== null && !c.startsWith("OCDE") && (!so || ocde.includes(c))).map(([c, v]) => ({ c, v: v[u]!, antes: v[u - 1] })).sort((a, b) => b.v - a.v), [m, so, ocde, u]), lugar = pauta.findIndex((x) => x.c === "PT") + 1;
  return (
    <section className="ps-pauta" aria-labelledby="ps-pauta">
      <TituloSeccao id="ps-pauta" ler={<>A lista está ordenada da nota mais alta para a mais baixa. Ao lado da nota está a variação desde a edição anterior: a verde as subidas e a vermelho as descidas.</>}>{`Classificação de ${ciclos[u]}: Portugal é o ${lugar}.º de ${pauta.length}`}</TituloSeccao>
      <Separadores d={d} setD={setD} />
      <p className="ps-abre">{DISCIPLINAS[d].nome}: a nota média de cada país e, ao lado, a variação desde {ciclos[u - 1]}.<Info sobre="a pauta">Diferenças de poucos pontos podem resultar da amostra: dois países seguidos na lista têm muitas vezes resultados estatisticamente iguais. A OCDE pede cautela com os resultados de {reserva.map((c) => nomes[c]).sort((a, b) => a.localeCompare(b, "pt")).join(", ").replace(/, ([^,]*)$/, " e $1")}, por não terem cumprido todas as regras da amostra.</Info></p>
      <div className="ps-quem" role="radiogroup" aria-label="Países" data-sem-imagem=""><button type="button" role="radio" aria-checked={so} onClick={() => setSo(true)}>Só países da OCDE</button><button type="button" role="radio" aria-checked={!so} onClick={() => setSo(false)}>Todos</button></div>
      <div className="ps-folha" ref={caixa} data-visto={visto ? "" : undefined}>
        <ol ref={lista} style={{ gridTemplateRows: `repeat(${Math.ceil(pauta.length / colunas)}, auto)` }}>{pauta.map((x) => { const q = x.antes === null ? null : Math.round(x.v - x.antes); return <li key={x.c} data-pt={x.c === "PT" ? "" : undefined}><em>{x.c.length === 2 || x.c === "CNB" ? <BandeiraPais pais={x.c === "CNB" ? "CN" : x.c} largura={20} /> : null}</em><span>{nomes[x.c]}</span><b>{n0(x.v)}</b><small data-sobe={q !== null && q > 0 ? "" : undefined}>{q === null ? "" : q > 0 ? `+${q}` : q < 0 ? `−${-q}` : "="}</small>{x.c === "PT" && <svg key={`${d}${so}`} className="ps-marca" width={1} height={1} aria-hidden="true"><path d={circulo(faixa / 2 + 8, 21, 5)} pathLength={1} /></svg>}</li>; })}</ol>
      </div>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
