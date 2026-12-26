"use client";

/** Os nomes que só um bebé recebeu, em fitas que passam devagar; e os que o IRN não aceitava, com carimbo. */
import { useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { escolher, num, pct } from "@/lib/nomes";

export function Unicos({ ano, fitas, unicos, nomes }: { ano: number; fitas: { n: string; s: "f" | "m" }[][]; unicos: number; nomes: number }) {
  const [para, setPara] = useState(false);
  return (
    <section className="nom-unicos" data-fundo="marinho" aria-labelledby="nom-um">
      <TituloSeccao id="nom-um" fonte="Instituto dos Registos e do Notariado">Nomes dados a um único bebé<Info sobre="estes nomes"><Ler>Cada etiqueta é um nome dado a um único bebé nesse ano: a cor de vinho para raparigas e a azul para rapazes.</Ler>Nomes que em {ano} foram dados a uma única criança. Muitos são de outras línguas, porque os filhos de estrangeiros podem ter nomes estrangeiros; outros são variantes raras de nomes conhecidos.</Info></TituloSeccao>
      <p className="nom-grande"><b>{num(unicos)}</b><span>dos {num(nomes)} nomes dados em {ano} foram dados a uma única criança: {pct((unicos / nomes) * 100)}</span></p>
      <div className="nom-fitas" data-para={para || undefined} aria-hidden="true">{fitas.map((f, i) => <div key={i} data-volta={i % 2 || undefined} style={{ "--s": `${60 + (i % 3) * 14}s` } as React.CSSProperties}>{[0, 1].map((k) => <p key={k}>{f.map((x) => <button key={x.n} type="button" tabIndex={-1} data-s={x.s} onClick={() => escolher(x.n)}>{x.n}</button>)}</p>)}</div>)}</div>
      <button type="button" className="nom-parar" data-sem-imagem onClick={() => setPara(!para)}>{para ? "Continuar" : "Parar"}</button>
    </section>
  );
}
export function Recusados({ nomes, total, voltaram }: { nomes: { n: string; v: boolean }[]; total: number; voltaram: number }) {
  const [k, setK] = useState(0), cada = 12, vistos = Array.from({ length: cada }, (_, i) => nomes[(k * cada + i) % nomes.length]);
  return (
    <section className="nom-recusados" aria-labelledby="nom-nao">
      <TituloSeccao id="nom-nao" fonte="Instituto dos Registos e do Notariado">Nomes não admitidos<Info sobre="os nomes não admitidos">Até ao fim de 2016, o Instituto dos Registos e do Notariado publicava uma lista de nomes admitidos e não admitidos, elaborada a partir das dúvidas das conservatórias. Um nome próprio deve ser português ou adaptado à língua portuguesa, mas os filhos de estrangeiros ou de quem tem outra nacionalidade podem ter nomes estrangeiros. Por isso, alguns nomes não admitidos aparecem na lista dos nomes registados até junho de 2021.</Info></TituloSeccao>
      <div className="nom-linha"><p>A lista de 2016 tinha <b>{num(total)}</b> nomes não admitidos. Em 2021, <b>{num(voltaram)}</b> deles já constavam dos nomes registados em Portugal.</p><button type="button" className="nom-baralhar" data-sem-imagem onClick={() => setK(k + 1)}>Ver outros</button></div>
      <ul className="nom-cartoes">{vistos.map((x, i) => <li key={`${k}${x.n}`} style={{ animationDelay: `${i * 40}ms`, "--r": `${((i * 37) % 9) - 4}deg` } as React.CSSProperties}><strong>{x.n}</strong><span data-v={x.v || undefined}>{x.v ? "Já registado" : "Não admitido"}</span></li>)}</ul>
    </section>
  );
}
