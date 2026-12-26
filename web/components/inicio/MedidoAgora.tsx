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
      Às {HORA.format(new Date(a.hora))}h, a temperatura mais alta nas estações do IPMA era de {numero(a.quente.valor, 1)}&nbsp;°C ({a.quente.nome}) e a mais baixa, de {numero(a.fria.valor, 1)}&nbsp;°C ({a.fria.nome}).
    </p>
  );
}
