"use client";

/**
 * O mapa da abertura: os 308 concelhos num indicador, que muda sozinho de tempos a tempos (a cor passa de concelho em concelho, de
 * norte para sul) e se escolhe na lista. O valor aparece junto ao cursor; carregar num concelho abre a página dele. Parado quando
 * não está à vista, com o rato por cima ou para quem pede menos movimento.
 */
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { MapaZoom } from "@/components/MapaZoom";
import { classesMapa } from "@/lib/escalaMapa";
import { numero } from "@/lib/formato";
import { geometria, type Geometria } from "@/lib/mapaTerritorio";

export interface MedidaMapa { slug: string; nome: string; curto: string; unidade: string; casas: number; periodo: string; valores: (number | null)[] }

const DURACAO = 7000;

export function MapaVivo({ medidas, codigos, slugs, children }: { medidas: MedidaMapa[]; codigos: string[]; slugs: string[]; children: React.ReactNode }) {
  const [geo, setGeo] = useState<Geometria | null>(null);
  const [k, setK] = useState(0);
  const [parado, setParado] = useState(false);
  const [visivel, setVisivel] = useState(false);
  const [reduzido, setReduzido] = useState(true);
  const raiz = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    setReduzido(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    // O desenho dos concelhos só se carrega depois de a página estar pronta (e de a animação de entrada acabar)
    const ir = () => geometria("concelho", null, false).then(setGeo);
    const espera = document.documentElement.hasAttribute("data-intro") ? Math.max(250, 2900 - performance.now()) : 250;
    const t = window.setTimeout(ir, espera);
    const obs = new IntersectionObserver(([e]) => setVisivel(e.isIntersecting), { threshold: 0.25 });
    if (raiz.current) obs.observe(raiz.current);
    return () => { window.clearTimeout(t); obs.disconnect(); };
  }, []);

  const anda = !!geo && visivel && !parado && !reduzido;
  useEffect(() => {
    if (!anda) return;
    const t = window.setTimeout(() => setK((x) => (x + 1) % medidas.length), DURACAO);
    return () => window.clearTimeout(t);
  }, [anda, k, medidas.length]);

  const m = medidas[k];
  const { porCodigo, extremos } = useMemo(() => {
    const linhas = codigos.flatMap((codigo, i) => (m.valores[i] === null ? [] : [{ codigo, valor: m.valores[i] as number, i }]));
    const o = [...linhas].sort((a, b) => b.valor - a.valor);
    return { porCodigo: classesMapa(linhas).porCodigo, extremos: [o[0], o[o.length - 1]] };
  }, [m, codigos]);
  const indice = useMemo(() => new Map(codigos.map((c, i) => [c, i])), [codigos]);
  const ordemY = useMemo(() => new Map((geo?.formas ?? []).map((f) => { const p = /M-?[\d.]+,(-?[\d.]+)/.exec(f.d); return [f.codigo, Number(p?.[1] ?? 0)]; })), [geo]);
  const nomes = useMemo(() => new Map((geo?.formas ?? []).map((f) => [f.codigo, f.nome])), [geo]);
  const dizer = (v: number) => `${numero(v, m.casas)}${m.unidade === "%" ? "\u202f%" : ` ${m.unidade}`}`;

  return (
    <div className="mvi" ref={raiz} data-pronto={geo ? "" : undefined}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") setParado(true); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") setParado(false); }}>
      <div className="mvi-titulo" key={m.slug}>
        <p className="mvi-nome"><a href={`/indicadores/${m.slug}`}>{m.nome}</a></p>
        <p className="mvi-periodo">{m.unidade === "%" ? "Em percentagem" : m.unidade.charAt(0).toUpperCase() + m.unidade.slice(1)}, {m.periodo}</p>
      </div>
      <div className="mvi-mapa">
        <div className="mvi-simbolo" aria-hidden={geo ? true : undefined}>{children}</div>
        {geo && (
          <MapaZoom vista={geo.vista} max={7} role="group" aria-label={`Mapa dos concelhos: ${m.nome}`}>
            {geo.caixas.map((c) => <rect key={c.codigo} className="mapa-caixa" x={c.caixa[0]} y={c.caixa[1]} width={c.caixa[2]} height={c.caixa[3]} rx={6} aria-hidden="true" />)}
            {geo.formas.map((f) => {
              const i = indice.get(f.codigo);
              const v = i === undefined ? null : m.valores[i];
              const c = porCodigo.get(f.codigo);
              return (
                <path key={f.codigo} d={f.d} fillRule="evenodd" className={`mvi-area ${c === undefined ? "vazia" : `mapa-${c + 1}`}`}
                  style={{ transitionDelay: `${Math.round((ordemY.get(f.codigo) ?? 0) * 0.9)}ms` }}
                  data-dica={`${f.nome}: ${v === null ? "sem valor publicado" : dizer(v)}`}
                  onClick={() => { if (i !== undefined) router.push(`/concelhos/${slugs[i]}`); }} />
              );
            })}
          </MapaZoom>
        )}
      </div>
      {geo && (
        <dl className="mvi-extremos" key={`e-${m.slug}`}>
          <div><dt>Mais alto</dt><dd>{nomes.get(extremos[0].codigo)}<b>{dizer(extremos[0].valor)}</b></dd></div>
          <div><dt>Mais baixo</dt><dd>{nomes.get(extremos[1].codigo)}<b>{dizer(extremos[1].valor)}</b></dd></div>
        </dl>
      )}
      <div className="mvi-escolha" role="group" aria-label="O que o mapa mostra">
        {medidas.map((x, i) => (
          <button key={x.slug} type="button" aria-pressed={i === k} data-anda={i === k && anda ? "" : undefined} onClick={() => { setK(i); setParado(true); }}>{x.curto}</button>
        ))}
      </div>
    </div>
  );
}
