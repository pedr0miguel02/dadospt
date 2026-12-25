"use client";

/**
 * O que o país lança para o ar: cada fonte com a sua nuvem, do tamanho do que emite, ano a ano; a fonte escolhida desde 1990; e os compromissos
 * europeus de redução desenhados como barras por baixo das quais é preciso passar.
 */
import { useMemo, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { FONTES, FORA, mudou, n0, ORDEM_META, POLUENTES, variacao, type ComMeta, type DadosPoluentes, type Poluente } from "@/lib/poluentesTipos";
import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";

import { Desenho, ORIGEM } from "./Fontes";

const FONTE = "Fonte: Eurostat, com o inventário nacional de emissões entregue pela Agência Portuguesa do Ambiente.", IDS = Object.keys(FONTES), P = Object.fromEntries(POLUENTES.map((p) => [p.id, p])) as Record<Poluente, (typeof POLUENTES)[number]>;
const pc = (v: number) => `${v.toLocaleString("pt-PT", { maximumFractionDigits: v < 10 ? 1 : 0 })}\u00a0%`, serie = (d: DadosPoluentes, p: Poluente, f: string) => d.poluentes[p].fontes[f] ?? d.poluentes[p].fora[f];
const partir = (t: string, n: number) => t.split(" ").reduce<string[]>((l, w) => { const u = l[l.length - 1]; if (u && u.length + w.length + 1 <= n) l[l.length - 1] = `${u} ${w}`; else l.push(w); return l; }, []);

export function Poluentes({ d, nomes }: { d: DadosPoluentes; nomes: Record<string, string> }) {
  const u = d.anos.length - 1, [p, setP] = useState<Poluente>("PM2_5"), [k, setK] = useState(u), [sel, setSel] = useState("casas");
  const mudar = (x: Poluente) => { setP(x); const l = Object.entries(d.poluentes[x].fontes).sort((a, b) => b[1][k] - a[1][k]); setSel(l[0][0]); };
  return (
    <>
      <section className="parlamento-seccao" aria-labelledby="fum-fontes">
        <TituloSeccao id="fum-fontes">
          {P[p].nome}: {n0(d.poluentes[p].total[k])} toneladas em {d.anos[k]}
          <Info sobre="as nuvens"><Ler>Cada desenho é uma origem de poluição e a nuvem por cima é o que ela lança para o ar: quanto maior a nuvem, mais toneladas. Escolha o poluente em cima e toque num desenho para ver os anos.</Ler>A área de cada nuvem é proporcional às toneladas que essa fonte lançou para o ar nesse ano. Entre poluentes, a escala muda. As nuvens tracejadas são publicadas à parte e não entram no total do país: os navios e os aviões em viagem internacional, com o combustível carregado em Portugal, e os incêndios florestais. Não se desenham as fontes com menos de 1 % do total em todos os anos. Os valores são os do inventário que cada país calcula com regras internacionais e refaz todos os anos, desde 1990.</Info>
        </TituloSeccao>
        <div className="fum-escolha" role="group" aria-label="Poluente" data-sem-imagem>{POLUENTES.map((x) => <button key={x.id} type="button" aria-pressed={x.id === p} onClick={() => mudar(x.id)} style={{ "--c": x.cor } as React.CSSProperties}><i />{x.nome}</button>)}</div>
        <Nuvens d={d} p={p} k={k} sel={sel} setSel={setSel} />
        <Correr anos={d.anos} k={k} setK={setK} ms={420} />
        <p className="parlamento-nota">{FONTE}</p>
      </section>
      <Fonte d={d} p={p} f={sel} k={k} setK={setK} />
      <Barras d={d} p={p} mudar={mudar} />
      <Paises d={d} nomes={nomes} p={p === "CO" ? "NH3" : p} />
    </>
  );
}

const BOLAS: [number, number, number][] = [[0, -0.14, 0.15], [0.1, -0.42, 0.26], [-0.1, -0.78, 0.36], [0.4, -0.86, 0.36], [-0.48, -1.16, 0.38], [0.02, -1.24, 0.46], [0.54, -1.3, 0.4], [-0.16, -1.58, 0.34], [0.3, -1.62, 0.32]];
function Nuvens({ d, p, k, sel, setSel }: { d: DadosPoluentes; p: Poluente; k: number; sel: string; setSel: (f: string) => void }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1180), dados = d.poluentes[p], pe = W < 620 ? 0.78 : 1, LAB = 58;
  const { pos, H, R, M, vis } = useMemo(() => {
    const maior = (f: string) => Math.max(...serie(d, p, f)), tot = dados.total, conta = IDS.filter((f) => serie(d, p, f).some((v, i) => v >= tot[i] * 0.01)).sort((a, b) => maior(b) - maior(a)), ids = [...conta.filter((f) => !FORA.includes(f)), ...conta.filter((f) => FORA.includes(f))], M = Math.max(...ids.map(maior));
    const largo = W < 620 ? 104 : 118, max = W < 620 ? 6 : 2, larg = (f: string, R: number) => Math.max(largo, Math.sqrt(maior(f) / M) * R * 1.86 + 14);
    const linhas = (R: number) => { const l: string[][] = [[]]; let x = 0; for (const f of ids) { const w = larg(f, R); if (x + w > W && x > 0) { l.push([]); x = 0; } l[l.length - 1].push(f); x += w; } return l; };
    let R = W < 620 ? 96 : 150; while (R > 40 && linhas(R).length > max) R -= 2;
    const l = linhas(R), pos: Record<string, [number, number]> = {}; let y = 0;
    for (const linha of l) {
      const ws = linha.map((f) => larg(f, R)), folga = (W - ws.reduce((s, x) => s + x, 0)) / linha.length; let x = 0;
      y += Math.max(...linha.map((f) => Math.sqrt(maior(f) / M) * R * 1.96 + (72 - ORIGEM[f][1]) * pe), 72 * pe) + 8;
      linha.forEach((f, i) => { pos[f] = [Math.round(x + (ws[i] + folga) / 2), Math.round(y)]; x += ws[i] + folga; });
      y += LAB;
    }
    return { pos, H: Math.round(y), R, M, vis: ids };
  }, [d, p, W, pe, dados]);
  const alvo = useMemo(() => IDS.flatMap((f) => (pos[f] ? [...pos[f], Math.sqrt(serie(d, p, f)[k] / M) * R] : [W / 2, H - LAB, 0])), [pos, d, p, k, M, R, W, H]), r = useAnimadoLista(alvo, 460), aH = useAnimadoLista(useMemo(() => [H], [H]), 460)[0];
  return (
    <div ref={caixa} className="fum-nuvens" style={{ "--c": P[p].cor } as React.CSSProperties}>
      <svg data-denso width={W} height={Math.round(aH)} viewBox={`0 0 ${W} ${Math.round(aH)}`} role="group" aria-label={`${P[p].nome} por fonte em ${d.anos[k]}`}>
        {vis.map((f) => {
          const i = IDS.indexOf(f), [x, y, q] = r.slice(i * 3, i * 3 + 3).map((v) => Math.round(v * 100) / 100), v = serie(d, p, f)[k], fora = FORA.includes(f), [ox, oy] = ORIGEM[f], nome = partir(FONTES[f][0], 17);
          return (
            <g key={f} transform={`translate(${x} ${y})`} className={`fum-fonte${f === sel ? " eleita" : ""}${fora ? " fora" : ""}`} onClick={() => setSel(f)} data-dica={`${FONTES[f][0]}, ${d.anos[k]}\n${n0(v)} toneladas de ${P[p].nome.toLowerCase()}\n${fora ? "Não entra no total do país" : `${pc((v / dados.total[k]) * 100)} do total do país`}`}>
              <rect className="alvo" x={-56} y={-72 * pe - 8} width={112} height={72 * pe + LAB} rx="10" />
              {q > 0.6 && <g className="nuvem" transform={`translate(${(ox - 48) * pe} ${(oy - 72) * pe}) scale(${q})`}>{BOLAS.map(([a, b, c], j) => <circle key={j} cx={a} cy={b} r={c} style={{ animationDelay: `${-j * 1.3 - i * 0.7}s`, animationDuration: `${5 + (j % 4)}s` }} />)}</g>}
              <g transform={`translate(${-48 * pe} ${-72 * pe}) scale(${pe})`}><Desenho id={f} /></g>
              <path className="chao" d="M-52 1H52" />
              <text textAnchor="middle" y={18}>{nome.map((t, j) => <tspan key={j} x={0} dy={j ? 14 : 0}>{t}</tspan>)}<tspan className="n" x={0} dy={16}>{n0(v)} t</tspan></text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function Fonte({ d, p, f, k, setK }: { d: DadosPoluentes; p: Poluente; f: string; k: number; setK: (k: number) => void }) {
  const [caixa, W] = useLargura<HTMLDivElement>(700), l = serie(d, p, f), t = d.poluentes[p].total, fora = FORA.includes(f), u = d.anos.length - 1, A = 210, passo = W / d.anos.length, max = Math.max(...(fora ? l : t)) * 1.05, y = (v: number) => (v / max) * A, cada = W < 480 ? 10 : 5, alto = l.indexOf(Math.max(...l)), dif = l[0] ? (l[k] / l[0] - 1) * 100 : null;
  return (
    <section className="parlamento-seccao" aria-labelledby="fum-anos">
      <TituloSeccao id="fum-anos">{FONTES[f][0]}: {n0(l[k])} toneladas de {P[p].nome.toLowerCase()} em {d.anos[k]}<Info sobre="esta fonte"><Ler>Cada coluna é um ano e a altura é o total do país. A parte escura é a da fonte escolhida e a clara a de todas as outras.</Ler>{FONTES[f][1]}.{fora ? " Não entra no total do país." : ""} Escolha outra fonte ou outro poluente no desenho de cima.</Info></TituloSeccao>
      <div className="fum-duas">
        <div ref={caixa} className="fum-anos" style={{ "--c": P[p].cor } as React.CSSProperties}>
          <svg data-denso width={W} height={A + 24} viewBox={`0 0 ${W} ${A + 24}`} role="group" aria-label={`${FONTES[f][0]}: ${P[p].nome.toLowerCase()} de ${d.anos[0]} a ${d.anos[u]}`}>
            {d.anos.map((a, i) => <g key={a} className={i === k ? "agora" : undefined} onClick={() => setK(i)} data-dica={`${FONTES[f][0]}, ${a}\n${n0(l[i])} toneladas${fora ? "" : `\n${pc((l[i] / t[i]) * 100)} das ${n0(t[i])} do país`}`}><rect className="alvo" x={passo * i} width={passo} y={0} height={A + 24} />{!fora && <rect className="r" x={passo * i + passo * 0.12} width={passo * 0.76} y={A - y(t[i])} height={y(t[i] - l[i])} />}<rect className="s" x={passo * i + passo * 0.12} width={passo * 0.76} y={A - y(l[i])} height={y(l[i])} />{((a % cada === 0 && Math.abs(i - k) * passo > 38) || i === k) && <text x={passo * (i + 0.5)} y={A + 18} textAnchor={i < 2 ? "start" : i > u - 2 ? "end" : "middle"} dx={i < 2 ? -passo / 2 : i > u - 2 ? passo / 2 : 0}>{a}</text>}</g>)}
          </svg>
          <ul><li><i className="s" />{FONTES[f][0]}</li>{!fora && <li><i className="r" />Outras fontes</li>}</ul>
        </div>
        <dl className="fum-quem">
          <div><dt>{fora ? "Comparação" : "Peso"}</dt><dd><Rolo texto={pc((l[k] / t[k]) * 100)} sempre /></dd><dd className="nota">{fora ? `face ao total do país em ${d.anos[k]}` : `do total do país em ${d.anos[k]}`}</dd></div>
          <div><dt>Desde {d.anos[0]}</dt><dd>{dif == null ? "Sem dados" : <Rolo texto={variacao(dif)} sempre />}</dd><dd className="nota">eram {n0(l[0])} toneladas</dd></div>
          <div><dt>Ano mais alto</dt><dd>{d.anos[alto]}</dd><dd className="nota">{n0(l[alto])} toneladas</dd></div>
        </dl>
      </div>
      <p className="parlamento-nota">{FONTE}</p>
    </section>
  );
}

function Barras({ d, p, mudar }: { d: DadosPoluentes; p: Poluente; mudar: (p: Poluente) => void }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1180), c = d.compromissos, u = c.anos.length - 1, cols = W < 620 ? 2 : 5, gap = W < 620 ? 22 : 30, A = 190, alto = 12, Y = (v: number) => 26 + ((alto - v) / (alto + 100)) * A;
  const falha = ORDEM_META.filter((x) => mudou(c.paises[x].PT, u)! > -c.metas[x].PT[0]);
  return (
    <section className="parlamento-seccao" aria-labelledby="fum-metas">
      <TituloSeccao id="fum-metas">
        {falha.length === 0 ? "Portugal passa por baixo de todas as barras" : `Portugal passa por baixo da barra em ${ORDEM_META.length - falha.length} dos ${ORDEM_META.length} poluentes`}
        <Info sobre="os compromissos"><Ler>É como a dança do limbo: a linha é o que Portugal emite, comparado com 2005, e as barras são os limites da União Europeia para 2020 e 2030. Se a linha passa por baixo da barra, o limite está cumprido.</Ler>Cada barra é a redução, em relação a 2005, que a Diretiva (UE) 2016/2284 exige a Portugal: a primeira vale de 2020 a 2029 e a segunda a partir de 2030. A linha é a variação do total que o Eurostat publica para verificar o cumprimento, sem os Açores nem a Madeira. A decisão sobre o cumprimento cabe à Comissão Europeia, que aceita ajustes ao inventário e não conta os óxidos de azoto nem os compostos orgânicos do estrume e dos solos agrícolas, que estão nesta linha.</Info>
      </TituloSeccao>
      <p className="parlamento-nota">Variação das emissões desde 2005 e a redução que a União Europeia exige a Portugal, até {c.anos[u]}.</p>
      <div ref={caixa} className="fum-metas">
        {ORDEM_META.map((x, i) => {
          const L = (cols === 2 && i === 4 ? W : (W - gap * (cols - 1)) / cols), X = (a: number) => ((a - 2005) / 28) * L, s = c.paises[x].PT.map((_, j) => mudou(c.paises[x].PT, j)!), v = s[u], [m1, m2] = c.metas[x].PT, mal = v > -m1, chao = Y(-100);
          return (
            <button key={x} type="button" aria-pressed={x === p} onClick={() => mudar(x)} className={mal ? "mal" : undefined} style={{ "--c": P[x].cor, gridColumn: cols === 2 && i === 4 ? "1 / -1" : undefined } as React.CSSProperties}>
              <span>{P[x].nome}</span><b>{variacao(v)}</b><small>{mal ? `Acima do limite, que é −${m1}\u00a0%` : `Abaixo do limite, que é −${m1}\u00a0%`}</small>
              <svg data-denso width={L} height={chao + 20} viewBox={`0 0 ${L} ${chao + 20}`} aria-hidden="true">
                <path className="zero" d={`M0 ${Y(0)}H${L}`} /><path className="chao" d={`M0 ${chao}H${L}`} />
                {([[2020, 2029, m1], [2030, 2033, m2]] as const).map(([a, b, m]) => <g key={a} data-dica={a === 2020 ? `Limite de 2020 a 2029\nMenos ${m} % do que em 2005` : `Limite a partir de 2030\nMenos ${m} % do que em 2005`}><path className="poste" d={`M${X(a) + 1.5} ${chao}V${Y(-m)}M${X(b) - 1.5} ${chao}V${Y(-m)}`} /><rect className="barra" x={X(a)} width={X(b) - X(a)} y={Y(-m) - 3} height={6} rx={3} /></g>)}
                <path className="linha" d={s.map((z, j) => `${j ? "L" : "M"}${X(c.anos[j]).toFixed(1)} ${Y(z).toFixed(1)}`).join("")} pathLength={1} />
                {s.map((z, j) => <rect key={j} className="alvo" x={X(c.anos[j]) - L / 56} width={L / 28} y={0} height={Y(-m1) - 8 > Y(z) + 14 ? Y(-m1) - 8 : chao} data-dica={`${P[x].nome}, ${c.anos[j]}\n${j ? `${variacao(z)} do que em 2005` : "Ano de partida"}\n${n0(c.paises[x].PT[j]!)} toneladas`} />)}
                <circle cx={X(c.anos[u])} cy={Y(v)} r={6} />
                <text y={chao + 15}>2005</text><text x={X(2020)} y={chao + 15} textAnchor="middle">2020</text><text x={L} y={chao + 15} textAnchor="end">2030</text>
              </svg>
            </button>
          );
        })}
      </div>
      <p className="parlamento-nota">Fonte: Eurostat; Diretiva (UE) 2016/2284, anexo II (compromissos).</p>
    </section>
  );
}

function Paises({ d, nomes, p }: { d: DadosPoluentes; nomes: Record<string, string>; p: ComMeta }) {
  const c = d.compromissos, u = c.anos.length - 1, [caixa, W] = useLargura<HTMLDivElement>(1180), l = Object.keys(c.paises[p]).map((g) => ({ g, v: mudou(c.paises[p][g], u)!, m: c.metas[p][g][0], m2: c.metas[p][g][1] })).sort((a, b) => a.v - b.v), mal = l.filter((x) => x.v > -x.m), filas = W < 620 ? [l.slice(0, 14), l.slice(14)] : [l], sup = Math.max(6, ...l.map((x) => x.v)) + 8, inf = -100, A = W < 620 ? 190 : 270, Y = (v: number) => 18 + ((sup - v) / (sup - inf)) * A, passo = (W - 46) / (W < 620 ? 14 : 27);
  return (
    <section className="parlamento-seccao" aria-labelledby="fum-paises">
      <TituloSeccao id="fum-paises">
        {P[p].nome}: {mal.length === 0 ? "os 27 países passam por baixo da barra" : mal.length === 1 ? "um dos 27 países não passa por baixo da barra" : `${mal.length} dos 27 países não passam por baixo da barra`}
        <Info sobre="os países"><Ler>Cada país tem a sua barra: a redução que a diretiva lhe exige de 2020 a 2029, em relação a 2005. A bola é a variação até {c.anos[u]}, sem os ajustes que a Comissão Europeia possa aceitar. Os países vão do que mais reduziu ao que menos reduziu.</Ler></Info>
      </TituloSeccao>
      <p className="parlamento-nota">Variação de 2005 a {c.anos[u]}, em %, e o limite de cada país.</p>
      <div ref={caixa} className="fum-paises" style={{ "--c": P[p].cor } as React.CSSProperties}>
        {filas.map((f, n) => (
          <div key={n} className="fila" style={{ height: Y(inf) + 30 }}>
            {[0, -50].map((z) => <i key={z} className="nivel" style={{ top: Y(z) }}><em>{z === 0 ? "2005" : "metade"}</em></i>)}
            {f.map(({ g, v, m, m2 }, i) => (
              <div key={g} className={`pais${v > -m ? " mal" : ""}${g === "PT" ? " pt" : ""}`} style={{ left: passo * i, width: passo }} data-dica={`${nomes[g]}\n${variacao(v)} de 2005 a ${c.anos[u]}\nLimite até 2029: −${m} %\nA partir de 2030: −${m2} %`}>
                <span className="trave" style={{ top: Y(-m), height: Y(inf) - Y(-m) }} /><b style={{ top: Y(v) }} /><strong style={{ top: v > -m ? Y(v) - 26 : Y(v) + 9 }}>{variacao(v).slice(0, -2)}</strong><BandeiraPais pais={g} largura={passo > 30 ? 24 : 18} />
              </div>
            ))}
          </div>
        ))}
      </div>
      <ul className="fum-chave"><li><b />Abaixo do limite</li><li className="mal"><b />Acima do limite</li><li><span />Limite de cada país, de 2020 a 2029</li></ul>
      <p className="parlamento-nota">Fonte: Eurostat; Diretiva (UE) 2016/2284, anexo II (compromissos).</p>
    </section>
  );
}
