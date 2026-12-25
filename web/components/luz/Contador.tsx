"use client";

/**
 * O contador da luz: os algarismos rolam quando o consumo muda e o disco roda mais depressa quanto mais se gasta.
 * O disco vê-se de lado, como nos contadores antigos: uma fita com riscos e uma marca vermelha.
 */
import { Rolo } from "@/components/Rolo";

export function Contador({ kwh, potencia, contagem }: { kwh: number; potencia: string; contagem: string }) {
  const volta = Math.max(1.6, Math.min(16, 1400 / Math.max(kwh, 60)));
  return (
    <div className="luz-contador" role="img" aria-label={`Contador: ${kwh} quilowatts-hora por mês`}>
      <span className="luz-parafuso" aria-hidden="true" /><span className="luz-parafuso" aria-hidden="true" />
      <div className="luz-vidro" aria-hidden="true">
        <div className="luz-digitos"><Rolo texto={String(Math.round(kwh)).padStart(4, "0")} /><b>kWh por mês</b></div>
        <span className="luz-disco"><i style={{ animationDuration: `${volta.toFixed(2)}s` }} /></span>
        <span className="luz-placa"><span>{potencia}</span><span>{contagem}</span></span>
      </div>
    </div>
  );
}
