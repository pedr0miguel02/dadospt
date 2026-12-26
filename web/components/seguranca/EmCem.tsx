"use client";

/** Três medidas em cada cem, a encherem ano a ano: os euros que vão para a proteção social, os dias de licença dos pais e as pessoas com 65 ou mais anos. */
import { useEffect, useRef, useState } from "react";

import Link from "@/components/Ligacao";
import { Info, Ler } from "@/components/Info";
import { numero } from "@/lib/formato";

type Forma = "moeda" | "dia" | "pessoa";
const TEXTOS: Record<string, { fundo: string; forma: Forma; frase: string; slug: string; ler: string; info: string }> = {
  "pt.protecao-social.despesa": { fundo: "verde", forma: "moeda", frase: "euros em cada 100 produzidos no país são gastos em proteção social", slug: "despesa-com-protecao-social", ler: "As cem moedas representam o valor produzido pelo país num ano (PIB). As destacadas são a parte gasta em proteção social.", info: "Despesa com proteção social em percentagem do PIB: pensões, apoios na doença, na invalidez, no desemprego, às famílias e na habitação, pagos pelo Estado, pela Segurança Social e por outros regimes." },
  "pt.protecao-social.licenca-pai-mae": { fundo: "coral", forma: "dia", frase: "dias de licença gozados pelos pais por cada 100 das mães", slug: "licenca-parental-dos-pais-face-a-das-maes", ler: "Os cem dias representam a licença gozada pelas mães. Os destacados são os gozados pelos pais.", info: "Duração das licenças parentais iniciais gozadas pelos pais em percentagem da duração das gozadas pelas mães." },
  "pt.populacao.dependencia-idosos": { fundo: "amarelo", forma: "pessoa", frase: "pessoas com 65 ou mais anos por cada 100 em idade ativa", slug: "indice-de-dependencia-de-idosos", ler: "As cem figuras representam as pessoas dos 15 aos 64 anos. As destacadas são as pessoas com 65 ou mais anos.", info: "Índice de dependência de idosos: pessoas com 65 ou mais anos por cada 100 com idades entre os 15 e os 64." },
};
const DESENHOS: Record<Forma, React.ReactNode> = {
  moeda: <><circle cx="11" cy="11" r="10" /><path className="d" d="M15 7.2a5 5 0 1 0 0 7.6M5.6 10h6.2M5.6 12.4h5" /></>,
  dia: <><rect x="1.5" y="3" width="19" height="17.5" rx="4.5" /><path className="d" d="M5.5 8.6h11" /></>,
  pessoa: <><circle cx="11" cy="5.2" r="4.4" /><path d="M2.8 21.5c0-6.3 3.3-10.3 8.2-10.3s8.2 4 8.2 10.3z" /></>,
};

function Cem({ id, anos, v }: { id: string; anos: string[]; v: number[] }) {
  const x = TEXTOS[id], n = anos.length, [k, setK] = useState(n - 1), [anda, setAnda] = useState(false), caixa = useRef<HTMLElement>(null), cheios = Math.round(v[k]);
  useEffect(() => {
    const el = caixa.current; if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const o = new IntersectionObserver((e) => { if (e[0].isIntersecting) { o.disconnect(); setK(0); setAnda(true); } }, { threshold: 0.5 }); o.observe(el); return () => o.disconnect();
  }, []);
  useEffect(() => { if (!anda) return; if (k >= n - 1) { setAnda(false); return; } const t = setTimeout(() => setK(k + 1), Math.max(110, 5200 / n)); return () => clearTimeout(t); }, [anda, k, n]);
  return (
    <article ref={caixa} className="ss-cem" data-fundo={x.fundo} data-forma={x.forma}>
      <p><b>{numero(v[k], 1)}</b><span>{x.frase}<Info sobre="esta medida"><Ler>{x.ler} A barra muda o ano.</Ler>{x.info} <Link href={`/indicadores/${x.slug}`}>Ver o indicador</Link>.</Info></span></p>
      <svg viewBox="0 0 296 296" role="img" aria-label={`${numero(v[k], 1)} em cada 100, em ${anos[k]}`}>{Array.from({ length: 100 }, (_, i) => <g key={i} transform={`translate(${(i % 10) * 30 + 2} ${Math.floor(i / 10) * 30 + 2})`} data-cheio={i < cheios ? "" : undefined}>{DESENHOS[x.forma]}</g>)}</svg>
      <div className="hcn-barra-tempo" data-sem-imagem><time>{anos[k]}</time><input type="range" min={0} max={n - 1} value={k} aria-label="Ano" aria-valuetext={anos[k]} onChange={(e) => { setAnda(false); setK(Number(e.target.value)); }} /><span>{anos[n - 1]}</span></div>
    </article>
  );
}

export function EmCem({ dados }: { dados: { id: string; anos: string[]; v: number[] }[] }) {
  return <div className="ss-cens">{dados.map((d) => <Cem key={d.id} {...d} />)}</div>;
}
