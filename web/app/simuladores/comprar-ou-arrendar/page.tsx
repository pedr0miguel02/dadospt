import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { SimuladorCompraRenda } from "@/components/simuladores/ComprarArrendar";
import { PaginaSimulador } from "@/components/simuladores/PaginaSimulador";
import { coeficientesRendas } from "@/lib/coeficientesRendas";
import { lerSerie } from "@/lib/dados";
import { periodoLongo } from "@/lib/periodos";
import { dadosCredito } from "@/lib/simuladores";
import { taxasLegais } from "@/lib/taxasLegais";

import "./comprar.css";

export const metadata: Metadata = {
  title: "Comprar ou arrendar casa: simulador",
  description: "Número de anos a partir do qual comprar casa é mais vantajoso do que arrendar, com a prestação do crédito, o IMT, o IMI, a renda e a evolução dos preços que indicar.",
  alternates: { canonical: "/simuladores/comprar-ou-arrendar" },
};

/** O preço mediano por m² das casas vendidas agora e no mesmo trimestre mais antigo com o método atual do INE (antes há uma quebra de série). */
function precosDesdeOMetodo() {
  const todas = (lerSerie("pt.habitacao.vendas-m2")?.observacoes ?? []).filter((o) => o.valor !== null);
  const obs = todas.slice(Math.max(0, todas.findLastIndex((o) => o.quebra)));
  const fim = obs.at(-1), ini = fim && obs.find((o) => o.periodo.slice(4) === fim.periodo.slice(4));
  if (!fim || !ini || ini.periodo === fim.periodo) return null;
  return { de: periodoLongo(ini.periodo, "trimestral"), ate: periodoLongo(fim.periodo, "trimestral"), valorDe: ini.valor as number, valorAte: fim.valor as number };
}

export default function ComprarOuArrendar() {
  const { referencia } = dadosCredito(), taxas = taxasLegais();
  if (!referencia || !taxas) notFound();
  const c = (coeficientesRendas() ?? []).at(-1);
  return (
    <PaginaSimulador caminho="comprar-ou-arrendar" titulo="Comprar ou arrendar casa"
      resumo="Comparação do património ao fim de vários anos em dois cenários, comprar ou arrendar, com o preço da casa, a renda e a evolução dos preços que indicar."
      simulador={<SimuladorCompraRenda taxaMedia={referencia.valor} mesTaxa={referencia.periodo} imt={taxas.imt} selo={taxas.selo} precos={precosDesdeOMetodo()} coeficiente={c ? { ano: c.ano, subida: (c.coeficiente - 1) * 100 } : null} />}
      metodo={<>
        <ul>
          <li><strong>Ponto de partida igual.</strong> Na compra, são pagos a entrada e os impostos. No arrendamento, esse montante é aplicado em poupança.</li>
          <li><strong>Todos os anos.</strong> Na compra, são pagos a prestação, o IMI, o condomínio, os seguros e as obras; no arrendamento, a renda. A diferença entre os dois custos é aplicada em poupança no cenário mais barato.</li>
          <li><strong>Valores comparados.</strong> Na compra, o valor da casa menos a dívida ao banco, mais a poupança; no arrendamento, apenas a poupança. O cálculo não inclui os custos de venda da casa nem o imposto sobre as mais-valias.</li>
          <li><strong>Impostos da compra.</strong> IMT e imposto do selo de uma casa para habitação própria e permanente no continente, como no <Link href="/simuladores/imt">simulador do IMT</Link>.</li>
          <li><strong>Hipóteses.</strong> A subida dos preços das casas e das rendas e o rendimento da poupança são os indicados, iguais em todos os anos. Não são previsões.</li>
        </ul>
        <p className="sim-fonte">Fontes: Autoridade Tributária (taxas do IMT e do selo), Banco de Portugal (taxa dos novos créditos), INE (<Link href="/indicadores/preco-por-metro-quadrado">preço das casas vendidas</Link>) e Diário da República (coeficiente das rendas).</p>
      </>} />
  );
}
