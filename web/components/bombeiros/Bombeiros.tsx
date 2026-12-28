"use client";

/** Bombeiros: as viaturas de um dia médio, o número de bombeiros, cem pessoas de capacete, o mapa e as contas. */
import { useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { LinhaAnos } from "@/components/graficos/LinhaAnos";
import { MapaPainel, type MedidaMapa } from "@/components/graficos/MapaPainel";
import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosBombeiros, SERVICOS, type Viatura } from "@/lib/bombeiros";
import { euros, eurosExtenso } from "@/lib/euros";
import { n0, p } from "@/lib/greves";
import { centena } from "@/lib/rendimentos";
import { useVisto } from "@/lib/useVisto";


/** As viaturas, viradas para a direita, em 44 × 28. */
const Viaturas = () => (
  <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
    <symbol id="bom-ambulancia" viewBox="0 0 44 28"><path d="M2 7a3 3 0 0 1 3-3h23v18H2z" className="a" /><path d="M29 8h6.500c1 0 1.800.5 2.300 1.300L41.500 15c.4.6.500 1.200.5 1.900V22H29z" className="a" /><path d="M31 10.500h4.200l2.800 4.500h-7z" className="v" /><path d="M2 16h40v2.500H2z" className="r" /><path d="M13.500 7h3.500v3h3v3.400h-3v3h-3.500v-3h-3V10h3z" className="r" /><rect x="14" y="1.200" width="7" height="2.800" rx="1.200" className="l" /><circle cx="10" cy="22.500" r="4" className="p" /><circle cx="34" cy="22.500" r="4" className="p" /><circle cx="10" cy="22.500" r="1.500" className="v" /><circle cx="34" cy="22.500" r="1.500" className="v" /></symbol>
    <symbol id="bom-autotanque" viewBox="0 0 44 28"><path d="M2 8.500h26V22H2z" className="r" /><path d="M29 6h8.500c1 0 1.900.7 2.200 1.600L42 15v7H29z" className="r" /><path d="M31 8.500h6l1.700 5.500H31z" className="v" /><path d="M2 15.500h40V18H2z" className="b" /><path d="M4 4.500h24M4 7h24M8 4.500V7M13 4.500V7M18 4.500V7M23 4.500V7" className="e" /><rect x="31.500" y="3" width="5.500" height="3" rx="1.200" className="l" /><circle cx="10" cy="22.500" r="4" className="p" /><circle cx="34" cy="22.500" r="4" className="p" /><circle cx="10" cy="22.500" r="1.500" className="v" /><circle cx="34" cy="22.500" r="1.500" className="v" /></symbol>
    <symbol id="bom-carrinha" viewBox="0 0 44 28"><path d="M2 12h20v10H2z" className="r" /><path d="M20 6h10c1.200 0 2.200.6 2.800 1.600L36 13h4a2.500 2.500 0 0 1 2.500 2.500V22H20z" className="r" /><path d="M22.500 8.500h3.700V13h-3.700zM28 8.500h2.200L33 13h-5z" className="v" /><path d="M2 17h40.500v2H2z" className="b" /><rect x="23" y="3.200" width="6" height="2.800" rx="1.200" className="l" /><circle cx="10" cy="22.500" r="4" className="p" /><circle cx="34" cy="22.500" r="4" className="p" /><circle cx="10" cy="22.500" r="1.500" className="v" /><circle cx="34" cy="22.500" r="1.500" className="v" /></symbol>
  </svg>
);

/** Num dia médio: uma viatura por cada 50 serviços, em fila, por tipo. */
export function Dia({ d, fonte }: { d: DadosBombeiros; fonte: string }) {
  const anos = d.anos.filter((a) => a >= 2011), [k, setK] = useState(anos.length - 1), i = d.anos.indexOf(anos[k]), dias = anos[k] % 4 === 0 ? 366 : 365, [ref, visto] = useVisto<HTMLUListElement>(0.12), T = d.servicos.total[i]!, un = 50;
  const l = SERVICOS.map((s) => { const n = s.de.reduce((t, c) => t + (d.servicos[c][i] ?? 0), 0); return { ...s, n, dia: n / dias }; });
  return (
    <section className="pgn-seccao" aria-labelledby="bom-dia">
      <TituloSeccao id="bom-dia" fonte={fonte}>
        Serviços dos bombeiros num dia médio de {anos[k]}
        <Info sobre="estas filas"><Ler>Cada viatura são 50 serviços num dia médio: o total do ano dividido pelos {dias} dias. Uma viatura cortada são menos de 50 serviços. Cada fila é um tipo de serviço.</Ler>Os <b>incêndios</b> juntam os que são em povoamentos florestais e todos os outros, como os das casas e do mato. Os nomes dos outros tipos são os do inquérito do INE.</Info>
      </TituloSeccao>
      <Viaturas />
      <div className="pgn-escolhas"><Correr anos={anos} k={k} setK={setK} ms={1300} /></div>
      <p className="pgn-frase" aria-live="polite">Em {anos[k]} os bombeiros prestaram <b>{n0(T)} serviços</b>: {n0(T / dias)} por dia, um a cada {n0((dias * 86400) / T)} segundos. {p((l[0].n / T) * 100)} foram de assistência pré‑hospitalar e {p((l[2].n / T) * 100, 1)} foram incêndios.</p>
      <ul className="bom-filas" ref={ref} data-visto={visto ? "" : undefined}>{l.map((s, j) => <li key={s.nome} style={{ "--j": j } as React.CSSProperties} data-dica={`${s.nome}\n${n0(s.n)} serviços em ${anos[k]}\n${s.dia < 10 ? s.dia.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 }) : n0(s.dia)} por dia`}><div><b>{s.dia < 10 ? s.dia.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 }) : n0(s.dia)}</b><span>{s.nome}</span></div><Fila n={s.dia / un} v={s.v} /></li>)}</ul>
    </section>
  );
}
const Fila = ({ n, v }: { n: number; v: Viatura }) => <div className="bom-fila" aria-hidden="true">{Array.from({ length: Math.ceil(n) }, (_, i) => { const q = Math.min(1, n - i); return <svg key={i} viewBox="0 0 44 28" style={{ "--i": Math.min(i, 40), clipPath: q < 1 ? `inset(0 ${((1 - Math.max(q, 0.12)) * 100).toFixed(1)}% 0 0)` : undefined } as React.CSSProperties}><use href={`#bom-${v}`} /></svg>; })}</div>;

export function Quantos({ d, fonte }: { d: DadosBombeiros; fonte: string }) {
  const u = d.anos.length - 1, max = d.bombeiros.indexOf(Math.max(...d.bombeiros)), min = d.bombeiros.indexOf(Math.min(...d.bombeiros));
  return (
    <section className="pgn-seccao" aria-labelledby="bom-quantos">
      <TituloSeccao id="bom-quantos" fonte={fonte}>
        Número de bombeiros desde {d.anos[0]}
        <Info sobre="esta linha"><Ler>A linha é o número de bombeiros no fim de cada ano, em todo o país. Passe pelos anos para ver os valores.</Ler>Conta os bombeiros profissionais e os voluntários. Um corpo de bombeiros é uma unidade com pessoal e equipamento próprios: a maior parte pertence a associações humanitárias e os outros são das câmaras municipais ou de empresas.</Info>
      </TituloSeccao>
      <p className="pgn-frase">Em {d.anos[u]} havia <b>{n0(d.bombeiros[u])} bombeiros</b> em {n0(d.corpos[u])} corpos de bombeiros. O número mais alto foi o de {d.anos[max]} ({n0(d.bombeiros[max])}) e o mais baixo foi o de {d.anos[min]} ({n0(d.bombeiros[min])}).</p>
      <LinhaAnos anos={d.anos.map(String)} altura={260} formatar={n0} rotulo="Bombeiros em cada ano" linhas={[{ nome: "Bombeiros", valores: d.bombeiros, cor: "var(--bom-0)" }]} />
    </section>
  );
}

type Parte = [string, number];
/** Cem bombeiros: a cor do fato muda com a pergunta e com o ano. */
export function Perfil({ d, fonte }: { d: DadosBombeiros; fonte: string }) {
  const P = d.perfil, [q, setQ] = useState("vinculo"), [k, setK] = useState(P.anos.length - 1), [ref, visto] = useVisto<HTMLDivElement>(0.12);
  const vistas: Record<string, [string, string, (i: number) => Parte[]]> = {
    vinculo: ["Vínculo", "Vínculo", (i) => [["Voluntários", P.voluntarios[i]], ["Profissionais", P.profissionais[i]]]],
    sexo: ["Sexo", "Sexo", (i) => [["Homens", P.homens[i]], ["Mulheres", P.mulheres[i]]]],
    idade: ["Idade", "Idade", (i) => [["Menos de 26 anos", P.idades.ate25[i]], ["26 a 50 anos", P.idades["26a50"][i]], ["51 ou mais anos", P.idades["51mais"][i]]]],
    escola: ["Escolaridade", "Escola", (i) => [["Até ao ensino básico", P.escola.nenhum[i] + P.escola.basico[i]], ["Ensino secundário", P.escola.secundario[i]], ["Ensino superior", P.escola.superior[i]]]],
  };
  const partes = vistas[q][2](k), antes = vistas[q][2](0), t = partes.reduce((s, x) => s + x[1], 0), ta = antes.reduce((s, x) => s + x[1], 0), c = centena(partes.map((x) => x[1])).flatMap((n, j) => Array<number>(n).fill(j));
  return (
    <section className="pgn-seccao" aria-labelledby="bom-perfil">
      <TituloSeccao id="bom-perfil" fonte={fonte}>
        Em cada 100 bombeiros de {P.anos[k]}
        <Info sobre="estas figuras"><Ler>Cada figura é um em cada cem bombeiros e a cor é a resposta à pergunta escolhida. Ao lado estão as percentagens exatas e, por baixo de cada uma, a de {P.anos[0]}. Mudando o ano, as figuras mudam de cor.</Ler>Um bombeiro profissional tem um contrato de trabalho. Um bombeiro voluntário não é pago pelo serviço no corpo de bombeiros, embora possa receber compensações.</Info>
      </TituloSeccao>
      <div className="pgn-escolhas"><Seletor legenda="Mostrar" valor={q} onMudar={setQ} opcoes={Object.entries(vistas).map(([valor, [rotulo, curto]]) => ({ valor, rotulo, curto }))} /><Correr anos={P.anos} k={k} setK={setK} ms={900} /></div>
      <div className="bom-cem">
        <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true"><symbol id="bom-pessoa" viewBox="0 0 26 40"><path d="M3 40V27c0-5 4-8 10-8s10 3 10 8v13z" /><circle cx="13" cy="13" r="6" className="c" /><path d="M4.500 12a8.500 8.500 0 0 1 17 0z" className="h" /><rect x="2" y="11" width="22" height="2.600" rx="1.300" className="h" /><path d="M11.700 2.500h2.600V11h-2.600z" className="t" /><path d="M3 31.500h20M3 35.500h20" className="f" /></symbol></svg>
        <div className="bom-pessoas" ref={ref} data-visto={visto ? "" : undefined} role="img" aria-label={partes.map(([n, v]) => `${n}: ${p((v / t) * 100, 1)}`).join("; ")}>{c.map((j, n) => <span key={n} data-c={j} style={{ "--i": n } as React.CSSProperties}><svg><use href="#bom-pessoa" /></svg></span>)}</div>
        <ul className="bom-partes" aria-live="polite">{partes.map(([n, v], j) => <li key={n}><i data-c={j} /><b>{p((v / t) * 100, 1)}</b><span>{n}</span><small>{n0(v)} bombeiros. Em {P.anos[0]}: {p((antes[j][1] / ta) * 100, 1)}</small></li>)}</ul>
      </div>
    </section>
  );
}

export function Mapa({ d, pop, nomes, fonte }: { d: DadosBombeiros; pop: Record<string, number>; nomes: Record<string, string>; fonte: string }) {
  const c = Object.entries(d.concelhos), ano = d.anos.at(-1)!, T = Object.values(pop).reduce((a, b) => a + b, 0), t = d.bombeiros.at(-1)!, t10 = d.bombeiros[d.anos.indexOf(ano - 10)], casa = (f: (v: (number | null)[], k: string) => number | null) => Object.fromEntries(c.map(([k, v]) => [k, [f(v, k)]]));
  const medidas: MedidaMapa[] = [
    { id: "taxa", nome: "Por mil habitantes", curto: "Por habitante", titulo: "Bombeiros por mil habitantes", anos: [ano], v: casa((v, k) => (v[0] && pop[k] ? (v[0] / pop[k]) * 1000 : null)), pais: [(t / T) * 1000], casas: 1, nota: "É o número de bombeiros dos corpos do concelho a dividir pela população residente." },
    { id: "n", nome: "Número", curto: "Número", titulo: "Bombeiros", anos: [ano], v: casa((v) => v[0] || null), pais: [null], nota: "É o número de bombeiros dos corpos do concelho." },
    { id: "var", nome: "Variação em 10 anos", curto: "Em 10 anos", titulo: `Variação do número de bombeiros desde ${ano - 10}`, anos: [ano], v: casa((v) => (v[0] && v[2] ? (v[0] / v[2] - 1) * 100 : null)), pais: [(t / t10 - 1) * 100], casas: 1, un: "%", nota: `Compara o número de bombeiros com o de ${ano - 10}. Os valores negativos são descidas.` },
  ];
  return <MapaPainel id="bom-mapa" medidas={medidas} nomes={nomes} fonte={fonte} semDado="Sem corpo de bombeiros" frase={(m, n, v, a, k) => { const x = d.concelhos[k]; return m.id === "var" ? <>Em {n} havia {n0(x[2]!)} bombeiros em {ano - 10} e {n0(x[0]!)} em {a}: <b>{(x[0]! / x[2]! - 1) > 0 ? "+" : ""}{v}</b>.</> : m.id === "n" ? <>Em {a}, {n} tinha <b>{v} bombeiros</b> em {n0(x[1]!)} {x[1] === 1 ? "corpo" : "corpos"} de bombeiros.</> : <>Em {a}, {n} tinha <b>{v}</b> bombeiros por mil habitantes: {n0(x[0]!)} em {n0(x[1]!)} {x[1] === 1 ? "corpo" : "corpos"} de bombeiros.</>; }} />;
}

/** As contas de quem tem corpos de bombeiros: em cima os rendimentos, em baixo os gastos, à mesma escala. */
export function Contas({ d, fonte }: { d: DadosBombeiros; fonte: string }) {
  const anos = d.anos.filter((a) => a >= 2011), [k, setK] = useState(anos.length - 1), i = d.anos.indexOf(anos[k]), C = d.contas, v = (c: keyof typeof C) => (C[c][i] ?? 0) * 1000, max = Math.max(...anos.map((a) => { const j = d.anos.indexOf(a); return Math.max(C.gastos[j]!, C.rendimentos[j]!) * 1000; })), [ref, visto] = useVisto<HTMLDivElement>(0.2), G = v("gastos"), R = v("rendimentos");
  const linhas: [string, number, [string, number, string][]][] = [
    ["Rendimentos", R, [["Subsídios, doações e legados", v("subsidios"), "0"], ["Serviços prestados", v("servicos"), "1"], ["Outros rendimentos", R - v("subsidios") - v("servicos"), "2"]]],
    ["Gastos", G, [["Pessoal", v("pessoal"), "3"], ["Fornecimentos e serviços", v("fornecimentos"), "4"], ["Outros gastos", G - v("pessoal") - v("fornecimentos"), "5"]]],
  ];
  return (
    <section className="pgn-seccao" aria-labelledby="bom-contas">
      <TituloSeccao id="bom-contas" fonte={fonte}>
        Contas dos corpos de bombeiros em {anos[k]}
        <Info sobre="estas contas"><Ler>A barra de cima é o dinheiro que entrou no ano e a de baixo é o que foi gasto. As duas estão à mesma escala. Cada cor é um tipo de rendimento ou de gasto.</Ler>São as contas das entidades que têm corpos de bombeiros: as associações humanitárias, as câmaras municipais e as empresas. Os valores não descontam a inflação.</Info>
      </TituloSeccao>
      <div className="pgn-escolhas"><Correr anos={anos} k={k} setK={setK} ms={1000} /></div>
      <p className="pgn-frase" aria-live="polite">Em {anos[k]} as entidades com corpos de bombeiros gastaram <b>{eurosExtenso(G)}</b>, dos quais {eurosExtenso(v("pessoal"))} com o pessoal. Receberam {eurosExtenso(R)}, {p((v("subsidios") / R) * 100)} em subsídios, doações e legados. Investiram {eurosExtenso(v("investimentos"))}.</p>
      <div className="bom-contas" ref={ref} data-visto={visto ? "" : undefined}>{linhas.map(([n, t, l]) => <div key={n}><h3>{n}<b>{euros(t)}</b></h3><div>{l.map(([q, x, c]) => <i key={q} data-g={c} style={{ "--w": x / max } as React.CSSProperties} data-dica={`${q}\n${euros(x)} (${p((x / t) * 100)})`} />)}</div><ul className="pgn-chave">{l.map(([q, x, c]) => <li key={q}><i data-g={c} />{q}<b>{euros(x)}</b></li>)}</ul></div>)}</div>
    </section>
  );
}
