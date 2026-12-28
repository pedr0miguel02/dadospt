"use client";

/**
 * O crime registado: o mapa dos concelhos com o tempo a correr, o concelho escolhido em todas as categorias, a evolução do país,
 * vítimas e suspeitos por sexo, o caminho do crime à prisão e quem está preso.
 */
import { useEffect, useMemo, useState } from "react";

import { AreasEmpilhadas } from "@/components/graficos/AreasEmpilhadas";
import { MapaValores } from "@/components/graficos/MapaValores";
import { MiniAreas } from "@/components/graficos/MiniAreas";
import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { enderecoAtual, guardarEndereco } from "@/lib/endereco";
import { type CrimeNoConcelho, type CrimeNoMapa, CRIMES, type Nacionais, nomeCrime } from "@/lib/crimeTipos";
import { classesMapa } from "@/lib/escalaMapa";
import { emLugar } from "@/lib/lugares";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }), n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const variacao = (a: number | null, b: number | null) => (a && b !== null && a >= 10 ? `${b >= a ? "+" : "−"}${n0(Math.abs(((b - a) / a) * 100))} %` : "");

export function Crime({ anos, inicial, pais, nacionais, nomes, primeiro, frases }: { anos: number[]; inicial: CrimeNoMapa; pais: CrimeNoConcelho; nacionais: Nacionais; nomes: [string, string][]; primeiro: { codigo: string; dados: CrimeNoConcelho }; frases: React.ReactNode }) {
  return (
    <div className="cri">
      <NoMapa anos={anos} inicial={inicial} pais={pais} nomes={nomes} primeiro={primeiro} />
      <NoPais anos={anos} pais={pais} />
      <Quem n={nacionais} />
      <Caminho n={nacionais} pais={pais} anos={anos} />
      <Prisoes n={nacionais} />
      {frases}
    </div>
  );
}

function NoMapa({ anos, inicial, pais, nomes, primeiro }: { anos: number[]; inicial: CrimeNoMapa; pais: CrimeNoConcelho; nomes: [string, string][]; primeiro: { codigo: string; dados: CrimeNoConcelho } }) {
  const [cat, setCat] = useState("total"), [mapas, setMapas] = useState<Record<string, CrimeNoMapa>>({ total: inicial }), [medida, setMedida] = useState<"t" | "n">("t"), [k, setK] = useState(anos.length - 1), [anda, setAnda] = useState(false);
  const [con, setCon] = useState(primeiro.codigo), [conD, setConD] = useState(primeiro.dados), nome = useMemo(() => new Map(nomes), [nomes]);
  useEffect(() => { const c = new URLSearchParams(location.search).get("concelho"); if (c && nome.has(c)) setCon(c); }, [nome]);
  useEffect(() => { if (!mapas[cat]) fetch(`/dados/crime/${cat}.json`).then((r) => r.json()).then((x: CrimeNoMapa) => setMapas((m) => ({ ...m, [cat]: x }))).catch(() => {}); }, [cat, mapas]);
  useEffect(() => {
    if (con === primeiro.codigo) { setConD(primeiro.dados); return; }
    let vivo = true;
    fetch(`/dados/crime/${con}.json`).then((r) => r.json()).then((x: CrimeNoConcelho) => { if (vivo) setConD(x); }).catch(() => {});
    return () => { vivo = false; };
  }, [con, primeiro]);
  // O tempo corre de um ano para o seguinte e para no último
  useEffect(() => { if (!anda) return; if (k >= anos.length - 1) { setAnda(false); return; } const t = setTimeout(() => setK(k + 1), 750); return () => clearTimeout(t); }, [anda, k, anos.length]);
  const escolher = (c: string) => { if (!nome.has(c)) return; setCon(c); const u = enderecoAtual(); u.searchParams.set("concelho", c); guardarEndereco(u); };
  const m = mapas[cat], comTaxa = !!pais.t[cat], usaTaxa = medida === "t" && comTaxa, fonte = m ? (usaTaxa ? m.t! : m.n) : null, f = (v: number) => (usaTaxa ? n1(v) : n0(v)), unidade = usaTaxa ? "por mil habitantes" : "crimes";
  // Os limites das cores saem de todos os anos juntos, para a cor querer dizer o mesmo quando o tempo anda
  const esc = useMemo(() => (fonte ? classesMapa(Object.entries(fonte).flatMap(([c, l]) => l.flatMap((v, i) => (v === null ? [] : [{ codigo: `${c}|${i}`, valor: v }])))) : null), [fonte]);
  const semConcelho = mapas.total ? (1 - Object.values(mapas.total.n).reduce((s, l) => s + (l[k] ?? 0), 0) / (pais.n.total[k] || 1)) * 100 : 0;
  const linha = usaTaxa ? conD.t[cat] : conD.n[cat], linhaPais = usaTaxa ? pais.t[cat] : null, W = 420, A = 170, max = Math.max(0.1, ...linha.map((v) => v ?? 0), ...(linhaPais ?? []).map((v) => v ?? 0)) * 1.08, x = (i: number) => 8 + (i / (anos.length - 1)) * (W - 16), y = (v: number) => 10 + (1 - v / max) * (A - 10);
  const caminho = (l: (number | null)[]) => l.map((v, i) => (v === null ? "" : `${i && l[i - 1] !== null ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`)).join("");
  const ordem = usaTaxa && fonte ? Object.values(fonte).filter((l) => (l[k] ?? -1) > (linha[k] ?? 0)).length + 1 : null;
  return (
    <section aria-labelledby="cri-mapa">
      <TituloSeccao id="cri-mapa">{nomeCrime(cat)} em cada concelho, em {anos[k]}<Info sobre="estes crimes"><Ler>Quanto mais escuro o concelho, mais crimes por mil habitantes. A linha segue o concelho escolhido e a tracejada o país. Na lista, a última coluna é a variação desde 2011. Escolha «Número» para ver o total em vez da taxa.</Ler>São os crimes registados pelas polícias, por queixa ou por iniciativa própria, no concelho onde ocorreram. Os crimes não comunicados não estão incluídos. A taxa é calculada com a população residente, pelo que tende a ser mais alta nos concelhos com muitos turistas ou com muitos trabalhadores de outros concelhos. {semConcelho >= 1 && <> Em {anos[k]}, {n0(semConcelho)} % dos crimes não têm concelho atribuído.</>}</Info></TituloSeccao>
      <div className="cri-comandos" data-sem-imagem>
        <label><span>Crime</span><select value={cat} onChange={(e) => setCat(e.target.value)}><option value="total">Todos os crimes</option><optgroup label="Grandes grupos">{CRIMES.filter((c) => c.grupo === "grandes").map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</optgroup><optgroup label="Crimes concretos">{CRIMES.filter((c) => c.grupo === "concretos").map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</optgroup></select></label>
        <Seletor legenda="Medida" valor={usaTaxa ? "t" : "n"} onMudar={(v) => setMedida(v as "t" | "n")} opcoes={[{ valor: "t", rotulo: "Por mil habitantes", desligado: !comTaxa, ajuda: comTaxa ? undefined : "O INE não publica a taxa deste crime" }, { valor: "n", rotulo: "Número" }]} />
      </div>
      <div className="cri-cima">
        <div>
          <MapaValores valores={fonte ? Object.fromEntries(Object.entries(fonte).map(([c, l]) => [c, l[k]])) : {}} classe={(c) => esc?.porCodigo.get(`${c}|${k}`)} rotulo={`${nomeCrime(cat)} em cada concelho, em ${anos[k]}`} escolhido={con} aoEscolher={escolher} dica={(_, v) => (v === null ? "Sem valor publicado" : `${f(v)} ${unidade} em ${anos[k]}`)}
            legenda={esc && <p className="cri-classes"><span>{usaTaxa ? "Crimes por mil habitantes:" : "Crimes:"}</span>{esc.classes.map((c) => <span key={c.indice}><i style={{ background: `var(--mapa-${c.indice + 1})` }} />{c.rotulo}</span>)}</p>} />
          <div className="cri-tempo" data-sem-imagem>
            <button type="button" onClick={() => { if (anda) setAnda(false); else { if (k >= anos.length - 1) setK(0); setAnda(true); } }} aria-label={anda ? "Parar" : "Ver a evolução"}>{anda ? <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="5" y="4" width="3.6" height="12" rx="1" /><rect x="11.4" y="4" width="3.6" height="12" rx="1" /></svg> : <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3.6v12.8L16.4 10z" /></svg>}</button>
            <input type="range" min={0} max={anos.length - 1} value={k} onChange={(e) => { setAnda(false); setK(Number(e.target.value)); }} aria-label="Ano" aria-valuetext={String(anos[k])} style={{ "--p": `${(k / (anos.length - 1)) * 100}%` } as React.CSSProperties} />
            <b>{anos[k]}</b>
          </div>
        </div>
        <div className="cri-lugar" aria-live="polite">
          <label data-sem-imagem><span>Concelho</span><select value={con} onChange={(e) => escolher(e.target.value)}>{nomes.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>
          <h3>{nome.get(con)}</h3>
          <p className="cri-grande"><b>{linha[k] === null || linha[k] === undefined ? "s/d" : <Rolo texto={f(linha[k]!)} sempre />}</b><span>{unidade}{linhaPais?.[k] != null && <>, em comparação com {n1(linhaPais[k]!)} no país</>}{ordem !== null && linha[k] !== null && <small>{ordem}.º em 308 concelhos</small>}</span></p>
          <svg data-denso viewBox={`0 0 ${W} ${A + 22}`} role="group" aria-label={`${nomeCrime(cat)} ${emLugar(nome.get(con) ?? "")} em cada ano`}>
            <line x1={0} x2={W} y1={A} y2={A} className="chao" />
            {linhaPais && <path d={caminho(linhaPais)} className="pais" />}
            <path d={caminho(linha)} className="aqui" />
            {linha.map((v, i) => v !== null && <g key={i} className="ponto" onClick={() => { setAnda(false); setK(i); }} data-dica={`${anos[i]}\n${nome.get(con)}: ${f(v)} ${unidade}${linhaPais?.[i] != null ? `\nPaís: ${n1(linhaPais[i]!)}` : ""}`}><rect x={x(i) - W / anos.length / 2} y={0} width={W / anos.length} height={A} /><circle cx={x(i)} cy={y(v)} r={i === k ? 6 : 3} className={i === k ? "eleito" : undefined} /></g>)}
            <text x={2} y={A + 16}>{anos[0]}</text><text x={W - 2} y={A + 16} textAnchor="end">{anos[anos.length - 1]}</text>
          </svg>
          {linhaPais && <p className="cri-chave"><span><i />{nome.get(con)}</span><span><i className="p" />País</span></p>}
          <table className="cri-tabela"><thead><tr><th>Crimes em {anos[k]}</th><th>Número</th><th>Desde {anos[0]}</th></tr></thead><tbody>
            {CRIMES.filter((c) => c.id !== "total" && c.id !== "integridade" && c.id !== "identidade").map((c) => { const v = conD.n[c.id]; return <tr key={c.id} className={c.grupo === "concretos" ? "det" : undefined} aria-selected={c.id === cat}><th><button type="button" onClick={() => setCat(c.id)}>{c.nome}</button></th><td>{v[k] === null ? "–" : n0(v[k]!)}</td><td>{k > 0 && c.id !== "animais" ? variacao(v[0], v[k]) : ""}</td></tr>; })}
          </tbody></table>
        </div>
      </div>
    </section>
  );
}

function NoPais({ anos, pais }: { anos: number[]; pais: CrimeNoConcelho }) {
  const [k, setK] = useState(anos.length - 1), [so, setSo] = useState<string | null>(null), l = CRIMES.filter((c) => c.grupo === "grandes"), an = anos.map(String), t = pais.n.total[k]!;
  return (
    <section aria-labelledby="cri-pais">
      <TituloSeccao id="cri-pais" ler={<>No gráfico principal, a altura de cada cor é o número de crimes desse grupo e a altura total é a soma. Cada um dos oito gráficos pequenos tem a sua escala e mostra a evolução de um tipo de crime. Os gráficos pequenos não são comparáveis entre si.</>}>Evolução no país, de {anos[0]} a {anos[anos.length - 1]}</TituloSeccao>
      <div className="cri-pais">
        <AreasEmpilhadas anos={an} camadas={l.map((c) => ({ chave: c.id, nome: c.nome.split(",")[0], cor: 0, fundo: c.cor, valores: pais.n[c.id] }))} atual={k} aoMudar={setK} escolhida={so} aoEscolher={setSo} formatar={n0} rotulo="Crimes registados por grande grupo" altura={360} />
        <ul><li className="cab"><span>{anos[k]}</span><b>{n0(t)}</b></li>{l.map((c) => <li key={c.id}><button type="button" aria-pressed={so === c.id} className={so && so !== c.id ? "fora" : undefined} onClick={() => setSo(so === c.id ? null : c.id)}><i style={{ background: c.cor }} /><span>{c.nome}</span><b>{n0(pais.n[c.id][k] ?? 0)}</b><small>{n1(((pais.n[c.id][k] ?? 0) / t) * 100)} %</small></button></li>)}</ul>
      </div>
      <h3 className="cri-sub">Oito tipos de crime</h3>
      <MiniAreas anos={an} unidade="crimes" itens={CRIMES.filter((c) => c.grupo === "concretos").map((c) => ({ nome: c.nome, cor: c.cor!, valores: pais.n[c.id].map((v) => v ?? 0) }))} />
    </section>
  );
}

const CONTRA: [string, string][] = [["Total", "Todos os crimes"], ["Crimes contra as pessoas", "Contra as pessoas"], ["Crimes contra o património", "Contra o património"], ["Crimes contra a vida em sociedade", "Contra a vida em sociedade"], ["Crimes contra o Estado", "Contra o Estado"]];
function Quem({ n }: { n: Nacionais }) {
  const anos = n.lesados.anos, [k, setK] = useState(anos.length - 1), v = (s: Nacionais["lesados"], sexo: string, c: string, i = k) => s.v[`${sexo}|${c}`]?.[i] ?? 0, vd = n.vdLesados.anos.indexOf(anos[k]);
  const linhas = [...CONTRA.map(([c, nome]) => ({ nome, vh: v(n.lesados, "H", c), vm: v(n.lesados, "M", c), sh: v(n.suspeitos, "H", c), sm: v(n.suspeitos, "M", c) })), ...(vd >= 0 ? [{ nome: "Violência doméstica entre casais", vh: n.vdLesados.v.H[vd] ?? 0, vm: n.vdLesados.v.M[vd] ?? 0, sh: n.vdSuspeitos.v.H[vd] ?? 0, sm: n.vdSuspeitos.v.M[vd] ?? 0 }] : [])];
  const barra = (h: number, m: number, tipo: string, nome: string) => { const t = h + m || 1; return <p className="cri-dupla" data-dica={`${nome}: ${tipo}\nMulheres: ${n0(m)} (${n1((m / t) * 100)} %)\nHomens: ${n0(h)} (${n1((h / t) * 100)} %)`}><b>{n0((m / t) * 100)} %</b><span><i className="m" style={{ width: `${(m / t) * 100}%` }} /><i className="h" style={{ width: `${(h / t) * 100}%` }} /></span><b>{n0((h / t) * 100)} %</b></p>; };
  return (
    <section aria-labelledby="cri-quem">
      <TituloSeccao id="cri-quem">Vítimas e suspeitos, em {anos[k]}<Info sobre="vítimas e suspeitos"><Ler>Cada barra representa todas as vítimas, ou todos os suspeitos, de um tipo de crime. A parte roxa são as mulheres e a amarela os homens.</Ler>São as pessoas identificadas pela PSP e pela GNR: as vítimas (lesadas ou ofendidas) e os suspeitos de as terem lesado. Um suspeito não é um condenado: a culpa só é decidida em tribunal.</Info></TituloSeccao>
      <div className="cri-comandos" data-sem-imagem><label className="cri-ano"><span>Ano</span><input type="range" min={0} max={anos.length - 1} value={k} onChange={(e) => setK(Number(e.target.value))} aria-valuetext={String(anos[k])} style={{ "--p": `${(k / (anos.length - 1)) * 100}%` } as React.CSSProperties} /><b>{anos[k]}</b></label></div>
      <p className="cri-chave"><span><i className="m" />Mulheres</span><span><i className="h" />Homens</span></p>
      <div className="cri-quem"><div className="cab"><span /><span>Vítimas</span><span>Suspeitos</span></div>{linhas.map((l) => <div key={l.nome} className="linha"><b>{l.nome}</b><div><small>{n0(l.vh + l.vm)} vítimas</small>{barra(l.vh, l.vm, "vítimas", l.nome)}</div><div><small>{n0(l.sh + l.sm)} suspeitos</small>{barra(l.sh, l.sm, "suspeitos", l.nome)}</div></div>)}</div>
    </section>
  );
}

function Caminho({ n, pais, anos }: { n: Nacionais; pais: CrimeNoConcelho; anos: number[] }) {
  const a = n.condenados.anos.at(-1)!, i = anos.indexOf(a), u = (s: { v: Record<string, (number | null)[]> }, c: string) => s.v[c]?.at(-1) ?? 0;
  const l = [
    { nome: "Crimes registados", v: pais.n.total[i] ?? 0, nota: "pelas polícias", cor: "var(--mapa-2)" }, { nome: "Suspeitos identificados", v: u(n.suspeitos, "H|Total") + u(n.suspeitos, "M|Total"), nota: "pela PSP e pela GNR", cor: "var(--mapa-3)" },
    { nome: "Arguidos julgados", v: n.arguidos.v.at(-1) ?? 0, nota: "com processo findo na 1.ª instância", cor: "var(--mapa-4)" }, { nome: "Pessoas condenadas", v: u(n.condenados, "HM|Total"), nota: "nesses julgamentos", cor: "var(--mapa-5)" }, { nome: "Reclusos condenados", v: u(n.reclusosSituacao, "Reclusas/os condenadas/os"), nota: `na prisão a 31 de dezembro`, cor: "var(--cri-fim)" },
  ], max = l[0].v;
  return (
    <section aria-labelledby="cri-caminho">
      <TituloSeccao id="cri-caminho">Dos crimes registados às condenações, em {a}<Info sobre="estes números"><Ler>Cada quadrado é uma etapa, da esquerda para a direita, e a área é proporcional ao número de pessoas ou de casos. Os quadrados diminuem porque nem todos os crimes têm um suspeito identificado, nem todos os suspeitos são julgados e nem todos os condenados cumprem pena de prisão.</Ler>Os números não se referem às mesmas pessoas nem aos mesmos casos: um crime pode ter vários suspeitos ou nenhum, um julgamento termina muitas vezes anos depois do crime, e a maioria das condenações é a multa ou a pena suspensa. Os quadrados mostram a dimensão de cada etapa no mesmo ano.</Info></TituloSeccao>
      <div className="cri-caminho">{l.map((x) => <figure key={x.nome} data-dica={`${x.nome}: ${n0(x.v)}\n${x.nota}`}><div style={{ "--l": Math.sqrt(x.v / max).toFixed(3) } as React.CSSProperties}><i style={{ background: x.cor }} /></div><figcaption><b>{n0(x.v)}</b><span>{x.nome}</span><small>{x.nota}</small></figcaption></figure>)}</div>
    </section>
  );
}

function Prisoes({ n }: { n: Nacionais }) {
  const u = (s: { v: Record<string, (number | null)[]> }, c: string) => s.v[c]?.at(-1) ?? 0, a = n.reclusosSituacao.anos.at(-1)!, p = n.reclusosPaises, C = ["var(--cat-1)", "var(--cat-3)", "var(--cat-5)", "var(--cat-2)", "var(--cat-6)", "var(--cat-0)"];
  const quadros: { nome: string; partes: [string, number][] }[] = [
    { nome: "Situação", partes: [["Condenados", u(n.reclusosSituacao, "Reclusas/os condenadas/os")], ["Preventivos", u(n.reclusosSituacao, "Reclusas/os preventivas/os")], ["Medida de segurança", u(n.reclusosSituacao, "Reclusas/os com medidas de segurança")]] },
    { nome: "Crime", partes: [["Contra as pessoas", u(n.reclusosCrime, "Crimes contra as pessoas")], ["Contra o património", u(n.reclusosCrime, "Crimes contra o património")], ["Droga", u(n.reclusosCrime, "Crimes respeitantes a estupefacientes")], ["Contra o Estado", u(n.reclusosCrime, "Crimes contra o Estado")], ["Contra a vida em sociedade", u(n.reclusosCrime, "Crimes contra a vida em sociedade")], ["Outros", u(n.reclusosCrime, "Outros")]] },
    { nome: "Sexo", partes: [["Homens", u(n.reclusosSexo, "H")], ["Mulheres", u(n.reclusosSexo, "M")]] },
    { nome: "Idade", partes: [["40 a 59 anos", p.idades["40 - 59 anos"]], ["25 a 39", p.idades["25 - 39 anos"]], ["60 ou mais", p.idades["60 e mais anos"]], ["19 a 24", p.idades["19 - 24 anos"]], ["16 a 18", p.idades["16 - 18 anos"]]] },
    { nome: "Escolaridade", partes: [["Básico", u(n.reclusosInstrucao, "Básico")], ["Secundário", u(n.reclusosInstrucao, "Secundário")], ["Nenhuma", u(n.reclusosInstrucao, "Nenhum")], ["Superior", u(n.reclusosInstrucao, "Superior")]] },
    { nome: "Nacionalidade", partes: [["Portuguesa", p.v.Portuguesa], ["Países de África", p.v["Países de África"]], ["América Latina", p.v["Países da América Latina"]], ["Outros da Europa", p.v["Países da Europa"]], ["Outros países", p.v.Estrangeira - p.v["Países de África"] - p.v["Países da América Latina"] - p.v["Países da Europa"]]] },
  ];
  const s = n.reclusosSituacao, W = 1160, A = 150, max = Math.max(...s.v.Total.map((v) => v ?? 0)) * 1.05, x = (i: number) => 4 + (i / (s.anos.length - 1)) * (W - 8), y = (v: number) => 8 + (1 - v / max) * (A - 8), cam = (l: (number | null)[]) => l.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v ?? 0).toFixed(1)}`).join("");
  return (
    <section aria-labelledby="cri-prisao">
      <TituloSeccao id="cri-prisao">Perfil de cada cem reclusos, no fim de {a}<Info sobre="as prisões"><Ler>Cada quadro representa cem reclusos, divididos segundo uma característica diferente. Cada quadrado é um em cada cem reclusos. No gráfico de baixo, a área clara é o total de reclusos e a escura os que aguardam julgamento.</Ler>Cada quadrado de cem é a população das prisões a 31 de dezembro, repartida segundo seis características. As percentagens arredondam-se para somarem cem. O tipo de crime refere‑se apenas aos condenados.</Info></TituloSeccao>
      <div className="cri-cem">{quadros.map((q) => <Cem key={q.nome} nome={q.nome} partes={q.partes} cores={C} />)}</div>
      <h3 className="cri-sub">Reclusos a 31 de dezembro, de {s.anos[0]} a {a}</h3>
      <div className="cri-linha"><svg data-denso viewBox={`0 0 ${W} ${A + 22}`} preserveAspectRatio="none" role="group" aria-label="Reclusos por ano"><path d={`${cam(s.v.Total)}L${x(s.anos.length - 1)} ${A}L${x(0)} ${A}Z`} className="t" /><path d={`${cam(s.v["Reclusas/os preventivas/os"])}L${x(s.anos.length - 1)} ${A}L${x(0)} ${A}Z`} className="p" />
        {s.anos.map((an, i) => <rect key={an} x={x(i) - W / s.anos.length / 2} y={0} width={W / s.anos.length} height={A} data-dica={`${an}\nReclusos: ${n0(s.v.Total[i] ?? 0)}\nPreventivos: ${n0(s.v["Reclusas/os preventivas/os"][i] ?? 0)}`} />)}</svg>
        <p><span>{s.anos[0]}</span><span>{a}</span></p></div>
      <p className="cri-chave"><span><i className="tt" />Todos os reclusos</span><span><i className="pp" />Em prisão preventiva</span></p>
    </section>
  );
}

function Cem({ nome, partes, cores }: { nome: string; partes: [string, number][]; cores: string[] }) {
  // Maiores restos: cada parte fica com a parte inteira e os que faltam para cem vão para os restos maiores
  const t = partes.reduce((s, x) => s + x[1], 0), b = partes.map(([, v]) => (v / t) * 100), q = b.map(Math.floor);
  [...b.keys()].sort((i, j) => b[j] - q[j] - (b[i] - q[i])).slice(0, 100 - q.reduce((s, x) => s + x, 0)).forEach((i) => { q[i]++; });
  const celulas = q.flatMap((n, i) => Array.from({ length: n }, () => i));
  return (
    <figure>
      <figcaption>{nome}</figcaption>
      <svg data-denso viewBox="0 0 100 100" role="group" aria-label={`${nome}: ${partes.map((p, i) => `${p[0]} ${q[i]}`).join(", ")} em cada cem`}>{celulas.map((c, i) => <rect key={i} x={(i % 10) * 10 + 0.7} y={Math.floor(i / 10) * 10 + 0.7} width={8.6} height={8.6} rx={1.8} fill={cores[c]} data-dica={`${partes[c][0]}: ${n0(partes[c][1])}\n${n1(b[c])} % dos reclusos`} />)}</svg>
      <ul>{partes.map((p, i) => <li key={p[0]}><i style={{ background: cores[i] }} /><span>{p[0]}</span><b>{b[i] < 0.95 ? n1(b[i]) : q[i]}</b></li>)}</ul>
    </figure>
  );
}
