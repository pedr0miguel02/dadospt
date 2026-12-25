"use client";

/** Cada concelho: as vítimas por mil habitantes no mapa e, para o escolhido, os acidentes e as vítimas de cada ano. */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { MapaValores } from "@/components/graficos/MapaValores";
import { Info, Ler } from "@/components/Info";
import { ListaPendente } from "@/components/ListaPendente";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosEstradas, num } from "@/lib/estradas";

export interface ConcelhoLugar { c: string; n: string; /** Habitantes em cada ano dos acidentes; `null` onde o INE não tem a série atual. */ h: (number | null)[] }
export function Concelhos({ anos, concelhos, lugares, media }: Pick<DadosEstradas, "anos" | "concelhos"> & { lugares: ConcelhoLugar[]; media: (number | null)[] }) {
  const u = anos.length - 1, primeiro = lugares[0].h.findIndex((v) => v !== null), usados = anos.slice(primeiro), [j, setJ] = useState(usados.length - 1), k = j + primeiro, [sel, setSel] = useState("1106");
  const taxa = useMemo(() => Object.fromEntries(lugares.map((l) => [l.c, anos.map((_, i) => { const v = concelhos[l.c]?.[1][i], h = l.h[i]; return v == null || !h ? null : (v / h) * 1000; })])), [lugares, concelhos, anos]);
  const limites = useMemo(() => { const t = Object.values(taxa).flat().filter((v): v is number => v !== null).sort((a, b) => a - b); return [0.2, 0.4, 0.6, 0.8].map((q) => Math.round(t[Math.floor(t.length * q)] * 10) / 10); }, [taxa]);
  const valores = useMemo(() => Object.fromEntries(lugares.map((l) => [l.c, taxa[l.c][k]])), [lugares, taxa, k]), classe = (c: string) => { const v = taxa[c]?.[k]; return v == null ? undefined : limites.filter((x) => v >= x).length; };
  const s = concelhos[sel], nome = lugares.find((l) => l.c === sel)!.n, vit = s[1], topo = Math.max(...vit.map((v) => v ?? 0), 1), lista = Object.entries(valores).filter(([, v]) => v !== null).sort((a, b) => b[1]! - a[1]!), pos = lista.findIndex(([c]) => c === sel) + 1;
  return (
    <section className="est-concelhos" aria-labelledby="est-mapa">
      <TituloSeccao id="est-mapa">Concelho a concelho<Info sobre="este mapa"><Ler>Quanto mais escuro o concelho, mais mortos e feridos por mil habitantes. Escolha um para ver, em baixo, quantas pessoas morreram ou ficaram feridas em cada ano.</Ler>As vítimas são os mortos e os feridos em acidentes que aconteceram no concelho, vivam lá ou não: por isso, os concelhos pequenos atravessados por estradas com muito trânsito ficam com valores altos. A ANSR não divulga os números muito pequenos, que ficam sem cor. A população é a média de cada ano, do INE.</Info></TituloSeccao>
      <div className="est-escolha"><ListaPendente rotulo="Concelho" valor={sel} onMudar={setSel} procurar opcoes={lugares.map((l) => ({ valor: l.c, rotulo: l.n }))} /><Correr anos={usados} k={j} setK={setJ} ms={1100} /></div>
      <div className="est-concelhos-corpo">
        <MapaValores valores={valores} classe={classe} escolhido={sel} aoEscolher={setSel} rotulo="Vítimas por mil habitantes em cada concelho" dica={(c, v) => (v === null ? "Sem dados divulgados" : `${num(v, 1)} vítimas por mil habitantes em ${anos[k]}`)}
          legenda={<ul className="est-classes">{[0, 1, 2, 3, 4].map((i) => <li key={i}><i className={`mapa-${i + 1}`} />{i === 0 ? `Menos de ${num(limites[0], 1)}` : i === 4 ? `${num(limites[3], 1)} ou mais` : `${num(limites[i - 1], 1)} a ${num(limites[i], 1)}`}</li>)}</ul>} />
        <div className="est-ficha" aria-live="polite">
          <h3>{nome}</h3>
          <p className="est-grande"><b><Rolo texto={valores[sel] === null ? "Sem dados" : num(valores[sel]!, 1)} sempre /></b><span>{valores[sel] === null ? `A ANSR não divulgou o valor de ${anos[k]}` : `mortos e feridos por mil habitantes em ${anos[k]}. No país foram ${num(media[k]!, 1)}; é o ${pos}.º valor mais alto de ${lista.length} concelhos.`}</span></p>
          <ol className="est-colunas" style={{ "--n": anos.length } as React.CSSProperties}>{anos.map((a, i) => <li key={a} data-sel={i === k || undefined} data-dica={vit[i] === null ? `${a}: sem dados divulgados` : `${a}: ${num(vit[i]!)} vítimas em ${num(s[0][i] ?? 0)} acidentes`}><b>{vit[i] === null ? "–" : num(vit[i]!)}</b><i style={{ height: `${((vit[i] ?? 0) / topo) * 170}px` }} /><span>{a}</span></li>)}</ol>
          <p className="est-nota">Mortos e feridos em cada ano. {s[2][u] === null ? `O número de mortos em ${anos[u]} é segredo estatístico, por ser pequeno.` : s[2][u] === 0 ? `Não morreu ninguém em ${anos[u]}.` : `Em ${anos[u]} ${s[2][u] === 1 ? "morreu 1 pessoa" : `morreram ${num(s[2][u]!)} pessoas`}.`}</p>
        </div>
      </div>
    </section>
  );
}
