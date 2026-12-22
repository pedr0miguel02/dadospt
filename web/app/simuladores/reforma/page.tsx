import type { Metadata } from "next";

import Link from "@/components/Ligacao";
import { PaginaSimulador } from "@/components/simuladores/PaginaSimulador";
import { SimuladorReforma } from "@/components/simuladores/Reforma";
import { IDADE_NORMAL } from "@/lib/trabalhoCalc";

export const metadata: Metadata = {
  title: "Simulador da idade da reforma: quando, com que corte e com que aumento",
  description: "Com que idade se pode reformar, quanto perde na reforma antecipada e quanto ganha se trabalhar mais tempo, com os anos de descontos e as regras de 2026 e 2027.",
  alternates: { canonical: "/simuladores/reforma" },
};
const idade = (m: number) => `${Math.floor(m / 12)}a ${m % 12}m`;

export default function Reforma() {
  const d = new Date();
  return (
    <PaginaSimulador caminho="reforma" titulo="Quando me posso reformar" simulador={<SimuladorReforma hoje={{ ano: d.getFullYear(), mes: d.getMonth() + 1 }} />}
      resumo="Em 2027 a idade da reforma são 66 anos e 11 meses, mas quem tem mais de 40 anos de descontos chega lá mais cedo. Antes disso há corte, depois há aumento."
      metodo={<>
        <ul>
          <li><strong>Idade da reforma.</strong> 66 anos e 9 meses em 2026 e 66 anos e 11 meses em 2027, com pelo menos 15 anos de descontos. A de cada ano sai em portaria, conforme a esperança de vida aos 65 anos. Para os anos seguintes o simulador usa a de 2027, a última publicada, e por isso a idade real deverá ser um pouco maior.</li>
          <li><strong>Idade pessoal.</strong> Menos quatro meses por cada ano de descontos acima de 40.</li>
          <li><strong>Reforma antecipada.</strong> Dos 60 anos em diante, com 40 anos de descontos: menos 0,5 % por cada mês que falta para a idade pessoal. Quem aos 60 ainda não tinha 40 anos de descontos tem também o corte do fator de sustentabilidade, 17,63 % em 2026.</li>
          <li><strong>Carreiras muito longas.</strong> Sem corte a partir dos 60 anos com 48 anos de descontos, ou 46 se começou antes dos 17 anos.</li>
          <li><strong>Trabalhar mais tempo.</strong> Por cada mês depois da idade pessoal, até aos 70 anos, a pensão sobe 0,33 % (15 a 24 anos de descontos), 0,5 % (25 a 34), 0,65 % (35 a 39) ou 1 % (40 ou mais), até 92 % da melhor remuneração de referência.</li>
        </ul>
        <p>Ficam de fora os regimes do desemprego de longa duração, da deficiência e das profissões de desgaste rápido, e a Caixa Geral de Aposentações.</p>
        <p className="sim-fonte">Fontes: <a href="https://www.seg-social.pt/ptss/pssd/documento/cmc1zt9ae00lskl2ye2zwphdb" rel="external">Segurança Social, Guia Prático da Pensão de Velhice</a>, Portaria n.º 358/2024/1 e Portaria n.º 476/2025/1. Ver também o tema <Link href="/temas/protecao-social">Proteção social</Link>.</p>
      </>}>
      <section className="sim-secao" aria-labelledby="smt-idades">
        <h2 id="smt-idades">A idade sem corte, pelos anos de descontos</h2>
        <ol className="smt-tabela-idades">
          {Array.from({ length: 12 }, (_, k) => 40 + k).map((a) => <li key={a} data-dica={`${a} anos de descontos: ${idade(IDADE_NORMAL[2027] - 4 * (a - 40))}\nEm 2026: ${idade(IDADE_NORMAL[2026] - 4 * (a - 40))}`}><span>{a === 40 ? "Até 40 anos" : `${a} anos`}</span><strong>{idade(IDADE_NORMAL[2027] - 4 * (a - 40))}</strong></li>)}
        </ol>
      </section>
    </PaginaSimulador>
  );
}
