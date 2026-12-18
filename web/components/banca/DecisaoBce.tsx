/**
 * Na página da taxa de juro do BCE, entre a reunião em que o BCE decide mudar as taxas e o dia em que a mudança entra
 * em vigor: a série diária ainda tem a taxa antiga, e esta nota diz o que já foi decidido (lib/bce.ts).
 */
import type { DecisaoBce as Decisao } from "@/lib/bce";
import { numero } from "@/lib/formato";
import { dataLonga } from "@/lib/periodos";

const taxa = (v: number) => `${numero(v, 2)} %`;
const verbo = (de: number | null, para: number) => (de === null ? "passa para" : para > de ? "sobe para" : para < de ? "desce para" : "fica em");

export function DecisaoBce({ d }: { d: Decisao }) {
  const dep = d.deposito as number;
  return (
    <p className="decisao-bce" role="note">
      <strong>Já decidido pelo BCE</strong>
      <span>
        A partir de {dataLonga(d.efeito)}, a taxa da facilidade de depósito {verbo(d.depositoAtual, dep)} {taxa(dep)}
        {d.refinanciamento !== null && <> e a das operações principais de refinanciamento {verbo(d.refinanciamentoAtual, d.refinanciamento)} {taxa(d.refinanciamento)}</>}.
        {d.decisao && (
          <> Decisão de {dataLonga(d.decisao)}{d.comunicadoPt ? <> (<a href={d.comunicadoPt} target="_blank" rel="noopener noreferrer">comunicado do BCE</a>)</> : null}.</>
        )}{" "}
        Até lá, a série do BCE mostra a taxa em vigor.
      </span>
    </p>
  );
}
