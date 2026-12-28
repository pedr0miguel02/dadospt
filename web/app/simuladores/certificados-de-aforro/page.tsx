import type { Metadata } from "next";

import Link from "@/components/Ligacao";
import { SimuladorAforro } from "@/components/simuladores/CertificadosAforro";
import { PaginaSimulador } from "@/components/simuladores/PaginaSimulador";
import { dadosCredito, dadosInvestimento } from "@/lib/simuladores";

export const metadata: Metadata = {
  title: "Certificados de Aforro, série F: simulador dos juros",
  description: "Rendimento dos Certificados de Aforro da série F em 15 anos, com a taxa base, os prémios de permanência, o IRS e a comparação com a inflação.",
  alternates: { canonical: "/simuladores/certificados-de-aforro" },
};

export default function Aforro() {
  const { inflacao } = dadosInvestimento();
  const { euribor, mesEuribor } = dadosCredito();
  const tres = euribor.find((x) => x.prazo === "3");
  return (
    <PaginaSimulador caminho="certificados-de-aforro" titulo="Certificados de Aforro" simulador={<SimuladorAforro inflacao={inflacao ? { valor: inflacao.valor, periodo: inflacao.periodo } : null} euribor={tres ? { valor: tres.valor, periodo: mesEuribor } : null} />}
      resumo="Aplicação de poupança do Estado com prazo até 15 anos e um prémio que aumenta com o tempo. O simulador calcula o valor em cada ano e compara‑o com a inflação."
      metodo={<>
        <ul>
          <li><strong>Taxa base.</strong> A média da Euribor a três meses nos dez dias úteis anteriores ao antepenúltimo dia útil do mês, entre 0 % e 2,5 %. Cada certificado muda de taxa de três em três meses; o simulador mantém a taxa escolhida em todo o prazo.</li>
          <li><strong>Prémio de permanência.</strong> 0,25 pontos do 2.º ao 5.º ano, 0,5 do 6.º ao 9.º, 1 no 10.º e no 11.º, 1,5 no 12.º e no 13.º e 1,75 no 14.º e no 15.º.</li>
          <li><strong>Juros e IRS.</strong> Os juros vencem de três em três meses, têm 28 % de IRS e são somados ao capital.</li>
          <li><strong>Limites.</strong> De 100 € a 250 000 € por conta na série F, e 500 000 € com a série E.</li>
          <li><strong>Resgate.</strong> Possível apenas depois dos primeiros três meses. Um resgate a meio de um trimestre perde os juros desse trimestre.</li>
        </ul>
        <p className="sim-fonte">Fontes: <a href="https://www.ctt.pt/application/themes/pdfs/particulares/dinheiro-e-seguros/FPCA_Serie_F.pdf" rel="external">IGCP, ficha técnica da série F</a> e <a href="https://www.gov.pt/servicos/subscrever-certificados-de-aforro" rel="external">gov.pt</a>. Para outras aplicações, veja o <Link href="/simuladores/investimento">simulador de investimento</Link>.</p>
      </>} />
  );
}
