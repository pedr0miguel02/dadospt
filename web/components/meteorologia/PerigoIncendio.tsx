"use client";

/**
 * Perigo de incêndio rural por concelho do continente, para cada dia que o IPMA publica (hoje e amanhã).
 */
import { useDesdeHoje } from "@/lib/useDesdeHoje";
import { useState } from "react";

import { Seletor } from "@/components/Seletor";
import { CLASSES_INCENDIO } from "@/lib/meteoClasses";

import { MapaCategorias } from "./MapaCategorias";

const DIA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const nomeDia = (d: string) => DIA.format(new Date(`${d}T12:00:00Z`)).replace(/^./, (l) => l.toUpperCase());

export function PerigoIncendio({ dias: lidos, nomes }: { dias: { data: string; valores: Record<string, number> }[]; nomes: Record<string, string> }) {
  const dias = lidos.slice(useDesdeHoje(lidos.map((x) => x.data)));
  const [escolhido, setK] = useState(0);
  const k = Math.min(escolhido, dias.length - 1);
  const dia = dias[k] ?? dias[0];
  const valores = Object.fromEntries(Object.entries(dia.valores).map(([c, v]) => [c, String(v)]));
  const contagem: Record<number, number> = {};
  for (const v of Object.values(dia.valores)) contagem[v] = (contagem[v] ?? 0) + 1;
  const total = Object.keys(dia.valores).length;
  const maximo = Math.max(...Object.values(dia.valores));
  const piores = Object.entries(dia.valores).filter(([, v]) => v === maximo).sort(([a], [b]) => (nomes[a] ?? a).localeCompare(nomes[b] ?? b, "pt"));
  return (
    <>
      {dias.length > 1 && <Seletor legenda="Dia" opcoes={dias.map((d, i) => ({ valor: String(i), rotulo: i === 0 ? "Hoje" : "Amanhã", ajuda: nomeDia(d.data) }))} valor={String(k)} onMudar={(v) => setK(Number(v))} />}
      <MapaCategorias
        nivel="concelho"
        continente
        categorias={CLASSES_INCENDIO.map((c) => ({ id: String(c.id), rotulo: c.rotulo, cor: c.cor }))}
        valores={valores}
        titulo={`Perigo de incêndio rural, ${nomeDia(dia.data)}`}
        vazio="Sem valor"
        rotuloLegenda="Perigo de incêndio"
        resumo={
          <div className="pi-resumo">
            <p className="pi-titulo">{nomeDia(dia.data)}: os {total} concelhos do continente</p>
            <div className="pi-barra" aria-hidden="true">
              {[...CLASSES_INCENDIO].reverse().map((c) => contagem[c.id] ? <span key={c.id} style={{ flexGrow: contagem[c.id], background: c.cor }} /> : null)}
            </div>
            {Object.values(contagem).filter(Boolean).length === 1 && (
              <p className="pi-piores">Todos os concelhos estão na mesma classe: perigo {CLASSES_INCENDIO.find((c) => contagem[c.id])?.rotulo.toLowerCase()}.</p>
            )}
            {piores.length > 0 && piores[0][1] >= 3 && (
              <p className="pi-piores">Perigo mais alto: {piores.slice(0, 6).map(([c]) => nomes[c] ?? c).join(", ")}{piores.length > 6 ? ` e mais ${piores.length - 6}` : ""}.</p>
            )}
          </div>
        }
      />
    </>
  );
}
