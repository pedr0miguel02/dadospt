"use client";

/**
 * Simulador do salário líquido: o líquido a receber por mês, nos meses dos subsídios e por ano,
 * apresentado como um recibo de vencimento; comparação de duas propostas; efeito de um aumento;
 * e a remuneração base a pedir para receber um dado líquido.
 */
import { useEffect, useId, useMemo, useState } from "react";

import { ListaPendente } from "@/components/ListaPendente";
import { Mosaico, type CorMosaico } from "@/components/graficos/Mosaico";
import { Seletor } from "@/components/Seletor";
import { guardarEndereco } from "@/lib/endereco";
import { numero, numeroComSinal } from "@/lib/formato";
import {
  brutoPara, calcularAno, calcularMes, EXTRAS, IRS_JOVEM, IRS_JOVEM_VEZES_IAS, MES_FERIAS, MES_NATAL, MES_SEM_TRABALHO,
  PREMIO_LIMITE_ISENCAO, REGRAS, retencaoAno, TAXA_SS, TAXA_SS_EMPRESA, TAXA_SS_EMPRESA_DEFICIENCIA, valorHora,
  type Ano, type Duodecimos, type Mes, type Pessoa, type Regiao, type Situacao, type TipoPremio,
} from "@/lib/salarioCalc";
import { useAnimado } from "@/lib/useAnimado";

import { Info, Ler } from "../Info";
import { CampoValor } from "./CampoValor";
import { PartilharResultado, useImagemSimulador } from "./PartilharResultado";

const euros = (v: number) => `${numero(v, 2)} €`;
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SITUACOES: { valor: Situacao; rotulo: string }[] = [
  { valor: "nao-casado", rotulo: "Não casado" },
  { valor: "casado-dois", rotulo: "Casado, dois titulares" },
  { valor: "casado-unico", rotulo: "Casado, único titular" },
];
const REGIOES: { valor: Regiao; rotulo: string; onde: string }[] = [
  { valor: "continente", rotulo: "Continente", onde: "no continente" },
  { valor: "acores", rotulo: "Açores", onde: "nos Açores" },
  { valor: "madeira", rotulo: "Madeira", onde: "na Madeira" },
];
const TIPOS_PREMIO: { valor: TipoPremio; rotulo: string }[] = [
  { valor: "regular", rotulo: "Regular, com critérios fixos" },
  { valor: "ocasional", rotulo: "Ocasional" },
  { valor: "isento", rotulo: "Ocasional, isento até 6 %" },
];
/** Subsídio de alimentação: em cartão, pago com a remuneração, ou nenhum. */
type FormaAlimentacao = "cartao" | "dinheiro" | "nenhum";
const FORMAS_ALIMENTACAO: { valor: FormaAlimentacao; rotulo: string }[] = [
  { valor: "cartao", rotulo: "Em cartão" },
  { valor: "dinheiro", rotulo: "Com a remuneração" },
  { valor: "nenhum", rotulo: "Sem subsídio" },
];
const SIM_NAO = [{ valor: "nao", rotulo: "Não" }, { valor: "sim", rotulo: "Sim" }];
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const taxaTexto = (t: number) => `${numero(t * 100, t === TAXA_SS_EMPRESA ? 2 : 1)} %`;

/** Um valor em euros que desliza para o novo número quando muda. */
function Euros({ v, sinal = false }: { v: number; sinal?: boolean }) {
  const a = useAnimado(v);
  return <>{sinal ? numeroComSinal(a, 2) : numero(a, 2)}{" "}€</>;
}

/** Converte a forma escolhida nos campos do cálculo. */
function alimentacaoDe(forma: FormaAlimentacao, valor: number | null): Pick<Pessoa, "alimentacao" | "formaAlimentacao"> {
  return { alimentacao: forma === "nenhum" ? 0 : (valor ?? 0), formaAlimentacao: forma === "dinheiro" ? "dinheiro" : "cartao" };
}

interface Proposta { bruto: number | null; alimentacao: number | null; forma: FormaAlimentacao }

export function SimuladorSalario({ anos }: { anos: string[] }) {
  const [ano, setAno] = useState(anos[0]);
  const [bruto, setBruto] = useState<number | null>(1500);
  const [situacao, setSituacao] = useState<Situacao>("nao-casado");
  const [dependentes, setDependentes] = useState("0");
  const [alimentacao, setAlimentacao] = useState<number | null>(10);
  const [forma, setForma] = useState<FormaAlimentacao>("cartao");
  const [dias, setDias] = useState("22");
  const [duodecimos, setDuodecimos] = useState<Duodecimos>("nao");
  const [regiao, setRegiao] = useState<Regiao>("continente");
  const [jovem, setJovem] = useState("0");
  const [deficiencia, setDeficiencia] = useState(false);
  const [ssReduzida, setSsReduzida] = useState(false);
  const [depDeficiencia, setDepDeficiencia] = useState("0");
  const [conjugeDeficiencia, setConjugeDeficiencia] = useState(false);
  const [horasUteis, setHorasUteis] = useState<number | null>(null);
  const [diasSuplementar, setDiasSuplementar] = useState<number | null>(null);
  const [horasDescanso, setHorasDescanso] = useState<number | null>(null);
  const [horasSemana, setHorasSemana] = useState("40");
  const [premio, setPremio] = useState<number | null>(null);
  const [premioMes, setPremioMes] = useState("3");
  const [premioTipo, setPremioTipo] = useState<TipoPremio>("ocasional");
  const [outros, setOutros] = useState<number | null>(null);

  // Ligação partilhável
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const b = Number(q.get("bruto"));
    if (q.get("bruto") && Number.isFinite(b) && b >= 0) setBruto(b);
    if (q.get("ano") && anos.includes(q.get("ano")!)) setAno(q.get("ano")!);
  }, [anos]);
  useEffect(() => {
    if (bruto === null) return;
    guardarEndereco(`${window.location.pathname}?bruto=${bruto}&ano=${ano}`);
  }, [bruto, ano]);

  const regras = REGRAS[ano];
  const nDependentes = Number(dependentes);
  const base: Omit<Pessoa, "bruto"> = {
    ...EXTRAS,
    ano, situacao, dependentes: nDependentes, ...alimentacaoDe(forma, alimentacao), dias: Number(dias), duodecimos,
    regiao,
    jovem: Number(jovem),
    deficiencia,
    ssEmpresaReduzida: deficiencia && ssReduzida,
    dependentesDeficiencia: Math.min(Number(depDeficiencia), nDependentes),
    conjugeDeficiencia: situacao === "casado-unico" && conjugeDeficiencia,
    horasUteis: horasUteis ?? 0,
    diasSuplementar: diasSuplementar ?? 0,
    horasDescanso: horasDescanso ?? 0,
    horasSemana: Number(horasSemana),
    premio: premio ?? 0,
    premioMes: Number(premioMes),
    premioTipo,
    outrosDescontos: outros ?? 0,
  };
  const pessoa: Pessoa | null = bruto === null ? null : { ...base, bruto };
  const mes = pessoa ? calcularMes(pessoa, null) : null;
  const chave = JSON.stringify(pessoa);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const anual = useMemo(() => (pessoa ? calcularAno(pessoa) : null), [chave]);
  const taxaIRS = mes && pessoa ? retencaoAno(pessoa.bruto + mes.alimentacaoTributavel, pessoa, ano) : null;
  const ondeVive = REGIOES.find((r) => r.valor === regiao)!.onde;
  const taxaEmpresa = base.ssEmpresaReduzida ? TAXA_SS_EMPRESA_DEFICIENCIA : TAXA_SS_EMPRESA;
  const horasMes = base.horasUteis + base.horasDescanso;

  // A imagem para partilhar: o líquido em grande e o gasto da empresa repartido, como em «Distribuição do custo total»
  useImagemSimulador(() => {
    if (!mes || !anual) return null;
    const dinheiro = anual.alimentacao - anual.cartao;
    const total = anual.custoEmpresa || 1;
    // As mesmas partes, cores e grupos de «Distribuição do custo total» (DestinoDinheiro, mais abaixo)
    const partes = [
      { rotulo: "Remuneração líquida", valor: anual.naConta - dinheiro, cor: "#1764f2", grupo: "Trabalhador" },
      { rotulo: "Subsídio de alimentação", valor: dinheiro + anual.cartao, cor: "#8fa6ea", grupo: "Trabalhador" },
      { rotulo: "Outros descontos", valor: anual.outros, cor: "#6f7a96", grupo: "Trabalhador" },
      { rotulo: "IRS retido na fonte", valor: anual.irs, cor: "#b23a26", grupo: "Estado" },
      { rotulo: `Segurança Social do trabalhador (${numero(TAXA_SS * 100, 0)} %)`, valor: anual.ss, cor: "#f2593d", grupo: "Estado" },
      { rotulo: `Segurança Social da empresa (${taxaTexto(taxaEmpresa)})`, valor: anual.ssEmpresa, cor: "#f2a48e", grupo: "Estado" },
    ].filter((f) => f.valor > 0.004).map((f) => ({
      ...f,
      texto: euros(f.valor),
      detalhe: `${numero((f.valor / total) * 100, 1)} %`,
      dentro: `${numero((f.valor / total) * 100, 0)} %`,
    }));
    return {
      visual: {
        tipo: "compor",
        partes: [
          {
            tipo: "manchete",
            rotulo: `Líquido a receber por mês, em ${ano}`,
            valor: numero(mes.naConta, 2),
            sufixo: "€",
            frase: mes.cartao > 0 ? `Mais **${euros(mes.cartao)}** por mês de subsídio de alimentação em cartão (${euros(anual.cartao)} por ano).` : undefined,
            lado: [
              { rotulo: "Líquido a receber por ano", valor: euros(anual.naConta) },
              { rotulo: "Gasto total para a empresa, por ano", valor: euros(anual.custoEmpresa) },
            ],
          },
          {
            tipo: "fatias",
            titulo: `Distribuição do custo total da empresa num ano (${euros(anual.custoEmpresa)})`,
            partes,
            colunas: 3,
            grupos: [{ nome: "Trabalhador", cor: "#1764f2" }, { nome: "Estado", cor: "#f2593d" }],
          },
        ],
      },
    };
  });

  return (
    <>
      {regras.provisorio && (
        <p className="sim-aviso sim-aviso-forte" role="note">
          <strong>{ano}: provisório.</strong> As tabelas de retenção de {ano} ainda não foram publicadas; até à publicação, o simulador usa as de {String(Number(ano) - 1)}. O cálculo já inclui o salário mínimo de{" "}
          {numero(regras.salarioMinimo[regiao], regras.salarioMinimo[regiao] % 1 ? 2 : 0)}{" "}€, que fica sem retenção de IRS (como
          nas tabelas de cada ano), e os limites do subsídio de alimentação anunciados para {ano}. Os valores serão atualizados com a publicação das tabelas oficiais.
        </p>
      )}
      <section className="sim-painel" aria-labelledby="sim-sal-titulo">
        <header className="sim-painel-cabeca">
          <h2 id="sim-sal-titulo">Simulador do salário líquido {ano}{regras.provisorio ? " (provisório)" : ""}</h2>
          <p>
            {regras.provisorio ? `Com as tabelas de retenção de ${Number(ano) - 1}, enquanto as de ${ano} não forem publicadas.` : "Com as tabelas de retenção de IRS em vigor."}{" "}
            Trabalhador por conta de outrem, residente {ondeVive}.
          </p>
        </header>
        <div className="sim-campos">
          <Seletor
            legenda="Ano"
            opcoes={anos.map((a) => ({ valor: a, rotulo: REGRAS[a].provisorio ? `${a} (provisório)` : a }))}
            valor={ano}
            onMudar={setAno}
          />
          <Seletor legenda="Residência" opcoes={REGIOES} valor={regiao} onMudar={(v) => setRegiao(v as Regiao)} />
          <CampoValor rotulo="Remuneração base bruta, por mês" valor={bruto} onMudar={setBruto} unidade="€" maximo={100000} />
          <div className="sim-linha">
            <div className="sim-campo">
              <span className="sim-rotulo">
                Situação
                <Info sobre="a situação">
                  Casados e unidos de facto: «dois titulares» quando os dois têm rendimentos; «único titular» só quando o outro não
                  tem rendimentos, ou quando um ganha 95 % ou mais do total do casal.
                </Info>
              </span>
              <ListaPendente rotulo="Situação" mostrarRotulo={false} opcoes={SITUACOES} valor={situacao} onMudar={(v) => setSituacao(v as Situacao)} />
            </div>
            <div className="sim-campo">
              <span className="sim-rotulo">Dependentes</span>
              <ListaPendente
                rotulo="Dependentes"
                mostrarRotulo={false}
                opcoes={Array.from({ length: 7 }, (_, i) => ({ valor: String(i), rotulo: i === 0 ? "Nenhum" : String(i) }))}
                valor={dependentes}
                onMudar={setDependentes}
              />
            </div>
          </div>
          <Seletor
            legenda="Subsídio de alimentação"
            opcoes={FORMAS_ALIMENTACAO}
            valor={forma}
            onMudar={(v) => setForma(v as FormaAlimentacao)}
            info={<>
              Sem IRS nem Segurança Social até {numero(regras.alimentacao.dinheiro, 2)}{" "}€ por dia com a remuneração e{" "}
              {numero(regras.alimentacao.cartao, 3)}{" "}€ em cartão ou vale, em {ano}; o valor acima destes limites é tratado como remuneração.
            </>}
          />
          {forma !== "nenhum" && (
            <>
              <div className="sim-linha">
                <CampoValor rotulo="Valor por dia" valor={alimentacao} onMudar={setAlimentacao} unidade="€" maximo={100} />
                <div className="sim-campo">
                  <span className="sim-rotulo">Dias por mês</span>
                  <ListaPendente
                    rotulo="Dias por mês"
                    mostrarRotulo={false}
                    opcoes={Array.from({ length: 24 }, (_, i) => ({ valor: String(i), rotulo: `${i} ${i === 1 ? "dia" : "dias"}` }))}
                    valor={dias}
                    onMudar={setDias}
                  />
                </div>
              </div>
            </>
          )}
          <div className="sim-campo">
            <span className="sim-rotulo">Subsídios de férias e de Natal</span>
            <ListaPendente
              rotulo="Subsídios de férias e de Natal"
              mostrarRotulo={false}
              opcoes={[
                { valor: "nao", rotulo: "Pagos por inteiro" },
                { valor: "metade", rotulo: "Metade em duodécimos" },
                { valor: "todos", rotulo: "Todos em duodécimos" },
              ]}
              valor={duodecimos}
              onMudar={(v) => setDuodecimos(v as Duodecimos)}
            />
          </div>

          <div className="sim-extras">
            <span className="sim-rotulo">Outras situações</span>
            <div className="sim-extras-lista">
              <Extra titulo="IRS Jovem" estado={Number(jovem) > 0 ? IRS_JOVEM[Number(jovem)].rotulo.replace(/^.*\((.*)\)$/, "$1 isento") : "Não"} ativo={Number(jovem) > 0}>
                <div className="sim-campo">
                  <span className="sim-rotulo">
                    Fase
                    <Info sobre="o IRS Jovem">
                      Até aos 35 anos, sem ser dependente, nos 10 primeiros anos com rendimentos de trabalho. Isenta até{" "}
                      {IRS_JOVEM_VEZES_IAS} vezes o IAS por ano ({euros(IRS_JOVEM_VEZES_IAS * regras.ias)} em {ano}
                      {regras.iasProvisorio ? ", com o IAS previsto" : ""}). A empresa só o aplica se o trabalhador indicar a fase em que está. A retenção usa a taxa correspondente à remuneração total, mas incide apenas sobre a parte não isenta.
                    </Info>
                  </span>
                  <ListaPendente rotulo="Fase do IRS Jovem" mostrarRotulo={false} opcoes={IRS_JOVEM.map((j) => ({ valor: j.valor, rotulo: j.rotulo }))} valor={jovem} onMudar={setJovem} />
                </div>
              </Extra>

              <Extra
                titulo="Deficiência (60 % ou mais)"
                estado={[deficiencia && "titular", base.dependentesDeficiencia > 0 && `${base.dependentesDeficiencia} ${base.dependentesDeficiencia === 1 ? "dependente" : "dependentes"}`, base.conjugeDeficiencia && "cônjuge"].filter(Boolean).join(", ") || "Não"}
                ativo={deficiencia || base.dependentesDeficiencia > 0 || base.conjugeDeficiencia}
              >
                <Seletor
                  legenda="Titular"
                  opcoes={SIM_NAO}
                  valor={deficiencia ? "sim" : "nao"}
                  onMudar={(v) => setDeficiencia(v === "sim")}
                  info={<>
                    Com deficiência, a retenção usa as tabelas IV a VII. Cada dependente com deficiência reduz a retenção em mais{" "}
                    {situacao === "casado-dois" ? "42,41" : "84,82"}{" "}€ por mês{situacao === "casado-unico" ? "; o cônjuge, mais 135,71 €" : ""}.
                  </>}
                />
                {deficiencia && (
                  <>
                    <Seletor
                      legenda="Segurança Social da empresa"
                      opcoes={[{ valor: "geral", rotulo: taxaTexto(TAXA_SS_EMPRESA) }, { valor: "reduzida", rotulo: taxaTexto(TAXA_SS_EMPRESA_DEFICIENCIA) }]}
                      valor={ssReduzida ? "reduzida" : "geral"}
                      onMudar={(v) => setSsReduzida(v === "reduzida")}
                      info={<>
                        A taxa de {taxaTexto(TAXA_SS_EMPRESA_DEFICIENCIA)} é uma redução que a empresa pode ter num contrato sem termo,
                        quando a capacidade de trabalho é inferior a 80 %. A contribuição do trabalhador mantém-se em 11 %.
                      </>}
                    />
                  </>
                )}
                {nDependentes > 0 && (
                  <div className="sim-campo">
                    <span className="sim-rotulo">Dependentes com deficiência</span>
                    <ListaPendente
                      rotulo="Dependentes com deficiência"
                      mostrarRotulo={false}
                      opcoes={Array.from({ length: nDependentes + 1 }, (_, i) => ({ valor: String(i), rotulo: i === 0 ? "Nenhum" : String(i) }))}
                      valor={String(base.dependentesDeficiencia)}
                      onMudar={setDepDeficiencia}
                    />
                  </div>
                )}
                {situacao === "casado-unico" && (
                  <Seletor legenda="Cônjuge, sem rendimentos" opcoes={SIM_NAO} valor={conjugeDeficiencia ? "sim" : "nao"} onMudar={(v) => setConjugeDeficiencia(v === "sim")} />
                )}
              </Extra>

              <Extra titulo="Trabalho suplementar" estado={horasMes > 0 ? `${numero(horasMes, horasMes % 1 ? 1 : 0)} h por mês` : "Não"} ativo={horasMes > 0}>
                <div className="sim-linha">
                  <CampoValor
                    rotulo="Horas em dias úteis, por mês"
                    valor={horasUteis}
                    onMudar={setHorasUteis}
                    unidade="h"
                    casas={1}
                    maximo={200}
                    info={<>
                      Valor da hora {euros(valorHora({ bruto: bruto ?? 0, horasSemana: Number(horasSemana) }))}: remuneração × 12 ÷ (52 ×{" "}
                      {horasSemana}{" "}horas). Em dia útil, mais 25 % na primeira hora de cada dia e 37,5 % nas seguintes; em descanso
                      ou feriado, mais 50 %. Acima das 100 horas no ano, 50 %, 75 % e 100 %. Se não indicar os dias, são consideradas 2 horas por dia, o máximo legal. A retenção de IRS é feita em separado, a metade da taxa efetiva do mês, e há desconto para a Segurança Social. No total anual são considerados 11 meses.
                    </>}
                  />
                  <CampoValor rotulo="Número de dias" valor={diasSuplementar} onMudar={setDiasSuplementar} unidade="dias" casas={0} maximo={31} />
                </div>
                <div className="sim-linha">
                  <CampoValor rotulo="Horas em descanso ou feriado" valor={horasDescanso} onMudar={setHorasDescanso} unidade="h" casas={1} maximo={200} />
                  <div className="sim-campo">
                    <span className="sim-rotulo">Horário semanal</span>
                    <ListaPendente
                      rotulo="Horário semanal"
                      mostrarRotulo={false}
                      opcoes={[35, 36, 37, 38, 39, 40].map((h) => ({ valor: String(h), rotulo: `${h} horas` }))}
                      valor={horasSemana}
                      onMudar={setHorasSemana}
                    />
                  </div>
                </div>
              </Extra>

              <Extra titulo="Prémio" estado={base.premio > 0 ? `${euros(base.premio)} em ${MESES[base.premioMes - 1]}` : "Não"} ativo={base.premio > 0}>
                <div className="sim-linha">
                  <CampoValor rotulo="Valor bruto" valor={premio} onMudar={setPremio} unidade="€" maximo={1000000} />
                  <div className="sim-campo">
                    <span className="sim-rotulo">Pago em</span>
                    <ListaPendente rotulo="Mês do prémio" mostrarRotulo={false} opcoes={MESES.map((m, i) => ({ valor: String(i + 1), rotulo: maiuscula(m) }))} valor={premioMes} onMudar={setPremioMes} />
                  </div>
                </div>
                <div className="sim-campo">
                  <span className="sim-rotulo">
                    Tipo
                    <Info sobre="o tipo de prémio">
                      {premioTipo === "regular" && "Soma-se à remuneração do mês para a retenção de IRS e desconta Segurança Social, por ser uma prestação com caráter regular."}
                      {premioTipo === "ocasional" && "Soma-se à remuneração do mês para a retenção de IRS. Sem caráter regular, não desconta Segurança Social."}
                      {premioTipo === "isento" &&
                        `Sem IRS nem Segurança Social até 6 % da remuneração base anual (${euros(PREMIO_LIMITE_ISENCAO * 14 * (bruto ?? 0))}), se a empresa fizer o aumento salarial que o Estatuto dos Benefícios Fiscais exige (artigo 19.º-B${ano === "2026" ? ", 4,6 % em 2026" : ""}). O valor acima deste limite paga IRS.`}
                    </Info>
                  </span>
                  <ListaPendente rotulo="Tipo de prémio" mostrarRotulo={false} opcoes={TIPOS_PREMIO} valor={premioTipo} onMudar={(v) => setPremioTipo(v as TipoPremio)} />
                </div>
              </Extra>

              <Extra titulo="Outros descontos" estado={base.outrosDescontos > 0 ? `${euros(base.outrosDescontos)} por mês` : "Não"} ativo={base.outrosDescontos > 0}>
                <CampoValor
                  rotulo="Por mês"
                  valor={outros}
                  onMudar={setOutros}
                  unidade="€"
                  maximo={100000}
                  info={<>
                    Por exemplo, a quota sindical (muitas vezes 1 % da remuneração{bruto ? `, ${euros(bruto * 0.01)}` : ""}) ou um seguro
                    pago pelo trabalhador. São descontados do valor líquido e não alteram a retenção de IRS; a quota sindical é considerada na declaração anual.
                  </>}
                />
              </Extra>
            </div>
          </div>
        </div>

        <div className="sim-resultado sim-recibo" aria-live="polite">
          <PartilharResultado />
          {!mes || !pessoa || !anual || !taxaIRS ? (
            <p className="sim-frase">Escreva a remuneração base para ver o líquido.</p>
          ) : (
            <Recibo pessoa={pessoa} mes={mes} anual={anual} taxaIRS={taxaIRS} />
          )}
        </div>
      </section>

      {anual && mes && <DestinoDinheiro ano={anual} mes={mes} taxaEmpresa={taxaEmpresa} />}

      {anual && pessoa && (
        <section className="sim-secao" aria-labelledby="sim-meses">
          <h2 id="sim-meses">Valores por mês</h2>
          <p className="sim-sub">
            O ano de {ano}, com o subsídio de férias em {MESES[MES_FERIAS - 1]}, o de Natal em {MESES[MES_NATAL - 1]} e um mês sem
            subsídio de alimentação{horasMes > 0 ? " nem trabalho suplementar" : ""}, o das férias (aqui, {MESES[MES_SEM_TRABALHO - 1]}).
            {anual.horasSuplementares > 100 && " As horas suplementares acima das 100 no ano são pagas com acréscimos maiores."}
            {regras.mesMetade && ` Em ${MESES[regras.mesMetade - 1]} de ${ano}, a retenção de IRS foi metade, para compensar a descida das taxas desse ano.`}
          </p>
          <div className="sim-tabela-caixa" tabIndex={0} role="region" aria-label="Tabela (desliza na horizontal)">
            <table className="sim-tabela sim-justa">
              <thead>
                <tr>
                  <th scope="col">Mês</th>
                  <th scope="col">Total ilíquido</th>
                  <th scope="col">IRS</th>
                  <th scope="col" className="sim-so-largo">Segurança Social</th>
                  <th scope="col">Líquido a receber</th>
                  {anual.cartao > 0 && <th scope="col" className="sim-so-largo">Subsídio de alimentação (cartão)</th>}
                  <th scope="col" className="sim-so-largo">Gasto total da empresa</th>
                </tr>
              </thead>
              <tbody>
                {anual.meses.map((m) => (
                  <tr key={m.mes} data-no-periodo={m.subsidio > 0 || m.metade || m.premio > 0 ? "" : undefined}>
                    <td className="sim-ano">
                      {maiuscula(MESES[m.mes - 1])}
                      {m.nomeSubsidio && <span className="sim-etiqueta">com {m.nomeSubsidio}</span>}
                      {m.premio > 0 && <span className="sim-etiqueta">com prémio</span>}
                      {m.metade && <span className="sim-etiqueta">retenção a metade</span>}
                    </td>
                    <td>{euros(totalIliquido(m))}</td>
                    <td>{euros(m.irs)}</td>
                    <td className="sim-so-largo">{euros(m.ss)}</td>
                    <td>{euros(m.naConta)}</td>
                    {anual.cartao > 0 && <td className="sim-so-largo">{euros(m.cartao)}</td>}
                    <td className="sim-so-largo">{euros(m.custoEmpresa)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td className="sim-ano">Ano</td>
                  <td>{euros(anual.meses.reduce((a, m) => a + totalIliquido(m), 0))}</td>
                  <td>{euros(anual.irs)}</td>
                  <td className="sim-so-largo">{euros(anual.ss)}</td>
                  <td>{euros(anual.naConta)}</td>
                  {anual.cartao > 0 && <td className="sim-so-largo">{euros(anual.cartao)}</td>}
                  <td className="sim-so-largo">{euros(anual.custoEmpresa)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}

      {pessoa && <Comparar base={base} brutoAtual={pessoa.bruto} formaAtual={forma} />}
      {pessoa && <Aumento pessoa={pessoa} />}
      <Inverso base={base} onUsar={setBruto} />
    </>
  );
}

/** Total ilíquido de um mês, sem o subsídio de alimentação em cartão (que não passa pelo recibo em dinheiro). */
function totalIliquido(m: Mes): number {
  return m.bruto + m.duodecimos + m.subsidio + m.suplementar + m.premio + (m.alimentacao - m.cartao);
}

/** O resultado como um recibo de vencimento: abonos, descontos e líquido a receber, por mês e por ano. */
function Recibo({ pessoa, mes, anual, taxaIRS }: { pessoa: Pessoa; mes: Mes; anual: Ano; taxaIRS: { taxa: number; limitada: boolean } }) {
  const dinheiro = mes.alimentacao - mes.cartao;
  const descontos = mes.irs + mes.ss + mes.outros;
  const ferias = anual.meses[MES_FERIAS - 1];
  const natal = anual.meses[MES_NATAL - 1];
  const mesPremio = pessoa.premio > 0 ? anual.meses[pessoa.premioMes - 1] : null;
  const linhasAno: { nome: string; m: { naConta: number; irs: number; ss: number } }[] = [
    { nome: "Por mês", m: mes },
    ...(pessoa.duodecimos !== "todos" ? [
      { nome: `${maiuscula(MESES[MES_FERIAS - 1])}, com subsídio de férias`, m: ferias },
      { nome: `${maiuscula(MESES[MES_NATAL - 1])}, com subsídio de Natal`, m: natal },
    ] : []),
    ...(mesPremio ? [{ nome: `${maiuscula(MESES[pessoa.premioMes - 1])}, com prémio`, m: mesPremio }] : []),
    { nome: "Por ano", m: anual },
  ];
  return (
    <>
      <div className="sim-liquido">
        <p className="sim-liquido-titulo">Líquido a receber</p>
        <dl className="sim-liquido-valores">
          <div>
            <dt>Por mês</dt>
            <dd><Euros v={mes.naConta} /></dd>
          </div>
          <div>
            <dt>Por ano</dt>
            <dd><Euros v={anual.naConta} /></dd>
          </div>
        </dl>
        {mes.cartao > 0 && (
          <p className="sim-liquido-nota">
            Mais {euros(mes.cartao)} por mês de subsídio de alimentação em cartão ({euros(anual.cartao)} por ano).
          </p>
        )}
      </div>

      <table className="sim-folha">
        <caption>Recibo de um mês sem subsídios</caption>
        <tbody>
          <tr className="sim-folha-grupo"><th scope="rowgroup" colSpan={2}>Abonos</th></tr>
          <tr><th scope="row">Remuneração base</th><td>{euros(pessoa.bruto)}</td></tr>
          {mes.duodecimos > 0 && <tr><th scope="row">Duodécimos dos subsídios</th><td>{euros(mes.duodecimos)}</td></tr>}
          {mes.suplementar > 0 && (
            <tr><th scope="row">Trabalho suplementar ({numero(mes.horasSuplementares, mes.horasSuplementares % 1 ? 1 : 0)}{" "}h)</th><td>{euros(mes.suplementar)}</td></tr>
          )}
          {dinheiro > 0 && <tr><th scope="row">Subsídio de alimentação (remuneração)</th><td>{euros(dinheiro)}</td></tr>}
          <tr className="sim-folha-subtotal"><th scope="row">Total ilíquido</th><td>{euros(totalIliquido(mes))}</td></tr>
        </tbody>
        <tbody>
          <tr className="sim-folha-grupo"><th scope="rowgroup" colSpan={2}>Descontos</th></tr>
          <tr>
            <th scope="row">
              IRS retido na fonte
              {taxaIRS.taxa > 0 && !taxaIRS.limitada && <span className="sim-folha-detalhe">taxa marginal de {numero(taxaIRS.taxa * 100, 2)}{" "}%</span>}
              {pessoa.jovem > 0 && <span className="sim-folha-detalhe">IRS Jovem: {euros(mes.isentoJovem)} isentos</span>}
            </th>
            <td>{euros(mes.irs)}</td>
          </tr>
          <tr><th scope="row">Segurança Social ({numero(TAXA_SS * 100, 0)}{" "}%)</th><td>{euros(mes.ss)}</td></tr>
          {mes.outros > 0 && <tr><th scope="row">Outros descontos</th><td>{euros(mes.outros)}</td></tr>}
          <tr className="sim-folha-subtotal"><th scope="row">Total de descontos</th><td>{euros(descontos)}</td></tr>
        </tbody>
        <tbody>
          <tr className="sim-folha-total"><th scope="row">Líquido a receber</th><td><Euros v={mes.naConta} /></td></tr>
          {mes.cartao > 0 && (
            <tr className="sim-folha-aparte"><th scope="row">Subsídio de alimentação (cartão)</th><td>{euros(mes.cartao)}</td></tr>
          )}
        </tbody>
      </table>

      <table className="sim-folha sim-folha-ano">
        <caption>Ao longo do ano</caption>
        <thead>
          <tr><th scope="col"><span className="sr-only">Período</span></th><th scope="col">Líquido a receber</th><th scope="col">IRS e Seg. Social</th></tr>
        </thead>
        <tbody>
          {linhasAno.map((l) => (
            <tr key={l.nome} className={l.nome === "Por ano" ? "sim-folha-subtotal" : undefined}>
              <th scope="row">{l.nome}</th>
              <td>{euros(l.m.naConta)}</td>
              <td>{euros(l.m.irs + l.m.ss)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function Comparar({ base, brutoAtual, formaAtual }: { base: Omit<Pessoa, "bruto">; brutoAtual: number; formaAtual: FormaAlimentacao }) {
  const [a, setA] = useState<Proposta>({ bruto: brutoAtual, alimentacao: base.alimentacao || 10, forma: formaAtual });
  const [b, setB] = useState<Proposta>({ bruto: Math.round(brutoAtual * 1.1), alimentacao: 6, forma: "dinheiro" });
  const pessoaDe = (p: Proposta): Pessoa | null => (p.bruto === null ? null : { ...base, bruto: p.bruto, ...alimentacaoDe(p.forma, p.alimentacao) });
  const [pa, pb] = [pessoaDe(a), pessoaDe(b)];
  const [anoA, anoB] = [pa && calcularAno(pa), pb && calcularAno(pb)];
  const [mesA, mesB] = [pa && calcularMes(pa, null), pb && calcularMes(pb, null)];
  // bom: "mais" quando subir é melhor para o trabalhador; null quando não há melhor nem pior
  const linhas: { nome: string; bom: "mais" | "menos" | null; f: (m: Mes, y: Ano) => number }[] = [
    { nome: "Líquido a receber, por mês", bom: "mais", f: (m) => m.naConta },
    { nome: "Subsídio de alimentação em cartão, por mês", bom: "mais", f: (m) => m.cartao },
    { nome: "Líquido a receber e cartão, por ano", bom: "mais", f: (_, y) => y.naConta + y.cartao },
    { nome: "IRS retido, por ano", bom: "menos", f: (_, y) => y.irs },
    { nome: "Segurança Social do trabalhador, por ano", bom: "menos", f: (_, y) => y.ss },
    { nome: "O Estado recebe, por ano", bom: null, f: (_, y) => y.estado },
    { nome: "Gasto total para a empresa, por ano", bom: null, f: (_, y) => y.custoEmpresa },
  ];
  const editar = (p: Proposta, set: (p: Proposta) => void, nome: string) => (
    <div className="sim-proposta">
      <h3>{nome}</h3>
      <CampoValor rotulo="Remuneração base bruta" valor={p.bruto} onMudar={(v) => set({ ...p, bruto: v })} unidade="€" maximo={100000} />
      <Seletor legenda="Subsídio de alimentação" opcoes={FORMAS_ALIMENTACAO} valor={p.forma} onMudar={(v) => set({ ...p, forma: v as FormaAlimentacao })} />
      {p.forma !== "nenhum" && (
        <CampoValor rotulo="Valor por dia" valor={p.alimentacao} onMudar={(v) => set({ ...p, alimentacao: v })} unidade="€" maximo={100} />
      )}
    </div>
  );
  return (
    <section className="sim-secao" aria-labelledby="sim-comparar">
      <h2 id="sim-comparar">Comparar duas propostas</h2>
      <p className="sim-sub">Com a mesma situação familiar, o mesmo ano, a mesma forma de pagar os subsídios e as outras situações indicadas acima.</p>
      <div className="sim-propostas">
        {editar(a, setA, "Proposta A")}
        {editar(b, setB, "Proposta B")}
      </div>
      {mesA && mesB && anoA && anoB && (
        <div className="sim-tabela-caixa" tabIndex={0} role="region" aria-label="Tabela (desliza na horizontal)">
          <table className="sim-tabela sim-empilhada">
            <thead>
              <tr><th scope="col"><span className="sr-only">Valor</span></th><th scope="col">Proposta A</th><th scope="col">Proposta B</th><th scope="col">Diferença</th></tr>
            </thead>
            <tbody>
              {linhas.map((l) => {
                const va = l.f(mesA, anoA);
                const vb = l.f(mesB, anoB);
                const d = vb - va;
                const classe = Math.abs(d) < 0.005 || l.bom === null ? "" : (d > 0) === (l.bom === "mais") ? "sim-menos" : "sim-mais";
                return (
                  <tr key={l.nome}>
                    <td className="sim-ano">{l.nome}</td>
                    <td>{euros(va)}</td>
                    <td>{euros(vb)}</td>
                    <td className={classe}><Euros v={d} sinal /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Aumento({ pessoa }: { pessoa: Pessoa }) {
  const [tipo, setTipo] = useState<"euros" | "pct">("euros");
  const [valor, setValor] = useState<number | null>(100);
  const novoBruto = valor === null ? pessoa.bruto : tipo === "euros" ? pessoa.bruto + valor : pessoa.bruto * (1 + valor / 100);
  const antes = calcularMes(pessoa, null);
  const depois = calcularMes({ ...pessoa, bruto: novoBruto }, null);
  const anoAntes = calcularAno(pessoa);
  const anoDepois = calcularAno({ ...pessoa, bruto: novoBruto });
  const aMais = novoBruto - pessoa.bruto;
  const liquidoAMais = depois.naConta - antes.naConta;
  const parte = useAnimado(aMais > 0 ? (liquidoAMais / aMais) * 100 : 0);
  const linhas: { nome: string; antes: number; depois: number }[] = [
    { nome: "Remuneração base, por mês", antes: pessoa.bruto, depois: novoBruto },
    { nome: "Líquido a receber, por mês", antes: antes.naConta, depois: depois.naConta },
    { nome: "Líquido a receber, por ano", antes: anoAntes.naConta, depois: anoDepois.naConta },
    { nome: "IRS retido, por ano", antes: anoAntes.irs, depois: anoDepois.irs },
    { nome: "Segurança Social do trabalhador, por ano", antes: anoAntes.ss, depois: anoDepois.ss },
    { nome: "Gasto total para a empresa, por ano", antes: anoAntes.custoEmpresa, depois: anoDepois.custoEmpresa },
    { nome: "O Estado recebe, por ano", antes: anoAntes.estado, depois: anoDepois.estado },
  ];
  return (
    <section className="sim-secao" aria-labelledby="sim-aumento">
      <h2 id="sim-aumento">Efeito de um aumento</h2>
      <p className="sim-sub">Efeito de um aumento da remuneração base de {euros(pessoa.bruto)} no valor líquido e no custo da empresa.</p>
      <div className="sim-bloco">
        <div className="sim-bloco-entrada">
          <Seletor legenda="Aumento" opcoes={[{ valor: "euros", rotulo: "Em euros" }, { valor: "pct", rotulo: "Em %" }]} valor={tipo} onMudar={(v) => { setTipo(v as "euros" | "pct"); setValor(v === "euros" ? 100 : 5); }} />
          <CampoValor rotulo={tipo === "euros" ? "Aumento mensal" : "Percentagem"} valor={valor} onMudar={setValor} unidade={tipo === "euros" ? "€" : "%"} maximo={tipo === "euros" ? 50000 : 500} />
        </div>
        <div className="sim-bloco-destaque">
          <span className="sim-rotulo">Mais no líquido a receber, por mês</span>
          <strong><Euros v={liquidoAMais} sinal /></strong>
          <span>{numero(parte, 0)} % dos {euros(aMais)} de aumento bruto.</span>
        </div>
        <div className="sim-bloco-tabela" tabIndex={0} role="region" aria-label="Tabela (desliza na horizontal)"><table className="sim-folha sim-empilhada">
          <thead>
            <tr><th scope="col"><span className="sr-only">Valor</span></th><th scope="col">Atual</th><th scope="col">Com o aumento</th><th scope="col">Diferença</th></tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.nome}>
                <th scope="row">{l.nome}</th>
                <td>{euros(l.antes)}</td>
                <td><Euros v={l.depois} /></td>
                <td><Euros v={l.depois - l.antes} sinal /></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </div>
    </section>
  );
}

function Inverso({ base, onUsar }: { base: Omit<Pessoa, "bruto">; onUsar: (v: number) => void }) {
  const [liquido, setLiquido] = useState<number | null>(1200);
  const bruto = liquido === null ? null : brutoPara(liquido, base);
  const mes = bruto !== null ? calcularMes({ ...base, bruto }, null) : null;
  const ano = bruto !== null ? calcularAno({ ...base, bruto }) : null;
  const linhas: { nome: string; f: (x: Mes | Ano) => number; forte?: boolean }[] = [
    { nome: "Total ilíquido", f: (x) => ("meses" in x ? x.meses.reduce((a, m) => a + totalIliquido(m), 0) : totalIliquido(x)) },
    { nome: "IRS retido", f: (x) => x.irs },
    { nome: "Segurança Social do trabalhador", f: (x) => x.ss },
    { nome: "Líquido a receber", f: (x) => x.naConta, forte: true },
    { nome: "Gasto total para a empresa", f: (x) => x.custoEmpresa },
  ];
  return (
    <section className="sim-secao" aria-labelledby="sim-inverso">
      <h2 id="sim-inverso">Do valor líquido para o bruto</h2>
      <p className="sim-sub">
        Remuneração base bruta correspondente ao valor líquido mensal indicado. O cálculo considera a situação, o subsídio de
        alimentação, os duodécimos e as outras situações indicadas acima.
      </p>
      <div className="sim-bloco">
        <div className="sim-bloco-entrada">
          <CampoValor rotulo="Valor líquido pretendido, por mês" valor={liquido} onMudar={setLiquido} unidade="€" maximo={100000} />
        </div>
        <div className="sim-bloco-destaque">
          {bruto === null || !mes || !ano ? (
            <span>Escreva o valor líquido pretendido.</span>
          ) : (
            <>
              <span className="sim-rotulo">Remuneração base correspondente, por mês</span>
              <strong><Euros v={bruto} /></strong>
              <button type="button" className="sim-ir-simulador" onClick={() => { onUsar(bruto); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                Usar no simulador
              </button>
            </>
          )}
        </div>
        {mes && ano && (
          <div className="sim-bloco-tabela" tabIndex={0} role="region" aria-label="Tabela (desliza na horizontal)"><table className="sim-folha">
            <thead>
              <tr><th scope="col"><span className="sr-only">Valor</span></th><th scope="col">Por mês</th><th scope="col">Por ano</th></tr>
            </thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.nome} className={l.forte ? "sim-folha-subtotal" : undefined}>
                  <th scope="row">{l.nome}</th>
                  <td><Euros v={l.f(mes)} /></td>
                  <td><Euros v={l.f(ano)} /></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>
    </section>
  );
}

type Parte = { chave: string; nome: string; azj: CorMosaico; valor: number };
/** Quanto vale cada azulejo: a quantia redonda que dá à volta de cem. */
const pecaPara = (total: number) => [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].reduce((a, b) => (Math.abs(Math.log(total / b / 100)) < Math.abs(Math.log(total / a / 100)) ? b : a));

/** Distribuição do custo total: o gasto total da empresa, repartido entre o trabalhador e o Estado. */
function DestinoDinheiro({ ano, mes, taxaEmpresa }: { ano: Ano; mes: Mes; taxaEmpresa: number }) {
  const [vista, setVista] = useState<"ano" | "mes">("ano");
  const v = vista === "ano" ? ano : mes;
  const total = v.custoEmpresa || 1;
  const dinheiro = v.alimentacao - v.cartao;
  const todas: Parte[] = [
    { chave: "liquido", nome: "Remuneração líquida", azj: "azul", valor: v.naConta - dinheiro },
    { chave: "alim-dinheiro", nome: "Subsídio de alimentação (remuneração)", azj: "palido", valor: dinheiro },
    { chave: "alim-cartao", nome: "Subsídio de alimentação (cartão)", azj: "palido", valor: v.cartao },
    { chave: "outros", nome: "Outros descontos (quotas sindicais e outros)", azj: "cinza", valor: v.outros },
    { chave: "irs", nome: "IRS retido na fonte", azj: "coral", valor: v.irs },
    { chave: "ss", nome: `Segurança Social do trabalhador (${numero(TAXA_SS * 100, 0)} %)`, azj: "marinho", valor: v.ss },
    { chave: "ss-empresa", nome: `Segurança Social da empresa (${taxaTexto(taxaEmpresa)})`, azj: "amarelo", valor: v.ssEmpresa },
  ];
  const partes = todas.filter((p) => p.valor > 0.004);
  const trabalhador = v.naConta + v.cartao;
  const peca = pecaPara(total);
  const [em, setEm] = useState<string | null>(null);
  const pctEstado = (v.estado / total) * 100;
  return (
    <section className="sim-secao" aria-labelledby="sim-destino">
      <h2 id="sim-destino">Distribuição do custo total<Info rotulo="Como se lê este gráfico"><Ler>O quadro é o custo total da empresa com o trabalhador e cada azulejo representa 250 euros. As cores indicam o destino: o trabalhador, o IRS ou a Segurança Social.</Ler></Info></h2>
      <p className="sim-sub">
        Distribuição do custo total entre o trabalhador e o Estado, que recebe o IRS e as duas contribuições para a Segurança Social.
      </p>
      <div className="sim-destino">
        <Seletor
          legenda="Ver"
          opcoes={[{ valor: "ano", rotulo: "Por ano" }, { valor: "mes", rotulo: "Por mês" }]}
          valor={vista}
          onMudar={(x) => setVista(x as "ano" | "mes")}
        />
        <dl className="sim-destino-totais">
          <div>
            <dt>
              Gasto total para a empresa
              <Info sobre="o gasto total para a empresa">
          O gasto total soma a remuneração, os subsídios, o subsídio de alimentação e a Segurança Social da empresa,{" "}
          {taxaTexto(taxaEmpresa)} sobre as remunerações (a parte isenta do subsídio de alimentação e dos prémios não desconta). Os outros descontos são retirados da remuneração do trabalhador e não são receita do Estado. O cálculo não inclui outros encargos, como o seguro de
          acidentes de trabalho, obrigatório, cujo preço depende da seguradora.
              </Info>
            </dt>
            <dd><Euros v={v.custoEmpresa} /></dd>
          </div>
          <div className="sim-destino-trab">
            <dt>Trabalhador recebe</dt>
            <dd><Euros v={trabalhador} /></dd>
            <dd className="numero-nota">{numero((trabalhador / total) * 100, 1)} % do gasto total</dd>
          </div>
          <div className="sim-destino-estado">
            <dt>O Estado recebe</dt>
            <dd><Euros v={v.estado} /></dd>
            <dd className="numero-nota">{numero(pctEstado, 1)} % do gasto total</dd>
          </div>
        </dl>
        <Mosaico
          partes={partes.map((p) => ({ id: p.chave, nome: p.nome, valor: p.valor, cor: p.azj, dica: `${p.nome}: ${euros(p.valor)} (${numero((p.valor / total) * 100, 1)} %)` }))}
          peca={peca} linhas={6} linhasTelemovel={10} destaque={em} aoPassar={setEm}
          rotulo={`De ${euros(v.custoEmpresa)} de gasto total da empresa: ${partes.map((p) => `${p.nome}, ${euros(p.valor)}`).join("; ")}.`}
        />
        <p className="sim-destino-peca">Cada azulejo representa {numero(peca, 0)}&nbsp;€.</p>
        <ul className="sim-destino-legenda">
          {partes.map((p) => (
            <li key={p.chave} data-apagado={(em && em !== p.chave) || undefined} onPointerEnter={() => setEm(p.chave)} onPointerLeave={() => setEm(null)}>
              <span className="sim-destino-cor" style={{ background: `var(--mz-${p.azj})` }} aria-hidden="true" />
              <span className="sim-destino-nome">{p.nome}</span>
              <span className="sim-destino-valor">{euros(p.valor)}</span>
              <span className="sim-destino-pct">{numero((p.valor / total) * 100, 1)} %</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Uma situação opcional, fechada por omissão; o estado diz logo se está em uso. */
function Extra({ titulo, estado, ativo, children }: { titulo: string; estado: string; ativo: boolean; children: React.ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const id = useId();
  return (
    <div className="sim-extra" data-ativo={ativo ? "" : undefined} data-aberto={aberto ? "" : undefined}>
      <button type="button" className="sim-extra-cabeca" aria-expanded={aberto} aria-controls={id} onClick={() => setAberto((a) => !a)}>
        <span className="sim-extra-titulo">{titulo}</span>
        <span className="sim-extra-estado">{estado}</span>
      </button>
      <div className="sim-extra-corpo" id={id} hidden={!aberto}>{children}</div>
    </div>
  );
}
