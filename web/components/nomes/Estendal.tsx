"use client";

/** Os dez nomes mais dados em cada ano, em babygros a secar no estendal: quanto maior a peça, mais bebés com esse nome. */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { Bebe } from "@/components/nomes/Bebe";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { chave, type Contagem, type DadosNomes, escolher, num, type Sexo } from "@/lib/nomes";
import { useLargura } from "@/lib/useLargura";

const f1 = (v: number) => v.toFixed(1);
const CORES = [["#f2593d", "#ffb3a1"], ["#ffc72e", "#fff0bf"], ["#1764f2", "#a9c5ff"], ["#ffffff", "#8db6fa"], ["#0e9384", "#9fe0d5"], ["#ff9d80", "#ffe0d6"], ["#0b2257", "#7f9ee6"]];
type Roupa = { cor: string[]; padrao: number; t: number };
const PECA = "M37 8c4 8 22 8 26 0l15 6 17 24-11 9-9-9 1 34 8 34a5 5 0 0 1-5 7H66a5 5 0 0 1-5-4L50 84l-11 25a5 5 0 0 1-5 4H21a5 5 0 0 1-5-7l8-34 1-34-9 9-11-9 17-24z";
function Peca({ id, cor: [a, b], padrao }: Roupa & { id: string }) {
  return (
    <svg viewBox="0 0 100 118" aria-hidden="true">
      <defs><clipPath id={id}><path d={PECA} /></clipPath></defs>
      <path d={PECA} fill={a} stroke={a} strokeWidth="7" strokeLinejoin="round" />
      <g clipPath={`url(#${id})`} fill={b}>
        {padrao === 0 && [30, 44, 58, 72, 86, 100].map((y) => <rect key={y} y={y} width="100" height="5.5" />)}
        {padrao === 1 && Array.from({ length: 33 }, (_, i) => <circle key={i} cx={(i % 6) * 18 + (Math.floor(i / 6) % 2 ? 14 : 5)} cy={Math.floor(i / 6) * 16 + 28} r="3" />)}
      </g>
      {padrao === 2 && <path d="M50 58c-14-9-13-21-5.5-21 3.5 0 5.5 3 5.500 5 0-2 2-5 5.5-5 7.5 0 8.5 12-5.5 21z" fill={b} />}
      <path d="M36 8c4 9 24 9 28 0" fill="none" stroke={b} strokeWidth="4.5" strokeLinecap="round" />
      {padrao === 0 && <g fill={a} stroke={b} strokeWidth="2">{[34, 47, 60].map((y) => <circle key={y} cx="50" cy={y} r="3" />)}</g>}
    </svg>
  );
}

export function Estendal({ topo, recente }: Pick<DadosNomes, "topo" | "recente">) {
  const anos = useMemo(() => [...Object.keys(topo.f), ...Object.keys(recente)], [topo, recente]), [k, setK] = useState(anos.length - 1), [s, setS] = useState<Sexo>("f"), [ref, L] = useLargura<HTMLDivElement>(1160), curto = L < 700;
  const lista = (a: string): Contagem[] => (recente[a]?.[s] ?? topo[s][a]).slice(0, 10), ano = anos[k], dez = lista(ano), r = recente[ano], antes = k ? new Set(lista(anos[k - 1]).map((x) => x[0])) : null, agora = new Set(dez.map((x) => x[0]));
  const entrou = antes ? [...agora].filter((n) => !antes.has(n)) : [], saiu = antes ? [...antes].filter((n) => !agora.has(n)) : [];
  // Cada nome tem sempre a mesma roupa, em qualquer ano; a ordem é a dos anos mais recentes, para as peças vizinhas serem diferentes
  const roupas = useMemo(() => new Map([...new Set([...anos].reverse().flatMap((a) => lista(a).map((x) => x[0])))].map((n, i): [string, Roupa] => [n, { cor: CORES[i % CORES.length], padrao: (i * 2 + Math.floor(i / 7)) % 3, t: 2.6 + ((i * 5) % 9) * 0.17 }])), [anos, s]); // eslint-disable-line react-hooks/exhaustive-deps
  const { pecas, cordas, alto } = useMemo(() => {
    const filas = curto ? (s === "f" ? [2, 4, 4] : [3, 3, 4]) : s === "f" ? [4, 6] : [5, 5], corta = <T,>(l: T[]) => { let i = 0; return filas.map((n) => l.slice(i, (i += n))); }, vao = curto ? 10 : 30;
    // A mesma escala em todos os anos, a maior com que nenhuma corda transborda
    const cabe = Math.min(curto ? 2.9 : s === "f" ? 4 : 4.4, ...anos.flatMap((a) => corta(lista(a)).map((f) => (L - vao * (f.length + 1)) / f.reduce((t, x) => t + Math.max(Math.sqrt(x[1]), 0), 0))));
    let y = 14; const pecas: { n: string; v: number; x: number; y: number; w: number; i: number }[] = [], cordas: string[] = []; let i = 0;
    for (const f of corta(dez)) {
      const w = f.map((x) => cabe * Math.sqrt(x[1])), folga = (L - w.reduce((a, b) => a + b, 0)) / (f.length + 1), cai = curto ? 9 : 22, desce = (x: number) => y + 4 * cai * (x / L) * (1 - x / L); let x = folga;
      cordas.push(`M-60 ${f1(y - 8)}Q${f1(L / 2)} ${f1(y + cai * 2)} ${L + 60} ${f1(y - 8)}`);
      f.forEach(([n, v], j) => { pecas.push({ n, v, x, y: desce(x + w[j] / 2) - w[j] * 0.12, w: w[j], i: i++ }); x += w[j] + folga; });
      y += Math.max(...lista(ano).slice(i - f.length, i).map((x) => cabe * Math.sqrt(x[1]))) * 1.08 + cai + (curto ? 56 : 66);
    }
    return { pecas, cordas, alto: y };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [L, curto, s, k]);
  return (
    <section className="nom-estendal" data-fundo="ceu" aria-labelledby="nom-dez">
      <TituloSeccao id="nom-dez" fonte="Instituto dos Registos e do Notariado">Os dez de {ano}<Info sobre="os dez primeiros"><Ler>Cada peça de roupa é um nome e o tamanho segue o número de bebés com esse nome. Estão por ordem, do mais dado para o menos. Mova a barra para ver outros anos.</Ler>Os nomes próprios mais dados a bebés registados em Portugal, segundo o Instituto dos Registos e do Notariado (IRN). Até 2023 são os anos completos. Os números de 2024, 2025 e 2026 são os que o IRN divulgou à comunicação social no fim de cada ano: contam até outubro em 2024 e até novembro em 2025 e 2026, e só trazem dez nomes de rapariga e dez de rapaz. São por isso provisórios e um pouco mais baixos do que os do ano inteiro.</Info></TituloSeccao>
      <div className="nom-linha"><Seletor legenda="Nomes de" valor={s} onMudar={(v) => setS(v as Sexo)} opcoes={[{ valor: "f", rotulo: "Rapariga" }, { valor: "m", rotulo: "Rapaz" }]} />
        <p aria-live="polite">{r ? <>De janeiro a {r.ate} foram registados cerca de <b>{r.mil} mil bebés</b>.</> : <>Ano completo.</>}</p></div>
      <Correr anos={anos} k={k} setK={setK} ms={1900} />
      <div ref={ref} className="nom-cordas" style={{ height: alto }}>
        <svg width={L} height={alto} aria-hidden="true">{cordas.map((d, i) => <path key={i} d={d} />)}</svg>
        {pecas.map((p) => (
          <button key={`${s}${p.n}`} type="button" onClick={() => escolher(p.n)} style={{ width: p.w, transform: `translate(${f1(p.x)}px, ${f1(p.y)}px)` }} data-dica={`${p.i + 1}.º ${p.n}: ${num(p.v)} bebés${r ? `\nde janeiro a ${r.ate} de ${ano}` : ` em ${ano}`}`}>
            <span className="nom-peca" style={{ animationDuration: `${roupas.get(p.n)!.t}s` }}><i /><i /><Peca {...roupas.get(p.n)!} id={`nom-p-${s}${chave(p.n)}`} /></span>
            <strong>{p.n}</strong><small>{num(p.v)}</small>
          </button>))}
      </div>
      <div className="nom-relva" aria-hidden="true"><Bebe /></div>
      <p className="nom-troca">{antes && entrou.length ? <><span>Entraram para os dez primeiros: <b>{entrou.join(", ")}</b></span><span>Saíram: <b>{saiu.join(", ")}</b></span></> : <span>Os dez nomes são os mesmos do ano anterior.</span>}</p>
    </section>
  );
}
