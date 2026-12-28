"use client";

/** Quanto tempo demoram os contratos a aparecer no BASE: as partes de cada ano, em camadas. */
import { useState } from "react";

import { AreasEmpilhadas, type Camada } from "@/components/graficos/AreasEmpilhadas";
import { percentagem } from "@/lib/euros";

const FAIXAS = [["Até 7 dias", 2], ["8 a 30 dias", 4], ["1 a 3 meses", 5], ["3 meses a 1 ano", 3], ["Mais de um ano", 6]] as const;

export function Demoras({ anos }: { anos: { ano: number; atrasos: number[]; mediana: number | null }[] }) {
  const [k, setK] = useState(anos.length - 1);
  const [so, setSo] = useState<string | null>(null);
  const a = anos[k];
  const t = Math.max(a.atrasos.reduce((x, y) => x + y, 0), 1);
  const camadas: Camada[] = FAIXAS.map(([nome, cor], i) => ({ chave: nome, nome, cor, valores: anos.map((x) => x.atrasos[i]) }));
  return (
    <div className="vg">
      <AreasEmpilhadas anos={anos.map((x) => String(x.ano))} camadas={camadas} atual={k} aoMudar={setK} escolhida={so} aoEscolher={setSo} peso formatar={(v) => v.toLocaleString("pt-PT", { useGrouping: "always" })} rotulo="Dias entre a assinatura e a publicação" altura={300} passo={2} />
      <div className="vg-lado" aria-live="polite">
        <p className="vg-ano"><b>{a.ano}</b><span>metade publicada até {a.mediana === null ? "—" : Math.round(a.mediana)} dias depois</span></p>
        <ul className="cc-legenda">{FAIXAS.map(([nome, cor], i) => <li key={nome} className={so && so !== nome ? "apagada" : undefined}><button type="button" aria-pressed={so === nome} onClick={() => setSo(so === nome ? null : nome)}><span className={`gc-ponto gc-${cor}`} /><span>{nome}</span><b>{percentagem((a.atrasos[i] / t) * 100)}</b></button></li>)}</ul>
      </div>
    </div>
  );
}
