"use client";

/**
 * Os anéis de uma árvore: cada ano em que se criaram áreas no continente é um anel, e a superfície do anel é a das áreas criadas nesse ano.
 * A cor de cada troço é a do tipo de área.
 */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type Area, areaTexto, GRUPOS, grupoDe, nomeInteiro } from "@/lib/areasProtegidasTipos";

const R = 200, onda = (t: number) => 1 + 0.022 * Math.sin(3 * t + 0.8) + 0.013 * Math.sin(5 * t + 2.1) + 0.006 * Math.sin(9 * t);
const p = (r: number, t: number) => `${(Math.sin(t) * r * onda(t)).toFixed(1)} ${(-Math.cos(t) * r * onda(t)).toFixed(1)}`;
function arco(r0: number, r1: number, a: number, b: number): string {
  const n = Math.max(2, Math.ceil(((b - a) / (Math.PI * 2)) * 90)), t = Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  return `M${t.map((x) => p(r1, x)).join("L")}${r0 > 0.5 ? `L${[...t].reverse().map((x) => p(r0, x)).join("L")}` : `${b - a > 6.28 ? "" : "L0 0"}`}Z`;
}

export function Aneis({ areas, onEscolher }: { areas: Area[]; onEscolher: (id: string) => void }) {
  const l = useMemo(() => areas.filter((a) => a.regiao === "continente"), [areas]);
  const { anos, aneis } = useMemo(() => {
    const porAno = new Map<number, Area[]>(); for (const a of l) porAno.set(a.ano, [...(porAno.get(a.ano) ?? []), a]);
    const anos = [...porAno.keys()].sort((a, b) => a - b), total = l.reduce((t, a) => t + a.ha!, 0); let soma = 0, fora = 0;
    const aneis = anos.map((ano) => {
      const x = porAno.get(ano)!.sort((a, b) => b.ha! - a.ha!), ha = x.reduce((t, a) => t + a.ha!, 0), dentro = fora; soma += ha;
      // Um anel de poucos hectares não se veria: fica com um traço fino
      fora = Math.max(dentro + 1.3, Math.sqrt(soma / total) * R); let t = -0.5 + ano * 0.7;
      return { ano, x, ha, soma, fora, trocos: x.map((a) => { const w = (a.ha! / ha) * Math.PI * 2, r = { a, d: arco(dentro, fora, t, t + w) }; t += w; return r; }) };
    });
    return { anos, aneis };
  }, [l]);
  const [k, setK] = useState(anos.length - 1), [ultimo, setUltimo] = useState(anos.length - 1), i = Math.min(k, aneis.length - 1), s = aneis[i], n = aneis.slice(0, i + 1).reduce((t, a) => t + a.x.length, 0), Rm = aneis[aneis.length - 1].fora * 1.05;
  // As desse ano à frente e, para completar, as dos anos antes
  const recentes = aneis.slice(0, i + 1).reverse().flatMap((a) => a.x).slice(0, Math.max(5, Math.min(7, s.x.length)));
  const mudar = (v: number) => { setK(v); setUltimo(v); };
  return (
    <section className="ap-aneis" aria-labelledby="ap-aneis">
      <TituloSeccao id="ap-aneis">Criação de áreas protegidas em cada ano<Info sobre="estes anéis"><Ler>Cada anel é um ano em que se criaram áreas protegidas no continente, e a superfície do anel é a área criada. Considera‑se o ano do primeiro diploma que protegeu cada local, mesmo que a classificação ou os limites tenham mudado depois. Os anéis com poucos hectares têm uma espessura mínima, para serem visíveis. As áreas que deixaram de ser protegidas não constam do registo.</Ler></Info></TituloSeccao>
      <div className="ap-aneis-grelha">
        <svg viewBox={`${-Rm} ${-Rm} ${Rm * 2} ${Rm * 2}`} role="img" aria-label={`Os ${anos.length} anos em que se criaram áreas protegidas, como anéis de uma árvore, de ${anos[0]} a ${anos[anos.length - 1]}`}>
          {aneis.map((a, j) => <g key={a.ano} className="ap-anel" data-visto={j <= i ? "" : undefined} data-novo={j === ultimo ? "" : undefined}>{a.trocos.map((t) => <path key={t.a.id} d={t.d} data-grupo={grupoDe(t.a.tipo)} data-dica={`${t.a.ano}: ${nomeInteiro(t.a)}\n${areaTexto(t.a.ha!)}`} onClick={() => onEscolher(t.a.id)} />)}</g>)}
        </svg>
        <div className="ap-aneis-texto" aria-live="polite">
          <Correr anos={anos} k={k} setK={mudar} ms={850} />
          <p className="ap-aneis-conta">{n} {n === 1 ? "área" : "áreas"}, {areaTexto(s.soma)}</p>
          <p className="ap-aneis-novas">{i === 0 ? "A primeira área protegida do continente" : `As últimas criadas até ${s.ano}`}</p>
          <ul>{recentes.map((a) => <li key={a.id} data-nova={a.ano === s.ano ? "" : undefined}><button type="button" onClick={() => onEscolher(a.id)}><i data-grupo={grupoDe(a.tipo)} />{nomeInteiro(a)}<small>{a.ano}</small></button></li>)}</ul>
          <ul className="ap-legenda">{GRUPOS.map((g) => <li key={g.id}><i data-grupo={g.id} />{g.nome}</li>)}</ul>
        </div>
      </div>
    </section>
  );
}
