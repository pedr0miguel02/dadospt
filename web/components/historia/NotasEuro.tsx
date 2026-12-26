"use client";

/** As notas de euro: um rio da nascente ao mar, com um valor em cada curva. Escolhe-se um e veem-se as três gerações dessa nota, a próxima incluída. */
import { useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { EUROS } from "@/lib/historiaNotas";

const img = (v: number, s: string, l = "") => `/historia/notas/e${v}${s}${l}.webp`;
/** A cor dominante de cada nota, para o valor escolhido e para a ave que voa pelo rio. */
const COR: Record<number, string> = { 5: "#54758c", 10: "#cf2f4a", 20: "#1674bd", 50: "#cf6a12", 100: "#3f8a22", 200: "#9a7d00", 500: "#80419a" };
/** O tamanho em píxeis dos ficheiros do BCE: não se mostram maiores do que isso, para respeitar os 72 pontos por polegada. */
const PX: Record<number, [number, number]> = { 5: [340, 176], 10: [360, 190], 20: [377, 204], 50: [397, 218], 100: [417, 232], 200: [434, 232], 500: [454, 232] };

/** O curso do rio, aos bocados, cada vez mais largo: a nascente, a queda de água, o vale, as curvas e a foz. */
const RIO: [number, string][] = [[0.42, "M108 141C130 150 160 141 190 133"], [0.56, "M190 133C222 125 252 121 280 123"], [0.72, "M282 124V197"], [0.86, "M283 198C300 236 380 212 432 222"], [1, "M432 222C520 240 500 186 594 192"], [1.16, "M594 192C640 195 652 218 676 234"], [1.34, "M676 234C692 245 712 253 742 250"], [1.52, "M742 250C772 247 794 244 820 243"], [1.72, "M820 243C846 241 866 240 890 240"], [1.95, "M890 240H970"]];

function Nota({ v, s, virada, onVirar, nome }: { v: number; s: "a" | "b" | "c"; virada: boolean; onVirar: () => void; nome: string }) {
  const [l, a] = s === "c" ? [1200, 650] : PX[v];
  /* eslint-disable @next/next/no-img-element */
  return <button type="button" className="hn-nota" data-s={s} style={{ "--l": `${l}px` } as React.CSSProperties} onClick={onVirar} aria-label={`Virar: ${nome}`}><span data-verso={virada || undefined}><img src={img(v, s)} alt={`${nome}, frente`} width={l} height={a} loading="lazy" data-sem-imagem={virada || undefined} /><img src={img(v, s, "-v")} alt={`${nome}, verso`} width={l} height={a} loading="lazy" data-sem-imagem={!virada || undefined} /></span></button>;
  /* eslint-enable @next/next/no-img-element */
}
export function NotasEuro() {
  const [i, setI] = useState(3), [de, setDe] = useState(0), [viradas, setViradas] = useState([false, false, false]), n = EUROS[i], todas = viradas.every(Boolean), virar = (j: number) => setViradas(viradas.map((x, z) => (z === j ? !x : x)));
  return (
    <section className="hn-euro" data-fundo="ceu" aria-labelledby="hn-euro-titulo" style={{ "--cor": COR[n.v] } as React.CSSProperties}>
      <TituloSeccao id="hn-euro-titulo" fonte="Banco Central Europeu">Notas de euro: séries atuais e futura<Info sobre="as notas de euro"><Ler>As notas da futura série seguem o percurso de um rio, da nascente ao mar. Toque numa para ver o desenho proposto e as duas séries em circulação.</Ler>As imagens são do Banco Central Europeu. As das duas séries em circulação têm a palavra «specimen», como exige o BCE para a sua reprodução. A frente mostra janelas e pórticos e o verso mostra pontes, com um estilo da arquitetura europeia por valor. Nenhum desses edifícios é real. A série Europa deve o nome ao retrato da princesa da mitologia grega na marca de água e no holograma. O desenho da próxima série, «Rios e aves», é do Atelier Goppel‑Toperngpong e foi escolhido entre dez propostas, depois de um inquérito com quase dez milhões de respostas. O desenho ainda pode ser alterado antes da impressão. Todas as notas de euro mantêm o valor.</Info></TituloSeccao>
      <p className="hn-frase">As notas com aves foram escolhidas a <b>14 de dezembro de 2026</b> e só entram em circulação no início da década de 2030. Representam o percurso de um rio, da nascente ao mar.</p>
      <div className="hn-rio">
        <svg viewBox="0 0 1200 300" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 150 90 62 150 118 236 40 330 138 420 92 520 168 640 132 760 178 900 150 1200 176V300H0Z" fill="#a9c4ee" />
          <path d="M0 112 62 34 104 82 128 62 210 118 288 122V300H0Z" fill="#5877ad" /><path d="M62 34 40 62 54 58 64 70 78 58 88 64Z" fill="#fff" /><path d="M128 62 112 78 126 76 136 86 152 79Z" fill="#fff" />
          <path d="M288 122C300 190 330 200 380 196 470 188 520 160 640 170S860 214 960 206L1200 214V300H0V190C120 170 200 210 288 122Z" fill="#7cc29d" />
          <path d="M0 214C140 206 250 246 380 238 520 228 600 262 740 268 840 272 900 246 960 232L1200 300H0Z" fill="#3f9a78" />
          <path d="M330 196C350 178 420 176 452 190L470 226C430 214 380 214 338 222Z" fill="#e2bd7d" />
          <path d="M742 232C800 214 890 206 980 208L1010 262C920 276 820 274 760 262Z" fill="#ead3a0" />
          <path d="M962 206C1040 198 1120 202 1200 200V300H900C940 280 930 236 962 206Z" fill="#2c79ea" />
          <g className="hn-agua" fill="none" stroke="#2c79ea" strokeLinecap="round">{RIO.map(([w, d]) => <path key={d} d={d} style={{ "--w": w } as React.CSSProperties} vectorEffect="non-scaling-stroke" />)}</g>
          {[0, 1].map((j) => <path key={j} className="hn-corrente" data-j={j} d={RIO.map(([, d]) => d).join("")} fill="none" stroke="#a5cbff" strokeLinecap="round" vectorEffect="non-scaling-stroke" />)}
          <path className="hn-ondas" d="M985 232q14-9 28 0t28 0M1090 250q14-9 28 0t28 0M1040 276q14-9 28 0t28 0M1130 222q14-9 28 0t28 0" fill="none" stroke="#bcd8ff" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="hn-ave" aria-hidden="true" style={n.ave ? { left: `${n.px}%`, top: `${n.py}%` } : { left: `calc(${n.px}% - max(9%, 66px))`, top: "48%" }} data-volta={i < de || undefined}><svg key={i} viewBox="0 0 64 44"><path d="M4 25C14 19 24 19 34 22L49 17 60 21 49 25C44 34 30 38 18 32Z" fill="var(--cor)" /><path className="hn-asa" d="M20 24C18 12 24 4 36 1 38 12 36 19 33 25Z" fill="color-mix(in srgb, var(--cor) 72%, #0b1a42)" /><circle cx="50" cy="20.6" r="1.5" fill="#fff" /></svg></span>
        {EUROS.map((x, j) => <button key={x.v} type="button" className="hn-valor" data-nuvem={x.v === 500 || undefined} aria-pressed={j === i} style={{ left: `${x.px}%`, top: `${x.py}%`, "--cor": COR[x.v] } as React.CSSProperties} onClick={() => { if (j !== i) { setDe(i); setI(j); setViradas([false, false, false]); } }} data-dica={x.ave ? `${x.ave}\n${x.onde}` : "Só na primeira série"} aria-label={`Nota de ${x.v} euros`}>{x.v} €</button>)}
      </div>
      <div className="hn-geracoes" key={n.v} data-so={!n.ave || undefined}>
        {n.ave ? (
          <figure className="hn-proxima"><Nota v={n.v} s="c" virada={viradas[0]} onVirar={() => virar(0)} nome={`Proposta de desenho da nota de ${n.v} euros`} />
            <figcaption><div><p className="hn-onde">{n.onde}</p><h3>{n.ave}</h3></div><p>{viradas[0] ? `O verso mostra ${n.casa}.` : n.x} <span className="hn-aviso">Proposta de desenho. Ainda não circula.</span></p></figcaption></figure>
        ) : (
          <figure className="hn-proxima"><Nota v={500} s="a" virada={viradas[0]} onVirar={() => virar(0)} nome="Nota de 500 euros, primeira série" />
            <figcaption><div><p className="hn-onde">Sem sucessora</p><h3>Nota de 500 euros</h3></div><p>Deixou de ser emitida a 27 de abril de 2019 e não entrou na série Europa. Mantém o valor e pode ser trocada sem prazo em qualquer banco central da zona euro.</p></figcaption></figure>
        )}
        {n.ave && <div className="hn-atuais">
          <figure><Nota v={n.v} s="b" virada={viradas[1]} onVirar={() => virar(1)} nome={`Nota de ${n.v} euros, série Europa`} /><figcaption><b>Série Europa</b>Desde {n.b}, {n.mmb ?? n.mm} mm</figcaption></figure>
          <figure><Nota v={n.v} s="a" virada={viradas[2]} onVirar={() => virar(2)} nome={`Nota de ${n.v} euros, primeira série`} /><figcaption><b>Primeira série</b>Desde 2002, {n.mm} mm</figcaption></figure>
        </div>}
      </div>
      <div className="hn-pe"><p>{n.ave ? <>As duas séries em circulação mostram o estilo <b>{n.estilo}</b>, com pontes no verso.</> : <>O estilo é o da arquitetura moderna <b>{n.estilo}</b>, com uma ponte de tirantes no verso.</>}</p><button type="button" data-sem-imagem onClick={() => setViradas(viradas.map(() => !todas))}>{todas ? "Ver a frente" : n.ave ? "Virar as três" : "Virar"}</button></div>
    </section>
  );
}
