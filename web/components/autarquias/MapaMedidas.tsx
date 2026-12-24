"use client";

/** Um mapa dos concelhos com várias medidas à escolha (ex.: IMI, IMT, IUC e derrama). */
import { useState } from "react";

import { ListaPendente } from "@/components/ListaPendente";
import type { Frequencia } from "@/lib/tipos";

import { MapaSerieConcelhos } from "./MapaSerieConcelhos";

export interface Medida {
  id: string;
  rotulo: string;
  nome: string;
  periodos: string[];
  frequencia: Frequencia;
  valores: Record<string, Record<string, number>>;
  unidade: string;
  descricao: string;
}

export function MapaMedidas({ medidas, fonte, url, rotulo = "Mostrar" }: { medidas: Medida[]; fonte: string; url: string; rotulo?: string }) {
  const [id, setId] = useState(medidas[0].id);
  const m = medidas.find((x) => x.id === id) ?? medidas[0];
  return (
    <>
      {medidas.length > 1 && (
        <div className="oe-filtros fu-mapa-escolha">
          <ListaPendente rotulo={rotulo} valor={m.id} onMudar={setId} opcoes={medidas.map((x) => ({ valor: x.id, rotulo: x.rotulo }))} />
        </div>
      )}
      <MapaSerieConcelhos
        key={m.id}
        nome={m.nome}
        periodos={m.periodos}
        frequencia={m.frequencia}
        valores={m.valores}
        unidade={m.unidade}
        escala="quintis"
        fonte={fonte}
        url={url}
        descricao={m.descricao}
      />
    </>
  );
}
