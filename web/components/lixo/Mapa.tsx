"use client";

/** O lixo de cada concelho no mapa: quanto se faz, quanto se separa e quanto acaba enterrado, ano a ano. */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { MapaValores } from "@/components/graficos/MapaValores";
import { Info, Ler } from "@/components/Info";
import { ListaPendente } from "@/components/ListaPendente";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { num } from "@/lib/lixo";

export interface MedidaLixo { k: string; n: string; curto: string; un: string; frase: string; mais: string; anos: number[]; pais: (number | null)[]; v: Record<string, (number | null)[]> }
export function Mapa({ medidas, nomes }: { medidas: MedidaLixo[]; nomes: Record<string, string> }) {
  const [q, setQ] = useState(0), m = medidas[q], u = m.anos.length - 1, [k0, setK] = useState(u), k = Math.min(k0, u), [sel, setSel] = useState("1312");
  const valores = useMemo(() => Object.fromEntries(Object.entries(m.v).map(([c, l]) => [c, l[k] ?? null])), [m, k]);
  const limites = useMemo(() => { const t = Object.values(m.v).flat().filter((x): x is number => x !== null).sort((a, b) => a - b); const l = [0.2, 0.4, 0.6, 0.8].map((p) => Math.round(t[Math.floor(t.length * p)])); return l.map((x, i) => (i && x <= l[i - 1] ? l[i - 1] + 1 : x)); }, [m]);
  const classe = (c: string) => { const v = valores[c]; return v == null ? undefined : limites.filter((x) => v >= x).length; }, serie = m.v[sel] ?? [], v = valores[sel], lista = Object.values(valores).filter((x): x is number => x !== null).sort((a, b) => b - a), pos = v == null ? 0 : lista.indexOf(v) + 1;
  const W = 520, H = 170, topo = Math.max(...serie.map((x) => x ?? 0), ...m.pais.map((x) => x ?? 0), 1) * 1.08, X = (i: number) => (u ? (i / u) * W : 0), Y = (x: number) => H - (x / topo) * H, linha = (l: (number | null)[]) => l.flatMap((x, i) => (x === null || x === undefined ? [] : [`${X(i).toFixed(1)} ${Y(x).toFixed(1)}`])).join("L");
  return (
    <section className="lix-mapa" aria-labelledby="lix-concelhos">
      <TituloSeccao id="lix-concelhos" fonte="INE, estatísticas dos resíduos urbanos">Resíduos em cada concelho<Info sobre="este mapa"><Ler>Quanto mais escuro o concelho, maior o valor. A linha contínua é o concelho escolhido e a tracejada o país. Os botões permitem ver os resíduos por habitante, a recolha seletiva ou a deposição em aterro.</Ler>São os dados que cada município e cada sistema de tratamento entregam à Agência Portuguesa do Ambiente, publicados pelo INE. A recolha seletiva é a percentagem dos resíduos recolhidos em separado: ecopontos, porta a porta, ecocentros e volumosos. O aterro inclui os refugos das unidades de tratamento.</Info></TituloSeccao>
      <div className="lix-escolha"><Seletor legenda="Ver" valor={String(q)} onMudar={(x) => setQ(Number(x))} opcoes={medidas.map((x, i) => ({ valor: String(i), rotulo: x.n, curto: x.curto }))} /><ListaPendente rotulo="Concelho" valor={sel} onMudar={setSel} procurar opcoes={Object.entries(nomes).sort((a, b) => a[1].localeCompare(b[1], "pt")).map(([c, n]) => ({ valor: c, rotulo: n }))} /></div>
      <Correr anos={m.anos} k={k} setK={setK} ms={700} />
      <div className="lix-mapa-corpo">
        <MapaValores valores={valores} classe={classe} escolhido={sel} aoEscolher={setSel} rotulo={m.n} dica={(_, x) => (x === null ? "Sem dados" : `${num(x)} ${m.un} em ${m.anos[k]}`)}
          legenda={<ul className="lix-classes">{[0, 1, 2, 3, 4].map((i) => <li key={i}><i className={`mapa-${i + 1}`} />{i === 0 ? `Menos de ${num(limites[0])}` : i === 4 ? `${num(limites[3])} ou mais` : `${num(limites[i - 1])} a ${num(limites[i] - 1)}`}</li>)}<li>{m.un}</li></ul>} />
        <div className="lix-ficha" aria-live="polite">
          <h3>{nomes[sel]}</h3>
          <p className="lix-grande"><b><Rolo texto={v == null ? "–" : num(v)} sempre /></b><span>{m.frase} em {m.anos[k]}. {v == null ? "" : `É o ${num(pos)}.º valor mais alto de ${num(lista.length)} concelhos; no país foram ${num(m.pais[k] ?? 0)}.`}</span></p>
          <figure><figcaption><span><i />{nomes[sel]}</span><span><i data-pais />Portugal</span></figcaption>
            <svg viewBox={`-4 -6 ${W + 8} ${H + 10}`} preserveAspectRatio="none" role="img" aria-label={`${m.n}, ${nomes[sel]}`}><path d={`M${linha(m.pais)}`} className="lix-l2" /><path d={`M${linha(serie)}`} className="lix-l1" /><path d={`M${X(k).toFixed(1)} 0V${H}`} className="lix-marca" />{m.anos.map((a, i) => <rect key={a} x={X(i) - W / u / 2} y={-6} width={W / u} height={H + 10} fill="transparent" onClick={() => setK(i)} data-dica={`${a}\n${nomes[sel]}: ${serie[i] == null ? "sem dados" : num(serie[i]!)}\nPortugal: ${m.pais[i] == null ? "sem dados" : num(m.pais[i]!)}`} />)}</svg>
            <p><span>{m.anos[0]}</span><span>{m.anos[u]}</span></p></figure>
          <p className="lix-nota">{m.mais}</p>
        </div>
      </div>
    </section>
  );
}
