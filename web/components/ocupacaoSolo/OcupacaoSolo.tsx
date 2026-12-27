"use client";

/** A ocupação do solo: a série de dados escolhida vale para todas as secções da página. */
import { useEffect, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { ListaPendente } from "@/components/ListaPendente";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { classe, type ConcelhosSolo, CONTINENTE, type DadosSolo, ha, type IdSerie, NOME_SERIE, ordemDe, pct, sinal, soma } from "@/lib/ocupacaoSolo";

import { Arvores } from "./Arvores";
import { Detalhe } from "./Detalhe";
import { MapaSolo } from "./MapaSolo";
import { PorConcelho } from "./PorConcelho";
import { Trocas } from "./Trocas";

export type Nomes = Record<string, { nome: string; slug: string }>;
export const SERIES = (["s1", "s2"] as const).map((v) => ({ valor: v, rotulo: NOME_SERIE[v] }));

export function OcupacaoSolo({ d, nomes, frases }: { d: DadosSolo; nomes: Nomes; frases: React.ReactNode }) {
  const [serie, setSerie] = useState<IdSerie>("s1"), [k, setK] = useState(d.series.s1.anos.length - 1), [lugar, setLugar] = useState(CONTINENTE), [cl, setCl] = useState<number | null>(null), [mudou, setMudou] = useState(false), [por, setPor] = useState<ConcelhosSolo | null>(null);
  useEffect(() => { let vivo = true; fetch("/solo/concelhos.json").then((r) => r.json()).then((x) => vivo && setPor(x)).catch(() => {}); return () => { vivo = false; }; }, []);
  const s = d.series[serie], ano = s.anos[k], trocar = (x: string) => { setSerie(x as IdSerie); setK(d.series[x as IdSerie].anos.length - 1); };
  const c = por?.concelhos.find((x) => x[0] === lugar) ?? null, l = c ? c[serie === "s1" ? 4 : 5] : s.anos.map((a) => s.total[a]), v = l[k], antes = l[0], T = soma(v), topo = Math.max(...l.map((x) => Math.max(...x) / soma(x)));
  return (
    <>
      <section className="oso-seccao oso-principal" aria-labelledby="mapa-da-ocupacao">
        <TituloSeccao id="mapa-da-ocupacao" fonte="Direção‑Geral do Território, Carta de Uso e Ocupação do Solo">
          Mapa da ocupação do solo em {ano}
          <Info sobre="o mapa da ocupação do solo"><Ler>Cada cor do mapa é uma classe de ocupação do solo, e as barras mostram a parte da área que cada classe ocupa. Escolha uma classe da lista para a ver sozinha no mapa. Escolha um concelho na lista ou no mapa para ver só a sua área, com mais detalhe. Mova a barra dos anos para ver outra edição da carta.</Ler>O mapa do país está em quadrados de 240 metros e o de cada concelho em quadrados de 60 metros, com a classe que ocupa mais área em cada um. As áreas são calculadas com quadrados de 20 metros. A Direção-Geral do Território tem duas séries de cartas com regras diferentes, uma de 1995 a 2018 e outra de 2018 a 2025, e avisa que não se comparam entre si. Por isso, 2018 tem dois valores. A carta só cobre Portugal continental.</Info>
        </TituloSeccao>
        <div className="oso-comandos">
          <Seletor legenda="Série de cartas" valor={serie} onMudar={trocar} opcoes={SERIES} />
          <Correr anos={s.anos} k={k} setK={setK} ms={1500} />
          <ListaPendente rotulo="Lugar" valor={lugar} onMudar={setLugar} procurar opcoes={[{ valor: CONTINENTE, rotulo: "Portugal continental" }, ...Object.entries(nomes).sort((a, b) => a[1].nome.localeCompare(b[1].nome, "pt")).map(([x, n]) => ({ valor: x, rotulo: n.nome }))]} />
        </div>
        <div className="oso-painel">
          <MapaSolo serie={serie} s={s} ano={ano} destaque={cl} mudou={mudou} lugar={lugar} setLugar={setLugar} por={por} nomes={nomes} />
          <div className="oso-lado">
            <h3>{c ? nomes[lugar]?.nome : "Portugal continental"}<small>{ha(T)} hectares em {ano}</small></h3>
            <ul className="oso-classes" data-sel={cl ? "" : undefined}>
              {ordemDe(s).map((x) => { const q = classe(x), p = (v[x - 1] / T) * 100, dif = antes[x - 1] ? ((v[x - 1] - antes[x - 1]) / antes[x - 1]) * 100 : null; return (
                <li key={x}><button type="button" aria-pressed={cl === x} onClick={() => setCl(cl === x ? null : x)} style={{ "--c": q.cor } as React.CSSProperties} data-dica={`${q.nome}\n${q.ex}`}>
                  <b>{q.nome}</b><strong><Rolo texto={pct(p, 1)} sempre /></strong><i><u style={{ width: `${(p / 100 / topo) * 100}%` }} /></i><span>{ha(v[x - 1])}{"\u00a0"}ha</span><small>{k > 0 && dif !== null && antes[x - 1] >= 50 ? (Math.abs(dif) < 0.05 ? `sem mudança desde ${s.anos[0]}` : `${sinal(dif, pct(dif))} desde ${s.anos[0]}`) : ""}</small>
                </button></li>); })}
            </ul>
            <button type="button" className="oso-mudou" data-sem-imagem="" role="switch" aria-checked={mudou} disabled={k === 0} onClick={() => setMudou(!mudou)}><i />Mostrar só o que mudou desde {s.anos[0]}</button>
          </div>
        </div>
      </section>
      {frases}
      <Trocas s={s} serie={serie} trocar={trocar} />
      <Arvores key={serie} s={s} serie={serie} trocar={trocar} />
      <Detalhe d={d} serie={serie} trocar={trocar} />
      <PorConcelho por={por} nomes={nomes} serie={serie} trocar={trocar} s={s} />
    </>
  );
}
