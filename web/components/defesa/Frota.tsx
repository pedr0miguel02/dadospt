"use client";

/** Os meios de cada ramo, todos desenhados na mesma escala dentro do ramo. Ao escolher um, abre a ficha com as características publicadas. */
import { useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { FONTES, MEIOS, type Meio, type Ramo } from "@/lib/defesa";

import { SILHUETAS } from "./silhuetas";

const ORDEM: [Ramo, string, string][] = [["ar", "Força Aérea", "Aeronaves da Força Aérea, vistas de cima"], ["mar", "Marinha", "Navios da Marinha, vistos de lado"], ["terra", "Exército", "Viaturas e armas do Exército, vistas de lado"]];
const REGUA: Record<Ramo, number> = { ar: 10, mar: 50, terra: 2 };

export function Desenho({ id }: { id: string }) {
  const s = SILHUETAS[id];
  return <svg viewBox={`${s.x} ${s.y} ${s.w} ${s.h}`} style={{ "--w": s.w, "--h": s.h } as React.CSSProperties} aria-hidden="true">{s.p.map(([t, d], i) => <path key={i} className={`df-${t}`} d={d} />)}</svg>;
}

export function Frota() {
  const [ramo, setRamo] = useState<Ramo>("ar"), [sel, setSel] = useState<Record<Ramo, string>>({ ar: "f16", mar: "bartolomeudias", terra: "leopard" }), [aberta, setAberta] = useState(false);
  const meios = MEIOS.filter((m) => m.ramo === ramo), grupos = [...new Set(meios.map((m) => m.grupo))], m = meios.find((x) => x.id === sel[ramo]) as Meio, titulo = ORDEM.find((o) => o[0] === ramo)![2];
  return (
    <section className="df-frota" data-ramo={ramo} aria-labelledby="meios">
      <TituloSeccao id="meios">Meios das Forças Armadas<Info sobre="os meios"><Ler>Em cada ramo, todos os desenhos estão na mesma escala, com o comprimento e a envergadura publicados. A régua mostra quanto mede uma distância conhecida. Escolha um desenho para ver as características.</Ler>As formas são simplificadas. São os modelos que cada ramo apresenta na sua página ou no relatório de 2025; alguns podem já não estar em uso. A Força Aérea e o Exército não publicam quantas unidades têm de cada modelo. Na Marinha, os navios são identificados pelo nome.</Info></TituloSeccao>
      <div className="df-abas" role="tablist" aria-label="Ramo das Forças Armadas">{ORDEM.map(([r, nome]) => <button key={r} type="button" role="tab" id={`df-aba-${r}`} aria-controls="df-painel" aria-selected={ramo === r} onClick={() => { setRamo(r); setAberta(false); }}>{nome}</button>)}</div>
      <div className="df-corpo" role="tabpanel" id="df-painel" aria-labelledby={`df-aba-${ramo}`}>
        <div className="df-hangar" key={ramo}>
          <p className="df-regua"><i style={{ "--u": REGUA[ramo] } as React.CSSProperties} />{REGUA[ramo]} metros</p>
          <h3 className="sr-only">{titulo}</h3>
          {grupos.map((g) => <div key={g} className="df-grupo"><h4>{g}</h4><ul>{meios.filter((x) => x.grupo === g).map((x) => <li key={x.id} style={{ "--i": meios.indexOf(x) } as React.CSSProperties}><button type="button" aria-pressed={x.id === sel[ramo]} onClick={() => { setSel({ ...sel, [ramo]: x.id }); setAberta(true); }}><Desenho id={x.id} /><span>{x.nome.replace(/ da classe .*/, "").replace(/^Carro de combate |^Obus autopropulsado |^Viatura (blindada|tática) |^Obus |^Navio-escola |^Lugre |^Lancha |^Planador /, "")}{/da classe/.test(x.nome) && <small>{x.nome.replace(/.*da classe /, "classe ")}</small>}</span></button></li>)}</ul></div>)}
        </div>
        <article className="df-ficha" data-aberta={aberta ? "" : undefined} aria-live="polite">
          <button type="button" className="df-fecha" aria-label="Fechar" onClick={() => setAberta(false)}><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg></button>
          <div key={m.id}><h3>{m.nome}</h3><p>{m.faz}</p>{m.navios && <p className="df-navios"><b>{m.navios.split(/, | e /).length === 1 ? "Navio" : `${m.navios.split(/, | e /).length} navios`}</b>{m.navios}</p>}
            <dl>{m.factos.map(([t, v]) => <div key={t}><dt>{t}</dt><dd>{v}</dd></div>)}</dl>
            <p className="org-fonte">Fonte: <a href={m.url}>{ramo === "ar" ? "Força Aérea" : ramo === "mar" ? "Marinha" : "Exército"}</a>{m.url2 && <> (<a href={m.url2}>armamento</a>)</>}{ramo === "mar" && m.factos.some(([t]) => t === "Idade média") && <> e <a href={FONTES.marinha}>Anuário Estatístico da Marinha de 2025</a></>}</p></div>
        </article>
      </div>
    </section>
  );
}
