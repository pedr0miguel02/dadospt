"use client";

/**
 * União Europeia num relance: o fundo é a própria bandeira, e as doze estrelas acendem-se nota a nota quando se
 * ouve o hino. A gravação (public/hinos/eu.m4a) só se pede quando se carrega no botão.
 */
import { useEffect, useRef, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { Info } from "@/components/Info";
import Link from "@/components/Ligacao";
import { TituloSeccao } from "@/components/TituloSeccao";
import { hojeLisboa } from "@/lib/calendario";
import { NOTAS_UE } from "@/lib/hinosDados";
import { presidenciaDoConselho } from "@/lib/presidenciaUE";

import { useHino } from "./tocar";

const ESTRELAS = Array.from({ length: 12 }, (_, k) => { const a = (k * 30 - 90) * (Math.PI / 180); return [Math.cos(a) * 120, Math.sin(a) * 120] as const; });
/** Uma estrela de cinco pontas de raio 20, direita, com o traçado oficial (o pentagrama regular). */
const PONTAS = Array.from({ length: 10 }, (_, k) => { const r = k % 2 ? 20 * 0.381966 : 20, a = (k * 36 - 90) * (Math.PI / 180); return `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`; }).join("L");

interface Preside { cargo: string; nome: string; pais: string; url: string }

export function Uniao({ presidentes, doEuro, hoje }: { presidentes: Preside[]; doEuro: number; hoje: string }) {
  const [nota, setNota] = useState(-1), [dia, setDia] = useState(hoje), [nasceu, setNasceu] = useState(false), ceu = useRef<SVGSVGElement>(null), k = useRef(-1), roda = presidenciaDoConselho(dia);
  // As estrelas acendem-se quando entra cada nota da gravação
  const { toca, falhou, tocar, parar } = useHino("/hinos/eu.m4a", (t) => {
    let q = k.current; if (t < (NOTAS_UE[q] ?? 0)) q = -1; while (q + 1 < NOTAS_UE.length && NOTAS_UE[q + 1] <= t) q++; if (q === k.current) return; k.current = q; setNota(q);
    const e = q >= 0 ? ceu.current?.children[q % 12]?.firstElementChild : null; if (e && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) e.animate([{ transform: "scale(1.75)" }, { transform: "scale(1.12)" }], { duration: 420, easing: "cubic-bezier(0.2, 0.9, 0.3, 1)" });
  }), toca_ = toca && nota >= 0;
  // A entrada das estrelas acaba e sai: a imagem de partilha copia a página e voltaria a começá-la
  useEffect(() => { setDia(hojeLisboa()); const h = setTimeout(() => setNasceu(true), 1700); return () => clearTimeout(h); }, []);
  return (
    <section className="uni" data-fundo="azul" aria-labelledby="uni">
      <div className="uni-texto">
        <TituloSeccao id="uni">União Europeia</TituloSeccao>
        <p className="uni-abre">A integração europeia começou em 1951 com seis países. Atualmente são 27, com mais de 450 milhões de habitantes. Portugal é membro desde 1 de janeiro de 1986.</p>
        <dl>
          <div><dt>Bandeira</dt><dd>As doze estrelas em círculo simbolizam a unidade. O número não corresponde ao dos países.<Info sobre="a bandeira">Foi criada em 1955 pelo Conselho da Europa, uma organização diferente da União, que tem 46 países e trata dos direitos humanos. A União, então Comunidade Europeia, adotou-a em 1985.</Info></dd></div>
          <div><dt>Hino</dt><dd>Hino à Alegria, da Nona Sinfonia de Beethoven, de 1823. Não tem letra.<Info sobre="o hino">É símbolo da União desde 1985. O poema de Schiller usado por Beethoven não faz parte do hino, que é apenas instrumental. A gravação é da Banda da Marinha dos Estados Unidos e está em domínio público. As do <a href="https://www.coe.int/pt/web/about-us/the-european-anthem">Conselho da Europa</a> têm direitos de autor e só podem ser ouvidas na sua página.</Info></dd></div>
          <div><dt>Lema</dt><dd>Unida na diversidade</dd></div>
          <div><dt>Dia da Europa</dt><dd>9 de maio, dia em que Robert Schuman propôs, em 1950, a união do carvão e do aço.</dd></div>
          <div><dt>Moeda</dt><dd>O euro, em {doEuro} dos 27 países</dd></div>
        </dl>
      </div>
      <div className="uni-bandeira">
        <svg ref={ceu} data-nasce={nasceu ? undefined : ""} viewBox="-165 -165 330 330" role="img" aria-label="Doze estrelas douradas em círculo, sobre azul">
          {ESTRELAS.map(([x, y], k) => <g key={k} transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}><path d={`M${PONTAS}Z`} className="uni-estrela" style={{ "--k": k } as React.CSSProperties} data-acesa={toca_ && nota % 12 === k ? "" : undefined} data-espera={toca_ && nota % 12 !== k ? "" : undefined} /></g>)}
        </svg>
        <button type="button" className="uni-tocar" onClick={() => (toca ? parar() : tocar("/hinos/eu.m4a", 0))} data-sem-imagem=""><svg viewBox="0 0 24 24" aria-hidden="true">{toca ? <path d="M7 6h3.4v12H7zM13.6 6H17v12h-3.4z" /> : <path d="M8 5.2v13.6a.7.7 0 0 0 1.07.6l10.7-6.8a.7.7 0 0 0 0-1.2L9.07 4.6A.7.7 0 0 0 8 5.2z" />}</svg><span>{toca ? "Parar" : falhou ? "Tentar novamente" : "Ouvir o hino"}</span></button>
      </div>
      <div className="uni-quem">
        <div className="uni-quem-topo"><h3>Titulares dos principais cargos</h3><Link href="/edificios-da-uniao" className="uni-ligacao" data-sem-imagem="">Visitar os edifícios<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M10.5 5l5 5-5 5" /></svg></Link></div>
        <ul>
          {presidentes.map((p) => <li key={p.nome}><BandeiraPais pais={p.pais} largura={44} redonda /><p><a href={p.url}>{p.nome}</a><span>{p.cargo}{p.pais === "EE" && <Info sobre="o cargo de Kaja Kallas">É a alta representante da União para os Negócios Estrangeiros e a Política de Segurança. Dirige as reuniões dos ministros dos Negócios Estrangeiros dos 27 e, pelo artigo 18.º do Tratado da União Europeia, é também vice‑presidente da Comissão. Existem mais cinco vice‑presidentes, com o título de vice‑presidentes executivos.</Info>}</span></p></li>)}
          {roda && <li key="roda"><BandeiraPais pais={roda.codigo} largura={44} redonda /><p><b>{roda.nome}</b><span>Conselho da União, até {roda.ate}<Info sobre="a presidência do Conselho">Os ministros dos 27 países reúnem‑se no Conselho da União, que muda de presidência de seis em seis meses.{roda.seguinte && ` Segue-se ${roda.seguinte}.`} Portugal presidiu pela última vez no primeiro semestre de 2021.</Info></span></p></li>}
        </ul>
      </div>
      <p className="uni-fonte">Fonte: União Europeia (<a href="https://european-union.europa.eu/principles-countries-history/symbols_pt">símbolos</a> e <a href="https://european-union.europa.eu/institutions-law-budget/leadership/presidents_pt">presidentes</a>), <a href="https://commission.europa.eu/about/organisation/college-commissioners_en">Comissão Europeia</a> e Decisão (UE) 2016/1316 do Conselho</p>
    </section>
  );
}
