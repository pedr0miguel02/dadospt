"use client";

/** O que vai dentro do saco: um saco transparente com cada fração às camadas, à medida do seu peso. */
import { useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { COMPOSICAO, num, pct } from "@/lib/lixo";

export function Saco() {
  const [q, setQ] = useState(1), [sel, setSel] = useState(0), l = COMPOSICAO.map((x) => ({ n: x[0], cor: x[1], v: x[2 + q] as number })), T = 78, H = 386;
  // De baixo para cima; o que pesa mais fica no fundo
  let y = T + H; const camadas = [...l].map((x, i) => ({ ...x, i })).sort((a, b) => b.v - a.v).map((x) => { const h = (x.v / 100) * H; y -= h; return { ...x, y, h }; }), s = l[sel], reciclavel = l.filter((x) => ["Plástico", "Papel e cartão", "Vidro", "Metais"].includes(x.n)).reduce((t, x) => t + x.v, 0);
  const onda = (yy: number, k: number) => { let d = ""; for (let i = 0; i <= 12; i++) d += `${i ? "L" : ""}${(20 + i * 28.4).toFixed(1)} ${(yy + Math.sin(i * 1.7 + k * 2.1) * 3).toFixed(1)}`; return d; };
  return (
    <section className="lix-saco" data-fundo="ceu" aria-labelledby="lix-dentro">
      <TituloSeccao id="lix-dentro" fonte="Agência Portuguesa do Ambiente">Composição dos resíduos urbanos<Info sobre="a composição"><Ler>Cada camada é um material e a altura é a sua percentagem do peso total. Escolha uma camada para ver o valor. O botão permite incluir a recolha seletiva.</Ler>Percentagens do peso, medidas em amostras dos resíduos dos sistemas de tratamento do Continente em 2024, segundo a Agência Portuguesa do Ambiente. «Saco comum» é apenas a recolha indiferenciada; «Tudo» inclui também a recolha seletiva.</Info></TituloSeccao>
      <Seletor legenda="Ver" valor={String(q)} onMudar={(v) => setQ(Number(v))} opcoes={[{ valor: "1", rotulo: "Lixo indiferenciado" }, { valor: "0", rotulo: "Total" }]} />
      <div className="lix-saco-corpo">
        <svg viewBox="0 0 380 500" role="img" aria-label={l.map((x) => `${x.n}: ${pct(x.v, 1)}`).join("; ")}>
          <clipPath id="lix-dentro-saco"><path d="M176 74q-14-26-44-40 24-12 58-4 34-8 58 4-30 14-44 40 62 14 112 84 42 60 34 176-8 104-60 128-44 14-100 14t-100-14q-52-24-60-128-8-116 34-176 50-70 112-84z" /></clipPath>
          <g clipPath="url(#lix-dentro-saco)"><rect width={380} height={500} fill="#fff" />
            {[...camadas].reverse().map((x, k) => <path key={x.n} className="lix-camada" data-sel={x.i === sel || undefined} fill={x.cor} d={`M${onda(x.y, k)}L380 500L0 500Z`} onPointerEnter={() => setSel(x.i)} onClick={() => setSel(x.i)} data-dica={`${x.n}: ${pct(x.v, 1)}`} />)}</g>
          <path d="M176 74q-14-26-44-40 24-12 58-4 34-8 58 4-30 14-44 40 62 14 112 84 42 60 34 176-8 104-60 128-44 14-100 14t-100-14q-52-24-60-128-8-116 34-176 50-70 112-84z" fill="none" stroke="#0b2257" strokeWidth={6} strokeLinejoin="round" /><path d="M170 74h40" stroke="#f2593d" strokeWidth={12} strokeLinecap="round" /><path d="M78 190q18-44 46-60M58 260q0-18 4-32" fill="none" stroke="#fff" strokeWidth={8} strokeLinecap="round" opacity={0.75} />
        </svg>
        <div>
          <p className="lix-grande" aria-live="polite"><b>{pct(s.v, 1)}</b><span>{s.n}</span></p>
          <ol className="lix-fracoes">{[...l].map((x, i) => ({ ...x, i })).sort((a, b) => b.v - a.v).map((x) => <li key={x.n}><button type="button" aria-pressed={x.i === sel} onClick={() => setSel(x.i)} onPointerEnter={(e) => { if (e.pointerType === "mouse") setSel(x.i); }}><i style={{ background: x.cor }} />{x.n}<b>{num(x.v, 1)}</b></button></li>)}</ol>
          <p className="lix-nota">{q === 1 ? <>Os restos de comida e de jardim são quase metade do lixo indiferenciado. O papel, o plástico, o vidro e os metais somam mais <b>{pct(reciclavel)}</b>, embora tenham contentores próprios.</> : <>O papel, o plástico, o vidro e os metais são <b>{pct(reciclavel)}</b> do total de resíduos urbanos.</>}</p>
        </div>
      </div>
    </section>
  );
}
