"use client";

/** A chuva dos últimos dias em cada concelho: uma linha por concelho e um quadrado por dia, mais escuro quando choveu mais. */
import { useState } from "react";

import { MapaCalor } from "@/components/graficos/MapaCalor";
import { dataLonga } from "@/lib/periodos";

import "./territorio.css";

const mm = (v: number) => `${v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 })} mm`;

export function ChuvaGrupo({ datas, linhas }: { datas: string[]; linhas: { chave: string; nome: string; valores: (number | null)[] }[] }) {
  const [k, setK] = useState(datas.length - 1);
  const total = (l: { valores: (number | null)[] }) => l.valores.reduce<number>((t, v) => t + (v ?? 0), 0);
  return (
    <MapaCalor
      classe="mc-chuva"
      colunas={datas}
      linhas={linhas}
      limites={[0.1, 2, 10, 25, 50]}
      textoClasses={["Sem chuva", "Mais de 50 mm num dia"]}
      ler={(l, i) => `${l.valores[i] === null ? "sem valor" : mm(l.valores[i]!)} a ${dataLonga(datas[i])}; ${mm(total(l))} nos ${datas.length} dias`}
      atual={k}
      aoMudar={setK}
      rotulo="Precipitação por concelho e por dia"
      fim={(l) => mm(total(l))}
      tituloFim="Total"
      dica={<span>Passe o rato ou toque num quadrado para ver a chuva desse dia. À direita, o total dos {datas.length} dias.</span>}
      passo={7}
      curto={(d) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`}
    />
  );
}
