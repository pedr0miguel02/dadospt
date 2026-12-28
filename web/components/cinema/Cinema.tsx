"use client";

/**
 * O cinema: uma sala em que cada cadeira vale cem mil bilhetes e que enche e esvazia com os anos, as salas e as receitas no mesmo ano,
 * uma fita por ano com a origem dos filmes, e cada região no mapa, com os lugares ocupados e o relógio dos meses.
 */
import { useEffect, useMemo, useState } from "react";

import { Circular } from "@/components/graficos/Circular";
import { MapaValores } from "@/components/graficos/MapaValores";
import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosCinema, ORIGENS, parteDe } from "@/lib/cinemaTipos";
import { useLargura } from "@/lib/useLargura";

import "@/components/graficos/graficos.css";
import { ListaEscolha } from "@/components/ListaEscolha";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }), n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function Cinema({ d, frases }: { d: DadosCinema; frases: React.ReactNode }) {
  const [k, setK] = useState(d.longo.anos.length - 1);
  return (
    <div className="cin">
      <Sala d={d} k={k} setK={setK} />
      <Contas d={d} k={k} setK={setK} />
      <Fitas d={d} />
      <Regioes d={d} />
      {frases}
    </div>
  );
}

const CADEIRA = 100; // milhares de bilhetes
function Sala({ d, k, setK }: { d: DadosCinema; k: number; setK: (k: number) => void }) {
  const { anos, espectadores: e } = d.longo, [anda, setAnda] = useState(false), [caixa, W] = useLargura<HTMLDivElement>(1180), estreito = W < 700;
  useEffect(() => { if (!anda) return; if (k >= anos.length - 1) { setAnda(false); return; } const t = setTimeout(() => setK(k + 1), 160); return () => clearTimeout(t); }, [anda, k, anos.length, setK]);
  const max = Math.max(...e.map((v) => v ?? 0)), n = Math.ceil(max / CADEIRA), col = estreito ? 24 : 36, filas = Math.ceil(n / col), cheias = Math.round((e[k] ?? 0) / CADEIRA);
  // As filas encurvam-se para o ecrã e alargam para trás; as cadeiras enchem do meio de cada fila para os lados, de trás para a frente
  const lugares = useMemo(() => {
    const l: { x: number; y: number; s: number }[] = [], margem = estreito ? 12 : 46;
    for (let f = filas - 1; f >= 0; f--) {
      const larg = (W - margem * 2) * (0.7 + 0.3 * (f / (filas - 1))), p = larg / col, ordem = Array.from({ length: col }, (_, i) => i).sort((a, b) => Math.abs(a - (col - 1) / 2) - Math.abs(b - (col - 1) / 2));
      for (const c of ordem) { const u = (c - (col - 1) / 2) / (col / 2); l.push({ x: W / 2 + u * (larg / 2), y: f * (estreito ? 15.5 : 25) + (1 - u * u) * (estreito ? 9 : 22), s: p * (estreito ? 0.74 : 0.72) }); }
    }
    return l;
  }, [W, filas, col, estreito]);
  const eA = estreito ? 168 : 262, eW = estreito ? W - 28 : Math.min(760, W * 0.64), x0 = (W - eW) / 2, y0 = estreito ? 14 : 26, topoS = y0 + eA + (estreito ? 34 : 54), H = topoS + filas * (estreito ? 15.5 : 25) + (estreito ? 24 : 40);
  const gx = (i: number) => x0 + (estreito ? 14 : 26) + (i / (anos.length - 1)) * (eW - (estreito ? 28 : 52)), gA = eA * 0.44, gy = (v: number) => y0 + eA - (estreito ? 24 : 34) - (v / max) * gA, chao = gy(0);
  const troços = e.reduce<number[][]>((l, v, i) => { if (v === null) l.push([]); else l[l.length - 1].push(i); return l; }, [[]]).filter((t) => t.length > 1);
  return (
    <section aria-labelledby="cin-sala">
      <TituloSeccao id="cin-sala">{`Espectadores de cinema, de ${anos[0]} a ${anos[anos.length - 1]}`}<Info sobre="esta sala"><Ler>Cada cadeira representa cem mil bilhetes vendidos num ano. O número total de cadeiras corresponde ao ano com mais espectadores. Não há dados de 1957.</Ler></Info></TituloSeccao>
      <div ref={caixa} className="cin-sala">
        <svg data-denso width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Espectadores de cinema em ${anos[k]}`}>
          <defs><linearGradient id="cin-luz" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#fff6dc" stopOpacity="0.3" /><stop offset="1" stopColor="#fff6dc" stopOpacity="0" /></linearGradient></defs>
          <path d={`M${x0} ${y0 + eA}H${x0 + eW}L${W - 4} ${H}H4Z`} fill="url(#cin-luz)" />
          <rect x={x0} y={y0} width={eW} height={eA} rx={5} className="ecra" />
          <text x={x0 + (estreito ? 14 : 26)} y={y0 + (estreito ? 42 : 68)} className="ano" style={{ fontSize: estreito ? 38 : 62 }}>{anos[k]}</text>
          <text x={x0 + eW - (estreito ? 14 : 26)} y={y0 + (estreito ? 30 : 46)} textAnchor="end" className="valor" style={{ fontSize: estreito ? 20 : 32 }}>{e[k] === null ? "sem dados" : `${n1(e[k]! / 1000)} milhões`}</text>
          <text x={x0 + eW - (estreito ? 14 : 26)} y={y0 + (estreito ? 47 : 69)} textAnchor="end" className="de" style={{ fontSize: estreito ? 12.5 : 16 }}>de bilhetes</text>
          {troços.map((t, i) => <path key={i} className="monte" d={`M${gx(t[0])} ${chao}${t.map((j) => `L${gx(j).toFixed(1)} ${gy(e[j]!).toFixed(1)}`).join("")}L${gx(t[t.length - 1])} ${chao}Z`} />)}
          <line className="cursor" x1={gx(k)} x2={gx(k)} y1={e[k] === null ? chao - gA : gy(e[k]!)} y2={chao} />{e[k] !== null && <circle className="cursor" cx={gx(k)} cy={gy(e[k]!)} r={estreito ? 4 : 6} />}
          {[anos[0], 1975, 2000, anos[anos.length - 1]].map((a, i) => <text key={a} className="tempo" x={gx(anos.indexOf(a))} y={chao + (estreito ? 15 : 21)} textAnchor={i === 0 ? "start" : i === 3 ? "end" : "middle"}>{a}</text>)}
          {anos.map((a, i) => <rect key={a} className="alvo" x={gx(i) - eW / anos.length / 2} y={chao - gA - 8} width={eW / anos.length} height={gA + 30} onClick={() => { setAnda(false); setK(i); }} data-dica={`${a}\n${e[i] === null ? "Sem dados" : `${n1(e[i]! / 1000)} milhões de bilhetes`}`} />)}
          <g transform={`translate(0 ${topoS})`}>{lugares.map((l, i) => <path key={i} className={i < cheias ? "cheia" : "vaga"} style={{ transitionDelay: `${(i % 36) * 6}ms` }} d={`M${(l.x - l.s / 2).toFixed(1)} ${(l.y + l.s * 0.9).toFixed(1)}v${(-l.s * 0.55).toFixed(1)}a${(l.s * 0.34).toFixed(1)} ${(l.s * 0.34).toFixed(1)} 0 0 1 ${(l.s * 0.34).toFixed(1)} ${(-l.s * 0.34).toFixed(1)}h${(l.s * 0.32).toFixed(1)}a${(l.s * 0.34).toFixed(1)} ${(l.s * 0.34).toFixed(1)} 0 0 1 ${(l.s * 0.34).toFixed(1)} ${(l.s * 0.34).toFixed(1)}v${(l.s * 0.55).toFixed(1)}z`} />)}</g>
        </svg>
        <div className="cin-tempo" data-sem-imagem>
          <button type="button" onClick={() => { if (anda) setAnda(false); else { if (k >= anos.length - 1) setK(0); setAnda(true); } }} aria-label={anda ? "Parar" : "Ver a evolução"}>{anda ? <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="5" y="4" width="3.6" height="12" rx="1" /><rect x="11.4" y="4" width="3.6" height="12" rx="1" /></svg> : <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3.6v12.8L16.4 10z" /></svg>}</button>
          <input type="range" min={0} max={anos.length - 1} value={k} onChange={(ev) => { setAnda(false); setK(Number(ev.target.value)); }} aria-label="Ano" aria-valuetext={String(anos[k])} style={{ "--p": `${(k / (anos.length - 1)) * 100}%` } as React.CSSProperties} />
          <p>Uma cadeira representa cem mil bilhetes</p>
        </div>
      </div>
    </section>
  );
}

function Contas({ d, k, setK }: { d: DadosCinema; k: number; setK: (k: number) => void }) {
  const L = d.longo, a = L.anos, l = [
    { nome: "Recintos", v: L.recintos, f: n0, cor: "var(--cat-1)" }, { nome: "Ecrãs", v: L.ecras, f: n0, cor: "var(--cat-4)" },
    { nome: "Sessões", v: L.sessoes, f: n0, cor: "var(--cat-2)" }, { nome: "Receitas", v: L.receitas, f: (x: number) => `${n1(x / 1000)} M€`, cor: "var(--cat-5)" },
  ], W = 300, A = 120, x = (i: number) => 4 + (i / (a.length - 1)) * (W - 8);
  return (
    <section aria-labelledby="cin-contas">
      <TituloSeccao id="cin-contas">{`Salas, sessões e receitas, em ${a[k]}`}<Info sobre="estas séries"><Ler>Cada gráfico tem a sua escala e mostra a evolução de um valor. Os gráficos não são comparáveis entre si.</Ler>Um recinto pode ter vários ecrãs, que o INE só conta desde 1999. As receitas são o valor dos bilhetes em euros de cada ano, sem ajuste à inflação. Faltam dados de parte dos anos 70.</Info></TituloSeccao>
      <div className="cin-contas">
        {l.map((s) => {
          const max = Math.max(...s.v.map((v) => v ?? 0)), y = (v: number) => 6 + (1 - v / max) * (A - 6), t = s.v.reduce<number[][]>((z, v, i) => { if (v === null) z.push([]); else z[z.length - 1].push(i); return z; }, [[]]).filter((z) => z.length);
          return (
            <figure key={s.nome} style={{ color: s.cor }}>
              <figcaption>{s.nome}<b>{s.v[k] === null ? "sem dados" : <Rolo texto={s.f(s.v[k]!)} sempre />}</b></figcaption>
              <svg data-denso viewBox={`0 0 ${W} ${A + 18}`} role="group" aria-label={`${s.nome}, por ano`}>
                {t.map((z, i) => <g key={i}><path className="fundo" d={`M${x(z[0])} ${A}${z.map((j) => `L${x(j).toFixed(1)} ${y(s.v[j]!).toFixed(1)}`).join("")}L${x(z[z.length - 1])} ${A}Z`} /><path className="traco" d={`M${z.map((j) => `${x(j).toFixed(1)} ${y(s.v[j]!).toFixed(1)}`).join("L")}`} /></g>)}
                <line className="chao" x1={0} x2={W} y1={A} y2={A} />{s.v[k] !== null && <><line className="fio" x1={x(k)} x2={x(k)} y1={0} y2={A} /><circle cx={x(k)} cy={y(s.v[k]!)} r={5} /></>}
                <text x={2} y={A + 14}>{a[0]}</text><text x={W - 2} y={A + 14} textAnchor="end">{a[a.length - 1]}</text>
                {a.map((z, i) => <rect key={z} x={x(i) - W / a.length / 2} y={0} width={W / a.length} height={A} onClick={() => setK(i)} data-dica={`${z}\n${s.v[i] === null ? "Sem dados" : `${s.nome}: ${s.f(s.v[i]!)}`}`} />)}
              </svg>
            </figure>
          );
        })}
      </div>
    </section>
  );
}

function Fitas({ d }: { d: DadosCinema }) {
  const [medida, setMedida] = useState<"espectadores" | "sessoes" | "receitas">("espectadores"), [ano, setAno] = useState(d.origem.anos.length - 1), [so, setSo] = useState<string | null>(null), [caixa, W] = useLargura<HTMLDivElement>(1180), O = d.origem, s = O[medida], f = (v: number) => (medida === "receitas" ? `${n1(v / 1e6)} milhões de euros` : medida === "sessoes" ? `${n0(v)} sessões` : `${n0(v)} espectadores`);
  return (
    <section aria-labelledby="cin-fitas">
      <TituloSeccao id="cin-fitas">{`${{ espectadores: "Espectadores", sessoes: "Sessões", receitas: "Receitas" }[medida]} por país de origem dos filmes`}<Info sobre="a origem dos filmes"><Ler>O círculo mostra o ano escolhido e cada fatia é uma origem dos filmes: quanto maior, mais bilhetes. Por baixo, cada faixa é um ano, com as mesmas cores.</Ler>Em cada faixa, a largura de cada cor é a percentagem dos filmes dessa origem. Uma coprodução é um filme feito por empresas de mais do que um país; o INE contabiliza‑as em separado e não indica em quais participou Portugal.</Info></TituloSeccao>
      <div className="cin-comandos"><div data-sem-imagem><Seletor legenda="Medir por" valor={medida} onMudar={(v) => setMedida(v as typeof medida)} opcoes={[{ valor: "espectadores", rotulo: "Espectadores" }, { valor: "sessoes", rotulo: "Sessões" }, { valor: "receitas", rotulo: "Receitas" }]} /></div></div>
      <div className="cin-bobine">
        <Circular altura={420} miolo={0.16} escolhida={so} aoEscolher={setSo} percentagem={(v) => `${n1(v * 100)}\u00a0%`} rotulo={`A origem dos filmes em ${O.anos[ano]}: ${ORIGENS.map((o) => `${o.nome}, ${n1((parteDe(s, o.id, ano) / (s.T[ano] ?? 1)) * 100)} %`).join("; ")}`}
          fatias={ORIGENS.map((o) => { const v = parteDe(s, o.id, ano); return { id: o.id, nome: o.curto ?? o.nome, valor: v, cor: o.cor, dica: `${o.nome}, ${O.anos[ano]}\n${f(v)}\n${n1((v / (s.T[ano] ?? 1)) * 100)} %` }; })} />
        <div>
          <p className="cin-bobine-ano">{O.anos[ano]}</p>
          <p>De cada cem {({ espectadores: "bilhetes", sessoes: "sessões", receitas: "euros de bilheteira" })[medida]}, <b>{n0((parteDe(s, "PT", ano) / (s.T[ano] ?? 1)) * 100)}</b> {medida === "receitas" ? "foram para" : "foram de"} filmes portugueses.</p>
          <div className="cin-anos" role="radiogroup" aria-label="Ano" data-sem-imagem>{O.anos.map((a, i) => <button key={a} type="button" role="radio" aria-checked={i === ano} onClick={() => setAno(i)}>{a}</button>)}</div>
        </div>
      </div>
      <div className="cin-fitas" ref={caixa}>
        {O.anos.map((a, k) => { const T = s.T[k] ?? 1; return (
          <div key={a} className="linha"><b>{a}</b>
            <div className="fita">{ORIGENS.map((o) => { const v = parteDe(s, o.id, k), p = (v / T) * 100; return (
              <button type="button" key={o.id} className={so && so !== o.id ? "fora" : undefined} style={{ width: `${p}%`, background: o.cor, color: o.tinta }} onClick={() => setSo(so === o.id ? null : o.id)} data-dica={`${o.nome}, ${a}\n${n1(p)} % do total\n${f(v)}`} aria-label={`${o.nome}, ${n1(p)} %`}>{(p / 100) * (W - (W > 600 ? 76 : 14)) >= 36 && <span>{n0(p)} %</span>}</button>); })}</div>
          </div>); })}
        <ul className="cin-origens">{ORIGENS.map((o) => <li key={o.id}><button type="button" aria-pressed={so === o.id} className={so && so !== o.id ? "fora" : undefined} onClick={() => setSo(so === o.id ? null : o.id)}><i style={{ background: o.cor }} />{o.nome}</button></li>)}</ul>
      </div>
    </section>
  );
}

type Medida = "porHabitante" | "ocupacao" | "ecras" | "espectadores";
const MEDIDAS: { id: Medida; rotulo: string; titulo: string; limites: number[]; f: (v: number) => string; dica: (v: number) => string }[] = [
  { id: "porHabitante", rotulo: "Idas por pessoa", titulo: "Idas ao cinema por habitante", limites: [0.3, 0.6, 0.9, 1.3], f: n1, dica: (v) => `${n1(v)} idas por habitante` },
  { id: "ocupacao", rotulo: "Lugares ocupados", titulo: "Lugares ocupados em cada cem", limites: [7, 8, 10, 12], f: n0, dica: (v) => `${n1(v)} lugares ocupados em cada cem` },
  { id: "ecras", rotulo: "Ecrãs", titulo: "Ecrãs de cinema", limites: [6, 12, 25, 60], f: n0, dica: (v) => `${n0(v)} ecrãs` },
];
function Regioes({ d }: { d: DadosCinema }) {
  const R = d.regioes, u = R.anos.length - 1, ano = R.anos[u], [m, setM] = useState<Medida>("porHabitante"), [r, setR] = useState("1A0"), M = MEDIDAS.find((x) => x.id === m)!, s = R[m];
  const oc = R.ocupacao[r]?.[u] ?? null, lista = Object.entries(R.nomes).filter(([k]) => k !== "PT").sort((a, b) => a[1].localeCompare(b[1], "pt"));
  return (
    <section aria-labelledby="cin-regioes">
      <TituloSeccao id="cin-regioes">{`${M.titulo}, em ${ano}`}<Info sobre="as regiões"><Ler>Quanto mais escura a região, maior o número de idas ao cinema por habitante. A sala tem cem cadeiras e as preenchidas são os lugares ocupados numa sessão média. No gráfico circular, cada volta é um ano e cada fatia é um mês: quanto mais escura, mais bilhetes.</Ler>São as 26 regiões com que o INE divide o país (NUTS III). As idas por habitante são os bilhetes vendidos na região a dividir pela população residente. Os residentes de regiões com poucas salas podem ir ao cinema noutras regiões. Nas regiões com poucas salas, pequenas variações alteram muito os valores.</Info></TituloSeccao>
      <div className="cin-comandos" data-sem-imagem><Seletor legenda="Mostrar" valor={m} onMudar={(v) => setM(v as Medida)} opcoes={MEDIDAS.map((x) => ({ valor: x.id, rotulo: x.rotulo }))} /><label className="cin-escolha"><span>Região</span><ListaEscolha rotulo="Região" valor={r} onEscolher={setR} opcoes={lista.map(([valor, rotulo]) => ({ valor, rotulo }))} /></label></div>
      <div className="cin-duas">
        <MapaValores nivel="nuts3" valores={Object.fromEntries(Object.keys(R.nomes).filter((k) => k !== "PT").map((k) => [k, s[k]?.[u] ?? null]))} classe={(k) => { const v = s[k]?.[u]; return v == null ? undefined : M.limites.filter((l) => v >= l).length; }} rotulo={`${M.titulo} em cada região, em ${ano}`} escolhido={r} aoEscolher={setR} dica={(_, v) => (v === null ? "Sem valor publicado" : M.dica(v))}
          legenda={<p className="cin-classes">{["", ...M.limites].map((_, i) => <span key={i}><i style={{ background: `var(--mapa-${i + 1})` }} />{i === 0 ? `menos de ${M.f(M.limites[0])}` : i === 4 ? `${M.f(M.limites[3])} ou mais` : `${M.f(M.limites[i - 1])} a ${M.f(M.limites[i])}`}</span>)}</p>} />
        <div className="cin-regiao" aria-live="polite">
          <h3>{R.nomes[r]}</h3>
          <dl><div><dt>Bilhetes</dt><dd>{n0(R.espectadores[r]?.[u] ?? 0)}</dd></div><div><dt>Idas por habitante</dt><dd>{R.porHabitante[r]?.[u] == null ? "s/d" : n1(R.porHabitante[r][u]!)}</dd></div><div><dt>Recintos</dt><dd>{n0(R.recintos[r]?.[u] ?? 0)}</dd></div><div><dt>Ecrãs</dt><dd>{n0(R.ecras[r]?.[u] ?? 0)}</dd></div></dl>
          <div className="cin-par">
            <figure><Cem n={oc} /><figcaption>{oc === null ? "Sem dados de ocupação" : <>Em cada cem lugares, <b>{n0(oc)}</b> ocupados</>}</figcaption></figure>
            <figure><Relogio meses={d.meses.meses} v={d.meses.regioes[r] ?? []} /><figcaption>Bilhetes em cada mês: mais escuro, mais bilhetes</figcaption></figure>
          </div>
        </div>
      </div>
    </section>
  );
}

function Cem({ n }: { n: number | null }) {
  const c = Math.round(n ?? 0);
  return <svg data-denso viewBox="0 0 220 220" className="cin-cem" role="img" aria-label={n === null ? "Sem dados" : `${c} lugares ocupados em cem`}><rect x={24} y={2} width={172} height={9} rx={3} className="tela" />{Array.from({ length: 100 }, (_, i) => { const f = 9 - Math.floor(i / 10), col = [4, 5, 3, 6, 2, 7, 1, 8, 0, 9][i % 10], x = 10 + col * 20, y = 24 + f * 19.4; return <rect key={i} x={x} y={y} width={15} height={14} rx={4} className={i < c ? "cheia" : "vaga"} style={{ transitionDelay: `${(i % 20) * 14}ms` }} />; })}</svg>;
}

/** Um anel por ano, doze fatias por mês; mais escuro, mais bilhetes. */
function Relogio({ meses, v }: { meses: string[]; v: (number | null)[] }) {
  const anos = [...new Set(meses.map((m) => m.slice(0, 4)))], max = Math.max(1, ...v.map((x) => x ?? 0)), R0 = 26, dr = (100 - R0) / anos.length, P = (r: number, a: number) => `${(110 + r * Math.sin(a)).toFixed(1)} ${(110 - r * Math.cos(a)).toFixed(1)}`;
  return (
    <svg data-denso viewBox="0 0 220 220" className="cin-relogio" role="group" aria-label="Bilhetes por mês">
      {meses.map((m, i) => { const an = anos.indexOf(m.slice(0, 4)), me = Number(m.slice(5)) - 1, a = (me / 12) * Math.PI * 2 + 0.012, b = ((me + 1) / 12) * Math.PI * 2 - 0.012, r = R0 + an * dr, s = r + dr - 1.6, k = (v[i] ?? 0) / max; return <path key={m} d={`M${P(r, a)}L${P(s, a)}A${s} ${s} 0 0 1 ${P(s, b)}L${P(r, b)}A${r} ${r} 0 0 0 ${P(r, a)}Z`} style={{ fill: v[i] == null ? "var(--superficie-2)" : `var(--mapa-${1 + Math.min(4, Math.floor(k * 5))})` }} data-dica={`${MESES[me]} de ${m.slice(0, 4)}\n${v[i] == null ? "Sem dados" : `${n0(v[i]!)} bilhetes`}`} />; })}
      {["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"].map((t, i) => { const a = ((i + 0.5) / 12) * Math.PI * 2; return <text key={i} x={110 + 106 * Math.sin(a)} y={110 - 106 * Math.cos(a) + 4} textAnchor="middle">{t}</text>; })}
      <text x={110} y={107} textAnchor="middle" className="c">{anos[0]}</text><text x={110} y={120} textAnchor="middle" className="c">a {anos[anos.length - 1]}</text>
    </svg>
  );
}
