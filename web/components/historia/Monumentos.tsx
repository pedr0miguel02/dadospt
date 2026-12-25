"use client";

/** Os imóveis classificados do continente no mapa: escolhe-se um tipo ou um concelho e vê-se onde estão. */
import { useEffect, useMemo, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { ListaPendente } from "@/components/ListaPendente";
import { type Caixa, MapaZoom } from "@/components/MapaZoom";
import { CAIXA } from "@/components/relevo/MapaTerreno";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type Monumento, num, TIPOS } from "@/lib/historia";

const VISTA: Caixa = [CAIXA.x + 2, CAIXA.y - 4, CAIXA.w - 2, CAIXA.h + 8], NIVEL = { n: "Monumento nacional", i: "Interesse público", m: "Interesse municipal" };
const ICONES: Record<string, string> = {
  pre: "M4 9h16l1 4H3zM5 13h4l1 8H4zM15 13h4l1 8h-6z", castro: "M3 20a9 9 0 0 1 18 0zM8 20a4 4 0 0 1 8 0z", romano: "M4 4h16v3H4zM6 8h3v10H6zM15 8h3v10h-3zM4 19h16v2H4z", castelo: "M3 21V6h3v3h3V6h6v3h3V6h3v15h-6v-5a3 3 0 0 0-6 0v5z", igreja: "M11 2h2v3h3v2h-3v2l6 5v7H5v-7l6-5V7H8V5h3z", mosteiro: "M2 21V11l5-4 5 4 5-4 5 4v10h-3v-4a2 2 0 0 0-4 0v4h-6v-4a2 2 0 0 0-4 0v4z", pelourinho: "M10 7h4v11h-4zM8 3h8l-1 4H9zM5 19h14v3H5z", casa: "M3 21V9l9-6 9 6v12h-6v-6H9v6z", agua: "M2 9q10-6 20 0v9h-3a4 4 0 0 0-8 0H9a3 3 0 0 0-6 0H2z", outro: "M12 3l2.6 6 6.4.6-4.8 4.2 1.4 6.4L12 16.8 6.4 20.2l1.4-6.4L3 9.6 9.4 9z",
};
export function Monumentos({ contorno, contagem, concelhos }: { contorno: string; /** Quantos há de cada tipo, para já se ver antes de chegar o mapa. */ contagem: Record<string, number>; concelhos: Record<string, string> }) {
  const [l, setL] = useState<Monumento[] | null>(null), [tipo, setTipo] = useState("castelo"), [con, setCon] = useState(""), [sel, setSel] = useState<Monumento | null>(null), ref = useRef<HTMLElement>(null);
  useEffect(() => { const el = ref.current; if (!el) return; let v = true; const o = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; o.disconnect(); fetch("/dados/historia/monumentos.json").then((r) => r.json()).then((d) => { if (v) setL(d as Monumento[]); }).catch(() => {}); }, { rootMargin: "700px" }); o.observe(el); return () => { v = false; o.disconnect(); }; }, []);
  const vis = useMemo(() => (l ?? []).filter((m) => (con ? m[3] === con : m[4] === tipo)), [l, con, tipo]), opcoes = useMemo(() => Object.entries(concelhos).map(([valor, rotulo]) => ({ valor, rotulo })).sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt")), [concelhos]);
  const foco = useMemo<Caixa | null>(() => { if (!con || !vis.length) return null; const x = vis.map((m) => m[1]), y = vis.map((m) => m[2]), a = Math.min(...x) - 6, b = Math.min(...y) - 6; return [a, b, Math.max(...x) - a + 6, Math.max(...y) - b + 6]; }, [con, vis]);
  const total = Object.values(contagem).reduce((a, b) => a + b, 0), nac = vis.filter((m) => m[5] === "n").length, antigo = vis.reduce((a: Monumento | null, m) => (m[6] && (!a || m[6] < a[6]!) ? m : a), null);
  return (
    <section className="hh-seccao" aria-labelledby="hh-monumentos" ref={ref}>
      <TituloSeccao id="hh-monumentos" fonte="Património Cultural, I. P., no Sistema Nacional de Informação Territorial">O que ficou de pé<Info sobre="os imóveis classificados"><Ler>Cada ponto é um monumento classificado do tipo escolhido em cima. Toque noutro tipo para mudar o mapa e a lista.</Ler>Imóveis classificados do continente como monumento nacional, de interesse público ou municipal, com o lugar registado no Sistema Nacional de Informação Territorial. O tipo é dado por nós, pela palavra que o nome oficial usa: um castelo que o registo trata por ruínas fica em «Outros». Os Açores e a Madeira têm registos próprios.</Info></TituloSeccao>
      <div className="hh-tipos">{Object.entries(TIPOS).map(([k, t]) => <button key={k} type="button" aria-pressed={!con && tipo === k} onClick={() => { setTipo(k); setCon(""); setSel(null); }} style={{ "--c": t.cor } as React.CSSProperties}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONES[k]} /></svg><span>{t.nome}</span><b>{num(contagem[k] ?? 0)}</b></button>)}</div>
      <div className="hh-monumentos">
        <MapaZoom vista={VISTA} max={16} foco={foco} role="img" aria-label="Mapa dos imóveis classificados" className="hh-monumentos-mapa">
          <path d={contorno} className="hh-terra-base" />
          {vis.map((m, i) => <circle key={`${m[0]}${i}`} cx={m[1]} cy={m[2]} r={m[5] === "n" ? 3.1 : 2.2} style={{ "--c": TIPOS[m[4]].cor } as React.CSSProperties} className="hh-ponto" data-n={m[5]} aria-current={m === sel ? "true" : undefined} onClick={() => setSel(m)} data-dica={`${m[0]}\n${concelhos[m[3]] ?? ""}\n${NIVEL[m[5]]}${m[6] ? `, ${m[6]}` : ""}`} />)}
        </MapaZoom>
        <div className="hh-monumentos-lado">
          <p className="hh-frase" aria-live="polite">{con ? <><b>{num(vis.length)}</b> {vis.length === 1 ? "imóvel classificado" : "imóveis classificados"} em {concelhos[con]}</> : <><b>{num(contagem[tipo])}</b> {TIPOS[tipo].nome.toLowerCase()}, entre {num(total)} imóveis classificados</>}.{nac > 0 && <> <b>{num(nac)}</b> {nac === 1 ? "é monumento nacional" : "são monumentos nacionais"}.</>}</p>
          <ListaPendente rotulo="Concelho" opcoes={opcoes} valor={con} onMudar={(v) => { setCon(v); setSel(null); }} procurar mostrarRotulo={false} vazio="Ver um concelho" />
          <ul>{vis.slice(0, 60).map((m, i) => <li key={i}><button type="button" aria-pressed={m === sel} onClick={() => setSel(m === sel ? null : m)}><i style={{ "--c": TIPOS[m[4]].cor } as React.CSSProperties} /><span>{m[0]}</span><small>{con ? m[6] ?? "" : concelhos[m[3]]}</small></button></li>)}</ul>
          {antigo && <p className="hh-nota">O primeiro desta lista a ser classificado foi {antigo[0]}, em {antigo[6]}.</p>}
        </div>
      </div>
    </section>
  );
}
