"use client";

/** O preço de cada espécie na primeira venda, em caixas de peixe arrumadas do mais barato para o mais caro. */
import { useState } from "react";

import { Info, Ler } from "@/components/Info";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type Especie, milhoes, precoKg, toneladas } from "@/lib/mar";
import { desenho } from "@/lib/peixes";

const CAIXAS: [number, number, string][] = [[0, 2, "Até 2 €"], [2, 4, "De 2 € a 4 €"], [4, 8, "De 4 € a 8 €"], [8, 15, "De 8 € a 15 €"], [15, 25, "De 15 € a 25 €"], [25, 999, "Mais de 25 €"]];

export function Banca({ anos, especies }: { anos: number[]; especies: Especie[] }) {
  const u = anos.length - 1, [sel, setSel] = useState<string | null>(null);
  const l = especies.filter((e) => e.t[u] >= 5 && e.e[u] > 0 && !e.n.startsWith("Diversos")).map((e) => ({ ...e, p: e.e[u] / e.t[u], p0: e.t[0] >= 5 ? e.e[0] / e.t[0] : null })).sort((a, b) => a.p - b.p);
  const s = l.find((e) => e.c === sel);
  return (
    <section className="oce-seccao" aria-labelledby="oce-banca">
      <TituloSeccao id="oce-banca">Quanto vale um quilo na lota<Info sobre="estes preços"><Ler>Cada caixa junta as espécies com um preço parecido, da mais barata à mais cara. Toque numa para ver quanto custava em 2002.</Ler>É o preço médio da primeira venda em {anos[u]}, na lota, antes do transporte, do comércio e do IVA. Obtém-se dividindo o valor de cada espécie pelo peso, segundo o INE. Só entram as espécies com cinco toneladas ou mais.</Info></TituloSeccao>
      <p className="oce-entrada" aria-live="polite">{s ? <><b>{s.n}</b>: {precoKg(s.p)} por quilo em {anos[u]}{s.p0 ? <>, contra {precoKg(s.p0)} em {anos[0]}</> : null}. Venderam-se {toneladas(s.t[u])}, por {milhoes(s.e[u])}.</> : `Preço médio por quilo em ${anos[u]}. Escolha uma espécie para ver quanto custava em ${anos[0]}.`}</p>
      <div className="oce-caixas">{CAIXAS.map(([a, b, nome], i) => { const d = l.filter((e) => e.p >= a && e.p < b); return (
        <div key={nome} className="oce-caixa" style={{ "--i": i } as React.CSSProperties}><h3>{nome}</h3><ul>{d.map((e) => <li key={e.c}><button type="button" aria-pressed={sel === e.c} onClick={() => setSel(sel === e.c ? null : e.c)}><svg viewBox="0 0 200 100" aria-hidden="true" dangerouslySetInnerHTML={{ __html: desenho(e.c) }} /><span>{e.n}</span><b>{precoKg(e.p)}</b></button></li>)}</ul></div>); })}</div>
    </section>
  );
}
