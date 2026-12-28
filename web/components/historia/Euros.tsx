"use client";

/** Moedas de euro portuguesas: as oito moedas em circulação, à escala entre elas e com as duas faces, e o álbum das comemorativas de 2 euros. */
import { useState } from "react";

import { Info } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { CIRCULACAO, COMEMORATIVAS, SELOS } from "@/lib/historiaEuros";

const img = (id: string) => `/historia/euros/${id}.webp`, mil = (t: number) => (t >= 1000 ? `${(t / 1000).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 3 })} ${t === 1000 ? "milhão" : "milhões"} de moedas` : `${t} mil moedas`);
export function Euros() {
  const [viradas, setViradas] = useState<boolean[]>(CIRCULACAO.map(() => false)), [sel, setSel] = useState(0), [k, setK] = useState(COMEMORATIVAS.length - 1), c = COMEMORATIVAS[k], m = CIRCULACAO[sel], todas = viradas.every(Boolean);
  /* eslint-disable @next/next/no-img-element */
  return (
    <section className="he" data-fundo="amarelo" aria-labelledby="he-titulo">
      <TituloSeccao id="he-titulo" fonte="Banco Central Europeu">Moedas de euro portuguesas<Info sobre="os euros">As imagens são do Banco Central Europeu. As oito moedas estão à escala entre si. A face nacional é igual desde 2002; a outra face é comum a todos os países do euro, e nas de 10 cêntimos a 2 euros o mapa foi redesenhado em 2007. Cada país pode emitir duas moedas comemorativas de 2 euros por ano, válidas em toda a zona euro. Não estão incluídas as moedas de coleção, com outros valores, que só têm curso legal em Portugal.</Info></TituloSeccao>
      <div className="he-bolso">{CIRCULACAO.map((x, i) => (
        <button key={x.id} type="button" style={{ "--mm": x.mm, "--i": i } as React.CSSProperties} aria-pressed={viradas[i]} onClick={() => { setSel(i); setViradas(viradas.map((v, j) => (j === i ? !v : v))); }} data-dica={`${x.n}\n${x.mm.toLocaleString("pt-PT", { useGrouping: "always" })} mm`} aria-label={`${x.n}: virar`}>
          <span className="he-moeda"><span data-verso={viradas[i] || undefined}><img src={img(x.id)} alt="" loading="lazy" width={360} height={360} data-sem-imagem={viradas[i] || undefined} /><img src={img(`${x.id}-v`)} alt="" loading="lazy" width={360} height={360} data-sem-imagem={!viradas[i] || undefined} /></span></span><b>{x.n}</b></button>))}</div>
      <div className="he-linha"><p aria-live="polite"><b>{m.n}.</b> {viradas[sel] ? (m.selo === 2 ? "A face comum mostra onde fica a Europa no mundo." : "A face comum mostra o mapa da Europa sem fronteiras.") : `A face portuguesa mostra ${SELOS[m.selo]}, rodeado dos castelos e dos escudos das armas do país.`}</p><button type="button" className="he-virar" data-sem-imagem onClick={() => setViradas(CIRCULACAO.map(() => !todas))}>{todas ? "Ver a face portuguesa" : "Virar todas"}</button></div>
      <div className="he-album">
        <div className="he-pagina" key={c.id} aria-live="polite"><img src={img(c.id)} alt={`Moeda de 2 euros: ${c.n}`} width={360} height={360} /><div><p className="he-quando">{c.q === "primavera" || c.q.includes("semestre") || c.q.includes("trimestre") || c.q === "fim do ano" ? `${c.a}, ${c.q}` : `${c.q} de ${c.a}`}</p><h3>{c.n}</h3><p>{c.x}</p><p className="he-tiragem">{c.z ? "Emissão comum a todos os países do euro, com o nome de cada um." : c.t ? `Tiragem: ${mil(c.t)}.` : ""}</p></div></div>
        <div><h3 className="he-sub">As {COMEMORATIVAS.length} comemorativas de 2 euros</h3><ol className="he-cromos">{COMEMORATIVAS.map((x, i) => <li key={x.id} style={{ "--i": i } as React.CSSProperties}><button type="button" aria-pressed={i === k} onClick={() => setK(i)} data-dica={`${x.n}\n${x.a}`} aria-label={`${x.n}, ${x.a}`}><img src={img(x.id)} alt="" loading="lazy" width={360} height={360} /><span>{x.a}</span></button></li>)}</ol></div>
      </div>
    </section>
  );
  /* eslint-enable @next/next/no-img-element */
}
