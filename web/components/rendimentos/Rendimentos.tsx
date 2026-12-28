"use client";

/** Rendimentos e IRS: a escada dos cinco grupos de rendimento, os escalões, o mapa dos concelhos, a evolução e as freguesias. O concelho escolhido é o mesmo em toda a página. */
import { useState } from "react";

import { LinhaAnos } from "@/components/graficos/LinhaAnos";
import { MapaPainel, type MedidaMapa } from "@/components/graficos/MapaPainel";
import { Info, Ler } from "@/components/Info";
import { ListaPendente } from "@/components/ListaPendente";
import { CORPO_HOMEM, CORPO_MULHER } from "@/components/Pictogramas";
import { TituloSeccao } from "@/components/TituloSeccao";
import { centena, type DadosRendimentos, e0, ESCALOES, p1 } from "@/lib/rendimentos";
import { useAnimado, useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

const ORDINAIS = ["1.º", "2.º", "3.º", "4.º", "5.º"], LARG = 24, ALT = 48;

export function Rendimentos({ d, nomes, frases }: { d: DadosRendimentos; nomes: Record<string, string>; frases: React.ReactNode }) {
  const [sel, setSel] = useState("1106"), u = d.anos.length - 1, ano = d.anos[u], F = d.fonte;
  const medidas: MedidaMapa[] = (([["med", "Rendimento bruto", "Bruto", "Rendimento bruto mediano", 0, "€", "O rendimento mediano é o do meio: metade das pessoas declarou menos e a outra metade declarou mais."], ["liq", "Depois do IRS", "Líquido", "Rendimento mediano depois do IRS", 0, "€", "É o rendimento bruto declarado menos o IRS liquidado. Não desconta as contribuições para a Segurança Social."], ["pct", "Peso do IRS", "IRS (%)", "Parte do rendimento paga em IRS", 1, "%", "É o IRS liquidado em percentagem do rendimento bruto declarado, somando todas as pessoas do concelho."], ["irs", "IRS por pessoa", "IRS (€)", "IRS por contribuinte", 0, "€", "É a média do IRS liquidado por contribuinte, incluindo quem não pagou."], ["gini", "Desigualdade", "Gini", "Desigualdade do rendimento", 1, "", "É o coeficiente de Gini do rendimento depois do IRS. Vai de 0, quando todas as pessoas têm o mesmo rendimento, a 100, quando uma só pessoa tem tudo."]] as const)).map(([id, nome, curto, titulo, casas, un, nota]) => ({ id, nome, curto, titulo, casas, un, nota, fixa: id === "pct" || id === "gini", anos: d.anos, pais: d.pais[id], v: Object.fromEntries(Object.entries(d.concelhos).map(([c, x]) => [c, x[id]])) }));
  const sobre = " Os valores são por contribuinte: cada pessoa que declara IRS. Nas declarações em conjunto, o INE divide o rendimento em partes iguais pelos dois. Contam só as pessoas com rendimento declarado; quem está dispensado de entregar a declaração fica de fora.";
  return (
    <>
      <Escada d={d} nomes={nomes} sel={sel} setSel={setSel} ano={ano} sobre={sobre} />
      <MapaPainel id="rei-mapa" medidas={medidas} nomes={nomes} fonte={F} sel={sel} setSel={setSel} info={sobre} frase={(m, n, v, a) => (m.id === "pct" ? <>Em {a}, os contribuintes de {n} pagaram em IRS <b>{v}</b> do rendimento que declararam.</> : m.id === "irs" ? <>Em {a}, cada contribuinte de {n} pagou, em média, <b>{v}</b> de IRS.</> : m.id === "gini" ? <>Em {a}, o coeficiente de Gini de {n} foi de <b>{v}</b>.</> : <>Em {a}, metade dos contribuintes de {n} declarou mais de <b>{v}</b>{m.id === "liq" ? " depois de descontado o IRS" : " de rendimento bruto anual"}.</>)} />
      <Evolucao d={d} nomes={nomes} sel={sel} setSel={setSel} />
      <Freguesias d={d} nomes={nomes} sel={sel} setSel={setSel} ano={ano} />
      {frases}
    </>
  );
}

const Escolher = ({ nomes, sel, setSel, rotulo = "Concelho" }: { nomes: Record<string, string>; sel: string; setSel: (c: string) => void; rotulo?: string }) => <div className="mpp-escolher" data-sem-imagem=""><ListaPendente rotulo={rotulo} procurar valor={sel} onMudar={setSel} opcoes={Object.entries(nomes).sort((a, b) => a[1].localeCompare(b[1], "pt")).map(([c, n]) => ({ valor: c, rotulo: n }))} /></div>;

/** Cinco degraus, um por cada quinto dos contribuintes; a altura é o rendimento onde o grupo acaba. A pessoa de vermelho sobe para o degrau do rendimento escolhido. */
function Escada({ d, nomes, sel, setSel, ano, sobre }: { d: DadosRendimentos; nomes: Record<string, string>; sel: string; setSel: (c: string) => void; ano: number; sobre: string }) {
  const [renda, setRenda] = useState(15000), [caixa, L] = useLargura<HTMLDivElement>(1160), [ref, visto] = useVisto<HTMLDivElement>(0.2), tem = !d.quintis[sel].some((x) => x === null), q = d.quintis[tem ? sel : "PT"] as number[], pt = d.quintis.PT as number[], estreito = L < 640, A = estreito ? 330 : 400, base = A - 6, topo = estreito ? 60 : 74;
  const maxDe = Math.max(...Object.values(d.quintis).map((x) => x[3] ?? 0)), cima = maxDe * 1.12, y = (v: number) => base - (v / cima) * (base - topo), an = useAnimadoLista([...q, ...pt], 800), w = L / 5, [altos, altosPt] = [[...an.slice(0, 4), an[3] * 1.22], [...an.slice(4, 8)]];
  const grupo = q.filter((x) => renda >= x).length, grupoPt = pt.filter((x) => renda >= x).length, px = useAnimado((grupo + 0.5) * w, 700), py = useAnimado(y(grupo < 4 ? q[grupo] : q[3] * 1.22), 700), h = estreito ? 30 : 44, n = estreito ? 3 : 5, esc = h / ALT, lugar = (g: number) => (g === 0 ? "no grupo com menos rendimento" : g === 4 ? "no grupo com mais rendimento" : `no ${ORDINAIS[g]} grupo`);
  return (
    <section className="pgn-seccao" aria-labelledby="rei-escada">
      <TituloSeccao id="rei-escada" fonte={d.fonte}>
        Cinco grupos de rendimento {tem ? <>em {nomes[sel]}</> : "no país"}, em {ano}
        <Info sobre="esta escada"><Ler>Os contribuintes do concelho estão em fila, do rendimento mais baixo para o mais alto, e divididos em cinco grupos com o mesmo número de pessoas. Cada degrau é um grupo. A altura do degrau é o rendimento mais alto desse grupo e o valor está escrito nele. A linha tracejada é a escada do país. O último degrau não tem limite. A figura vermelha está no degrau do rendimento anual escolhido na barra.</Ler>É o rendimento bruto declarado no IRS num ano, antes de impostos.{sobre}</Info>
      </TituloSeccao>
      <div className="pgn-escolhas rei-escolhas"><Escolher nomes={nomes} sel={sel} setSel={setSel} /><label className="rei-barra" data-sem-imagem=""><span>Rendimento bruto anual <b>{e0(renda)}</b></span><input type="range" min={1000} max={60000} step={500} value={renda} onChange={(e) => setRenda(Number(e.target.value))} aria-valuetext={e0(renda)} style={{ "--p": `${((renda - 1000) / 59000) * 100}%` } as React.CSSProperties} /></label></div>
      {!tem && <p className="pgn-frase">O INE não publica os grupos de rendimento de {nomes[sel]}. A escada é a do país.</p>}
      <p className="pgn-frase" aria-live="polite">Quem declara <b>{e0(renda)}</b> por ano está <b>{lugar(grupo)}</b> {tem ? <>em {nomes[sel]}</> : "no país"}{grupo > 0 ? <>: pelo menos {grupo * 20} % dos contribuintes{tem ? " do concelho" : ""} declaram menos</> : <>: pelo menos 80 % dos contribuintes{tem ? " do concelho" : ""} declaram mais</>}.{tem && <> No país está {grupo === grupoPt ? "no mesmo grupo" : lugar(grupoPt)}.</>}</p>
      <div ref={ref}><div ref={caixa} className="rei-escada"><svg viewBox={`0 0 ${L} ${A}`} width={L} height={A} data-visto={visto ? "" : undefined} role="img" aria-label={`Limites dos cinco grupos ${tem ? `em ${nomes[sel]}` : "no país"}: ${q.map(e0).join(", ")}. No país: ${pt.map(e0).join(", ")}`}>
        <defs><linearGradient id="rei-ceu" x1="0" y1="1" x2="0" y2="0"><stop offset="0.72" stopColor="var(--mapa-5)" /><stop offset="1" stopColor="var(--mapa-5)" stopOpacity="0" /></linearGradient></defs>
        {altos.map((v, i) => { const t = y(v), dica = `${ORDINAIS[i]} grupo de cinco\n${i === 0 ? `Até ${e0(q[0])}` : i === 4 ? `Mais de ${e0(q[3])}` : `De ${e0(q[i - 1])} a ${e0(q[i])}`}${i < 4 ? `\nNo país: ${e0(pt[i])}` : ""}`; return (
          <g key={i} className="rei-degrau" style={{ "--i": i } as React.CSSProperties} data-dica={dica}>
            <rect x={i * w + 1.5} width={w - 3} y={t - (i === 4 ? 40 : 0)} height={base - t + (i === 4 ? 40 : 0)} rx={estreito ? 6 : 10} data-g={i} style={i === 4 ? { fill: "url(#rei-ceu)" } : undefined} />
            {i < 4 && <g className="rei-gente">{Array.from({ length: n }, (_, j) => <g key={j} transform={`translate(${i * w + ((j + 0.5) * (w - 6)) / n + 3 - (LARG * esc) / 2} ${t - h - 1}) scale(${esc})`}><circle cx={12} cy={5.6} r={4.9} /><path d={(i + j) % 2 ? CORPO_HOMEM : CORPO_MULHER} /></g>)}</g>}
            <text x={(i + 0.5) * w} y={i === 4 ? y(q[3]) + 20 : (() => { const a = t + (estreito ? 19 : 26), z = y(altosPt[i]); return z > a - 19 && z < a + 8 ? z + (estreito ? 17 : 22) : a; })()} textAnchor="middle" data-g={i} className="rei-valor">{i === 4 ? (estreito ? "mais" : `mais de ${e0(q[3])}`) : `${estreito ? "" : "até "}${e0(q[i])}`}</text>
          </g>); })}
        <path className="rei-pais" d={altosPt.map((v, i) => `${i ? "L" : "M"}${(i * w + 2).toFixed(1)} ${y(v).toFixed(1)}H${((i + 1) * w - 2).toFixed(1)}`).join("")} />
        <g className="rei-eu" transform={`translate(${px - (LARG * esc * 1.25) / 2} ${py - h * 1.25 - 1}) scale(${esc * 1.25})`}><circle cx={12} cy={5.6} r={4.9} /><path d={CORPO_HOMEM} /></g>
      </svg></div></div>
      <ul className="pgn-chave rei-chave"><li><i className="rei-t" />Portugal</li><li><i className="rei-p" />Rendimento escolhido</li></ul>
      <Escaloes d={d} nome={nomes[sel]} sel={sel} ano={ano} />
    </section>
  );
}

/** Cem pontos por escalão, no concelho e no país. */
function Escaloes({ d, nome, sel, ano }: { d: DadosRendimentos; nome: string; sel: string; ano: number }) {
  const [ref, visto] = useVisto<HTMLDivElement>(0.2), v = d.escaloes[sel].map((x) => x ?? 0), pt = d.escaloes.PT.map((x) => x ?? 0), falta = d.escaloes[sel].some((x) => x === null), s = v.reduce((a, b) => a + b, 0), sp = pt.reduce((a, b) => a + b, 0), c = centena(v), alto = Math.max(...c, ...centena(pt));
  if (falta) return null;
  return (
    <>
      <h3 className="pgn-sub" id="rei-escaloes">Em cada 100 contribuintes de {nome}, por rendimento bruto anual</h3>
      <div className="rei-escaloes" ref={ref} data-visto={visto ? "" : undefined} role="img" aria-label={ESCALOES.map((e, i) => `${e}: ${p1((v[i] / s) * 100)}`).join("; ")}>
        {ESCALOES.map((e, i) => <div key={e} data-dica={`${e}\n${v[i].toLocaleString("pt-PT", { useGrouping: "always" })} pessoas em ${ano}\n${nome}: ${p1((v[i] / s) * 100)}\nPortugal: ${p1((pt[i] / sp) * 100)}`}>
          <div className="rei-pontos" style={{ "--l": Math.ceil(alto / 5) } as React.CSSProperties}>{Array.from({ length: c[i] }, (_, j) => <i key={j} data-g={Math.min(4, i)} style={{ "--i": i * 5 + j } as React.CSSProperties} />)}</div>
          <b>{p1((v[i] / s) * 100)}</b><span>{e}</span><small>País: {p1((pt[i] / sp) * 100)}</small>
        </div>)}
      </div>
    </>
  );
}

/** O rendimento mediano do concelho e do país, e a parte paga em IRS, de ano para ano. */
function Evolucao({ d, nomes, sel, setSel }: { d: DadosRendimentos; nomes: Record<string, string>; sel: string; setSel: (c: string) => void }) {
  const c = d.concelhos[sel], u = d.anos.length - 1, anos = d.anos.map(String), a = c.med[0], b = c.med[u], [x, y] = [d.pais.med[0]!, d.pais.med[u]!], un = (v: number) => e0(v), max = Math.max(...c.pct.map((v) => v ?? 0), ...d.pais.pct.map((v) => v ?? 0)), [ref, visto] = useVisto<HTMLDivElement>(0.3);
  return (
    <section className="pgn-seccao" aria-labelledby="rei-evolucao">
      <TituloSeccao id="rei-evolucao" fonte={d.fonte}>
        Rendimento e IRS em {nomes[sel]} desde {d.anos[0]}
        <Info sobre="estes gráficos"><Ler>No primeiro gráfico, a linha azul é o rendimento bruto mediano do concelho e a linha cinzenta é a do país. No segundo, cada par de colunas é um ano: a azul é a parte do rendimento paga em IRS no concelho e a cinzenta é a do país. Passe pelos anos para ver os valores.</Ler>Os valores são os de cada ano, sem descontar a inflação: parte do aumento é a subida dos preços.</Info>
      </TituloSeccao>
      <Escolher nomes={nomes} sel={sel} setSel={setSel} />
      <p className="pgn-frase">{a !== null && b !== null ? <>De {d.anos[0]} a {d.anos[u]}, o rendimento mediano declarado em {nomes[sel]} passou de {e0(a)} para <b>{e0(b)}</b>, mais {p1((b / a - 1) * 100)}.</> : <>Não há valores publicados para todos os anos em {nomes[sel]}.</>} No país aumentou {p1((y / x - 1) * 100)}.</p>
      <div className="rei-evolucao">
        <LinhaAnos anos={anos} altura={260} zero={false} area={false} formatar={un} rotulo={`Rendimento bruto mediano em ${nomes[sel]} e no país`} linhas={[{ nome: nomes[sel], valores: c.med, cor: "var(--azulejo)" }, { nome: "Portugal", valores: d.pais.med, cor: "var(--tinta-3)", fina: true }]} />
        <div><h3 className="pgn-sub">Parte do rendimento paga em IRS</h3><div className="rei-colunas" ref={ref} data-visto={visto ? "" : undefined} role="img" aria-label={anos.map((z, i) => `${z}: ${c.pct[i] === null ? "sem valor" : p1(c.pct[i]!)}, país ${p1(d.pais.pct[i]!)}`).join("; ")}>{anos.map((z, i) => <div key={z} data-dica={`${z}\n${nomes[sel]}: ${c.pct[i] === null ? "sem valor" : p1(c.pct[i]!)}\nPortugal: ${p1(d.pais.pct[i]!)}`} style={{ "--i": i } as React.CSSProperties}><div><i style={{ "--v": (c.pct[i] ?? 0) / max } as React.CSSProperties} /><i data-p="" style={{ "--v": d.pais.pct[i]! / max } as React.CSSProperties} /></div><b>{c.pct[i] === null ? "–" : c.pct[i]!.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1 })}</b><span>{z.slice(2)}</span></div>)}</div></div>
      </div>
    </section>
  );
}

function Freguesias({ d, nomes, sel, setSel, ano }: { d: DadosRendimentos; nomes: Record<string, string>; sel: string; setSel: (c: string) => void; ano: number }) {
  const com = Object.fromEntries(Object.entries(nomes).filter(([c]) => d.freguesias[c])), tem = Boolean(d.freguesias[sel]), l = d.freguesias[sel] ?? [], [ref, visto] = useVisto<HTMLUListElement>(0.05), [todas, setTodas] = useState(false), max = Math.max(...l.map((f) => f[1]), 1), m = d.concelhos[sel]?.med.at(-1) ?? null, vis = todas ? l : l.slice(0, 14);
  return (
    <section className="pgn-seccao" aria-labelledby="rei-freguesias">
      <TituloSeccao id="rei-freguesias" fonte={d.fonte}>
        Rendimento nas freguesias de {nomes[sel]}
        <Info sobre="as freguesias"><Ler>Cada barra é uma freguesia e o comprimento é o rendimento bruto mediano. O traço vertical marca o valor do concelho. O número da direita é a parte do rendimento paga em IRS.</Ler>O INE só publica as freguesias com 2000 ou mais contribuintes: são {Object.values(d.freguesias).flat().length} em {Object.keys(d.freguesias).length} concelhos. São os valores de {ano}.</Info>
      </TituloSeccao>
      <Escolher nomes={tem ? com : { ...com, [sel]: nomes[sel] }} sel={sel} setSel={(c) => { setTodas(false); setSel(c); }} />
      {tem ? <>
        <p className="pgn-frase">{l.length > 1 ? <>A freguesia com o rendimento mediano mais alto é <b>{l[0][0]}</b>, com {e0(l[0][1])}. A mais baixa das publicadas é <b>{l.at(-1)![0]}</b>, com {e0(l.at(-1)![1])}.</> : <>A única freguesia publicada é <b>{l[0][0]}</b>, com {e0(l[0][1])}.</>}</p>
        <ul className="rei-freguesias" ref={ref} data-visto={visto ? "" : undefined} key={sel}>{vis.map((f, i) => <li key={f[0]} style={{ "--i": Math.min(i, 14), "--w": f[1] / max, "--m": m === null ? -1 : m / max } as React.CSSProperties}><span>{f[0]}</span><div><i />{m !== null && <u />}<b>{e0(f[1])}</b></div><small>{f[3] === null ? "" : `IRS: ${p1(f[3])}`}</small></li>)}</ul>
        {l.length > 14 && <button type="button" className="rei-mais" onClick={() => setTodas(!todas)}>{todas ? "Ver só 14" : `Ver as ${l.length} freguesias`}</button>}
      </> : <p className="pgn-frase">Nenhuma freguesia de {nomes[sel]} tem 2000 ou mais contribuintes, por isso o INE não publica o valor de cada uma.</p>}
    </section>
  );
}
