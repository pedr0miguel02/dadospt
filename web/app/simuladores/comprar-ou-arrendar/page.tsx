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
  description: "Ao fim de quantos anos compensa comprar casa em vez de arrendar, com a prestação do crédito, o IMT, o IMI, a renda e as subidas de preços que escolher.",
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
      resumo="Ao fim de quantos anos compensa comprar? Depende do preço, da renda e do que acha que vai acontecer aos preços. Mude cada um e veja quem fica com mais dinheiro."
      simulador={<SimuladorCompraRenda taxaMedia={referencia.valor} mesTaxa={referencia.periodo} imt={taxas.imt} selo={taxas.selo} precos={precosDesdeOMetodo()} coeficiente={c ? { ano: c.ano, subida: (c.coeficiente - 1) * 100 } : null} />}
      metodo={<>
        <ul>
          <li><strong>O mesmo ponto de partida.</strong> Quem compra gasta a entrada e os impostos. Quem arrenda fica com esse dinheiro e põe-no a render.</li>
          <li><strong>Todos os anos.</strong> Quem compra paga a prestação, o IMI, o condomínio, os seguros e as obras; quem arrenda paga a renda. Quem gastar menos põe a diferença a render.</li>
          <li><strong>O que se compara.</strong> De um lado, o valor da casa menos a dívida ao banco, mais a poupança; do outro, só a poupança. Não entram os custos de vender a casa nem o imposto sobre as mais-valias.</li>
          <li><strong>Impostos da compra.</strong> IMT e imposto do selo de uma casa para habitação própria e permanente no continente, como no <Link href="/simuladores/imt">simulador do IMT</Link>.</li>
          <li><strong>Hipóteses.</strong> As subidas das casas e das rendas e o rendimento da poupança são as que escolher, iguais todos os anos. Não são previsões.</li>
        </ul>
        <p className="sim-fonte">Fontes: Autoridade Tributária (taxas do IMT e do selo), Banco de Portugal (taxa dos novos créditos), INE (<Link href="/indicadores/preco-por-metro-quadrado">preço das casas vendidas</Link>) e Diário da República (coeficiente das rendas).</p>
      </>} />
  );
}
