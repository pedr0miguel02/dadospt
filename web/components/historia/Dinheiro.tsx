"use client";

/** O dinheiro de cada época: fotografias de moedas e notas verdadeiras num mostruário. A escolhida roda e mostra a outra face. */
import { useEffect, useRef, useState } from "react";

import { Info } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { DINHEIRO } from "@/lib/historiaMoedas";

const img = (id: string, v = "") => `/historia/dinheiro/${id}${v}.webp`;
export function Dinheiro() {
  const [k, setK] = useState(11), [volta, setVolta] = useState(0), [anda, setAnda] = useState(false), fila = useRef<HTMLOListElement>(null), d = DINHEIRO[k], duas = !d.nota && !d.so, verso = duas && volta % 2 === 1;
  // Cada moeda nova entra a rodar meia volta, para se ver que é um objeto e não uma fotografia
  const escolher = (n: number) => { setK(n); setVolta(0); };
  useEffect(() => { if (!anda) return; const h = setTimeout(() => { if (duas && volta % 2 === 0) setVolta(volta + 1); else if (k < DINHEIRO.length - 1) escolher(k + 1); else setAnda(false); }, duas ? 1900 : 2900); return () => clearTimeout(h); }, [anda, k, volta, duas]);
  // A fila acompanha a escolhida sem mexer na página
  useEffect(() => { const f = fila.current, b = f?.children[k] as HTMLElement | undefined; if (f && b) f.scrollTo({ left: b.offsetLeft - f.clientWidth / 2 + b.offsetWidth / 2, behavior: "smooth" }); }, [k]);
  /* eslint-disable @next/next/no-img-element */
  return (
    <section className="hcd" data-fundo="verde" aria-labelledby="hcd-titulo">
      <TituloSeccao id="hcd-titulo" fonte="Museu Casa da Moeda e Banco de Portugal">Oitocentos anos de dinheiro<Info sobre="estas moedas e notas">São fotografias de exemplares verdadeiros guardados em museus e coleções, em domínio público ou com licença livre, e não estão à mesma escala. As datas são as do exemplar da fotografia ou as do reinado, quando a moeda não tem o ano gravado.</Info></TituloSeccao>
      <div className="hcd-corpo">
        <div className="hcd-palco">
          {d.nota ? <img key={d.id} className="hcd-nota" src={img(d.id)} alt={`${d.n}, ${d.ano}`} width={760} height={460} />
            : <button type="button" key={d.id} className="hcd-moeda" disabled={!duas} onClick={() => { setAnda(false); setVolta(volta + 1); }} aria-label={duas ? "Virar a moeda" : `${d.n}, ${d.ano}`}><span style={{ transform: `rotateY(${volta * 180}deg)` }}><img src={img(d.id)} alt={`${d.n}, ${d.ano}`} width={460} height={460} data-sem-imagem={verso || undefined} />{duas && <img src={img(d.id, "-v")} alt={`O verso: ${d.n}`} width={460} height={460} data-sem-imagem={!verso || undefined} />}</span></button>}
          <div className="hcd-comandos" data-sem-imagem>{duas && <button type="button" onClick={() => { setAnda(false); setVolta(volta + 1); }}>{verso ? "Ver a frente" : "Virar"}</button>}<button type="button" onClick={() => { if (anda) setAnda(false); else { if (k >= DINHEIRO.length - 1) escolher(0); setAnda(true); } }}>{anda ? "Parar" : "Ver todas"}</button></div>
        </div>
        <div className="hcd-texto" key={d.id} aria-live="polite"><p className="hcd-ano">{d.ano}</p><h3>{d.n}</h3><p className="hcd-metal">{d.m}</p><p>{d.x}</p><p className="hcd-credito">Imagem: <a href={d.url ?? `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(d.f)}`}>{d.aut}, {d.lic}</a></p></div>
      </div>
      <ol className="hcd-fila" ref={fila} data-sem-imagem>{DINHEIRO.map((x, i) => <li key={x.id} data-nota={x.nota || undefined}><button type="button" aria-pressed={i === k} onClick={() => { setAnda(false); escolher(i); }} aria-label={`${x.n}, ${x.ano}`} data-dica={`${x.n}\n${x.ano}`}><img src={img(x.id, "-p")} alt="" loading="lazy" width={x.nota ? 100 : 66} height={66} /><span>{x.ano.match(/\d{4}/)![0]}</span></button></li>)}</ol>
    </section>
  );
  /* eslint-enable @next/next/no-img-element */
}
