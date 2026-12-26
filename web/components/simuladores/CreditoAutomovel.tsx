"use client";

/**
 * Simulador do crédito automóvel: a prestação (método francês, com valor residual opcional), o
 * imposto do selo, as comissões, o montante total a pagar (MTIC) e a TAEG. As taxas do imposto do
 * selo são as da Tabela Geral em vigor, lidas do Portal das Finanças.
 */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { ListaPendente } from "@/components/ListaPendente";
import { calcularAuto } from "@/lib/creditoAutoCalc";
import { numero } from "@/lib/formato";
import type { TaxasSelo } from "@/lib/taxasLegaisTipos";
import { useAnimado } from "@/lib/useAnimado";

import { CampoValor } from "./CampoValor";
import { Fatias } from "./Fatias";
import { GraficoBarras } from "./GraficoBarras";
import { PartilharResultado, useImagemSimulador } from "./PartilharResultado";
import { fatiasDe } from "@/lib/imagemSimuladores";

const euros = (v: number) => `${numero(v, 2)} €`;
const PRAZOS = [12, 18, 24, 36, 48, 60, 72, 84, 96, 108, 120];

export function SimuladorCreditoAutomovel({ selo }: { selo: TaxasSelo }) {
  const [preco, setPreco] = useState<number | null>(25000);
  const [entrada, setEntrada] = useState<number | null>(5000);
  const [meses, setMeses] = useState("72");
  const [tan, setTan] = useState<number | null>(7.5);
  const [abertura, setAbertura] = useState<number | null>(null);
  const [mensal, setMensal] = useState<number | null>(null);
  const [seguro, setSeguro] = useState<number | null>(null);
  const [residual, setResidual] = useState<number | null>(null);
  const [mostrarMeses, setMostrarMeses] = useState(false);

  const r = useMemo(() => (preco && tan !== null ? calcularAuto({
    preco, entrada: entrada ?? 0, meses: Number(meses), tan, comissaoAbertura: abertura ?? 0, comissaoMensal: mensal ?? 0, seguro: seguro ?? 0, residual: residual ?? 0,
  }, selo) : null), [preco, entrada, meses, tan, abertura, mensal, seguro, residual, selo]);
  const animado = useAnimado(r?.pagamento1 ?? 0);
  const capitalInvalido = preco !== null && (entrada ?? 0) >= preco;

  // A imagem para partilhar: o pagamento mensal e para onde vai o dinheiro
  useImagemSimulador(() => {
    if (!r || capitalInvalido || tan === null) return null;
    return {
      visual: {
        tipo: "compor",
        partes: [
          {
            tipo: "manchete",
            rotulo: "Pagamento mensal",
            valor: numero(r.pagamento1, 2),
            sufixo: "€",
            frase: `Crédito de **${euros(r.capital)}** a ${meses} meses, com TAN de ${numero(tan, 2)} %${Number.isFinite(r.taeg) ? ` e TAEG de **${numero(r.taeg, 1)} %**` : ""}.`,
            lado: [
              { rotulo: "Montante total a pagar (MTIC)", valor: euros(r.mtic) },
              { rotulo: "O crédito custa", valor: euros(r.mtic - r.capital) },
            ],
          },
          {
            tipo: "fatias",
            titulo: `Distribuição do total a pagar: ${euros(r.mtic)}`,
            partes: fatiasDe([
              { id: "capital", nome: "O empréstimo", valor: r.capital },
              { id: "juros", nome: "Juros", valor: r.juros },
              { id: "selo", nome: "Imposto do selo", valor: r.seloCapital + r.seloJuros + r.seloComissoes },
              { id: "comissoes", nome: "Comissões", valor: r.comissoes },
              { id: "seguro", nome: "Seguro", valor: r.seguro },
            ], r.mtic),
          },
        ],
      },
    };
  });

  return (
    <>
      <section className="sim-painel" aria-label="Simulador do crédito automóvel">
        <div className="sim-campos">
          <CampoValor rotulo="Preço do carro" valor={preco} onMudar={setPreco} unidade="€" casas={0} maximo={1e7} />
          <CampoValor rotulo="Entrada" valor={entrada} onMudar={setEntrada} unidade="€" casas={0} maximo={1e7} info="Valor pago no início, sem crédito. O restante é o montante do empréstimo." />
          <div className="sim-linha">
            <div className="sim-campo">
              <span className="sim-rotulo">Prazo</span>
              <ListaPendente rotulo="Prazo" mostrarRotulo={false} opcoes={PRAZOS.map((m) => ({ valor: String(m), rotulo: `${m} meses` }))} valor={meses} onMudar={setMeses} />
            </div>
            <CampoValor rotulo="Taxa anual nominal (TAN)" valor={tan} onMudar={setTan} unidade="%" casas={2} maximo={40} info="A taxa de juro do contrato, sem os impostos e as comissões. Está na proposta do banco ou do vendedor." />
          </div>
          <details className="sim-mais-campos">
            <summary>Comissões, seguro e valor residual</summary>
            <div className="sim-mais-campos-corpo">
              <CampoValor rotulo="Comissão de abertura" valor={abertura} onMudar={setAbertura} unidade="€" maximo={1e5} />
              <CampoValor rotulo="Comissão de processamento, por prestação" valor={mensal} onMudar={setMensal} unidade="€" maximo={1e3} />
              <CampoValor rotulo="Seguro do crédito, pago de uma vez" valor={seguro} onMudar={setSeguro} unidade="€" maximo={1e5} info="Apenas se for exigido pelo crédito. Os seguros pagos mensalmente não estão incluídos." />
              <CampoValor rotulo="Valor residual, no fim" valor={residual} onMudar={setResidual} unidade="€" casas={0} maximo={1e7} info="Alguns contratos deixam uma parte do capital para a última prestação, o que baixa as outras e aumenta os juros." />
            </div>
          </details>
        </div>

        <div className="sim-resultado" aria-live="polite">
          <PartilharResultado />
          {capitalInvalido ? (
            <p className="sim-frase">A entrada tem de ser menor do que o preço do carro.</p>
          ) : !r ? (
            <p className="sim-frase">Preencha o preço, a entrada e a taxa para ver a prestação.</p>
          ) : (
            <>
              <p className="sim-frase">Pagamento mensal</p>
              <p className="sim-grande"><span className="numero">{numero(animado, 2)}</span><span className="unidade">€</span></p>
              <div className="sim-taxas" aria-label="TAN e TAEG">
                <div><span>TAN</span><strong>{numero(tan!, 2)}{" "}%</strong></div>
                <div data-taeg=""><span>TAEG</span><strong>{Number.isFinite(r.taeg) ? `${numero(r.taeg, 1)} %` : "—"}</strong></div>
              </div>
              <div className="sim-conta">
                <p className="sim-conta-linha"><span>Montante do crédito</span><span>{euros(r.capital)}</span></p>
                <p className="sim-conta-linha"><span>Prestação (capital e juros)</span><span>{euros(r.prestacao)}</span></p>
                {r.residual > 0 && <p className="sim-conta-linha"><span>Valor residual, com a última prestação</span><span>{euros(r.residual)}</span></p>}
                <p className="sim-conta-linha"><span>Imposto do selo sobre o crédito, no início</span><span>{euros(r.seloCapital)}</span></p>
                <p className="sim-conta-linha"><span>Montante total a pagar (MTIC)</span><span>{euros(r.mtic)}</span></p>
              </div>
              <p className="sim-grande-nota">
                O pagamento mensal inclui a prestação e o imposto do selo dos juros{(mensal ?? 0) > 0 ? " e a comissão" : ""}; desce um pouco ao longo
                do contrato, porque os juros descem. A TAEG inclui, além da taxa de juro, os impostos, as comissões e o seguro.
              </p>
            </>
          )}
        </div>
      </section>

      {r && (
        <section className="sim-secao" aria-labelledby="sim-destino-auto">
          <h2 id="sim-destino-auto">Distribuição do valor pago<Info rotulo="Como se lê este gráfico"><Ler>A barra é o total pago até ao fim do contrato. A azul está o montante emprestado e a vermelho o custo do crédito.</Ler></Info></h2>
          <p className="sim-sub">Os {euros(r.mtic)} de total a pagar, divididos entre o montante emprestado e o custo do crédito.</p>
          <Fatias
            partes={[
              { id: "capital", nome: "O empréstimo", valor: r.capital },
              { id: "juros", nome: "Juros", valor: r.juros },
              { id: "selo", nome: "Imposto do selo", valor: r.seloCapital + r.seloJuros + r.seloComissoes },
              { id: "comissoes", nome: "Comissões", valor: r.comissoes },
              { id: "seguro", nome: "Seguro", valor: r.seguro },
            ]}
            total={r.mtic}
          />
          <p className="sim-sub">
            O crédito custa <strong>{euros(r.mtic - r.capital)}</strong>, {numero(((r.mtic - r.capital) / r.capital) * 100, 1)}{" "}% do montante
            emprestado. Somando a entrada, o custo total do carro é {euros(r.mtic + (entrada ?? 0))}.{" "}
            <Link href={`/simuladores/custo-do-carro?credito=${Math.round(r.pagamento1 * 100) / 100}`}>Calcular o custo anual do automóvel</Link>
          </p>
        </section>
      )}

      {r && (
        <section className="sim-secao" aria-labelledby="sim-plano-auto">
          <h2 id="sim-plano-auto">Pagamentos ao longo do empréstimo<Info rotulo="Como se lê este gráfico"><Ler>Cada coluna é um ano do crédito e a altura é o valor pago nesse ano. A azul está a amortização do capital e a vermelho os juros e o imposto do selo.</Ler></Info></h2>
          <p className="sim-sub">Capital amortizado e valor pago de juros e de imposto do selo em cada ano do contrato.</p>
          <GraficoBarras
            rotulos={r.anos.map((a) => `${a.ano}.º`)}
            series={[{ nome: "Capital", cor: "var(--s-pt)" }, { nome: "Juros e imposto do selo", cor: "var(--s-es)" }]}
            valores={r.anos.map((a) => [a.capital, a.juros + a.selo])}
            rotulo={`Capital e juros pagos em cada ano do crédito, durante ${r.anos.length} anos.`}
            extra={(i) => `Em dívida no fim do ano: ${euros(r.anos[i].divida)}`}
          />
          <details className="por-distrito-valores" onToggle={(e) => setMostrarMeses((e.target as HTMLDetailsElement).open)}>
            <summary>Plano de pagamentos mensal</summary>
            {mostrarMeses && (
              <div className="sim-tabela-caixa" tabIndex={0} role="region" aria-label="Tabela (desliza na horizontal)">
                <table className="sim-tabela">
                  <thead>
                    <tr><th scope="col">Mês</th><th scope="col">Capital</th><th scope="col">Juros</th><th scope="col">Imposto do selo</th><th scope="col">Pagamento</th><th scope="col">Em dívida</th></tr>
                  </thead>
                  <tbody>
                    {r.meses.map((m) => (
                      <tr key={m.mes}>
                        <td className="sim-ano">{m.mes}.º</td>
                        <td>{euros(m.capital)}</td>
                        <td>{euros(m.juros)}</td>
                        <td>{euros(m.selo)}</td>
                        <td>{euros(m.pago)}</td>
                        <td>{euros(m.divida)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </details>
        </section>
      )}
    </>
  );
}
