"use client";

/** Cada bacia, semana a semana: um quadrado por boletim, mais escuro quando as suas albufeiras tinham mais água. */
import { useState } from "react";

import { MapaCalor } from "@/components/graficos/MapaCalor";
import { numero } from "@/lib/formato";
import { dataLonga } from "@/lib/periodos";

export function BaciasSemanas({ datas, linhas }: { datas: string[]; linhas: { chave: string; nome: string; valores: (number | null)[]; medias: (number | null)[] }[] }) {
  const [k, setK] = useState(datas.length - 1);
  const medias = new Map(linhas.map((l) => [l.chave, l.medias]));
  return (
    <MapaCalor
      classe="mc-chuva mc-agua"
      colunas={datas}
      linhas={linhas}
      limites={[20, 40, 60, 75, 90]}
      textoClasses={["Menos de 20 %", "Mais de 90 %"]}
      ler={(l, i) => { const m = medias.get(l.chave)?.[i]; return `${l.valores[i] === null ? "sem dados" : `${numero(l.valores[i]!, 0)} %`} a ${dataLonga(datas[i])}${m === null || m === undefined ? "" : `; a média do mês é ${numero(m, 0)} %`}`; }}
      atual={k}
      aoMudar={setK}
      rotulo="Água armazenada em cada bacia, por boletim"
      fim={(l, i) => (l.valores[i] === null ? "s/ dados" : `${numero(l.valores[i]!, 0)} %`)}
      tituloFim=" "
      dica={<span>Passe o rato ou toque num quadrado para ver o valor da bacia nessa semana. À direita estão os valores da semana escolhida.</span>}
      passo={9}
      curto={(d) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`}
    />
  );
}
