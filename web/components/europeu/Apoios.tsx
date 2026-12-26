"use client";

/** Alterações propostas por cada grupo europeu e que parte delas cada partido português apoiou; e em que assuntos dois partidos mais se separam. */
import { useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosEuropeu, type GrupoPE, NOME_GRUPO, num, ORDEM_GRUPOS, parComissao, partidoPE, PARTIDOS_PE, pct, type SiglaPT } from "@/lib/europeu";

import { Simbolo } from "./pecas";

export function Apoios({ autores, partidos, grupos }: { autores: DadosEuropeu["resumo"]["autores"]; partidos: SiglaPT[]; grupos: Record<string, GrupoPE> }) {
  const gs = ORDEM_GRUPOS.filter((g) => autores[g] && Math.max(...Object.values(autores[g]).map((x) => x[1])) >= 30), ps = PARTIDOS_PE.filter((p) => partidos.includes(p.sigla)), [linha, setLinha] = useState<string | null>(null);
  return (
    <section className="eur-apoios" aria-labelledby="eur-propostas">
      <TituloSeccao id="eur-propostas" fonte="Parlamento Europeu (dados abertos)">Apoio dos partidos portugueses às propostas de cada grupo<Info sobre="esta tabela"><Ler>Cada linha é o grupo que apresentou as propostas e cada coluna é um partido português. Quanto mais preenchido o círculo, maior a percentagem de votos a favor.</Ler>Em plenário, cada grupo político pode propor alterações aos textos e pontos novos. Os números indicam a percentagem dessas votações em que cada partido português votou a favor. Só entram as propostas apresentadas por um grupo sozinho e os grupos com pelo menos 30 votações. O contorno marca o grupo a que o partido pertence.</Info></TituloSeccao>
      <div className="eur-tabela" role="table" aria-label="Parte das propostas de cada grupo que cada partido português apoiou" style={{ "--c": ps.length } as React.CSSProperties}>
        <div role="row" className="eur-tabela-topo"><span role="columnheader">Propostas de</span>{ps.map((p) => <span key={p.sigla} role="columnheader" aria-label={p.nome}><Simbolo partido={p.sigla} altura={26} /></span>)}</div>
        {gs.map((g) => <div key={g} role="row" data-ativa={linha === g || undefined} onPointerEnter={() => setLinha(g)} onPointerLeave={() => setLinha(null)}>
          <span role="rowheader"><b>{NOME_GRUPO[g].curto}</b><small>{num(Math.max(...Object.values(autores[g]).map((x) => x[1])))} votações</small></span>
          {ps.map((p) => { const x = autores[g][p.sigla], v = x ? pct(...x) : 0; return <span key={p.sigla} role="cell" className="eur-copo" data-seu={grupos[p.sigla] === g || undefined} style={{ "--v": v / 100 } as React.CSSProperties} data-dica={x ? `${p.nome}: a favor em ${num(x[0])} de ${num(x[1])} propostas ${g === "NI" ? "dos não inscritos" : `do grupo ${NOME_GRUPO[g].curto}`}` : undefined}><i aria-hidden="true" /><b>{x ? Math.round(v) : "–"}</b></span>; })}
        </div>)}
      </div>
      <p className="eur-nota">Percentagem de propostas com o voto a favor de cada partido.</p>
    </section>
  );
}

export function Assuntos({ resumo, nomes, partidos }: { resumo: DadosEuropeu["resumo"]; nomes: Record<string, string>; partidos: SiglaPT[] }) {
  const [a, setA] = useState<SiglaPT>("PS"), [b, setB] = useState<SiglaPT>("PSD"), ps = PARTIDOS_PE.filter((p) => partidos.includes(p.sigla)), pa = partidoPE(a), pb = partidoPE(b);
  const linhas = Object.keys(resumo.comissoes).map((c) => ({ c, x: parComissao(resumo, c, a, b) })).filter((z) => z.x[1] >= 50).map((z) => ({ ...z, v: pct(...z.x) })).sort((p, q) => q.v - p.v);
  const escolher = (s: SiglaPT) => { if (s === a || s === b) return; setA(b); setB(s); };
  return (
    <section className="eur-assuntos" aria-labelledby="eur-temas">
      <TituloSeccao id="eur-temas" fonte="Parlamento Europeu (dados abertos)">{`Coincidência de voto entre ${pa.nome} e ${pb.nome}, por assunto`}<Info sobre="os assuntos"><Ler>Escolha dois partidos. Cada barra é um assunto e o comprimento é a percentagem de votações em que os dois votaram da mesma forma.</Ler>Cada texto é de uma comissão do Parlamento Europeu, que é usada como assunto. A percentagem é a das votações em que os dois partidos votaram da mesma forma, sem contar aquelas em que todos os partidos portugueses votaram igual. Só aparecem as comissões com pelo menos 50 dessas votações. As resoluções apresentadas pelos grupos não passam por comissão e por isso não estão incluídas.</Info></TituloSeccao>
      <div className="eur-escolha" role="group" aria-label="Escolher dois partidos" data-sem-imagem="">{ps.map((x) => <button key={x.sigla} type="button" aria-pressed={x.sigla === a || x.sigla === b} aria-label={x.nome} onClick={() => escolher(x.sigla)}><Simbolo partido={x.sigla} altura={26} /></button>)}</div>
      {linhas.length ? <ol className="eur-barras" style={{ "--linhas": Math.ceil(linhas.length / 2) } as React.CSSProperties}>{linhas.map((l) => <li key={l.c} data-dica={`${nomes[l.c] ?? l.c}: votaram igual em ${num(l.x[0])} de ${num(l.x[1])} votações`}><span>{nomes[l.c] ?? l.c}</span><b>{Math.round(l.v)}&nbsp;%</b><i aria-hidden="true"><u style={{ width: `${l.v}%` }} /></i></li>)}</ol> : <p className="eur-aviso">Sem votações suficientes em nenhum assunto.</p>}
    </section>
  );
}
