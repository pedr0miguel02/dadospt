"use client";

/** Os extremos da temperatura na última hora medida pelo IPMA; ao abrir a página procura a hora mais recente. */
import type { MedidoAgora as Medido } from "@/lib/estacoes";
import { useMedidoAgora } from "@/lib/estacoesVivas";
import { numero } from "@/lib/formato";

const HORA = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", hour: "numeric", hourCycle: "h23" });

export function MedidoAgora({ agora }: { agora: Medido }) {
  const a = useMedidoAgora(agora);
  return (
    <p className="prt-frase">
      Às {HORA.format(new Date(a.hora))}h, o mais quente era {a.quente.nome}, com {numero(a.quente.valor, 1)}&nbsp;°C, e o mais frio {a.fria.nome}, com {numero(a.fria.valor, 1)}&nbsp;°C.
    </p>
  );
}
