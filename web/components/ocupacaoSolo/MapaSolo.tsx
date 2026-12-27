"use client";

/** O mapa do continente: a edição de cada ano aparece por cima da anterior; com um concelho escolhido, o mapa vai até lá e ganha mais detalhe. */
import { useEffect, useMemo, useRef, useState } from "react";

import { type Caixa, MapaZoom } from "@/components/MapaZoom";
import { classe, CLASSES, type ConcelhosSolo, CONTINENTE, type IdSerie, type Serie, pct, soma } from "@/lib/ocupacaoSolo";

import { type Grelha, lerConcelho, lerPais, pintar } from "./imagens";

const CAIXA: Caixa = [0, 0, 1283, 2516];
/** `clara`: tem partes apagadas, e a imagem de baixo tem de sair ao mesmo tempo que esta aparece. */
interface Camada { k: string; url: string; c: readonly number[]; clara: boolean }

export function MapaSolo({ serie, s, ano, destaque, mudou, lugar, setLugar, por, nomes }: { serie: IdSerie; s: Serie; ano: string; destaque: number | null; mudou: boolean; lugar: string; setLugar: (c: string) => void; por: ConcelhosSolo | null; nomes: Record<string, { nome: string; slug: string }> }) {
  const [camadas, setCamadas] = useState<Camada[]>([]), [perto, setPerto] = useState<Camada[]>([]), [falhou, setFalhou] = useState(false), vivas = useRef<string[]>([]);
  const sel = por?.concelhos.find((c) => c[0] === lugar) ?? null, i = s.anos.indexOf(ano), inicio = s.anos[0];
  useEffect(() => () => { vivas.current.forEach((u) => URL.revokeObjectURL(u)); }, []);
  /** Junta a imagem nova por cima e, quando acabou de aparecer, tira as de baixo. */
  const juntar = (por_: (f: (l: Camada[]) => Camada[]) => void, k: string, url: string, c: readonly number[], clara: boolean) => { vivas.current.push(url); const nome = `${k}-${vivas.current.length}`; por_((l) => [...l.slice(-1), { k: nome, url, c, clara }]); setTimeout(() => por_((l) => (l.at(-1)?.k === nome ? l.slice(-1) : l)), 1000); };
  useEffect(() => {
    let fim = false;
    (async () => {
      const g = await lerPais(serie, ano, s.referencia), a = mudou && ano !== inicio ? await lerPais(serie, inicio, s.referencia) : null;
      if (fim) return; const u = await pintar(g, destaque, a); if (!fim) juntar(setCamadas, `${serie}${ano}`, u, CAIXA, destaque !== null || a !== null);
      // As outras edições da série ficam prontas para quando a barra andar
      for (const x of s.anos) if (!fim) await lerPais(serie, x, s.referencia);
    })().catch(() => !fim && setFalhou(true));
    return () => { fim = true; };
  }, [serie, ano, destaque, mudou, s, inicio]);
  useEffect(() => {
    if (!sel) { setPerto([]); return; }
    let fim = false; setPerto((l) => l.filter((c) => c.k.startsWith(sel[0])));
    (async () => {
      const l: Grelha[] = await lerConcelho(sel[0], serie, s.anos.length); if (fim) return;
      const u = await pintar(l[i], destaque, mudou && i ? l[0] : null); if (!fim) juntar(setPerto, sel[0] + serie, u, sel[2], destaque !== null || (mudou && i > 0));
    })().catch(() => {});
    return () => { fim = true; };
  }, [sel, serie, i, destaque, mudou, s.anos.length]);
  const foco = useMemo<Caixa | null>(() => { if (!sel) return null; const [x, y, w, h] = sel[2], m = Math.max(w, h / 1.7) * 0.12; return [x - m, y - m, w + 2 * m, h + 2 * m]; }, [sel]);
  const formas = useMemo(() => por?.concelhos.map((c) => { const v = c[serie === "s1" ? 4 : 5].at(-1)!, t = soma(v), m = v.indexOf(Math.max(...v)); return <path key={c[0]} d={c[1]} data-c={c[0]} data-dica={`${nomes[c[0]]?.nome}\n${classe(m + 1).nome}: ${pct((v[m] / t) * 100)} da área em ${s.anos.at(-1)}`} />; }), [por, serie, nomes, s.anos]);
  return (
    <div className="oso-mapa" data-sem-movimento="" data-perto={sel ? "" : undefined} aria-busy={!camadas.length && !falhou}>
      <MapaZoom className="oso-svg" vista={CAIXA} foco={foco} max={14} maxFoco={14} role="img" aria-label={`Mapa da ocupação do solo de Portugal continental em ${ano}`} onClick={(e) => { const c = (e.target as Element).getAttribute("data-c"); if (c) setLugar(c === lugar ? CONTINENTE : c); }}>
        <g className="oso-pais">{camadas.map((c, n) => <image key={c.k} data-sai={n < camadas.length - 1 && camadas.at(-1)!.clara ? "" : undefined} href={c.url} x={c.c[0]} y={c.c[1]} width={c.c[2]} height={c.c[3]} preserveAspectRatio="none" />)}</g>
        <g>{perto.map((c, n) => <image key={c.k} data-sai={n < perto.length - 1 && perto.at(-1)!.clara ? "" : undefined} href={c.url} x={c.c[0]} y={c.c[1]} width={c.c[2]} height={c.c[3]} preserveAspectRatio="none" />)}</g>
        {por && <path className="oso-distritos" d={por.distritos} />}
        <g className="oso-formas">{formas}</g>
        {sel && <path className="oso-contorno" d={sel[1]} />}
      </MapaZoom>
      {falhou && <p>O mapa não carregou. Atualize a página para tentar outra vez.</p>}
      <span className="sr-only">{CLASSES.map((c) => c.nome).join(", ")}</span>
    </div>
  );
}
