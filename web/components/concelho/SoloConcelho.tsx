"use client";

/** Página de cada concelho: o mapa da ocupação do solo (quadrados de 60 metros), a parte de cada classe e o que mudou. */
import { useEffect, useMemo, useRef, useState } from "react";

import { pintar, lerConcelho } from "@/components/ocupacaoSolo/imagens";
import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { MapaZoom } from "@/components/MapaZoom";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { classe, type ConcelhoSolo, ha, type IdSerie, NOME_SERIE, ORDEM, pct, sinal, soma } from "@/lib/ocupacaoSolo";
import { useVisto } from "@/lib/useVisto";

import "@/app/ocupacao-do-solo/ocupacao-solo.css";
import "./mais.css";

interface Camada { k: string; url: string; clara: boolean }

export function SoloConcelho({ c, anos, nome }: { c: ConcelhoSolo; anos: { s1: string[]; s2: string[] }; nome: string }) {
  const [serie, setSerie] = useState<IdSerie>("s2"), a = anos[serie], [k, setK] = useState(a.length - 1), [cl, setCl] = useState<number | null>(null), [mudou, setMudou] = useState(false), [ref, visto] = useVisto<HTMLDivElement>(0);
  const [camadas, setCamadas] = useState<Camada[]>([]), [falhou, setFalhou] = useState(false), vivas = useRef<string[]>([]);
  const l = c[serie === "s1" ? 4 : 5], v = l[k], antes = l[0], T = soma(v), ordem = useMemo(() => { const f = c[5].at(-1)!; return [...ORDEM].sort((x, y) => f[y - 1] - f[x - 1]).filter((x) => l.some((z) => (z[x - 1] / soma(z)) * 100 >= 0.05)); }, [c, l]), topo = Math.max(...l.map((x) => Math.max(...x) / soma(x)));
  useEffect(() => () => { vivas.current.forEach((u) => URL.revokeObjectURL(u)); }, []);
  useEffect(() => {
    if (!visto) return;
    let fim = false;
    (async () => {
      const g = await lerConcelho(c[0], serie, a.length); if (fim) return;
      const url = await pintar(g[k], cl, mudou && k ? g[0] : null); if (fim) return;
      vivas.current.push(url); const n = `${serie}${k}-${vivas.current.length}`; setCamadas((x) => [...x.slice(-1), { k: n, url, clara: cl !== null || (mudou && k > 0) }]); setTimeout(() => setCamadas((x) => (x.at(-1)?.k === n ? x.slice(-1) : x)), 1000);
    })().catch(() => !fim && setFalhou(true));
    return () => { fim = true; };
  }, [visto, c, serie, k, cl, mudou, a.length]);
  const [x, y, w, h] = c[2], m = Math.max(w, h) * 0.03;
  return (
    <section className="ct-camara mco-solo" aria-labelledby="solo-concelho" ref={ref as React.RefObject<HTMLElement | null>}>
      <TituloSeccao base="" id="solo-concelho" fonte="Direção‑Geral do Território, Carta de Uso e Ocupação do Solo">
        Ocupação do solo em {a[k]}
        <Info sobre="a ocupação do solo"><Ler>Cada cor do mapa é uma classe de ocupação do solo e as barras mostram a parte da área do concelho que cada classe ocupa. Escolha uma classe da lista para a ver sozinha no mapa. A barra dos anos mostra as outras cartas.</Ler>A Direção-Geral do Território tem duas séries de cartas, feitas com regras diferentes, que não se podem comparar uma com a outra: de 1995 a 2018 e de 2018 a 2025. O mapa mostra quadrados de 60 metros de lado. As áreas são as da carta original. A fonte só cobre o continente.</Info>
      </TituloSeccao>
      <div className="oso-comandos"><Seletor legenda="Série de cartas" valor={serie} onMudar={(z) => { setSerie(z as IdSerie); setK(anos[z as IdSerie].length - 1); }} opcoes={(["s1", "s2"] as const).map((z) => ({ valor: z, rotulo: NOME_SERIE[z] }))} /><Correr anos={a} k={k} setK={setK} ms={1500} /></div>
      <div className="mco-duas mco-solo-corpo">
        <div className="oso-mapa" data-sem-movimento="" data-perto="" aria-busy={!camadas.length && !falhou}>
          <MapaZoom className="oso-svg" vista={[x - m, y - m, w + 2 * m, h + 2 * m]} max={8} role="img" aria-label={`Mapa da ocupação do solo, ${nome}, em ${a[k]}`}>
            <g className="mco-carta">{camadas.map((q, i) => <image key={q.k} data-sai={i < camadas.length - 1 && camadas.at(-1)!.clara ? "" : undefined} href={q.url} x={x} y={y} width={w} height={h} preserveAspectRatio="none" />)}</g>
          </MapaZoom>
          {falhou && <p>O mapa não carregou. Atualize a página para tentar outra vez.</p>}
        </div>
        <div className="oso-lado">
          <ul className="oso-classes" data-sel={cl ? "" : undefined}>{ordem.map((z) => { const q = classe(z), p = (v[z - 1] / T) * 100, dif = antes[z - 1] ? ((v[z - 1] - antes[z - 1]) / antes[z - 1]) * 100 : null; return (
            <li key={z}><button type="button" aria-pressed={cl === z} onClick={() => setCl(cl === z ? null : z)} style={{ "--c": q.cor } as React.CSSProperties} data-dica={`${q.nome}\n${q.ex}`}>
              <b>{q.nome}</b><strong><Rolo texto={pct(p, 1)} sempre /></strong><i><u style={{ width: `${(p / 100 / topo) * 100}%` }} /></i><span>{ha(v[z - 1])}{"\u00a0"}ha</span><small>{k > 0 && dif !== null && antes[z - 1] >= 50 ? (Math.abs(dif) < 0.05 ? `sem mudança desde ${a[0]}` : `${sinal(dif, pct(dif))} desde ${a[0]}`) : ""}</small>
            </button></li>); })}</ul>
          <button type="button" className="oso-mudou" data-sem-imagem="" role="switch" aria-checked={mudou} disabled={k === 0} onClick={() => setMudou(!mudou)}><i />Mostrar só o que mudou desde {a[0]}</button>
        </div>
      </div>
      <p className="ranking-nota">Fonte: Direção-Geral do Território, Carta de Uso e Ocupação do Solo. Todos os concelhos em <Link href="/ocupacao-do-solo#ocupacao-por-concelho">Ocupação do solo</Link>.</p>
    </section>
  );
}
