"use client";

/**
 * Os mapas da página «Segurança Social em cada concelho»: um indicador de cada vez (as taxas e os
 * valores médios, que se comparam entre concelhos), com o mapa e o período à escolha. Os valores
 * de todos os anos só se carregam quando se escolhe o indicador.
 */
import { useEffect, useState } from "react";

import { PorTerritorio } from "@/components/PorTerritorio";
import type { MapaDados } from "@/lib/dados";

export function MapasSeguranca({ opcoes }: { opcoes: { id: string; curto: string; nome: string }[] }) {
  const [id, setId] = useState(opcoes[0]?.id ?? "");
  const [dados, setDados] = useState<Record<string, MapaDados | "erro">>({});
  useEffect(() => {
    if (!id || dados[id]) return;
    fetch(`/dados/mapa/${id}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((m: MapaDados) => setDados((d) => ({ ...d, [id]: m })))
      .catch(() => setDados((d) => ({ ...d, [id]: "erro" })));
  }, [id, dados]);
  const escolhido = opcoes.find((o) => o.id === id);
  const m = dados[id];
  return (
    <div className="ss-mapas">
      <div className="ss-chips" role="group" aria-label="Que indicador mostrar no mapa">
        {opcoes.map((o) => (
          <button key={o.id} type="button" className="chip" aria-pressed={o.id === id} onClick={() => setId(o.id)}>{o.curto}</button>
        ))}
      </div>
      {m === "erro" && <p className="ss-aviso">Não foi possível carregar o mapa. Tente novamente dentro de alguns minutos.</p>}
      {!m && <p className="ss-aviso">A carregar o mapa…</p>}
      {m && m !== "erro" && escolhido && <PorTerritorio key={id} dados={m} nome={escolhido.nome} />}
    </div>
  );
}
