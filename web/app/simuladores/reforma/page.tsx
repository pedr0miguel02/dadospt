import type { Metadata } from "next";

import Link from "@/components/Ligacao";
import { PaginaSimulador } from "@/components/simuladores/PaginaSimulador";
import { SimuladorReforma } from "@/components/simuladores/Reforma";
import { IDADE_NORMAL, ULTIMA_IDADE } from "@/lib/trabalhoCalc";

export const metadata: Metadata = {
  title: "Idade da reforma: simulador",
  description: "Idade da reforma, penalização por antecipação e aumento por adiamento, com os anos de descontos e as idades fixadas até 2028.",
  alternates: { canonical: "/simuladores/reforma" },
};
const idade = (m: number) => `${Math.floor(m / 12)} anos${m % 12 ? ` e ${m % 12} ${m % 12 === 1 ? "mês" : "meses"}` : ""}`;

export default function Reforma() {
  const d = new Date();
  return (
    <PaginaSimulador caminho="reforma" titulo="Idade da reforma" simulador={<SimuladorReforma hoje={{ ano: d.getFullYear(), mes: d.getMonth() + 1 }} />}
      resumo="A idade da reforma é de 66 anos e 11 meses em 2027 e de 67 anos em 2028. É mais baixa para quem tem mais de 40 anos de descontos. A antecipação tem uma penalização e o adiamento um aumento da pensão."
      metodo={<>
        <ul>
          <li><strong>Idade da reforma.</strong> 66 anos e 9 meses em 2026, 66 anos e 11 meses em 2027 e 67 anos em 2028, com pelo menos 15 anos de descontos. A de cada ano é fixada em portaria, conforme a esperança de vida aos 65 anos. Para os anos seguintes, o simulador usa a de 2028, a última publicada, pelo que a idade real poderá ser superior.</li>
          <li><strong>Idade pessoal.</strong> Menos quatro meses por cada ano de descontos acima de 40.</li>
          <li><strong>Reforma antecipada.</strong> Dos 60 anos em diante, com 40 anos de descontos: menos 0,5 % por cada mês em falta para a idade pessoal. A quem não tinha 40 anos de descontos aos 60 anos aplica-se também o fator de sustentabilidade, 17,63 % nas pensões com início em 2026 e 18,04 % nas de 2027.</li>
          <li><strong>Carreiras muito longas.</strong> Sem penalização a partir dos 60 anos com 48 anos de descontos, ou 46 se começou antes dos 17 anos.</li>
          <li><strong>Trabalhar mais tempo.</strong> Por cada mês depois da idade pessoal, até aos 70 anos, a pensão sobe 0,33 % (15 a 24 anos de descontos), 0,5 % (25 a 34), 0,65 % (35 a 39) ou 1 % (40 ou mais), até 92 % da melhor remuneração de referência.</li>
        </ul>
        <p>Não estão incluídos os regimes do desemprego de longa duração, da deficiência e das profissões de desgaste rápido, e a Caixa Geral de Aposentações.</p>
        <p className="sim-fonte">Fontes: <a href="https://www.seg-social.pt/ptss/pssd/documento/cmc1zt9ae00lskl2ye2zwphdb" rel="external">Segurança Social, Guia Prático da Pensão de Velhice</a>, Portaria n.º 358/2024/1, Portaria n.º 476/2025/1 e <a href="https://diariodarepublica.pt/dr/detalhe/portaria/583-2026-1207368194" rel="external">Portaria n.º 583/2026/1</a>. Ver também o tema <Link href="/temas/protecao-social">Proteção social</Link>.</p>
      </>}>
      <section className="sim-secao" aria-labelledby="smt-idades">
        <h2 id="smt-idades">Idade sem penalização em {ULTIMA_IDADE}, por anos de descontos</h2>
        <ol className="smt-tabela-idades">
          {Array.from({ length: 12 }, (_, k) => 40 + k).map((a) => <li key={a} data-dica={`${a} anos de descontos\nEm 2026: ${idade(IDADE_NORMAL[2026] - 4 * (a - 40))}\nEm 2027: ${idade(IDADE_NORMAL[2027] - 4 * (a - 40))}\nEm 2028: ${idade(IDADE_NORMAL[2028] - 4 * (a - 40))}`}><span>{a === 40 ? "Até 40 anos" : `${a} anos`}</span><strong>{idade(IDADE_NORMAL[ULTIMA_IDADE] - 4 * (a - 40))}</strong></li>)}
        </ol>
      </section>
    </PaginaSimulador>
  );
}
