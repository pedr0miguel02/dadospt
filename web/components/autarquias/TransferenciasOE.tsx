/** O que a Lei do Orçamento do Estado transfere para um município no ano (ou para todos): de cada 100 euros, quantos vêm de cada fundo. */
import { Moedas } from "@/components/graficos/Moedas";
import { euros } from "@/lib/euros";

const FUNDOS: { nome: string; explica: string; cor: number; cs: string[] }[] = [
  { nome: "Fundo de Equilíbrio Financeiro", explica: "Metade dá condições financeiras a todas as câmaras; a outra metade corrige desigualdades entre concelhos.", cor: 1, cs: ["fef_corrente", "fef_capital"] },
  { nome: "Participação no IRS", explica: "Até 5 % do IRS de quem tem morada fiscal no concelho. A câmara escolhe a percentagem.", cor: 2, cs: ["irs"] },
  { nome: "Excedente do artigo 35.º", explica: "A diferença entre o valor global que a lei prevê e os outros fundos, entregue às câmaras que cumprem os critérios.", cor: 4, cs: ["excedente_corrente", "excedente_capital"] },
  { nome: "Fundo Social Municipal", explica: "Para despesas com educação, saúde e ação social.", cor: 3, cs: ["fsm"] },
  { nome: "Participação no IVA", explica: "Parte do IVA do alojamento, da restauração, das comunicações, da eletricidade, da água e do gás.", cor: 5, cs: ["iva"] },
];

export function TransferenciasOE({ fundos, ano }: { fundos: Record<string, number>; ano: string }) {
  const partes = FUNDOS.map((f) => ({ nome: f.nome, explica: f.explica, cor: f.cor, valor: f.cs.reduce((t, c) => t + (fundos[c] ?? 0), 0) }));
  const total = partes.reduce((t, p) => t + p.valor, 0);
  return <Moedas partes={partes} frase={<>Em {ano}, são <b>{euros(total)}</b> na soma dos fundos. De cada 100 euros:</>} />;
}
