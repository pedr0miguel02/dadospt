"use client";

/**
 * As fichas da página «Segurança Social em cada concelho»: para o concelho escolhido, o valor de
 * cada indicador, a posição entre os concelhos e uma fita com os valores de todos (o escolhido a
 * cheio). Sem concelho escolhido, mostram o valor do país. O concelho fica na morada (?c=slug).
 */
import Link from "@/components/Ligacao";
import { useEffect, useMemo, useState } from "react";

import { EscolherPais, type OpcaoPais } from "@/components/EscolherPais";
import { numero } from "@/lib/formato";
import type { IndicadorSS } from "@/lib/segurancaSocial";

export interface ConcelhoSS { codigo: string; nome: string; slug: string; distrito: string }

const CAIXA = {
  placeholder: "Escreva ou escolha um concelho",
  abrir: "Abrir a lista de concelhos",
  fechar: "Fechar a lista de concelhos",
  vazio: "Nenhum concelho com esse nome.",
};

/** «1 234 euros por ano», sem repetir «beneficiários» quando o nome já o diz. */
function comUnidade(v: number, i: IndicadorSS) {
  const u = i.unidade === "%" || i.unidade.startsWith("% ") ? ` ${i.unidade}` : ` ${i.unidade}`;
  return { n: numero(v, i.casas), u };
}

function Fita({ i, escolhido }: { i: IndicadorSS; escolhido: string }) {
  const W = 420, H = 34, M = 6;
  const vs = Object.values(i.valores).filter((v) => v > 0);
  // Números de beneficiários: escala logarítmica (vão de dezenas a dezenas de milhares)
  const log = !i.taxa;
  const f = (v: number) => (log ? Math.log10(Math.max(v, 1)) : v);
  const lo = Math.min(...vs.map(f)), hi = Math.max(...vs.map(f));
  const x = (v: number) => +(M + ((f(v) - lo) / (hi - lo || 1)) * (W - 2 * M)).toFixed(2);
  const v0 = escolhido ? i.valores[escolhido] : undefined;
  return (
    <svg className="ss-fita" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      <line x1={M} x2={W - M} y1={H / 2} y2={H / 2} className="ss-fita-eixo" />
      {Object.entries(i.valores).map(([c, v]) => v > 0 && <line key={c} x1={x(v)} x2={x(v)} y1={H / 2 - 7} y2={H / 2 + 7} className="ss-fita-traco" />)}
      {i.taxa && i.total !== null && <line x1={x(i.total)} x2={x(i.total)} y1={3} y2={H - 3} className="ss-fita-pais" />}
      {v0 !== undefined && v0 > 0 && <circle cx={x(v0)} cy={H / 2} r={6.5} className="ss-fita-ponto" />}
    </svg>
  );
}

export function SegurancaConcelho({ indicadores, concelhos }: { indicadores: IndicadorSS[]; concelhos: ConcelhoSS[] }) {
  const [slug, setSlug] = useState("");
  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get("c");
    if (s && concelhos.some((c) => c.slug === s)) setSlug(s);
  }, [concelhos]);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (slug) q.set("c", slug); else q.delete("c");
    const nova = `${window.location.pathname}${q.toString() ? `?${q}` : ""}`;
    if (nova !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(null, "", nova);
  }, [slug]);

  const opcoes: OpcaoPais[] = useMemo(() => concelhos.map((c) => ({ valor: c.slug, rotulo: c.nome, grupo: c.distrito })), [concelhos]);
  const c = concelhos.find((x) => x.slug === slug);
  // Posição de cada concelho em cada indicador, do valor mais alto para o mais baixo
  const posicoes = useMemo(() => indicadores.map((i) => {
    const ordem = Object.entries(i.valores).sort((a, b) => b[1] - a[1]);
    return { n: ordem.length, pos: new Map(ordem.map(([k], j) => [k, j + 1])) };
  }), [indicadores]);

  const taxas = indicadores.filter((i) => i.taxa);
  const contagens = indicadores.filter((i) => !i.taxa);

  const ficha = (i: IndicadorSS) => {
    const k = indicadores.indexOf(i);
    const v = c ? i.valores[c.codigo] : i.total ?? undefined;
    const p = c ? posicoes[k].pos.get(c.codigo) : undefined;
    const valor = v !== undefined ? comUnidade(v, i) : null;
    return (
      <li key={i.id} className="ss-ficha" data-taxa={i.taxa || undefined}>
        <div className="ss-ficha-cabeca">
          <Link href={`/indicadores/${i.slug}`} className="ss-ficha-nome">{i.curto}</Link>
          <span className="ss-ficha-ano">{i.periodo}</span>
        </div>
        <p className="ss-ficha-valor">
          {valor ? <><strong>{valor.n}</strong><span>{valor.u}</span></> : <span className="ss-sem">Sem valor</span>}
        </p>
        <p className="ss-ficha-medida">{i.nome}{c ? "" : i.taxa ? ", no país" : ", no país todo"}.</p>
        <Fita i={i} escolhido={c?.codigo ?? ""} />
        <p className="ss-ficha-pe">
          {c && p ? (
            <>
              <span>{p === 1 ? "O valor mais alto" : p === posicoes[k].n ? "O valor mais baixo" : `${p}.º valor mais alto`} de {posicoes[k].n} concelhos</span>
              {i.total !== null && <span>País: {numero(i.total, i.casas)}</span>}
            </>
          ) : (
            <span>{i.taxa ? "Cada traço é um concelho; a linha vertical é o valor do país." : "Cada traço é um concelho (escala logarítmica)."}</span>
          )}
        </p>
      </li>
    );
  };

  return (
    <div className="ss">
      <div className="ss-escolha">
        <EscolherPais opcoes={opcoes} valor={slug} onEscolher={setSlug} rotulo="O seu concelho" textos={CAIXA} classe="escolher-coluna" />
        {c && (
          <p className="ss-escolhido">
            <strong>{c.nome}</strong> <span>{c.distrito}</span>{" "}
            <Link href={`/concelhos/${c.slug}`}>Página do concelho</Link>{" "}
            <button type="button" className="ss-limpar" onClick={() => setSlug("")}>Ver o país</button>
          </p>
        )}
      </div>
      <h3 className="ss-grupo">Valores médios e taxas</h3>
      <ul className="ss-fichas">{taxas.map(ficha)}</ul>
      <h3 className="ss-grupo">Quantas pessoas recebem</h3>
      <p className="ss-grupo-nota">Números de beneficiários: dependem sobretudo do tamanho de cada concelho.</p>
      <ul className="ss-fichas">{contagens.map(ficha)}</ul>
    </div>
  );
}
