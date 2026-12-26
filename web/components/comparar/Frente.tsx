"use client";

/** As peças de comparar territórios: o contorno de cada um, os indicadores frente a frente e onde é maior a distância. */
import { useEffect, useMemo, useState } from "react";

import type { IndicadorComparar, TipoComparar, Valores } from "@/components/CompararTerritorios";
import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { numero, partesDoValor } from "@/lib/formato";
import { geometria, vistaDe, type FormaArea } from "@/lib/mapaTerritorio";

export interface Lado { k: number; nome: string }

const NIVEL = { concelho: "concelho", distrito: "distrito", regiao: "nuts3" } as const, guardadas = new Map<string, Promise<FormaArea[]>>();
const formas = (t: TipoComparar) => { if (!guardadas.has(t)) guardadas.set(t, geometria(NIVEL[t], "2024", false).then((g) => g.formas)); return guardadas.get(t)!; };

/** O desenho do território, a encher o seu lado. */
export function Contorno({ tipo, codigo }: { tipo: TipoComparar; codigo: string | null }) {
  const [l, setL] = useState<FormaArea[] | null>(null);
  useEffect(() => { let vivo = true; void formas(tipo).then((f) => { if (vivo) setL(f); }); return () => { vivo = false; }; }, [tipo]);
  const [semFino, setSemFino] = useState<string | null>(null), fino = tipo === "concelho" && codigo && Number(codigo.slice(0, 2)) < 19 && semFino !== codigo, f = l?.find((x) => x.codigo === codigo) ?? (codigo ? l?.find((x) => x.codigo.startsWith(codigo)) : undefined), v = f && vistaDe([{ d: f.d }], 0.03, 0);
  return (
    <div className="ff-forma" key={codigo ?? "vazio"}>
      {fino ? <><span className="ff-fino" style={{ "--d": `url(/contornos/${codigo}.svg)` } as React.CSSProperties} aria-hidden="true" />{/* eslint-disable-next-line @next/next/no-img-element */}<img hidden src={`/contornos/${codigo}.svg`} alt="" onError={() => setSemFino(codigo)} /></> : f && v && <svg viewBox={v.join(" ")} aria-hidden="true"><path d={f.d} fillRule="evenodd" /></svg>}
    </div>
  );
}

/** O brasão do concelho, ao lado do nome. */
// eslint-disable-next-line @next/next/no-img-element
export const BrasaoLado = ({ codigo }: { codigo: string }) => <img key={codigo} className="ff-brasao" src={`/brasoes/${codigo}.webp`} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = "none"; }} />;

/** Os indicadores que se veem primeiro, com um nome curto. */
const PRIMEIROS: [string, string][] = [
  ["ine.0012915", "Habitantes"], ["pt.populacao.residente", "Habitantes"], ["pt.habitacao.vendas-m2", "Comprar casa, por m²"], ["pt.habitacao.rendas.novos-contratos", "Arrendar casa, por m²"], ["pt.rendimentos.ganho-medio", "Salário médio de quem trabalha no concelho"], ["pt.rendimentos.rendimento-declarado", "Rendimento declarado por agregado"], ["pt.populacao.envelhecimento", "Idosos por 100 jovens"], ["pt.populacao.natalidade-taxa", "Nascimentos por mil habitantes"], ["pt.saude.medicos", "Médicos por mil habitantes"], ["pt.economia.turismo", "Dormidas de turistas por 100 habitantes"], ["pt.rendimentos.trabalhadores-ensino-superior", "Trabalhadores com curso superior"], ["pt.protecao-social.rsi", "Beneficiários do RSI por mil habitantes"], ["pt.protecao-social.pensao-media", "Pensão média por ano"], ["pt.financas.camaras-receitas-habitante", "Receitas da câmara por habitante"], ["pt.ambiente.residuos-urbanos", "Resíduos por habitante"], ["pt.economia.exportacoes-bens", "Exportações no mês"],
];
const escrito = (v: number, i: IndicadorComparar, ref: number) => { const p = partesDoValor(v, i.unidade, ref >= 1000 ? 0 : ref < 10 ? Math.max(1, i.casas) : i.casas, ref), sufixo = (p.sufixo ?? "").replace(/^mil milhões de (€|euros)/, "mil M€").replace(/^milhões de (€|euros)/, "M€"), s = /^(€|%|M€|mil M€|mil milhões|milhões|mil)/.exec(sufixo)?.[0] ?? (/^euros/.test(i.unidade) ? "€" : ""); return `${p.numero}${s ? ` ${s}` : ""}`; };

export function Frente({ indicadores, vs, lados }: { indicadores: IndicadorComparar[]; vs: Valores[]; lados: Lado[] }) {
  const linhas = useMemo(() => {
    const serve = (i: IndicadorComparar) => vs.every((v) => v[i.id] && v[i.id][0] >= 0) && vs.some((v) => v[i.id][0] > 0), feitos = new Set<string>(), l: { i: IndicadorComparar; nome: string }[] = [];
    for (const [id, nome] of PRIMEIROS) { const i = indicadores.find((x) => x.id === id || x.id === `${id}.regioes`); if (i && serve(i) && !feitos.has(nome)) { l.push({ i, nome: / por /.test(nome) && !/ por |^por /.test(i.unidade) ? i.nome : nome }); feitos.add(nome); } }
    if (l.length < 8) for (const i of indicadores) { if (l.length >= 12) break; if (i.id.startsWith("pt.") && serve(i) && !l.some((x) => x.i.id === i.id || x.i.tema === i.tema)) l.push({ i, nome: i.nome }); }
    return l.slice(0, 14);
  }, [indicadores, vs]);
  if (!linhas.length) return null;
  return (
    <section className="ff-frente" data-n={lados.length} aria-labelledby="ff-frente">
      <TituloSeccao id="ff-frente">Comparação dos indicadores<Info sobre="as barras"><Ler>Cada linha é um indicador, com a barra azul para o primeiro território e a vermelha para o segundo. A barra mais comprida corresponde ao valor mais alto.</Ler>Em cada linha, as barras têm a mesma escala e começam no zero. O valor é o mais recente de cada indicador, publicado pelo INE. O valor mais alto nem sempre é o melhor: depende do indicador.</Info></TituloSeccao>
      <ul>
        {linhas.map(({ i, nome }) => { const v = vs.map((x) => x[i.id][0]), max = Math.max(...v); return (
          <li key={i.id}>
            <span className="ff-rotulo">{nome}</span>
            {lados.map((l, j) => <span key={l.k} className="ff-valor" data-k={l.k} data-maior={v[j] === max && v.filter((x) => x === max).length === 1 ? "" : undefined}>{lados.length > 2 && <small>{l.nome}</small>}<b>{escrito(v[j], i, max)}</b></span>)}
            {lados.map((l, j) => <span key={`b${l.k}`} className="ff-barra" data-k={l.k} aria-hidden="true"><i style={{ "--v": v[j] / max } as React.CSSProperties} /></span>)}
          </li>
        ); })}
      </ul>
    </section>
  );
}

/** Os indicadores por habitante, em percentagem ou em euros em que a distância entre o maior e o menor é maior. */
export function Distancias({ indicadores, vs, lados }: { indicadores: IndicadorComparar[]; vs: Valores[]; lados: Lado[] }) {
  const l = useMemo(() => indicadores.filter((i) => /%|por |‰/.test(i.unidade) && !/crescimento|variação|saldo/i.test(i.nome) && vs.every((v) => v[i.id] && v[i.id][0] > 0)).map((i) => { const v = vs.map((x) => x[i.id][0]), max = Math.max(...v), min = Math.min(...v); return { i, v, max, min, r: max / min }; }).filter((x) => x.r >= 1.2).sort((a, b) => b.r - a.r).filter((x, k, t) => t.slice(0, k).filter((y) => y.i.tema === x.i.tema).length < 2).slice(0, 6), [indicadores, vs]);
  if (l.length < 3) return null;
  return (
    <section className="ff-longe" aria-labelledby="ff-longe">
      <TituloSeccao id="ff-longe">Maiores diferenças<Info sobre="as distâncias"><Ler>Os dois círculos são os dois territórios e a área é o valor de cada um. O número indica quantas vezes o maior valor é superior ao menor.</Ler>São os indicadores por habitante, em percentagem ou em euros, com maior diferença relativa entre os dois territórios, com um máximo de dois por tema. A área de cada círculo é proporcional ao valor.</Info></TituloSeccao>
      <ul>
        {l.map(({ i, v, max, min, r }) => { const a = v.indexOf(max), b = v.indexOf(min); return (
          <li key={i.id}>
            <h3>{i.nome}</h3>
            <div className="ff-circulos" aria-hidden="true">{lados.map((d, j) => <i key={d.k} data-k={d.k} style={{ "--d": Math.sqrt(v[j] / max) } as React.CSSProperties} />)}</div>
            <p><b>{numero(r, r < 10 ? 1 : 0)} vezes</b> {lados[a].nome}: {escrito(max, i, max)}. {lados[b].nome}: {escrito(min, i, max)}.</p>
          </li>
        ); })}
      </ul>
    </section>
  );
}
