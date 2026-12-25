"use client";

/** Uma carote do concelho: as rochas que lá afloram, empilhadas da mais recente para a mais antiga, com a espessura da área que ocupam. */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { ListaPendente } from "@/components/ListaPendente";
import { TituloSeccao } from "@/components/TituloSeccao";
import { anosTexto, type DadosGeologia, IDADES, idadeTexto, num, ROCHAS } from "@/lib/chao";

import { Texturas } from "./Texturas";

type Lugares = Record<string, { nome: string; slug: string }>;
interface Camada { r: number; s: number; s0: number; ma: number; p: number; n: string; km2: number }
const ALTO = 560, X = 34, W = 190;

export function Carote({ d, lugares }: { d: DadosGeologia; lugares: Lugares }) {
  const [con, setCon] = useState("1106");
  const medias = useMemo(() => new Map(d.concelhos.map(([c, l]) => { const s = l.reduce((t, [, p]) => t + p, 0); return [c, l.reduce((t, [i, p]) => t + d.unidades[i].ma * p, 0) / s]; })), [d]);
  const camadas = useMemo(() => {
    const m = new Map<string, Camada>();
    // Juntam-se as manchas da mesma rocha e do mesmo período
    for (const [i, p] of d.concelhos.find(([c]) => c === con)?.[1] ?? []) { const u = d.unidades[i], k = `${u.r}-${u.s}`, a = m.get(k); if (a) { if (p > a.p / 2) a.n = u.n; a.p += p; a.ma = Math.max(a.ma, u.ma); a.s0 = Math.min(a.s0, u.s0); } else m.set(k, { r: u.r, s: u.s, s0: u.s0, ma: u.ma, p, n: u.n, km2: u.km2 }); }
    return [...m.values()].sort((a, b) => a.ma - b.ma);
  }, [d, con]);
  const soma = camadas.reduce((t, c) => t + c.p, 0), alturas = useMemo(() => { const min = 26, f = camadas.map((c) => Math.max(min, (c.p / soma) * ALTO)), t = f.reduce((a, b) => a + b, 0); return f.map((v) => (v / t) * ALTO); }, [camadas, soma]);
  let y = 0; const topos = alturas.map((h) => { const t = y; y += h; return t; });
  const maior = [...camadas].sort((a, b) => b.p - a.p)[0], lista = [...medias.entries()].sort((a, b) => b[1] - a[1]), lugar = lista.findIndex(([c]) => c === con) + 1, l = lugares[con];
  const opcoes = useMemo(() => d.concelhos.map(([c]) => ({ valor: c, rotulo: lugares[c]?.nome ?? c })).sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt")), [d, lugares]);
  const sorte = () => setCon(d.concelhos[Math.floor(Math.random() * d.concelhos.length)][0]);
  return (
    <section className="gg-seccao" aria-labelledby="gg-carote">
      <TituloSeccao id="gg-carote">Uma carote do seu concelho<Info sobre="este desenho"><Ler>É como um furo que tirasse um cilindro de rocha: em cima a mais recente, em baixo a mais antiga. A altura de cada camada é a parte do concelho que ela ocupa, e não a grossura que tem debaixo do chão.</Ler>Uma carote é o cilindro de rocha que sai de um furo. Esta é imaginária: empilha as rochas que se veem à superfície do concelho, da mais recente para a mais antiga, e a altura de cada camada é a parte do concelho que ela ocupa. As que ocupam muito pouco ficam um pouco maiores do que deviam, para se verem. As ilhas não fazem parte do mapa geológico usado.</Info></TituloSeccao>
      <div className="gg-comandos"><ListaPendente rotulo="Concelho" opcoes={opcoes} valor={con} onMudar={setCon} procurar mostrarRotulo={false} /><button type="button" onClick={sorte} data-sem-imagem>Outro concelho</button></div>
      <div className="gg-carote-grelha">
        <div className="gg-carote-lado" aria-live="polite" key={`t${con}`}>
          <p className="gg-frase">Em {l && <Link href={`/concelhos/${l.slug}`}>{l.nome}</Link>}, o que mais se pisa é <b>{ROCHAS[maior.r].nome.toLowerCase()}</b>{maior.ma > 0.02 ? <>, com pelo menos {anosTexto(maior.ma)}</> : <>, do tempo em que vivemos</>}.</p>
          <p className="gg-lugar">{lugar === 1 ? "É o concelho do continente com o chão mais antigo." : lugar === lista.length ? "É o concelho do continente com o chão mais recente." : <>É o <b>{lugar}.º</b> chão mais antigo entre os {lista.length} concelhos do continente.</>}</p>
          <div className="gg-regua" aria-hidden="true"><i style={{ left: `${((lugar - 1) / (lista.length - 1)) * 100}%` }} /><span>Mais antigo</span><span>Mais recente</span></div>
        </div>
        <div className="gg-carote">
          <svg viewBox={`0 0 ${X * 2 + W} ${ALTO + 70}`} aria-hidden="true" key={con}>
            <Texturas id="ggc" />
            <defs><linearGradient id="gg-brilho" x1="0" x2="1"><stop offset="0" stopColor="#0b1626" stopOpacity="0.42" /><stop offset="0.24" stopColor="#fff" stopOpacity="0.3" /><stop offset="0.42" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#0b1626" stopOpacity="0.5" /></linearGradient></defs>
            <g className="gg-cilindro">
              {camadas.map((c, i) => { const a = topos[i] + 26, h = alturas[i], onda = i ? `q${W * 0.25} ${i % 2 ? 26 : 18} ${W * 0.5} 22t${W * 0.5} -22` : `a${W / 2} 22 0 0 0 ${W} 0`; return <path key={i} d={`M${X} ${a}${onda}V${ALTO + 26 + 0}a${W / 2} 22 0 0 1 ${-W} 0Z`} fill={`url(#ggc-${ROCHAS[c.r].k})`} style={{ "--i": i } as React.CSSProperties} data-h={h} />; })}
              <path d={`M${X} 26a${W / 2} 22 0 0 0 ${W} 0V${ALTO + 26}a${W / 2} 22 0 0 1 ${-W} 0Z`} fill="url(#gg-brilho)" />
              <ellipse cx={X + W / 2} cy="26" rx={W / 2} ry="22" fill={`url(#ggc-${ROCHAS[camadas[0].r].k})`} /><ellipse cx={X + W / 2} cy="26" rx={W / 2} ry="22" fill="#fff" opacity="0.22" />
            </g>
          </svg>
          <ol key={`o${con}`}>{camadas.map((c, i) => <li key={i} style={{ height: `${(alturas[i] / ALTO) * 100}%`, "--i": i } as React.CSSProperties} data-pequena={alturas[i] < 44 ? "" : undefined}><i style={{ background: IDADES[c.s] }} /><p><b>{ROCHAS[c.r].nome}</b><span>{idadeTexto({ ...c, n: c.n }, d.sistemas)}, {num((c.p / soma) * 100)} %</span></p></li>)}</ol>
        </div>
      </div>
    </section>
  );
}
