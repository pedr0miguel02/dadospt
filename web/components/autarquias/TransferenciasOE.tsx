/** O que a Lei do Orçamento do Estado transfere para um município no ano (ou para todos), fundo a fundo. */
import { euros, percentagem } from "@/lib/euros";

const FUNDOS: [string, string, string[]][] = [
  ["Fundo de Equilíbrio Financeiro", "Metade dá condições financeiras a todas as câmaras; a outra metade corrige desigualdades entre concelhos.", ["fef_corrente", "fef_capital"]],
  ["Excedente do artigo 35.º", "A diferença entre o valor global que a lei prevê e os outros fundos, entregue às câmaras que cumprem os critérios.", ["excedente_corrente", "excedente_capital"]],
  ["Participação no IRS", "Até 5 % do IRS de quem tem morada fiscal no concelho. A câmara escolhe a percentagem.", ["irs"]],
  ["Fundo Social Municipal", "Para despesas com educação, saúde e ação social.", ["fsm"]],
  ["Participação no IVA", "Parte do IVA do alojamento, da restauração, das comunicações, da eletricidade, da água e do gás.", ["iva"]],
];

export function TransferenciasOE({ fundos }: { fundos: Record<string, number> }) {
  const linhas = FUNDOS.map(([nome, explica, cs]) => ({ nome, explica, valor: cs.reduce((t, c) => t + (fundos[c] ?? 0), 0) }));
  const total = linhas.reduce((t, l) => t + l.valor, 0);
  const max = Math.max(...linhas.map((l) => l.valor), 1);
  return (
    <div className="toe">
      <p className="toe-total"><b>{euros(total)}</b> no ano, na soma dos fundos</p>
      <ul>
        {[...linhas].sort((a, b) => b.valor - a.valor).map((l) => (
          <li key={l.nome} className={l.valor ? undefined : "vazio"}>
            <span className="toe-nome">{l.nome}<small>{l.explica}</small></span>
            <span className="toe-barra" aria-hidden="true"><i style={{ width: `${(l.valor / max) * 100}%` }} /></span>
            <b>{l.valor ? euros(l.valor) : "sem verba"}</b>
            <span className="toe-peso">{l.valor ? percentagem((l.valor / total) * 100) : ""}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
