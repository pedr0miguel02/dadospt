"use client";

/** O índice ultravioleta máximo previsto pelo IPMA para cada local, numa barra por local, para cada dia. */
import { useDesdeHoje } from "@/lib/useDesdeHoje";
import { useState } from "react";

import { Seletor } from "@/components/Seletor";
import { classeUv, CLASSES_UV } from "@/lib/meteoClasses";

import { rotuloDia } from "./Previsao";

/** A escala das barras vai de 0 a 13; as cores das classes ficam no seu troço, como na legenda. */
const ESCALA = 13;
const ESCALA_CSS = (() => {
  const troços: [number, number][] = [[0, 3], [3, 6], [6, 8], [8, 11], [11, ESCALA]];
  return `linear-gradient(to right, ${troços.map(([de, ate], i) => `${CLASSES_UV[i].cor} ${(de / ESCALA) * 100}% ${(ate / ESCALA) * 100}%`).join(", ")})`;
})();
const uv = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 });

export function IndiceUv({ dias, locais }: { dias: Record<string, Record<string, number>>; locais: Record<string, { nome: string; regiao: string }> }) {
  const lidas = Object.keys(dias).sort();
  const datas = lidas.slice(useDesdeHoje(lidas));
  const [escolhido, setK] = useState(0);
  const k = Math.min(escolhido, datas.length - 1);
  const doDia = Object.entries(dias[datas[k]] ?? {}).filter(([id]) => locais[id]?.nome);
  const grupos = [
    { titulo: "Continente", itens: doDia.filter(([id]) => !["20", "30"].includes(locais[id].regiao)) },
    { titulo: "Madeira", itens: doDia.filter(([id]) => locais[id].regiao === "30") },
    { titulo: "Açores", itens: doDia.filter(([id]) => locais[id].regiao === "20") },
  ].filter((g) => g.itens.length);
  return (
    <div className="uvm" style={{ "--escala-uv": ESCALA_CSS } as React.CSSProperties}>
      <div className="uvm-topo">
        <Seletor legenda="Dia" opcoes={datas.map((d, i) => ({ valor: String(i), rotulo: rotuloDia(d, i) }))} valor={String(k)} onMudar={(v) => setK(Number(v))} />
        <ul className="uvm-escala" aria-label="Classes do índice ultravioleta">
          {CLASSES_UV.map((c) => <li key={c.id}><i style={{ background: c.cor }} />{c.rotulo}</li>)}
        </ul>
      </div>
      {grupos.map((g) => (
        <div key={g.titulo}>
          <p className="uvm-grupo">{g.titulo}</p>
          <ul className="uvm-lista">
            {g.itens.sort(([a], [b]) => locais[a].nome.localeCompare(locais[b].nome, "pt")).map(([id, v]) => {
              const c = classeUv(v);
              const largura = Math.max(Math.min(v / ESCALA, 1) * 100, 1.5);
              return (
                <li key={id} title={`${locais[id].nome}: índice ${uv(v)}, ${c.rotulo.toLowerCase()}`}>
                  <span className="uvm-nome">{locais[id].nome}</span>
                  <span className="uvm-pista" aria-hidden="true">
                    <i style={{ width: `${largura}%`, backgroundSize: `${(100 / largura) * 100}% 100%` }} />
                  </span>
                  <b className="uvm-valor">{uv(v)}</b>
                  <span className="sr-only">{c.rotulo.replace(/ \(.*\)$/, "").toLowerCase()}</span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
