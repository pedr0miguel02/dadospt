"use client";

/**
 * Simulador do IUC: o imposto anual de um carro ou de uma mota, com a conta parcela a parcela, o
 * mês em que se paga e a tabela do imposto à volta do veículo escolhido (o mesmo veículo noutros
 * escalões). As taxas estão em lib/iucCalc.ts.
 */
import { useMemo, useState } from "react";

import { ListaPendente } from "@/components/ListaPendente";
import { Seletor } from "@/components/Seletor";
import { numero } from "@/lib/formato";
import {
  ANO_TAXAS, B_CILINDRADA, B_CO2, calcularIUC, categoriaIUC, E_CILINDRADA, ISENCAO_DEFICIENCIA, NOMES_PERIODO_A,
  type Combustivel, type DadosIUC, type Norma, type Veiculo,
} from "@/lib/iucCalc";
import { useAnimado } from "@/lib/useAnimado";

import { Info, Ler } from "../Info";
import { CampoValor } from "./CampoValor";
import { PartilharResultado, useImagemSimulador } from "./PartilharResultado";
import type { Visual } from "@/lib/cartaoPartilha";
import { CORES_PARTES } from "@/lib/imagemSimuladores";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const euros = (v: number) => `${numero(v, 2)} €`;

/** Exemplos para começar: carregam todos os campos. */
const EXEMPLOS: { nome: string; d: Partial<DadosIUC> }[] = [
  { nome: "Utilitário a gasolina, 2021", d: { veiculo: "ligeiro", ano: 2021, mes: 4, combustivel: "gasolina", cilindrada: 999, co2: 118, norma: "WLTP" } },
  { nome: "Familiar a gasóleo, 2016", d: { veiculo: "ligeiro", ano: 2016, mes: 9, combustivel: "gasoleo", cilindrada: 1598, co2: 109, norma: "NEDC" } },
  { nome: "SUV a gasóleo, 2019", d: { veiculo: "ligeiro", ano: 2019, mes: 11, combustivel: "gasoleo", cilindrada: 1995, co2: 165, norma: "WLTP" } },
  { nome: "Automóvel de 2003", d: { veiculo: "ligeiro", ano: 2003, mes: 6, combustivel: "gasolina", cilindrada: 1390, co2: null } },
  { nome: "Motociclo de 125 cm³", d: { veiculo: "motociclo", ano: 2022, mes: 3, combustivel: "gasolina", cilindrada: 125, co2: null } },
];

export function SimuladorIuc() {
  const [veiculo, setVeiculo] = useState<Veiculo>("ligeiro");
  const [ano, setAno] = useState(String(ANO_TAXAS - 6));
  const [mes, setMes] = useState("5");
  const [combustivel, setCombustivel] = useState<Combustivel>("gasolina");
  const [cilindrada, setCilindrada] = useState<number | null>(1199);
  const [co2, setCo2] = useState<number | null>(125);
  const [norma, setNorma] = useState<Norma>("WLTP");
  const [deficiencia, setDeficiencia] = useState(false);

  const usar = (d: Partial<DadosIUC>) => {
    if (d.veiculo) setVeiculo(d.veiculo);
    if (d.ano) setAno(String(d.ano));
    if (d.mes) setMes(String(d.mes));
    if (d.combustivel) setCombustivel(d.combustivel);
    if (d.cilindrada !== undefined) setCilindrada(d.cilindrada);
    if (d.co2 !== undefined && d.co2 !== null) setCo2(d.co2);
    if (d.norma) setNorma(d.norma);
  };

  const categoria = categoriaIUC({ veiculo, ano: Number(ano), mes: Number(mes) });
  const pedeCO2 = categoria === "B" && combustivel !== "eletrico";
  const dados: DadosIUC | null =
    (cilindrada === null && combustivel !== "eletrico") || (pedeCO2 && co2 === null)
      ? null
      : { veiculo, ano: Number(ano), mes: Number(mes), combustivel, cilindrada: cilindrada ?? 0, co2, norma, deficiencia };
  const r = useMemo(() => (dados ? calcularIUC(dados) : null), [JSON.stringify(dados)]); // eslint-disable-line react-hooks/exhaustive-deps
  const animado = useAnimado(r?.total ?? 0);

  // A imagem para partilhar: o imposto em grande, as parcelas e o mês de pagamento
  useImagemSimulador(() => {
    if (!r) return null;
    const partes: Visual[] = [{
      tipo: "manchete",
      rotulo: `IUC de ${ANO_TAXAS}${r.categoria ? `, categoria ${r.categoria}` : ""}`,
      valor: numero(r.total, 2),
      sufixo: "€",
      frase: r.motivo ?? `Paga-se todos os anos até ao fim de **${MESES[r.mesPagamento - 1]}**, o mês da matrícula.`,
    }];
    const somaParcelas = r.parcelas.reduce((s, q) => s + q.valor, 0);
    if (!r.motivo && r.isencao <= 0 && r.parcelas.length > 1 && Math.abs(somaParcelas - r.total) < 0.01) {
      // Dentro da barra, a percentagem do total; o valor em euros fica na legenda
      partes.push({
        tipo: "fatias",
        titulo: "Cálculo do imposto",
        partes: r.parcelas.map((q, i) => ({
          rotulo: q.nome, valor: q.valor, texto: euros(q.valor), cor: CORES_PARTES[i % CORES_PARTES.length],
          dentro: `${numero((q.valor / r.total) * 100, 0)} %`, detalhe: `${numero((q.valor / r.total) * 100, 1)} %`,
        })),
      });
    }
    if (!r.motivo) {
      partes.push({ tipo: "escala", titulo: "Mês de pagamento", degraus: MESES.map((m) => ({ rotulo: `${m.slice(0, 3)}.` })), ativo: r.mesPagamento - 1, nota: "Pagar até ao fim do mês" });
    }
    return { visual: { tipo: "compor", partes } };
  });

  const anos = Array.from({ length: ANO_TAXAS - 1975 + 1 }, (_, i) => ANO_TAXAS - i).map((a) => ({ valor: String(a), rotulo: String(a) }));
  const opcoesMeses = MESES.map((m, i) => ({ valor: String(i + 1), rotulo: m.charAt(0).toUpperCase() + m.slice(1) }));

  return (
    <>
      <section className="sim-painel" aria-labelledby="sim-iuc-titulo">
        <header className="sim-painel-cabeca">
          <h2 id="sim-iuc-titulo">Simulador do IUC {ANO_TAXAS}</h2>
          <p>Com as taxas do Código do IUC em vigor em {ANO_TAXAS}, para automóveis ligeiros de passageiros e motociclos.</p>
        </header>
        <div className="sim-campos">
          <div className="sim-campo">
            <span className="sim-rotulo" id="iuc-exemplos">Exemplos</span>
            <div className="sim-atalhos" role="group" aria-labelledby="iuc-exemplos">
              {EXEMPLOS.map((x) => (
                <button key={x.nome} type="button" onClick={() => usar(x.d)}>{x.nome}</button>
              ))}
            </div>
          </div>
          <Seletor
            legenda="Veículo"
            opcoes={[{ valor: "ligeiro", rotulo: "Automóvel ligeiro" }, { valor: "motociclo", rotulo: "Motociclo" }]}
            valor={veiculo}
            onMudar={(v) => setVeiculo(v as Veiculo)}
            info="Automóvel ligeiro de passageiros ou de uso misto (até 2 500 kg). «Mota» inclui os motociclos, ciclomotores, triciclos e quadriciclos."
          />
          <div className="sim-linha">
            <div className="sim-campo">
              <span className="sim-rotulo">
                Primeira matrícula
                <Info sobre="a data da primeira matrícula">
                  A data da primeira matrícula em Portugal ou noutro país da União Europeia (ou do Espaço Económico Europeu). Está no certificado de matrícula. Determina a categoria do imposto: os carros matriculados até junho de 2007 estão na categoria
                  A; desde julho de 2007, na categoria B, que considera também as emissões de CO₂.
                </Info>
              </span>
              <ListaPendente rotulo="Mês da primeira matrícula" mostrarRotulo={false} opcoes={opcoesMeses} valor={mes} onMudar={setMes} />
            </div>
            <div className="sim-campo">
              <span className="sim-rotulo">Ano</span>
              <ListaPendente rotulo="Ano da primeira matrícula" mostrarRotulo={false} opcoes={anos} valor={ano} onMudar={setAno} procurar />
            </div>
          </div>
          <Seletor
            legenda="Combustível"
            opcoes={[
              { valor: "gasolina", rotulo: "Gasolina" },
              { valor: "gasoleo", rotulo: "Gasóleo" },
              { valor: "outro", rotulo: "GPL ou gás" },
              { valor: "eletrico", rotulo: "Elétrico" },
            ]}
            valor={combustivel}
            onMudar={(v) => setCombustivel(v as Combustivel)}
            info="Nos híbridos é considerado o combustível do motor (gasolina ou gasóleo). Os carros a gasóleo pagam ainda o adicional do IUC. Só os exclusivamente elétricos estão isentos."
          />
          {combustivel !== "eletrico" && (
            <div className="sim-linha">
              <CampoValor
                rotulo="Cilindrada"
                valor={cilindrada}
                onMudar={setCilindrada}
                unidade="cm³"
                casas={0}
                maximo={20000}
                info="Está no certificado de matrícula, no campo P.1."
              />
              {pedeCO2 && (
                <CampoValor
                  rotulo="Emissões de CO₂"
                  valor={co2}
                  onMudar={setCo2}
                  unidade="g/km"
                  casas={0}
                  maximo={1000}
                  info="Estão no certificado de matrícula, no campo V.7."
                />
              )}
            </div>
          )}
          {pedeCO2 && (
            <Seletor
              legenda="Medição do CO₂"
              opcoes={[{ valor: "WLTP", rotulo: "WLTP" }, { valor: "NEDC", rotulo: "NEDC" }]}
              valor={norma}
              onMudar={(v) => setNorma(v as Norma)}
              info="O método com que as emissões foram medidas na homologação. O WLTP é o mais recente (em geral, carros a partir de 2018 a 2019) e resulta em valores mais altos; por isso tem escalões próprios. O método está indicado no certificado de conformidade."
            />
          )}
          <Seletor
            legenda="Pessoa com deficiência"
            opcoes={[{ valor: "nao", rotulo: "Não" }, { valor: "sim", rotulo: "Sim" }]}
            valor={deficiencia ? "sim" : "nao"}
            onMudar={(v) => setDeficiencia(v === "sim")}
            info={`Com um grau de incapacidade de 60 % ou mais, há isenção até ${ISENCAO_DEFICIENCIA} € por ano, num só veículo por pessoa: nas categorias A e E e, na categoria B, até 180 g/km de CO₂ (NEDC) ou 205 g/km (WLTP). Pede-se no Portal das Finanças.`}
          />
        </div>

        <div className="sim-resultado" aria-live="polite">
          <PartilharResultado />
          {!r ? (
            <p className="sim-frase">Escreva a cilindrada{pedeCO2 ? " e as emissões de CO₂" : ""} para ver o imposto.</p>
          ) : (
            <>
              <p className="sim-frase">
                IUC de {ANO_TAXAS}
                {r.categoria && <span className="iuc-categoria">Categoria {r.categoria}</span>}
              </p>
              <p className="sim-grande">
                <span className="numero">{numero(animado, 2)}</span>
                <span className="unidade">€</span>
              </p>
              {r.motivo ? (
                <p className="sim-grande-nota">{r.motivo}</p>
              ) : (
                <>
                  <div className="sim-conta">
                    {r.parcelas.map((p) => (
                      <p key={p.nome} className="sim-conta-linha">
                        <span>{p.nome}{p.detalhe && <small className="iuc-detalhe"> {p.detalhe}</small>}</span>
                        <span>{p.nome.startsWith("Coeficiente") ? "+ " : ""}{euros(p.valor)}</span>
                      </p>
                    ))}
                    {r.isencao > 0 && (
                      <p className="sim-conta-linha"><span>Isenção (deficiência)</span><span>− {euros(r.isencao)}</span></p>
                    )}
                    <p className="sim-conta-linha"><span>Total por ano</span><span>{euros(r.total)}</span></p>
                  </div>
                  <MesPagamento mes={r.mesPagamento} />
                </>
              )}
            </>
          )}
        </div>
      </section>

      {r && r.categoria && !r.motivo && dados && <Escaloes d={dados} categoria={r.categoria} />}
    </>
  );
}

/** O ano em fila, com o mês do pagamento aceso: o IUC paga-se no mês da matrícula. */
function MesPagamento({ mes }: { mes: number }) {
  return (
    <div className="iuc-mes">
      <p className="sim-grande-nota">
        Paga-se todos os anos até ao fim de <strong>{MESES[mes - 1]}</strong>, o mês da matrícula.
        <Info sobre="o prazo de pagamento">
          O imposto é devido por cada ano a contar da data da matrícula e paga-se no Portal das Finanças (ou numa repartição), até ao
          último dia do mês da matrícula. A Autoridade Tributária não envia aviso de pagamento por carta.
        </Info>
      </p>
      <ol className="iuc-meses" aria-hidden="true">
        {MESES.map((m, i) => <li key={m} data-pago={i + 1 === mes ? "" : undefined}>{m.slice(0, 3)}</li>)}
      </ol>
    </div>
  );
}

/**
 * O imposto do mesmo veículo noutros escalões: na categoria B, a grelha cilindrada × CO₂ (com o
 * mesmo ano e combustível); nas categorias A e E, os escalões de cilindrada por período da matrícula.
 */
function Escaloes({ d, categoria }: { d: DadosIUC; categoria: "A" | "B" | "E" }) {
  const total = (x: Partial<DadosIUC>) => calcularIUC({ ...d, deficiencia: false, ...x }).total;
  let linhas: { nome: string; valores: number[]; atual: number }[] = [];
  let colunas: string[] = [];
  let atualLinha = -1;
  let legenda = "";
  if (categoria === "B") {
    const co2Rep = B_CO2.map((x, j) => (j === 0 ? x[d.norma] : Number.isFinite(x[d.norma]) ? x[d.norma] : B_CO2[j - 1][d.norma] + 1));
    colunas = B_CO2.map((x, j) => {
      const ante = j === 0 ? 0 : B_CO2[j - 1][d.norma];
      return j === 0 ? `Até ${x[d.norma]}` : Number.isFinite(x[d.norma]) ? `${ante + 1} a ${x[d.norma]}` : `Mais de ${ante}`;
    });
    const cilRep = B_CILINDRADA.map((x, k) => (Number.isFinite(x.ate) ? x.ate : B_CILINDRADA[k - 1].ate + 1));
    const jAtual = B_CO2.findIndex((x) => (d.co2 ?? 0) <= x[d.norma]);
    atualLinha = B_CILINDRADA.findIndex((x) => d.cilindrada <= x.ate);
    linhas = B_CILINDRADA.map((x, k) => ({ nome: x.nome, valores: co2Rep.map((v) => total({ cilindrada: cilRep[k], co2: v })), atual: k === atualLinha ? jAtual : -1 }));
    legenda = `IUC por ano, em euros, de um carro ${d.combustivel === "gasoleo" ? "a gasóleo" : d.combustivel === "outro" ? "a GPL ou gás" : "a gasolina"} matriculado em ${d.ano}, por cilindrada (linhas) e emissões de CO₂ em g/km ${d.norma} (colunas).`;
  } else if (categoria === "E") {
    colunas = ["Matrícula de 1992 a 1996", "Matrícula posterior a 1996"];
    const reps = E_CILINDRADA.map((x, k) => (Number.isFinite(x.ate) ? x.ate : E_CILINDRADA[k - 1].ate + 1));
    atualLinha = E_CILINDRADA.findIndex((x) => d.cilindrada <= x.ate);
    linhas = E_CILINDRADA.map((x, k) => ({ nome: x.nome, valores: [total({ cilindrada: reps[k], ano: 1995 }), total({ cilindrada: reps[k], ano: 2000 })], atual: k === atualLinha ? (d.ano > 1996 ? 1 : 0) : -1 }));
    legenda = "IUC por ano, em euros, de uma mota, por cilindrada (linhas) e período da primeira matrícula (colunas).";
  } else {
    const gasolina = d.combustivel === "gasolina";
    const bandas = gasolina
      ? [["Até 1 000 cm³", 1000], ["1 001 a 1 300 cm³", 1300], ["1 301 a 1 750 cm³", 1750], ["1 751 a 2 600 cm³", 2600], ["2 601 a 3 500 cm³", 3500], ["Mais de 3 500 cm³", 3501]]
      : [["Até 1 500 cm³", 1500], ["1 501 a 2 000 cm³", 2000], ["2 001 a 3 000 cm³", 3000], ["Mais de 3 000 cm³", 3001]];
    colunas = [...NOMES_PERIODO_A].reverse().map((n) => `Matrícula ${n}`);
    const anosRep = [1985, 1992, 2000];
    atualLinha = bandas.findIndex(([, ate], k) => d.cilindrada <= Number(ate) || k === bandas.length - 1);
    const p = d.ano > 1995 ? 2 : d.ano >= 1990 ? 1 : 0;
    linhas = bandas.map(([nome, ate], k) => ({ nome: String(nome), valores: anosRep.map((a) => total({ cilindrada: Number(ate), ano: a })), atual: k === atualLinha ? p : -1 }));
    legenda = `IUC por ano, em euros, de um carro ${gasolina ? "a gasolina" : d.combustivel === "gasoleo" ? "a gasóleo (com o adicional)" : "a GPL ou gás"} da categoria A, por cilindrada (linhas) e período da primeira matrícula (colunas).`;
  }
  const maximo = Math.max(...linhas.flatMap((l) => l.valores), 1);
  return (
    <section className="sim-secao" aria-labelledby="iuc-escaloes">
      <h2 id="iuc-escaloes">
        O mesmo {categoria === "E" ? "veículo" : "carro"} noutros escalões
        <Info sobre="esta tabela"><Ler>Tabela do imposto para veículos próximos do escolhido: cada célula é o IUC por ano com o mesmo
          {categoria === "B" ? " ano da matrícula e combustível" : " combustível"}, noutra cilindrada
          {categoria === "B" ? " e noutras emissões" : " e noutro período da matrícula"}. A célula assinalada é a do veículo indicado; a cor é
          mais forte onde o imposto é mais alto.</Ler></Info>
      </h2>
      <div className="sim-tabela-caixa" tabIndex={0} role="region" aria-label="Tabela (desliza na horizontal)">
        <table className="sim-tabela iuc-grelha">
          <caption className="sr-only">{legenda}</caption>
          <thead>
            <tr>
              <th scope="col">{categoria === "B" ? `CO₂ (${d.norma})` : "Cilindrada"}</th>
              {colunas.map((col) => <th key={col} scope="col">{col}</th>)}
            </tr>
          </thead>
          <tbody>
            {linhas.map((l, k) => (
              <tr key={l.nome} data-atual={k === atualLinha ? "" : undefined}>
                <th scope="row">{l.nome}</th>
                {l.valores.map((v, j) => (
                  <td key={j} data-atual={j === l.atual ? "" : undefined} style={{ "--peso": (v / maximo).toFixed(3) } as React.CSSProperties}>
                    {numero(v, 2)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
