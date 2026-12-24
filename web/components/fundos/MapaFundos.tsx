"use client";

/**
 * Os fundos europeus por concelho, num mapa: o PRR ou o Portugal 2030, o aprovado ou o pago.
 * Os desenhos dos 308 concelhos só se carregam no navegador, depois de a página abrir.
 */
import { useEffect, useState } from "react";

import { ListaPendente } from "@/components/ListaPendente";
import { MapaTerritorio } from "@/components/MapaTerritorio";
import { geometria as carregar, type Geometria } from "@/lib/mapaTerritorio";
import { emPeriodo } from "@/lib/periodos";
import type { Frequencia } from "@/lib/tipos";

export interface MedidaFundos {
  id: string;
  rotulo: string;
  /** Nome do mapa (ex.: «Montante aprovado do PRR»). */
  nome: string;
  data: string;
  /** Por omissão, um dia. */
  frequencia?: Frequencia;
  valores: Record<string, number>;
  fonte: string;
  url: string;
}

export function MapaFundos({ medidas }: { medidas: MedidaFundos[] }) {
  const [id, setId] = useState(medidas[0].id);
  const [geo, setGeo] = useState<Geometria | null>(null);
  useEffect(() => {
    let vivo = true;
    carregar("concelho", null, false).then((g) => { if (vivo) setGeo(g); });
    return () => { vivo = false; };
  }, []);
  const m = medidas.find((x) => x.id === id) ?? medidas[0];
  const soma = Object.values(m.valores).reduce((s, v) => s + v, 0);
  return (
    <>
      {medidas.length > 1 && (
        <div className="oe-filtros fu-mapa-escolha">
          <ListaPendente rotulo="Mostrar" valor={m.id} onMudar={setId} opcoes={medidas.map((x) => ({ valor: x.id, rotulo: x.rotulo }))} />
        </div>
      )}
      <MapaTerritorio
        key={m.id}
        nome={m.nome}
        nivel="concelho"
        geometria={geo}
        dados={{ periodos: [m.data], frequencia: m.frequencia ?? "diaria", unidade: "euros", casas: 0, continente: false, valores: { [m.data]: m.valores }, total: { [m.data]: soma }, fonte: m.fonte, url: m.url }}
        textos={{
          porNivel: "por concelho",
          ficheiro: "concelhos",
          todos: "todos os concelhos",
          descricao: "Os 308 concelhos de Portugal.",
          rotuloTotal: (p) => `Soma dos concelhos ${emPeriodo(p, m.frequencia ?? "diaria")}`,
          fonteImagem: `Fonte: ${m.fonte}.`,
        }}
      />
    </>
  );
}
