"use client";

/**
 * Simulador do crédito à habitação: a prestação de um crédito novo (montante, prazo, taxa) ou de
 * um crédito em curso (capital e prazo que faltam), e quanto muda se a taxa subir ou descer.
 */
import { useEffect, useMemo, useState } from "react";

import { ListaPendente } from "@/components/ListaPendente";
import { Seletor } from "@/components/Seletor";
import { numero, numeroComSinal } from "@/lib/formato";
import { planoCredito, prestacaoCredito } from "@/lib/simuladoresCalc";
import { useAnimado } from "@/lib/useAnimado";

import { Info, Ler } from "../Info";
import { CampoValor } from "./CampoValor";
import { GraficoBarras } from "./GraficoBarras";
import { PartilharResultado, useImagemSimulador } from "./PartilharResultado";
import { fatiasDe } from "@/lib/imagemSimuladores";

export interface EuriborAtual { prazo: string; nome: string; valor: number; periodo: string }
export interface ReferenciaTaxa { valor: number; periodo: string; texto: string }

const euros = (v: number) => `${numero(v, 2)} €`;
const pp = (v: number) => `${numeroComSinal(v, 2)} p.p.`;
/** Imposto do selo sobre os juros quando o crédito não é para habitação própria (TGIS, verba 17.3.1). */
const SELO_JUROS = 0.04;
const VARIACOES = [-1, -0.5, -0.25, 0.25, 0.5, 1, 2];

export function SimuladorCredito({ euribor, referencia, mesEuribor }: {
  euribor: EuriborAtual[];
  referencia: ReferenciaTaxa | null;
  mesEuribor: string;
}) {
  const [modo, setModo] = useState<"novo" | "curso">("novo");
  const [capital, setCapital] = useState<number | null>(150000);
  const [anos, setAnos] = useState("30");
  const [mesesExtra, setMesesExtra] = useState("0");
  const [tipoTaxa, setTipoTaxa] = useState<"variavel" | "fixa">("variavel");
  const [indexante, setIndexante] = useState(euribor.find((e) => e.prazo === "6")?.prazo ?? euribor[0]?.prazo ?? "6");
  const [spread, setSpread] = useState<number | null>(1);
  const [fixa, setFixa] = useState<number | null>(referencia ? Math.round(referencia.valor * 100) / 100 : 3);
  const [finalidade, setFinalidade] = useState<"propria" | "outra">("propria");
  const [variacao, setVariacao] = useState(0.5);

  useEffect(() => {
    if (modo === "curso") { setCapital((c) => (c === 150000 ? 120000 : c)); setAnos((a) => (a === "30" ? "25" : a)); }
  }, [modo]);

  const euriborEscolhida = euribor.find((e) => e.prazo === indexante) ?? euribor[0];
  const tan = tipoTaxa === "fixa" ? fixa : spread === null || !euriborEscolhida ? null : euriborEscolhida.valor + spread;
  const meses = Number(anos) * 12 + (modo === "curso" ? Number(mesesExtra) : 0);
  const selo = finalidade === "outra" ? SELO_JUROS : 0;
  const plano = useMemo(() => (capital && tan !== null && meses > 0 ? planoCredito(capital, tan, meses, selo) : null), [capital, tan, meses, selo]);
  const jurosPrimeiroMes = capital && tan !== null ? (capital * tan) / 100 / 12 : 0;
  const prestacaoTotal = plano ? plano.prestacao + jurosPrimeiroMes * selo : 0;
  const animado = useAnimado(prestacaoTotal);

  const prestacaoCom = (delta: number) => {
    if (!capital || tan === null) return 0;
    const nova = Math.max(0, tan + delta);
    return prestacaoCredito(capital, nova, meses) + ((capital * nova) / 100 / 12) * selo;
  };
  const novaPrestacao = prestacaoCom(variacao);
  const diferenca = novaPrestacao - prestacaoTotal;

  // A imagem para partilhar: a prestação em grande e o que se paga até ao fim
  useImagemSimulador(() => {
    if (!plano || tan === null || !capital) return null;
    const extra = modo === "curso" && Number(mesesExtra) > 0 ? ` e ${mesesExtra} ${mesesExtra === "1" ? "mês" : "meses"}` : "";
    const totalPagar = capital + plano.juros + plano.selo;
    return {
      visual: {
        tipo: "compor",
        partes: [
          {
            tipo: "manchete",
            rotulo: `Prestação mensal${tipoTaxa === "variavel" ? ", com a taxa de hoje" : ""}`,
            valor: numero(prestacaoTotal, 2),
            sufixo: "€",
            frase: `${modo === "novo" ? "Empréstimo de" : "Capital em dívida de"} **${euros(capital)}** a ${anos} ${anos === "1" ? "ano" : "anos"}${extra}, com taxa de **${numero(tan, 3)} %**${tipoTaxa === "variavel" && euriborEscolhida ? ` (${euriborEscolhida.nome} + spread)` : ""}.`,
            lado: [
              { rotulo: `Juros até ao fim${selo > 0 ? ", com imposto do selo" : ""}`, valor: euros(plano.juros + plano.selo) },
              { rotulo: "Total a pagar, capital e juros", valor: euros(totalPagar) },
            ],
          },
          {
            tipo: "fatias",
            titulo: `Total a pagar até ao fim (${euros(totalPagar)})`,
            partes: fatiasDe([{ id: "capital", nome: "O empréstimo", valor: capital }, { id: "juros", nome: "Juros", valor: plano.juros }, { id: "selo", nome: "Imposto do selo", valor: plano.selo }], totalPagar),
          },
        ],
      },
    };
  });

  const opcoesAnos = Array.from({ length: modo === "novo" ? 36 : 41 }, (_, i) => (modo === "novo" ? i + 5 : i)).map((a) => ({ valor: String(a), rotulo: `${a} ${a === 1 ? "ano" : "anos"}` }));
  const opcoesMeses = Array.from({ length: 12 }, (_, i) => ({ valor: String(i), rotulo: `${i} ${i === 1 ? "mês" : "meses"}` }));

  return (
    <>
      <section className="sim-painel" aria-label="Simulador do crédito à habitação">
        <div className="sim-campos">
          <Seletor
            legenda="Simular"
            opcoes={[{ valor: "novo", rotulo: "Crédito novo" }, { valor: "curso", rotulo: "Crédito em curso" }]}
            valor={modo}
            onMudar={(v) => setModo(v as "novo" | "curso")}
          />
          <CampoValor
            rotulo={modo === "novo" ? "Montante do empréstimo" : "Capital em dívida"}
            valor={capital}
            onMudar={setCapital}
            unidade="€"
            maximo={1e8}
            info={modo === "curso" ? "Está no extrato do crédito ou na área do cliente do banco." : undefined}
          />
          <div className="sim-linha">
            <div className="sim-campo">
              <span className="sim-rotulo">{modo === "novo" ? "Prazo" : "Prazo restante"}</span>
              <ListaPendente rotulo={modo === "novo" ? "Prazo" : "Anos restantes"} mostrarRotulo={false} opcoes={opcoesAnos} valor={anos} onMudar={setAnos} />
            </div>
            {modo === "curso" && (
              <div className="sim-campo">
                <span className="sim-rotulo">e</span>
                <ListaPendente rotulo="Meses restantes" mostrarRotulo={false} opcoes={opcoesMeses} valor={mesesExtra} onMudar={setMesesExtra} />
              </div>
            )}
          </div>
          <Seletor
            legenda="Taxa de juro"
            opcoes={[{ valor: "variavel", rotulo: "Variável" }, { valor: "fixa", rotulo: "Fixa" }]}
            valor={tipoTaxa}
            onMudar={(v) => setTipoTaxa(v as "variavel" | "fixa")}
          />
          {tipoTaxa === "variavel" ? (
            <div className="sim-linha">
              <div className="sim-campo">
                <span className="sim-rotulo">
                  Euribor
                  {euriborEscolhida && (
                    <Info sobre="a Euribor">
                      {euriborEscolhida.nome}: <strong>{numero(euriborEscolhida.valor, 3)} %</strong>, média de {mesEuribor} (Banco Central
                      Europeu). É o indexante do contrato, revisto com a periodicidade do prazo escolhido.
                    </Info>
                  )}
                </span>
                <ListaPendente
                  rotulo="Indexante"
                  mostrarRotulo={false}
                  opcoes={euribor.map((e) => ({ valor: e.prazo, rotulo: `${e.prazo} meses` }))}
                  valor={indexante}
                  onMudar={setIndexante}
                />
              </div>
              <CampoValor rotulo="Spread" valor={spread} onMudar={setSpread} unidade="%" casas={2} maximo={20} info="A margem do banco, que se soma à Euribor. Está no contrato do crédito." />
            </div>
          ) : (
            <CampoValor
              rotulo="Taxa anual nominal (TAN)"
              valor={fixa}
              onMudar={setFixa}
              unidade="%"
              casas={2}
              maximo={30}
              info={referencia ? `Para comparar: ${referencia.texto} foi de ${numero(referencia.valor, 2)} % (${referencia.periodo}).` : undefined}
            />
          )}
          <Seletor
            legenda="Finalidade"
            opcoes={[{ valor: "propria", rotulo: "Habitação própria" }, { valor: "outra", rotulo: "Outra" }]}
            valor={finalidade}
            onMudar={(v) => setFinalidade(v as "propria" | "outra")}
            info="«Outra» é, por exemplo, comprar para arrendar: aí os juros pagam imposto do selo de 4 %."
          />
        </div>

        <div className="sim-resultado" aria-live="polite">
          <PartilharResultado />
          {!plano || tan === null ? (
            <p className="sim-frase">Preencha o montante e a taxa para ver a prestação.</p>
          ) : (
            <>
              <p className="sim-frase">Prestação mensal{tipoTaxa === "variavel" ? ", com a taxa de hoje" : ""}</p>
              <p className="sim-grande">
                <span className="numero">{numero(animado, 2)}</span>
                <span className="unidade">€</span>
              </p>
              <div className="sim-conta">
                <p className="sim-conta-linha">
                  <span>Taxa usada{tipoTaxa === "variavel" ? ` (${euriborEscolhida?.nome} + spread)` : ""}</span>
                  <span>{numero(tan, 3)} %</span>
                </p>
                <p className="sim-conta-linha">
                  <span>No 1.º mês: juros / capital</span>
                  <span>{euros(jurosPrimeiroMes)} / {euros(plano.prestacao - jurosPrimeiroMes)}</span>
                </p>
                {selo > 0 && (
                  <p className="sim-conta-linha"><span>Imposto do selo sobre os juros, no 1.º mês</span><span>{euros(jurosPrimeiroMes * selo)}</span></p>
                )}
                <p className="sim-conta-linha"><span>Juros até ao fim{selo > 0 ? ", com imposto do selo" : ""}</span><span>{euros(plano.juros + plano.selo)}</span></p>
                <p className="sim-conta-linha"><span>Total a pagar, capital e juros</span><span>{euros(capital! + plano.juros + plano.selo)}</span></p>
              </div>
              {tipoTaxa === "variavel" && (
                <p className="sim-grande-nota">
                  Na taxa variável, a prestação muda quando a Euribor é revista, a cada {indexante} {indexante === "1" ? "mês" : "meses"}.
                </p>
              )}
            </>
          )}
        </div>
      </section>

      {plano && tan !== null && (
        <section className="sim-secao" aria-labelledby="sim-se-mudar">
          <h2 id="sim-se-mudar">Efeito de uma alteração da taxa</h2>
          <p className="sim-sub">
            Arraste para ver a prestação com a taxa mais alta ou mais baixa, mantendo o capital e o prazo
            {modo === "curso" ? " que faltam" : ""}.
          </p>
          <div className="sim-variacao">
            <div className="sim-campo">
              <label className="sim-rotulo" htmlFor="sim-variacao">
                Variação da taxa: <strong>{pp(variacao)}</strong> (taxa de {numero(Math.max(0, tan + variacao), 3)} %)
              </label>
              <input
                id="sim-variacao"
                className="sim-deslizar"
                type="range"
                min={-3}
                max={3}
                step={0.25}
                value={variacao}
                onChange={(e) => setVariacao(Number(e.target.value))}
                style={{ "--p": `${((variacao + 3) / 6) * 100}%` } as React.CSSProperties}
              />
            </div>
            <div className="sim-variacao-resultado">
              <span className="sim-rotulo">Nova prestação</span>
              <strong>{euros(novaPrestacao)}</strong>
              <span className={diferenca > 0.004 ? "sim-mais" : diferenca < -0.004 ? "sim-menos" : ""}>
                {numeroComSinal(diferenca, 2)}{" "}€ por mês, {numeroComSinal(diferenca * 12, 2)}{" "}€ por ano
              </span>
            </div>
          </div>
          <div className="sim-tabela-caixa" tabIndex={0} role="region" aria-label="Tabela (desliza na horizontal)">
            <table className="sim-tabela">
              <caption>Prestação com outras taxas, no mesmo crédito.</caption>
              <thead>
                <tr>
                  <th scope="col">Variação</th>
                  <th scope="col">Taxa</th>
                  <th scope="col">Prestação</th>
                  <th scope="col">Diferença por mês</th>
                  <th scope="col" className="sim-so-largo">Por ano</th>
                </tr>
              </thead>
              <tbody>
                {VARIACOES.map((d) => {
                  const p = prestacaoCom(d);
                  const dif = p - prestacaoTotal;
                  return (
                    <tr key={d} data-no-periodo={d === variacao ? "" : undefined}>
                      <td className="sim-ano">{pp(d)}</td>
                      <td>{numero(Math.max(0, tan + d), 3)} %</td>
                      <td>{euros(p)}</td>
                      <td className={dif > 0 ? "sim-mais" : "sim-menos"}>{numeroComSinal(dif, 2)}{" "}€</td>
                      <td className="sim-so-largo">{numeroComSinal(dif * 12, 2)}{" "}€</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {plano && tan !== null && (
        <section className="sim-secao" aria-labelledby="sim-plano">
          <h2 id="sim-plano">Pagamentos ao longo do empréstimo<Info rotulo="Como se lê este gráfico"><Ler>Cada coluna é um ano do empréstimo e a altura é o valor pago nesse ano. A azul está a amortização do capital e a vermelho os juros. No início, os juros têm maior peso; com o tempo, o peso do capital aumenta.</Ler></Info></h2>
          <p className="sim-sub">
            Com a mesma taxa até ao fim: no início, a maior parte da prestação são juros; com o tempo, passa a ser capital.
          </p>
          <GraficoBarras
            rotulos={plano.anos.map((a) => `${a.ano}.º`)}
            series={[{ nome: "Capital", cor: "var(--s-pt)" }, { nome: selo > 0 ? "Juros e imposto do selo" : "Juros", cor: "var(--s-es)" }]}
            valores={plano.anos.map((a) => [a.capital, a.juros + a.selo])}
            rotulo={`Capital e juros pagos em cada ano do crédito, durante ${plano.anos.length} anos.`}
            extra={(i) => `Em dívida no fim do ano: ${euros(plano.anos[i].divida)}`}
          />
          <details className="por-distrito-valores">
            <summary>Plano de pagamentos anual</summary>
            <div className="sim-tabela-caixa" tabIndex={0} role="region" aria-label="Tabela (desliza na horizontal)">
              <table className="sim-tabela">
                <thead>
                  <tr>
                    <th scope="col">Ano do crédito</th>
                    <th scope="col">Capital pago</th>
                    <th scope="col">Juros{selo > 0 ? " e selo" : ""}</th>
                    <th scope="col">Em dívida no fim</th>
                  </tr>
                </thead>
                <tbody>
                  {plano.anos.map((a) => (
                    <tr key={a.ano}>
                      <td className="sim-ano">{a.ano}.º</td>
                      <td>{euros(a.capital)}</td>
                      <td>{euros(a.juros + a.selo)}</td>
                      <td>{euros(a.divida)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
      )}
    </>
  );
}
