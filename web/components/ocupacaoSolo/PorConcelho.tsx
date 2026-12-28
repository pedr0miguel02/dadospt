"use client";

/** Uma classe em todos os concelhos do continente: o mapa e a lista ordenada. */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { ListaPendente } from "@/components/ListaPendente";
import { MapaZoom } from "@/components/MapaZoom";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { classe, type ConcelhosSolo, type IdSerie, ORDEM, pct, type Serie, sinal, soma } from "@/lib/ocupacaoSolo";

import type { Nomes } from "./OcupacaoSolo";
import { SERIES } from "./OcupacaoSolo";

const SOBE = ["#f6c6b6", "#ec8264", "#c43f22"], DESCE = ["#bcd3fb", "#6b9cf5", "#1b4fc4"];

export function PorConcelho({ por, nomes, serie, trocar, s }: { por: ConcelhosSolo | null; nomes: Nomes; serie: IdSerie; trocar: (x: string) => void; s: Serie }) {
  const [c, setC] = useState(5), [medida, setMedida] = useState("parte"), [sentido, setSentido] = useState("mais"), a = s.anos[0], u = s.anos.at(-1)!, q = classe(c), mud = medida === "mudou";
  const v = useMemo(() => (por?.concelhos ?? []).map((x) => { const l = x[serie === "s1" ? 4 : 5], f = l.at(-1)!, p = (f[c - 1] / soma(f)) * 100, p0 = (l[0][c - 1] / soma(l[0])) * 100; return { c: x[0], d: x[1], v: mud ? p - p0 : p }; }), [por, serie, c, mud]);
  // Cinco degraus com o mesmo número de concelhos; na mudança, três para cada lado do zero
  const ate = useMemo(() => { const o = v.map((x) => x.v).sort((x, y) => x - y); if (!o.length) return []; if (!mud) return [0.2, 0.4, 0.6, 0.8].map((k) => o[Math.floor(k * o.length)]); const m = v.map((x) => Math.abs(x.v)).sort((x, y) => x - y); return [0.4, 0.75].map((k) => Math.max(0.1, m[Math.floor(k * m.length)])); }, [v, mud]);
  const tom = (x: number) => { if (mud) { const k = ate.findIndex((t) => Math.abs(x) < t), i = k < 0 ? 2 : k; return Math.abs(x) < 0.05 ? "var(--sem-valor)" : (x > 0 ? SOBE : DESCE)[i]; } const k = ate.findIndex((t) => x < t), i = k < 0 ? 4 : k; return `color-mix(in oklab, ${q.cor} ${[16, 38, 62, 84, 100][i]}%, ${i === 4 ? "#0b1a30 22%" : "#fff"})`; };
  const T = (x: number) => (mud ? sinal(x, `${Math.abs(x).toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 })}`) + "\u00a0p.\u00a0p." : pct(x, 1)), lista = [...v].sort((x, y) => (sentido === "mais" ? y.v - x.v : x.v - y.v)).slice(0, 18), maior = Math.max(0.01, ...lista.map((x) => Math.abs(x.v)));
  const n1 = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return (
    <section className="oso-seccao" aria-labelledby="ocupacao-por-concelho">
      <TituloSeccao id="ocupacao-por-concelho" fonte="Direção‑Geral do Território, Carta de Uso e Ocupação do Solo">
        {mud ? `Mudança da parte ocupada por ${q.nome.toLowerCase()} entre ${a} e ${u}` : `Parte de cada concelho ocupada por ${q.nome.toLowerCase()} em ${u}`}
        <Info sobre="a ocupação do solo por concelho"><Ler>{mud ? "No mapa, os concelhos a vermelho têm hoje uma percentagem mais alta desta classe do que na primeira carta da série, e os concelhos a azul têm uma percentagem mais baixa. Quanto mais escura a cor, maior é a mudança." : "Quanto mais escuro o concelho, maior é a parte da sua área ocupada por esta classe. Cada tom tem o mesmo número de concelhos."} A lista mostra os concelhos com os valores mais altos ou mais baixos.</Ler>A mudança está em pontos percentuais (p. p.): se uma classe passou de 20 % para 25 % da área do concelho, a mudança é de 5 pontos percentuais.</Info>
      </TituloSeccao>
      <div className="oso-comandos">
        <ListaPendente rotulo="Classe" valor={String(c)} onMudar={(x) => setC(Number(x))} opcoes={ORDEM.map((x) => ({ valor: String(x), rotulo: classe(x).nome }))} />
        <Seletor legenda="Medida" valor={medida} onMudar={setMedida} opcoes={[{ valor: "parte", rotulo: `Percentagem em ${u}`, curto: u }, { valor: "mudou", rotulo: `Mudança desde ${a}`, curto: `Desde ${a}` }]} />
        <Seletor legenda="Série de cartas" valor={serie} onMudar={trocar} opcoes={SERIES} />
      </div>
      <div className="oso-concelhos">
        <div className="oso-coro" data-sem-movimento=""><MapaZoom className="oso-svg" vista={[0, 0, 1283, 2516]} max={10} role="img" aria-label={`Mapa por concelho: ${q.nome}`}>{v.map((x) => <path key={x.c} d={x.d} style={{ fill: tom(x.v) }} data-dica={`${nomes[x.c]?.nome}\n${T(x.v)}`} />)}{por && <path className="oso-distritos" d={por.distritos} />}</MapaZoom></div>
        <div className="oso-ordem">
          {ate.length > 0 && <ol className="oso-escala" aria-label="Escala de cores">{mud ? [[-ate[1] * 1.01, `menos de −${n1(ate[1])}`], [-(ate[0] + ate[1]) / 2, `−${n1(ate[1])} a −${n1(ate[0])}`], [-ate[0] / 2, `−${n1(ate[0])} a 0`], [ate[0] / 2, `0 a ${n1(ate[0])}`], [(ate[0] + ate[1]) / 2, `${n1(ate[0])} a ${n1(ate[1])}`], [ate[1] * 1.01, `mais de ${n1(ate[1])}`]].map(([x, t]) => <li key={t}><i style={{ background: tom(x as number) }} />{t}</li>) : [0, 1, 2, 3, 4].map((i) => <li key={i}><i style={{ background: tom(i === 4 ? 1e9 : i ? ate[i - 1] : -1) }} />{i === 0 ? `menos de ${pct(ate[0], 1)}` : i === 4 ? `${pct(ate[3], 1)} ou mais` : `${n1(ate[i - 1])} a ${pct(ate[i], 1)}`}</li>)}</ol>}
          <Seletor legenda="Concelhos com" valor={sentido} onMudar={setSentido} opcoes={mud ? [{ valor: "mais", rotulo: "Maior aumento" }, { valor: "menos", rotulo: "Maior diminuição" }] : [{ valor: "mais", rotulo: "Valor mais alto" }, { valor: "menos", rotulo: "Valor mais baixo" }]} />
          <ol className="oso-lista">{lista.map((x) => <li key={x.c}><Link href={`/concelhos/${nomes[x.c]?.slug}`}>{nomes[x.c]?.nome}</Link><i><u style={{ width: `${(Math.abs(x.v) / maior) * 100}%`, background: mud ? tom(x.v) : q.cor }} /></i><strong>{T(x.v)}</strong></li>)}</ol>
        </div>
      </div>
    </section>
  );
}
