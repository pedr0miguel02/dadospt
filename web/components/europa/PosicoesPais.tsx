"use client";

/**
 * A posição de um país em cada indicador europeu: uma linha por indicador, com os 27 Estados-membros como
 * pontos ao longo da escala dos valores. O país da página leva a sua bandeira; Portugal fica assinalado;
 * um traço marca a média da UE. Ao passar o rato ou o dedo pela linha, lê-se o país mais próximo e o valor.
 */
import { useRef, useState } from "react";

import { IconeTema } from "@/components/IconeTema";
import Link from "@/components/Ligacao";
import { ficheiroBandeira, larguraBandeira } from "@/lib/bandeiras";
import { valorComUnidade } from "@/lib/formato";
import type { Polaridade } from "@/lib/tipos";

export interface LinhaIndicador {
  slug: string;
  vista: number;
  nome: string;
  unidade: string;
  casas: number;
  polaridade: Polaridade;
  periodo: string;
  valores: (number | null)[];
  referencia: { nome: string; valor: number } | null;
  lugar: { lugar: number; de: number } | null;
  /** 1.º = o melhor; null quando mais ou menos não é claramente melhor. */
  bom: number | null;
}
export interface GrupoTema { tema: string; nome: string; linhas: LinhaIndicador[] }

function Linha({ l, k, kPT, nomes, codigos }: { l: LinhaIndicador; k: number; kPT: number; nomes: string[]; codigos: string[] }) {
  const [sobre, setSobre] = useState<number | null>(null);
  const faixa = useRef<HTMLDivElement>(null);
  const vs = l.valores.map((v, i) => ({ v, i })).filter((x): x is { v: number; i: number } => x.v !== null);
  const todos = [...vs.map((x) => x.v), ...(l.referencia ? [l.referencia.valor] : [])];
  let min = Math.min(...todos);
  let max = Math.max(...todos);
  if (min === max) { min -= 1; max += 1; }
  // Posição de 0 a 1 na faixa (com uma pequena margem nas pontas)
  const x = (v: number) => 0.02 + ((v - min) / (max - min)) * 0.96;
  const pct = (v: number) => `${(x(v) * 100).toFixed(2)}%`;
  const meu = l.valores[k];
  const pt = kPT !== k ? l.valores[kPT] : null;
  const perto = (e: React.PointerEvent) => {
    const r = faixa.current?.getBoundingClientRect();
    if (!r || r.width <= 0) return null;
    const px = (e.clientX - r.left) / r.width;
    let melhor: { i: number; d: number } | null = null;
    for (const p of vs) {
      const d = Math.abs(x(p.v) - px) * r.width;
      if (!melhor || d < melhor.d) melhor = { i: p.i, d };
    }
    return melhor && melhor.d < 24 ? melhor.i : null;
  };
  const dica = sobre !== null ? { nome: nomes[sobre], v: l.valores[sobre]!, x: x(l.valores[sobre]!) } : null;
  const fmt = (v: number) => valorComUnidade(v, l.unidade, l.casas);
  const fb = ficheiroBandeira(codigos[k]);
  const hb = 15;
  const wb = larguraBandeira(codigos[k], hb);
  const classeBom = l.bom === null || !l.lugar ? "" : l.bom <= 3 ? " bom" : l.bom > l.lugar.de - 3 ? " mau" : "";
  return (
    <li className="pp-linha">
      <div className="pp-linha-nome">
        <Link href={`/indicadores/${l.slug}${l.vista ? `?vista=${l.vista}` : ""}`}>{l.nome}</Link>
        <span>{l.periodo}</span>
      </div>
      <div className="pp-linha-valor">
        {meu !== null ? <b>{fmt(meu)}</b> : <span className="pp-sem">sem valor</span>}
        {l.lugar && <span className={`pp-lugar${classeBom}`}>{l.lugar.lugar}.º de {l.lugar.de}</span>}
      </div>
      <div
        ref={faixa}
        className="pp-faixa"
        aria-hidden="true"
        onPointerMove={(e) => setSobre(perto(e))}
        onPointerDown={(e) => setSobre(perto(e))}
        onPointerLeave={() => setSobre(null)}
      >
        <span className="pp-eixo" />
        {l.referencia && <span className="pp-media" style={{ left: pct(l.referencia.valor) }} />}
        {vs.filter((p) => p.i !== k && p.i !== kPT).map((p) => (
          <span key={p.i} className={`pp-ponto${sobre === p.i ? " sobre" : ""}`} style={{ left: pct(p.v) }} />
        ))}
        {pt !== null && <span className={`pp-ponto-pt${sobre === kPT ? " sobre" : ""}`} style={{ left: pct(pt) }} />}
        {/* A bandeira do país, por cima do seu ponto */}
        {meu !== null && fb && <img className="pp-bandeira-ponto" src={fb} width={wb} height={hb} alt="" style={{ left: pct(meu) }} />}
        {l.referencia && <span className="pp-media-rotulo" style={{ left: pct(l.referencia.valor) }}>UE</span>}
        {pt !== null && <span className="pp-pt-rotulo" style={{ left: pct(pt) }}>PT</span>}
        {dica && (
          <span className={`pp-dica${dica.x > 0.62 ? " fim" : dica.x < 0.38 ? " inicio" : ""}`} style={{ left: `${dica.x * 100}%` }}>
            {dica.nome}: <b>{fmt(dica.v)}</b>
          </span>
        )}
      </div>
    </li>
  );
}

export function PosicoesPais({ grupos, k, kPT, nomes, codigos, nome }: {
  grupos: GrupoTema[];
  k: number;
  kPT: number;
  nomes: string[];
  codigos: string[];
  nome: string;
}) {
  const [aberto, setAberto] = useState<string>(grupos[0]?.tema ?? "");
  return (
    <div className="pp-posicoes">
      <div className="pp-temas" role="tablist" aria-label="Tema">
        {grupos.map((g) => (
          <button key={g.tema} type="button" role="tab" aria-selected={aberto === g.tema} className="chip chip-icone" onClick={() => setAberto(g.tema)}>
            <IconeTema tema={g.tema} tamanho={18} />
            {g.nome}
            <span className="pp-temas-n">{g.linhas.length}</span>
          </button>
        ))}
      </div>
      {grupos.filter((g) => g.tema === aberto).map((g) => (
        <section key={g.tema} role="tabpanel" aria-label={g.nome}>
          <p className="pp-legenda" aria-hidden="true">
            <span><i className="pp-chave-pais" />{nome}</span>
            {kPT !== k && <span><i className="pp-chave-pt" />Portugal</span>}
            <span><i className="pp-chave-outros" />Outros Estados-{"⁠"}membros</span>
            <span><i className="pp-chave-media" />Média da UE</span>
          </p>
          <ul className="pp-linhas">
            {g.linhas.map((l) => <Linha key={`${l.slug}-${l.vista}`} l={l} k={k} kPT={kPT} nomes={nomes} codigos={codigos} />)}
          </ul>
        </section>
      ))}
    </div>
  );
}
