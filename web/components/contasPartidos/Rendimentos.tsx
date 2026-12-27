"use client";

/** Os rendimentos de cada partido num ano: uma barra por partido, dividida pela origem do dinheiro. As linhas trocam de lugar quando muda o ano. */
import { useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { SimboloPartido } from "@/components/SimboloPartido";
import { TituloSeccao } from "@/components/TituloSeccao";
import { curtoDe, type DadosContasPartidos, eur, FAMILIAS, familia, pc, simboloDe } from "@/lib/contasPartidos";
import { useVisto } from "@/lib/useVisto";

export function Rendimentos({ d, ano, setAno, abrir }: { d: DadosContasPartidos; ano: number; setAno: (a: number) => void; abrir: (id: string) => void }) {
  const [modo, setModo] = useState("euros"), [fam, setFam] = useState<string | null>(null), [ref, visto] = useVisto<HTMLDivElement>(0.08);
  const com = d.partidos.filter((p) => p.contas[ano]).sort((a, b) => b.contas[ano].R - a.contas[ano].R || a.nome.localeCompare(b.nome, "pt")), lugar = new Map(com.map((p, k) => [p.id, k]));
  const max = Math.max(...d.partidos.flatMap((p) => Object.values(p.contas).map((c) => Math.max(c.R, c.cor?.[0] ?? 0)))), topo = Math.ceil(max / 5e6) * 5e6, marcas = Array.from({ length: topo / 5e6 + 1 }, (_, k) => k * 5e6);
  const falta = d.partidos.filter((p) => p.entrega[ano]?.[0] === "n" && !p.contas[ano]), pct = modo === "pct", corrigidos = !pct && com.some((p) => (p.contas[ano].cor?.[0] ?? 0) > p.contas[ano].R * 1.01);
  return (
    <section className="cdp-seccao" aria-labelledby="rendimentos-dos-partidos">
      <TituloSeccao id="rendimentos-dos-partidos" fonte="Entidade das Contas e Financiamentos Políticos">
        Rendimentos dos partidos em {ano}
        <Info sobre="os rendimentos dos partidos"><Ler>Cada barra é um partido, e o comprimento corresponde aos rendimentos do ano. As cores mostram a origem do dinheiro. Na opção «Percentagem», todas as barras têm o mesmo comprimento, para comparar o peso de cada origem. Mova a barra dos anos para ver outro ano. Escolha um partido para ver as suas contas.</Ler>Os partidos estão pela ordem do valor dos rendimentos. Os valores são os da demonstração de resultados que o partido entregou para esse ano, antes da apreciação pela Entidade das Contas. Alguns partidos incluem as campanhas eleitorais nas contas anuais, outros só depois de as contas da campanha fecharem e outros não as incluem. Por isso, a comparação entre partidos tem limites nos anos com eleições. Os documentos feitos com o modelo geral de contas não separam as origens. Uma linha tracejada indica que o partido corrigiu o valor nas contas do ano seguinte.</Info>
      </TituloSeccao>
      <div className="cdp-comandos">
        <Correr anos={d.anos} k={d.anos.indexOf(ano)} setK={(k) => setAno(d.anos[k])} ms={1300} />
        <Seletor legenda="Medida" valor={modo} onMudar={setModo} opcoes={[{ valor: "euros", rotulo: "Euros" }, { valor: "pct", rotulo: "Percentagem" }]} />
      </div>
      <div className="cdp-legenda" role="group" aria-label="Origem dos rendimentos">{FAMILIAS.map((f) => <button key={f.id} type="button" aria-pressed={fam === f.id} onClick={() => setFam(fam === f.id ? null : f.id)}><i style={{ background: f.cor }} />{f.nome}</button>)}{corrigidos && <span><i data-corrigido="" />Valor corrigido no ano seguinte</span>}</div>
      <div className="cdp-tabela" ref={ref} data-visto={visto || undefined} data-sem-movimento="" style={{ "--n": com.length } as React.CSSProperties}>
        <div className="cdp-grelha" aria-hidden="true"><div>{(pct ? [0, 25, 50, 75, 100] : marcas).map((m) => <s key={m} style={{ left: `${(m / (pct ? 100 : topo)) * 100}%` }}><small>{pct ? `${m}${m === 100 ? "\u00a0%" : ""}` : m === topo ? `${m / 1e6}\u00a0M€` : m / 1e6}</small></s>)}</div></div>
        <ul>
          {d.partidos.filter((p) => Object.keys(p.contas).length).map((p) => { const c = p.contas[ano], k = lugar.get(p.id), base = c ? FAMILIAS.reduce((t, f) => t + Math.max(0, familia(c, f.k)), 0) : 0, corr = c?.cor?.[0] ?? null; let x = 0; return (
            <li key={p.id} data-fora={c ? undefined : ""} aria-hidden={c ? undefined : true} style={{ "--k": k ?? com.length } as React.CSSProperties}>
              <button type="button" tabIndex={c ? undefined : -1} onClick={() => abrir(p.id)} aria-label={c ? `${p.nome}: ${eur(c.R)} em ${ano}. Ver as contas` : undefined}><SimboloPartido sigla={simboloDe(p)} largura={40} altura={22} /><span>{curtoDe(p)}</span></button>
              <div className="cdp-barra">
                {c && FAMILIAS.map((f) => { const v = Math.max(0, familia(c, f.k)), w = pct ? (base ? (v / base) * 100 : 0) : (v / topo) * 100, e = x; x += w; return <i key={f.id} data-nada={v ? undefined : ""} data-min={v && w < 0.35 && v === Math.max(...FAMILIAS.map((g) => familia(c, g.k))) ? "" : undefined} data-apagado={fam && fam !== f.id ? "" : undefined} style={{ left: `${e}%`, width: `${w}%`, background: f.cor }} data-dica={v ? `${curtoDe(p)}, ${ano}\n${f.nome}: ${eur(v)} (${pc(v, base)})` : undefined} />; })}
                {!pct && corr !== null && corr > c!.R * 1.01 && <em style={{ left: `${(c!.R / topo) * 100}%`, width: `${((corr - c!.R) / topo) * 100}%` }} data-dica={`${curtoDe(p)}, ${ano}\nCorrigido nas contas de ${ano + 1}: ${eur(corr)}`} />}
              </div>
              <strong>{c ? (fam ? (pct ? pc(Math.max(0, familia(c, FAMILIAS.find((f) => f.id === fam)!.k)), base || 1) : eur(familia(c, FAMILIAS.find((f) => f.id === fam)!.k))) : eur(c.R)) : ""}</strong>
            </li>); })}
        </ul>
      </div>
      {falta.length > 0 && <p className="cdp-falta">Partidos que não entregaram as contas de {ano}: {falta.map(curtoDe).sort((a, b) => a.localeCompare(b, "pt")).join(", ")}.</p>}
    </section>
  );
}
