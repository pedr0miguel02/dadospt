"use client";

/** O lixo de cada pessoa nos países da União Europeia, partido pelo destino. */
import { useMemo, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { DESTINOS, num, pct } from "@/lib/lixo";

export function Europa({ paises }: { paises: { c: string; n: string; a: number; kg: number; d: number[] }[] }) {
  const [q, setQ] = useState(0), maior = Math.max(...paises.map((p) => p.d.reduce((s, x) => s + x, 0))), parte = (p: { d: number[] }, i: number) => p.d[i] / p.d.reduce((s, x) => s + x, 0);
  const ordem = useMemo(() => [...paises].sort((a, b) => (q === 0 ? parte(a, 0) - parte(b, 0) : q === 1 ? parte(b, 2) + parte(b, 3) - parte(a, 2) - parte(a, 3) : a.kg - b.kg)).map((p) => p.c), [paises, q]), pt = paises.find((p) => p.c === "PT")!, lugar = ordem.filter((c) => c !== "EU27_2020").indexOf("PT") + 1, u = Math.max(...paises.map((p) => p.a));
  return (
    <section className="lix-europa" aria-labelledby="lix-paises">
      <TituloSeccao id="lix-paises" fonte="Eurostat">Destino dos resíduos urbanos nos países da União Europeia<Info sobre="os países"><Ler>Cada barra é um país e o comprimento é a quantidade de resíduos por habitante, em quilos. As cores indicam o destino: aterro, incineração, reciclagem ou compostagem.</Ler>Quilos de resíduos urbanos tratados por habitante em cada país, segundo o Eurostat, em {u} ou no último ano com todos os valores. Os tipos de resíduos recolhidos variam entre países, pelo que os totais devem ser comparados com cautela.</Info></TituloSeccao>
      <div className="lix-escolha"><Seletor legenda="Ordenar por" valor={String(q)} onMudar={(v) => setQ(Number(v))} opcoes={[{ valor: "0", rotulo: "Menos aterro", curto: "Aterro" }, { valor: "1", rotulo: "Mais reciclagem", curto: "Reciclagem" }, { valor: "2", rotulo: "Menos resíduos", curto: "Total" }]} /></div>
      <p className="lix-entrada" aria-live="polite">Portugal deposita em aterro <b>{pct(parte(pt, 0) * 100)}</b> dos resíduos urbanos e recicla ou composta <b>{pct((parte(pt, 2) + parte(pt, 3)) * 100)}</b>. Nesta ordenação, é o {lugar}.º de {paises.length - 1} países.</p>
      <ul className="lix-chave">{DESTINOS.map((d) => <li key={d.n}><i style={{ background: d.cor }} />{d.curto}</li>)}</ul>
      <ol className="lix-barras" style={{ "--n": paises.length } as React.CSSProperties}>{paises.map((p) => (
        <li key={p.c} data-pt={p.c === "PT" || undefined} data-ue={p.c === "EU27_2020" || undefined} style={{ "--i": ordem.indexOf(p.c) } as React.CSSProperties} data-dica={`${p.n}, ${p.a}: ${num(p.kg)} kg por habitante\n${DESTINOS.map((d, i) => `${d.curto}: ${pct(parte(p, i) * 100)}`).join("\n")}`}>
          <span><BandeiraPais pais={p.c === "EU27_2020" ? "EU" : p.c} largura={20} />{p.n}</span><i>{p.d.map((x, j) => <em key={j} style={{ width: `${((x / maior) * 100).toFixed(2)}%`, background: DESTINOS[j].cor }} />)}</i><b>{num(p.kg)}</b></li>))}</ol>
      <p className="lix-nota">À direita, quilos de resíduos por habitante.</p>
    </section>
  );
}
