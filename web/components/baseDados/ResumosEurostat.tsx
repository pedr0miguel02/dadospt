"use client";

/**
 * Indicadores do Eurostat e do Banco de Portugal sem página própria nas listas do site (temas,
 * todos os indicadores, outros indicadores), com o mesmo aspeto das outras linhas: nome, último
 * valor (de Portugal), variação, evolução recente e período. Os valores vêm da cópia guardada no
 * site (/dados/eurostat/<código>.json, /dados/bportugal/<série>.json), pedida quando a linha
 * aparece no ecrã; a página de cada indicador confirma-os na fonte (ver lib/eurostat.ts e
 * lib/bportugal.ts).
 */
import Link from "@/components/Ligacao";
import { useEffect, useRef, useState } from "react";

import { CONFIG, resumoBP, urlIndicadorBP } from "@/lib/bportugal";
import { resumoEU, urlIndicadorEU } from "@/lib/eurostat";
import { partesDoValor } from "@/lib/formato";
import { periodoCurto } from "@/lib/periodos";
import { NOME_TEMA } from "@/lib/temas";
import type { SerieCliente } from "@/lib/tipos";
import { variacaoDe } from "@/lib/variacao";

import { IconeTema } from "../IconeTema";
import { Sparkline } from "../Sparkline";
import { Variacao } from "../Variacao";
import { sufixoCartao } from "./ResumosINE";

export interface ItemResumoEurostat {
  /** Código do indicador no catálogo (ex.: sdg_01_10, ou a série do BPstat). */
  c: string;
  /** Nome em português. */
  t: string;
}

/** De que fonte: o resumo (só a cópia) e o endereço da página. */
export type FonteExtra = "eurostat" | "bportugal" | "fontes";
const RESUMO: Record<FonteExtra, (c: string) => Promise<SerieCliente | null>> = { eurostat: resumoEU, bportugal: (c) => resumoBP(c), fontes: (c) => resumoBP(c, "fontes") };
const URL_DE: Record<FonteExtra, (c: string) => string> = { eurostat: urlIndicadorEU, bportugal: urlIndicadorBP, fontes: CONFIG.fontes.pagina };

function usarResumo<T extends Element>(codigo: string, fonte: FonteExtra) {
  const ref = useRef<T>(null);
  const [s, setS] = useState<SerieCliente | null>(null);
  const [falhou, setFalhou] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let vivo = true;
    const obs = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        obs.disconnect();
        RESUMO[fonte](codigo).then((x) => { if (vivo) (x ? setS(x) : setFalhou(true)); }, () => { if (vivo) setFalhou(true); });
      },
      { rootMargin: "500px 0px" },
    );
    obs.observe(el);
    return () => { vivo = false; obs.disconnect(); };
  }, [codigo, fonte]);
  const ult = s ? [...s.pontos].reverse().find((p) => p[1] !== null) ?? null : null;
  const partes = s && ult ? partesDoValor(ult[1] as number, s.unidade, s.casas) : null;
  const v = s
    ? variacaoDe(s.pontos, { tipo: s.tipo, freq: s.freq, homologa: s.comparacao === "ano_anterior", casas: s.casas, polaridade: s.polaridade, alvo: null, unidade: s.unidade, quebras: s.quebras, avaliarQuebra: false })
    : null;
  const periodo = s && ult ? `${periodoCurto(ult[0], s.freq)}${ult[2] ? ", provisório" : ""}` : null;
  return { ref, s, falhou, partes, v, periodo };
}

export function LinhaEurostat({ i, fonte = "eurostat" }: { i: ItemResumoEurostat; fonte?: FonteExtra }) {
  const { ref, s, falhou, partes, v, periodo } = usarResumo<HTMLLIElement>(i.c, fonte);
  return (
    <li ref={ref}>
      <Link href={URL_DE[fonte](i.c)} className="resumo" data-carregado={s ? "" : undefined}>
        <span className="resumo-nome">{i.t}</span>
        <span className="resumo-valor">
          {partes ? (
            <>
              <span className="resumo-numero">{partes.numero}</span>
              {partes.sufixo && <span className="resumo-sufixo">{sufixoCartao(partes.sufixo)}</span>}
            </>
          ) : falhou ? <span className="resumo-numero" aria-hidden="true">—</span> : <span className="resumo-numero resumo-espera" aria-hidden="true" />}
        </span>
        <span className="resumo-variacao">{s && v && <Variacao v={v} freq={s.freq} unidade={s.unidade} curta />}</span>
        {s ? <Sparkline serie={s} largura={300} altura={46} classe="resumo-linha" /> : !s && !falhou && <span className="resumo-linha resumo-linha-espera" aria-hidden="true" />}
        <span className="resumo-periodo">{periodo ?? (falhou ? "Indisponível neste momento" : "A carregar…")}</span>
      </Link>
    </li>
  );
}

/** Cartão igual aos da página Todos os indicadores, para um indicador do Eurostat ou do Banco de Portugal sem página própria. */
export function CartaoEurostat({ i, tema, fonte = "eurostat" }: { i: ItemResumoEurostat; tema: string | null; fonte?: FonteExtra }) {
  const { ref, s, falhou, partes, v, periodo } = usarResumo<HTMLAnchorElement>(i.c, fonte);
  return (
    <Link href={URL_DE[fonte](i.c)} className="cartao" ref={ref}>
      {tema && <span className="cartao-tema"><IconeTema tema={tema} tamanho={15} />{NOME_TEMA[tema]}</span>}
      <span className="cartao-nome">{i.t}</span>
      <span className="cartao-valor">
        {partes ? <><strong>{partes.numero}</strong>{partes.sufixo && <small>{partes.sufixo}</small>}</> : falhou ? <strong>—</strong> : <strong className="resumo-espera" aria-hidden="true" />}
      </span>
      <span className="cartao-var">{s && v && <Variacao v={v} freq={s.freq} unidade={s.unidade} curta />}</span>
      {s ? <Sparkline serie={s} largura={240} altura={40} classe="cartao-linha" /> : !s && !falhou && <span className="cartao-linha cartao-linha-espera" aria-hidden="true" />}
      <span className="cartao-periodo">{periodo ?? (falhou ? "Indisponível neste momento" : " ")}</span>
    </Link>
  );
}

export function ListaResumosEurostat({ itens, fonte = "eurostat" }: { itens: ItemResumoEurostat[]; fonte?: FonteExtra }) {
  return (
    <ul className="lista-resumos lista-resumos-ine">
      {itens.map((i) => <LinhaEurostat key={i.c} i={i} fonte={fonte} />)}
    </ul>
  );
}
