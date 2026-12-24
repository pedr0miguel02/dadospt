"use client";

/** O alojamento local por concelho, num mapa: o número de estabelecimentos ou a capacidade. */
import { useEffect, useState } from "react";

import { Seletor } from "@/components/Seletor";
import { MapaTerritorio } from "@/components/MapaTerritorio";
import { geometria as carregar, type Geometria } from "@/lib/mapaTerritorio";

export function MapaAlojamento({ estabelecimentos, utentes, data, url }: { estabelecimentos: Record<string, number>; utentes: Record<string, number>; data: string; url: string }) {
  const [medida, setMedida] = useState<"n" | "utentes">("n");
  const [geo, setGeo] = useState<Geometria | null>(null);
  useEffect(() => {
    let vivo = true;
    carregar("concelho", null, false).then((g) => { if (vivo) setGeo(g); });
    return () => { vivo = false; };
  }, []);
  const valores = medida === "n" ? estabelecimentos : utentes;
  const soma = Object.values(valores).reduce((s, v) => s + v, 0);
  return (
    <>
      <div className="al-mapa-escolha">
        <Seletor
          legenda="Mostrar"
          opcoes={[{ valor: "n", rotulo: "Estabelecimentos" }, { valor: "utentes", rotulo: "Capacidade" }]}
          valor={medida}
          onMudar={(v) => setMedida(v as "n" | "utentes")}
        />
      </div>
      <MapaTerritorio
        key={medida}
        nome={medida === "n" ? "Estabelecimentos de alojamento local" : "Capacidade do alojamento local"}
        nivel="concelho"
        geometria={geo}
        dados={{ periodos: [data], frequencia: "diaria", unidade: medida === "n" ? "estabelecimentos" : "hóspedes", casas: 0, continente: true, valores: { [data]: valores }, total: { [data]: soma }, fonte: "Turismo de Portugal, RNAL", url }}
        textos={{
          porNivel: "por concelho",
          ficheiro: "concelhos",
          todos: "todos os concelhos do continente",
          descricao: "Os 278 concelhos do continente.",
          rotuloTotal: () => "Total do continente",
          fonteImagem: "Fonte: Turismo de Portugal, Registo Nacional de Alojamento Local (CC BY 4.0).",
        }}
      />
    </>
  );
}
