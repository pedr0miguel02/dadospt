"use client";

/** A mesa em ferradura do Conselho de Segurança: quinze lugares por ordem alfabética, que rodam um lugar a cada mês, com quem preside ao centro. */
import { useEffect, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { hojeLisboa } from "@/lib/calendario";
import type { MesaDoAno } from "@/lib/onuDados";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"], G = Math.PI / 180;
/** O lugar `i` (0 = quem preside; negativo à esquerda) na ferradura, em percentagem da caixa: o arco em cima e os dois braços a descer. */
function posto(i: number): { x: number; y: number } {
  const s = Math.sign(i), k = Math.abs(i); if (k <= 4) { const a = (k * 22.5 - 90) * G; return { x: 50 + s * Math.cos(a) * 39, y: 46 + Math.sin(a) * 37 }; }
  return { x: 50 + s * 39, y: 46 + (k - 4) * 15.6 };
}
export function Conselho({ mesa, hoje, mandato, vetos, total, fonte }: { mesa: MesaDoAno; hoje: string; mandato: string; vetos: [string, string, number][]; total: number; fonte: React.ReactNode }) {
  const mesDe = (d: string) => (+d.slice(0, 4) === mesa.ano ? +d.slice(5, 7) - 1 : 0), [m, setM] = useState(mesDe(hoje)), [quem, setQuem] = useState<number | null>(null), n = mesa.lugares.length, preside = mesa.meses[m], p = mesa.lugares[preside], alvo = mesa.lugares[quem ?? preside];
  useEffect(() => { setM(mesDe(hojeLisboa())); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pt = mesa.lugares.findIndex((l) => l.iso === "PT"), meses = mesa.meses.flatMap((x, i) => (x === pt ? [MESES[i]] : []));
  return (
    <section className="ou-conselho" aria-labelledby="conselho">
      <div className="ou-conselho-texto">
        <TituloSeccao id="conselho">{pt >= 0 ? "Portugal no Conselho de Segurança" : "Conselho de Segurança"}<Info sobre="o Conselho de Segurança"><Ler>A mesa em ferradura tem os 15 países do Conselho. Escolha um mês para ver o país que preside. O tamanho de cada bandeira é proporcional ao número de vetos do país.</Ler>É o órgão responsável pela paz e segurança internacionais e o único cujas decisões são obrigatórias para todos os países. Uma resolução precisa de nove votos a favor e de nenhum contra dos cinco membros permanentes: é o veto. Os outros dez são eleitos pela Assembleia Geral por dois anos. A presidência roda todos os meses, pela ordem alfabética dos nomes em inglês.</Info></TituloSeccao>
        <p className="org-abre">{pt >= 0 ? <>Dos 15 lugares, cinco são permanentes e dez são eleitos por dois anos. Portugal ocupa um deles em {mandato}, pela quarta vez{meses.length > 0 && <>, e preside em {new Intl.ListFormat("pt-PT").format(meses)} de {mesa.ano}</>}.</> : <>Dos 15 lugares, cinco são permanentes e dez são eleitos por dois anos. Portugal ocupou um lugar eleito quatro vezes.</>}</p>
        <div className="ou-meses" role="radiogroup" aria-label="Mês da presidência" data-sem-imagem="">{MESES.map((x, i) => <button key={x} type="button" role="radio" aria-checked={i === m} aria-label={`${x}: ${mesa.lugares[mesa.meses[i]].nome}`} onClick={() => { setM(i); setQuem(null); }}><span>{x.slice(0, 3)}</span><BandeiraPais pais={mesa.lugares[mesa.meses[i]].iso} largura={26} redonda /></button>)}</div>
        <h3 className="ou-vetos-titulo">Vetos por país</h3>
        <p className="ou-vetos-abre">Desde 1946, os membros permanentes bloquearam {total} decisões com o seu voto contra.</p>
        <ul className="ou-vetos">{vetos.map(([iso, nome, n]) => <li key={iso} style={{ "--v": Math.sqrt(n / vetos[0][2]) } as React.CSSProperties}><span><BandeiraPais pais={iso} largura={72} redonda /></span><b>{n}</b><small>{nome}</small></li>)}</ul>
        <p className="org-fonte">{fonte}</p>
      </div>
      <div className="ou-disco" data-fundo="marinho"><div className="ou-mesa" role="group" aria-label={`A mesa em ${MESES[m]} de ${mesa.ano}, presidida por ${p.nome}`}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M11 97V46A39 37 0 0 1 89 46V97" vectorEffect="non-scaling-stroke" /></svg>
        {mesa.lugares.map((l, i) => { let d = (i - preside + n) % n; if (d > n / 2) d -= n; const { x, y } = posto(d); return <button key={l.iso} type="button" className="ou-lugar" data-centro={d === 0 ? "" : undefined} data-pt={l.iso === "PT" ? "" : undefined} data-fixo={l.permanente ? "" : undefined} data-aqui={quem === i ? "" : undefined} data-lado={d < 0 ? "e" : d > 0 ? "d" : undefined} style={{ left: `${x}%`, top: `${y}%` }} aria-label={`${l.nome}, ${l.permanente ? "membro permanente" : "eleito"}${d === 0 ? ", preside" : ""}`} onClick={() => setQuem(i)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setQuem(i); }} onPointerLeave={() => setQuem(null)}><BandeiraPais pais={l.iso} largura={44} redonda /></button>; })}
        <div className="ou-centro" aria-live="polite"><p key={`${m}${quem}`}><b>{alvo.nome}</b><span>{quem === null || quem === preside ? `preside em ${MESES[m]} de ${mesa.ano}` : alvo.permanente ? "lugar permanente, com direito de veto" : "eleito por dois anos"}</span></p></div>
      </div></div>
    </section>
  );
}
