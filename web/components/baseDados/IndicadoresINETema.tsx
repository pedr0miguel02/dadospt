"use client";

/**
 * Na página de cada tema, depois dos indicadores com página própria: todos os outros indicadores
 * do INE, do Eurostat e do Banco de Portugal sobre o tema (os que já têm página no site não se repetem), por assunto,
 * com uma caixa de procura. Cada linha tem o mesmo aspeto das dos outros indicadores, com o último
 * valor quando aparece no ecrã (ver ResumosINE.tsx e ResumosEurostat.tsx); cada indicador abre a
 * sua página.
 */
import { useMemo, useState } from "react";

import type { ItemINETema } from "@/lib/catalogoIne";
import type { ItemEurostat } from "@/lib/catalogoEurostat";
import { compararNomes } from "@/lib/ordem";

import { LinhaEurostat, type FonteExtra } from "./ResumosEurostat";
import { LinhaINE } from "./ResumosINE";
import { TituloSeccao } from "@/components/TituloSeccao";

type Item = { eu: false; i: ItemINETema; t: string; s: string; texto: string } | { eu: true; fonte: FonteExtra; i: ItemEurostat; t: string; s: string; texto: string };

function ListaMista({ itens }: { itens: Item[] }) {
  return (
    <ul className="lista-resumos lista-resumos-ine">
      {itens.map((x) => (x.eu
        ? <LinhaEurostat key={`${x.fonte}-${x.i.c}`} i={x.i} fonte={x.fonte} />
        : <LinhaINE key={x.i.c} i={{ c: x.i.c, t: x.i.t, u: x.i.u }} />))}
    </ul>
  );
}

const POR_VEZ = 20;

function normalizar(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
const numeroPT = (n: number) => n.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, " ");

function ListaComMais({ itens }: { itens: Item[] }) {
  const [n, setN] = useState(POR_VEZ);
  return (
    <>
      <ListaMista itens={itens.slice(0, n)} />
      {itens.length > n && (
        <div className="bd-mais">
          <button type="button" className="botao-secundario" onClick={() => setN((x) => x + POR_VEZ)}>
            Mostrar mais {Math.min(POR_VEZ, itens.length - n)}
          </button>
          <span>{numeroPT(n)} de {numeroPT(itens.length)}</span>
        </div>
      )}
    </>
  );
}

export function IndicadoresINETema({ itens: doINE, eurostat = [], bportugal = [], fontes = [], tema }: { itens: ItemINETema[]; eurostat?: ItemEurostat[]; bportugal?: ItemEurostat[]; fontes?: ItemEurostat[]; tema: string }) {
  const itens = useMemo<Item[]>(() => [
    ...doINE.map((i) => ({ eu: false as const, i, t: i.t, s: i.s, texto: normalizar(`${i.t} ${i.s} ${i.p}`) })),
    ...eurostat.map((i) => ({ eu: true as const, fonte: "eurostat" as const, i, t: i.t, s: i.s, texto: normalizar(`${i.t} ${i.s} ${i.p} eurostat europa`) })),
    ...bportugal.map((i) => ({ eu: true as const, fonte: "bportugal" as const, i, t: i.t, s: i.s, texto: normalizar(`${i.t} ${i.s} ${i.p} banco de portugal`) })),
    ...fontes.map((i) => ({ eu: true as const, fonte: "fontes" as const, i, t: i.t, s: i.s, texto: normalizar(`${i.t} ${i.s} ${i.p}`) })),
  ], [doINE, eurostat, bportugal, fontes]);
  const [q, setQ] = useState("");
  const termos = useMemo(() => normalizar(q).split(/\s+/).filter(Boolean), [q]);
  const encontrados = useMemo(
    () => (termos.length
      ? itens.filter((i) => termos.every((x) => i.texto.includes(x))).sort((a, b) => compararNomes(a.t, b.t))
      : []),
    [itens, termos],
  );
  const subtemas = useMemo(() => {
    const m = new Map<string, Item[]>();
    for (const i of itens) m.set(i.s, [...(m.get(i.s) ?? []), i]);
    return [...m]
      .map(([nome, l]) => ({ nome, itens: l.sort((a, b) => compararNomes(a.t, b.t)) }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-PT", { sensitivity: "base" }));
  }, [itens]);

  return (
    <section className="ine-tema" aria-labelledby="t-ine-tema">
      <TituloSeccao id="t-ine-tema">Mais indicadores</TituloSeccao>
      <p className="seccao-nota">
        Outros {numeroPT(itens.length)} indicadores sobre {tema.toLowerCase()}, agrupados por assunto. O valor mais recente
        de cada um é lido na fonte quando abre o grupo.
      </p>
      <label className="explorar-procura ine-tema-procura">
        <span className="sr-only">Procurar nos outros indicadores sobre {tema}</span>
        <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Procurar nos ${numeroPT(itens.length)} indicadores`} autoComplete="off" />
      </label>

      {termos.length > 0 ? (
        <>
          <p className="explorar-contagem" aria-live="polite">
            {encontrados.length ? `${numeroPT(encontrados.length)} de ${numeroPT(itens.length)} indicadores` : "Nenhum indicador corresponde à procura."}
          </p>
          <ListaComMais key={q} itens={encontrados} />
        </>
      ) : (
        <div className="ine-tema-grupos">
          {subtemas.map((s) => (
            <details key={s.nome} className="ine-tema-grupo">
              <summary>
                <span>{s.nome}</span>
                <span className="ine-tema-n">{numeroPT(s.itens.length)}</span>
              </summary>
              <ListaComMais itens={s.itens} />
            </details>
          ))}
        </div>
      )}
    </section>
  );
}
