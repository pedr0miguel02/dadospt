"use client";

/**
 * Indicadores sem página própria nas listas do site (temas, todos os indicadores, outros indicadores), com
 * o mesmo aspeto das linhas dos outros indicadores (ver Resumos.tsx): nome, último valor,
 * variação, evolução recente e período. Os valores são pedidos à fonte quando a linha aparece no
 * ecrã (no máximo quatro indicadores de cada vez; ver resumoINE em lib/ine.ts).
 */
import Link from "@/components/Ligacao";
import { useEffect, useRef, useState } from "react";

import { partesDoValor } from "@/lib/formato";
import { categoriaMostrada, lerGuardado, nomeDoIndicador, resumoAtualizado, resumoGuardado, resumoINE, urlIndicador, type ResumoINE } from "@/lib/ine";
import { periodoCurto } from "@/lib/periodos";
import { NOME_TEMA } from "@/lib/temas";
import { semJuntor } from "@/lib/texto";
import { variacaoDe } from "@/lib/variacao";

import { IconeTema } from "../IconeTema";
import { Sparkline } from "../Sparkline";
import { Variacao } from "../Variacao";

export interface ItemResumoINE {
  /** Código do INE. */
  c: string;
  /** Título no catálogo do INE. */
  t: string;
  /** Último período, como o catálogo o diz (mostrado enquanto os valores não chegam). */
  u?: string;
}

export function sufixoCartao(sufixo: string): string {
  const partes = sufixo.split(" ");
  const longa = partes.some((p) => semJuntor(p).length > 15);
  return longa && /^[%€]$/.test(partes[0]) ? partes[0] : sufixo;
}

/** O resumo do indicador, pedido à fonte quando o elemento aparece no ecrã. */
function usarResumo<T extends Element>(codigo: string, soCopia = false) {
  const ref = useRef<T>(null);
  const [r, setR] = useState<ResumoINE | null>(null);
  const [erro, setErro] = useState(false);
  const [semCopia, setSemCopia] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let vivo = true;
    const obs = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        obs.disconnect();
        // Com cópia guardada: aparece logo e o último período é confirmado no INE com um só pedido
        // (atualiza sem aviso se o INE tiver um valor mais recente). Sem cópia: pede-se tudo ao INE.
        lerGuardado(codigo).then((g) => {
          if (!vivo) return;
          // Listas secundárias (Outros indicadores): só a cópia, sem pedidos ao INE
          if (soCopia) {
            if (g) resumoGuardado(codigo).then((x) => { if (vivo && x) setR(x); });
            else setSemCopia(true);
            return;
          }
          if (g) {
            const copia = resumoGuardado(codigo);
            copia.then((x) => { if (vivo && x) setR((atual) => atual ?? x); });
            resumoAtualizado(codigo, g).then((x) => { if (vivo) setR(x); }, () => {});
          } else {
            resumoINE(codigo).then((x) => { if (vivo) setR(x); }, () => { if (vivo) setErro(true); });
          }
        });
      },
      { rootMargin: "500px 0px" },
    );
    obs.observe(el);
    return () => { vivo = false; obs.disconnect(); };
  }, [codigo, soCopia]);
  const s = r?.serie ?? null;
  const ult = s ? [...s.pontos].reverse().find((p) => p[1] !== null) ?? null : null;
  const partes = s && ult ? partesDoValor(ult[1] as number, s.unidade, s.casas) : null;
  const v = s
    ? variacaoDe(s.pontos, { tipo: s.tipo, freq: s.freq, homologa: s.comparacao === "ano_anterior", casas: s.casas, polaridade: s.polaridade, alvo: null, unidade: s.unidade, quebras: [], avaliarQuebra: false })
    : null;
  const periodo = s && ult
    ? `${periodoCurto(ult[0], s.freq)}${ult[2] ? ", provisório" : ""}`
    : r?.ultimo
      ? `${r.ultimo.periodo}${r.ultimo.provisorio ? ", provisório" : ""}`
      : null;
  // Um indicador que o INE publica sem total mostra uma categoria: a linha diz qual
  const categoria = r ? categoriaMostrada(r.meta) : null;
  return { ref, r, erro, semCopia, s, partes, v, periodo: periodo && categoria ? `${categoria}, ${periodo}` : periodo };
}

/** Cartão igual aos da página Todos os indicadores (ver app/indicadores/page.tsx), para um indicador sem página própria. */
export function CartaoINE({ i, tema }: { i: ItemResumoINE; tema: string | null }) {
  const { ref, r, erro, s, partes, v, periodo } = usarResumo<HTMLAnchorElement>(i.c);
  return (
    <Link href={urlIndicador(i.c)} className="cartao" ref={ref}>
      {tema && <span className="cartao-tema"><IconeTema tema={tema} tamanho={15} />{NOME_TEMA[tema]}</span>}
      <span className="cartao-nome">{nomeDoIndicador(i.t)}</span>
      <span className="cartao-valor">
        {partes ? <><strong>{partes.numero}</strong>{partes.sufixo && <small>{partes.sufixo}</small>}</> : r?.ultimo ? <strong>{r.ultimo.texto}</strong> : erro ? <strong>—</strong> : <strong className="resumo-espera" aria-hidden="true" />}
      </span>
      <span className="cartao-var">{s && v && <Variacao v={v} freq={s.freq} unidade={s.unidade} curta />}</span>
      {s ? <Sparkline serie={s} largura={240} altura={40} classe="cartao-linha" /> : !r && !erro && <span className="cartao-linha cartao-linha-espera" aria-hidden="true" />}
      <span className="cartao-periodo">{periodo ?? (erro ? "Indisponível neste momento" : i.u ? `Último período: ${i.u}` : "\u00a0")}</span>
    </Link>
  );
}

export function LinhaINE({ i, soCopia = false }: { i: ItemResumoINE; soCopia?: boolean }) {
  const { ref, r, erro, semCopia, s, partes, v, periodo } = usarResumo<HTMLLIElement>(i.c, soCopia);
  return (
    <li ref={ref}>
      <Link href={urlIndicador(i.c)} className="resumo" data-carregado={r ? "" : undefined}>
        <span className="resumo-nome">{nomeDoIndicador(i.t)}</span>
        <span className="resumo-valor">
          {partes ? (
            <>
              <span className="resumo-numero">{partes.numero}</span>
              {partes.sufixo && <span className="resumo-sufixo">{sufixoCartao(partes.sufixo)}</span>}
            </>
          ) : r?.ultimo ? (
            <span className="resumo-numero">{r.ultimo.texto}</span>
          ) : (
            erro ? <span className="resumo-numero" aria-hidden="true">—</span> : semCopia ? null : <span className="resumo-numero resumo-espera" aria-hidden="true" />
          )}
        </span>
        <span className="resumo-variacao">{s && v && <Variacao v={v} freq={s.freq} unidade={s.unidade} curta />}</span>
        {s ? <Sparkline serie={s} largura={300} altura={46} classe="resumo-linha" /> : !r && !erro && !semCopia && <span className="resumo-linha resumo-linha-espera" aria-hidden="true" />}
        <span className="resumo-periodo">
          {periodo ?? (erro ? "Indisponível neste momento" : i.u ? `Último período: ${i.u}` : semCopia ? "\u00a0" : "A carregar…")}
        </span>
      </Link>
    </li>
  );
}

export function ListaResumosINE({ itens, soCopia = false }: { itens: ItemResumoINE[]; soCopia?: boolean }) {
  return (
    <ul className="lista-resumos lista-resumos-ine">
      {itens.map((i) => <LinhaINE key={i.c} i={i} soCopia={soCopia} />)}
    </ul>
  );
}
