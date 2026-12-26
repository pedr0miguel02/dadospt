"use client";

/**
 * Até que dia trabalho para o Estado: a parte do que se ganha num ano que vai para impostos e
 * contribuições, contada em dias do calendário e em horas de um dia de trabalho. As contas estão
 * em lib/diaFiscalCalc.ts; os valores de partida (IVA médio, poupança, impostos nos combustíveis,
 * carga fiscal do país) vêm de dadosDiaFiscal() em lib/simuladores.ts.
 */
import Link from "@/components/Ligacao";
import { useMemo, useState } from "react";

import { Seletor } from "@/components/Seletor";
import {
  calcularDia, dataDoDia, DIAS_ANO, DIAS_MES, HORAS_DIA, horasMinutos,
  type ChaveParte, type EntradaDia, type ParteDia, type SituacaoDia, type TipoCombustivel, type VistaDia,
} from "@/lib/diaFiscalCalc";
import { numero } from "@/lib/formato";
import type { DadosDiaFiscal } from "@/lib/simuladores";
import { useAnimado } from "@/lib/useAnimado";

import { ComoLer, Info, Ler } from "../Info";
import { CampoValor } from "./CampoValor";
import { PartilharResultado, useImagemSimulador } from "./PartilharResultado";

/** As cores de cada parte no tema claro (as mesmas de [data-imposto] em simuladores.css), para a imagem. */
const COR_PARTE: Record<ChaveParte, string> = {
  empresa: "#6f7f95", ss: "#2463c7", irs: "#d4500f", iva: "#8a3ccf", combustiveis: "#0d8579", iuc: "#c42660", imi: "#5a7d16",
};

const MESES_CURTOS = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
const euros = (v: number) => `${numero(Math.round(v), 0)} €`;
const pct = (v: number, casas = 1) => `${numero(v * 100, casas)} %`;

/** Exemplos para começar. */
const EXEMPLOS: { nome: string; e: Partial<EntradaDia> }[] = [
  { nome: "Salário mínimo", e: { bruto: 920, situacao: "sozinho", dependentes: 0, carro: false, casa: false, habitacao: 0 } },
  { nome: "1 500 €, com automóvel", e: { bruto: 1500, situacao: "sozinho", dependentes: 0, carro: true, casa: false } },
  { nome: "Casal com dois filhos", e: { bruto: 2000, situacao: "casado", dependentes: 2, carro: true, casa: true } },
  { nome: "4 000 €, casa própria", e: { bruto: 4000, situacao: "sozinho", dependentes: 0, carro: true, casa: true } },
];

export function SimuladorDiaFiscal({ dados }: { dados: DadosDiaFiscal }) {
  const ivaPartida = dados.iva?.valor ?? 12;
  const poupancaPartida = dados.poupanca?.valor ?? 10;
  const [bruto, setBruto] = useState<number | null>(1500);
  const [pagamentos, setPagamentos] = useState<12 | 14>(14);
  const [situacao, setSituacao] = useState<SituacaoDia>("sozinho");
  const [dependentes, setDependentes] = useState(0);
  const [vista, setVista] = useState<VistaDia>("pessoal");
  const [poupanca, setPoupanca] = useState<number | null>(poupancaPartida);
  const [habitacao, setHabitacao] = useState<number | null>(0);
  const [ivaMedio, setIvaMedio] = useState<number | null>(ivaPartida);
  const [carro, setCarro] = useState(true);
  const [combustivelMes, setCombustivelMes] = useState<number | null>(100);
  const [tipoCombustivel, setTipoCombustivel] = useState<TipoCombustivel>("gasolina");
  const [iuc, setIuc] = useState<number | null>(150);
  const [casa, setCasa] = useState(false);
  const [imi, setImi] = useState<number | null>(300);
  const [ativa, setAtiva] = useState<ChaveParte | null>(null);

  const usar = (e: Partial<EntradaDia>) => {
    if (e.bruto !== undefined) setBruto(e.bruto);
    if (e.situacao) setSituacao(e.situacao);
    if (e.dependentes !== undefined) setDependentes(e.dependentes);
    if (e.carro !== undefined) setCarro(e.carro);
    if (e.casa !== undefined) setCasa(e.casa);
    if (e.habitacao !== undefined) setHabitacao(e.habitacao);
  };

  const impostoCombustivel = { gasolina: dados.combustiveis?.gasolina ?? 0.5, gasoleo: dados.combustiveis?.gasoleo ?? 0.45 };
  const entrada: EntradaDia = {
    bruto: bruto ?? 0, pagamentos, situacao, dependentes, vista,
    poupanca: poupanca ?? 0, habitacao: habitacao ?? 0, ivaMedio: ivaMedio ?? 0,
    carro, combustivelMes: combustivelMes ?? 0, tipoCombustivel, iuc: iuc ?? 0, casa, imi: imi ?? 0,
  };
  const r = useMemo(() => calcularDia(entrada, impostoCombustivel), [JSON.stringify(entrada)]); // eslint-disable-line react-hooks/exhaustive-deps
  const temValor = (bruto ?? 0) > 0;
  const diasAnimados = useAnimado(temValor ? r.dias : 0);
  const fim = dataDoDia(Math.max(1, r.ultimoDia));
  const livre = dataDoDia(Math.min(DIAS_ANO, r.ultimoDia + 1));
  const diaPais = dados.cargaFiscal ? Math.ceil((dados.cargaFiscal.valor / 100) * DIAS_ANO) : null;

  // A imagem para partilhar: a data em grande e o ano em quadrados, como no calendário da página
  useImagemSimulador(() => (!temValor ? null : {
    visual: {
      tipo: "compor",
      partes: [
        {
          tipo: "manchete",
          rotulo: "Os impostos e as contribuições equivalem ao trabalho até",
          valor: String(fim.dia),
          sufixo: `de ${fim.texto.split(" de ")[1]}`,
          frase: `São **${numero(Math.round(r.dias), 0)} dias** de 365: ${pct(r.fracao)} do que ${vista === "pessoal" ? "ganho em bruto" : "custo à empresa"} corresponde a impostos e contribuições. A partir de **${livre.texto}**, o rendimento é líquido.`,
          lado: [
            { rotulo: "Impostos e contribuições por ano", valor: euros(r.total) },
            { rotulo: "Tempo equivalente num dia de 8 horas de trabalho", valor: horasMinutos(r.fracao * HORAS_DIA) },
          ],
        },
        {
          tipo: "calendario",
          dias: r.dias,
          partes: r.partes.map((p) => ({ rotulo: p.nome, texto: `${numero(p.dias, 0)} dias`, detalhe: euros(p.valor), cor: COR_PARTE[p.chave], inicio: p.inicio, fim: p.fim })),
          livre: r.ultimoDia < DIAS_ANO ? { indice: r.ultimoDia, texto: livre.texto } : undefined,
        },
      ],
    },
  }));

  return (
    <>
      <section className="sim-painel" aria-labelledby="sim-dia-titulo">
        <header className="sim-painel-cabeca">
          <h2 id="sim-dia-titulo">Impostos e contribuições num ano</h2>
          <p>Com as regras do IRS e da Segurança Social de 2026 e os preços e impostos mais recentes.</p>
        </header>
        <div className="sim-campos">
          <div className="sim-campo">
            <span className="sim-rotulo" id="dia-exemplos">Exemplos</span>
            <div className="sim-atalhos" role="group" aria-labelledby="dia-exemplos">
              {EXEMPLOS.map((x) => <button key={x.nome} type="button" onClick={() => usar(x.e)}>{x.nome}</button>)}
            </div>
          </div>
          <div className="sim-linha">
            <CampoValor
              rotulo="Salário bruto por mês"
              valor={bruto}
              onMudar={setBruto}
              unidade="€"
              maximo={100000}
              info="O salário base antes dos descontos, como está no recibo. Não inclui o subsídio de refeição."
            />
          </div>
          <Seletor
            legenda="Recebo"
            opcoes={[{ valor: "14", rotulo: "14 vezes" }, { valor: "12", rotulo: "12 vezes" }]}
            valor={String(pagamentos)}
            onMudar={(v) => setPagamentos(v === "12" ? 12 : 14)}
            info="Com os subsídios de férias e de Natal, são 14 salários por ano (também quando os subsídios vêm em duodécimos: escreva o salário base). Sem subsídios, 12."
          />
          <Seletor
            legenda="Agregado"
            opcoes={[{ valor: "sozinho", rotulo: "Sozinho" }, { valor: "casado", rotulo: "Casal" }, { valor: "monoparental", rotulo: "Monoparental" }]}
            valor={situacao}
            onMudar={(v) => setSituacao(v as SituacaoDia)}
            info="Num casal (casados ou unidos de facto), o cálculo é o de um dos dois, supondo que o outro tem o mesmo salário: assim o IRS é igual na tributação conjunta e na separada, e cada um fica com metade da dedução dos filhos. «Monoparental»: um só adulto com filhos."
          />
          <Seletor
            legenda="Filhos ou outros dependentes"
            opcoes={[0, 1, 2, 3, 4].map((n) => ({ valor: String(n), rotulo: n === 4 ? "4 ou mais" : String(n) }))}
            valor={String(dependentes)}
            onMudar={(v) => setDependentes(Number(v))}
            info="Cada dependente desconta 600 € no IRS do agregado (mais nos primeiros anos de vida, majoração não incluída no cálculo)."
          />
          <Seletor
            legenda="Base do cálculo"
            opcoes={[{ valor: "pessoal", rotulo: "Salário bruto" }, { valor: "economica", rotulo: "O custo para a empresa" }]}
            valor={vista}
            onMudar={(v) => setVista(v as VistaDia)}
            info="«Salário bruto»: a percentagem do salário bruto que corresponde a impostos e contribuições. «O custo para a empresa»: inclui também a Segurança Social paga pela empresa além do salário (23,75 %)."
          />

          <fieldset className="dia-grupo">
            <legend>Poupança e despesas</legend>
            <div className="sim-linha">
              <CampoValor
                rotulo="Poupo"
                valor={poupanca}
                onMudar={setPoupanca}
                unidade="%"
                casas={1}
                maximo={100}
                info={
                  <>
                    A parte do rendimento líquido que não se gasta (não paga IVA).{" "}
                    {dados.poupanca ? `O valor inicial é a taxa de poupança das famílias portuguesas em ${dados.poupanca.ano}, ${numero(dados.poupanca.valor, 1)} % (Eurostat).` : ""}
                  </>
                }
              />
              <CampoValor
                rotulo="Renda ou prestação da casa"
                valor={habitacao}
                onMudar={setHabitacao}
                unidade="€/mês"
                casas={0}
                maximo={20000}
                info="As rendas de habitação e as prestações do crédito não pagam IVA: são descontadas da despesa sujeita a IVA."
              />
            </div>
            <CampoValor
              rotulo="IVA por cada 100 € gastos"
              valor={ivaMedio}
              onMudar={setIvaMedio}
              unidade="€"
              casas={1}
              maximo={23}
              info={
                dados.iva ? (
                  <>
                    O valor inicial é o IVA médio do país: em {dados.iva.ano}, o Estado cobrou {numero(dados.iva.receita / 1000, 1)} mil milhões de euros de IVA, {numero(dados.iva.valor, 1)} € por cada 100 € de consumo final ({numero(dados.iva.consumo / 1000, 1)} mil milhões, Eurostat). O valor depende do tipo de despesa: 6 % nos alimentos base, 13 % na restauração e 23 % na maioria dos bens e serviços; a saúde, o ensino e as rendas estão isentos.
                  </>
                ) : "A taxa normal é 23 %, a intermédia 13 % e a reduzida 6 %."
              }
              ajuda={ivaMedio !== ivaPartida ? <button type="button" className="dia-repor" onClick={() => setIvaMedio(ivaPartida)}>Voltar ao IVA médio do país ({numero(ivaPartida, 1)} €)</button> : undefined}
            />
          </fieldset>

          <fieldset className="dia-grupo">
            <legend>Automóvel e habitação</legend>
            <Seletor
              legenda="Tem automóvel"
              opcoes={[{ valor: "nao", rotulo: "Não" }, { valor: "sim", rotulo: "Sim" }]}
              valor={carro ? "sim" : "nao"}
              onMudar={(v) => setCarro(v === "sim")}
            />
            {carro && (
              <>
                <div className="sim-linha dia-linha-topo">
                  <CampoValor
                    rotulo="Combustível por mês"
                    valor={combustivelMes}
                    onMudar={setCombustivelMes}
                    unidade="€"
                    casas={0}
                    maximo={5000}
                    info={dados.combustiveis ? `Do preço do combustível, ${pct(impostoCombustivel[tipoCombustivel], 0)} são impostos (imposto sobre os produtos petrolíferos, taxa de carbono e IVA), pelos preços da semana de ${dados.combustiveis.semana.split("-").reverse().join("/")} (Comissão Europeia, Weekly Oil Bulletin).` : undefined}
                  />
                  <CampoValor
                    rotulo="IUC por ano"
                    valor={iuc}
                    onMudar={setIuc}
                    unidade="€"
                    casas={0}
                    maximo={10000}
                    ajuda={<Link href="/simuladores/iuc">Calcular o IUC</Link>}
                  />
                </div>
                <Seletor
                  legenda="Combustível"
                  opcoes={[{ valor: "gasolina", rotulo: "Gasolina" }, { valor: "gasoleo", rotulo: "Gasóleo" }]}
                  valor={tipoCombustivel}
                  onMudar={(v) => setTipoCombustivel(v as TipoCombustivel)}
                />
              </>
            )}
            <Seletor
              legenda="Tem casa própria"
              opcoes={[{ valor: "nao", rotulo: "Não" }, { valor: "sim", rotulo: "Sim" }]}
              valor={casa ? "sim" : "nao"}
              onMudar={(v) => setCasa(v === "sim")}
            />
            {casa && (
              <CampoValor
                rotulo="IMI por ano"
                valor={imi}
                onMudar={setImi}
                unidade="€"
                casas={0}
                maximo={100000}
                ajuda={<Link href="/simuladores/imi">Calcular o IMI com a taxa do concelho</Link>}
              />
            )}
          </fieldset>
        </div>

        <div className="sim-resultado dia-resultado" aria-live="polite">
          <PartilharResultado />
          {!temValor ? (
            <p className="sim-frase">Escreva o salário para ver o número de dias correspondente a impostos e contribuições.</p>
          ) : (
            <>
              <p className="sim-frase">Os impostos e as contribuições equivalem ao trabalho até</p>
              <p className="dia-data">
                <span className="dia-data-dia">{fim.dia}</span>
                <span className="dia-data-mes">de {fim.texto.split(" de ")[1]}</span>
              </p>
              <p className="sim-grande-nota">
                São <strong>{numero(Math.round(diasAnimados), 0)} dias</strong> de 365: {pct(r.fracao)} do que{" "}
                {vista === "pessoal" ? "ganho em bruto" : "custo à empresa"} corresponde a impostos e contribuições. A partir de{" "}
                <strong>{livre.texto}</strong>, o rendimento é líquido.
              </p>
              <DiaDeTrabalho r={r.partes} fracao={r.fracao} ativa={ativa} />
              <div className="sim-conta">
                {r.partes.map((p) => (
                  <p key={p.chave} className="sim-conta-linha" data-imposto={p.chave}>
                    <span><i className="dia-chave" aria-hidden="true" />{p.nome}</span>
                    <span>{euros(p.valor)} <small>· {numero(p.dias, 0)} dias</small></span>
                  </p>
                ))}
                <p className="sim-conta-linha"><span>Total por ano</span><span>{euros(r.total)}</span></p>
              </div>
            </>
          )}
        </div>
      </section>

      {temValor && (
        <section className="sim-secao" aria-labelledby="dia-ano">
          <h2 id="dia-ano">Distribuição dos dias do ano<Info rotulo="Como se lê este gráfico"><Ler>Cada quadrado é um dia do ano. Os coloridos correspondem aos impostos e às contribuições, por ordem; os cinzentos correspondem ao rendimento líquido. O quadrado com contorno é o dia médio do país.</Ler></Info></h2>
          <p className="sim-sub">
            Os dias a cor correspondem aos impostos e às contribuições, pela ordem da lista; os restantes correspondem ao rendimento líquido.
            {diaPais !== null && dados.cargaFiscal && (
              <> O contorno marca o dia do país: em {dados.cargaFiscal.ano}, os impostos e as contribuições foram {numero(dados.cargaFiscal.valor, 1)} % do PIB, o equivalente ao trabalho até {dataDoDia(diaPais).texto}.</>
            )}
          </p>
          <div className="dia-legenda" role="group" aria-label="Destacar no calendário">
            {r.partes.map((p) => (
              <button
                key={p.chave}
                type="button"
                data-imposto={p.chave}
                aria-pressed={ativa === p.chave}
                onClick={() => setAtiva((a) => (a === p.chave ? null : p.chave))}
                onPointerEnter={(e) => { if (e.pointerType === "mouse") setAtiva(p.chave); }}
                onPointerLeave={(e) => { if (e.pointerType === "mouse") setAtiva(null); }}
              >
                <i className="dia-chave" aria-hidden="true" />{p.nome}<small>{numero(p.dias, 0)} dias</small>
              </button>
            ))}
          </div>
          <Calendario partes={r.partes} dias={r.dias} ativa={ativa} diaPais={diaPais} />
          <p className="sr-only">
            Do dia 1 de janeiro a {fim.texto}, {r.partes.map((p) => `${p.nome}: ${numero(p.dias, 0)} dias`).join("; ")}.
          </p>
        </section>
      )}
    </>
  );
}

/** O dia de trabalho de 8 horas, com a parte de cada imposto no princípio. */
function DiaDeTrabalho({ r, fracao, ativa }: { r: ParteDia[]; fracao: number; ativa: ChaveParte | null }) {
  const horas = fracao * HORAS_DIA;
  return (
    <div className="dia-horas">
      <p className="sim-grande-nota">
        Num dia de trabalho de 8 horas, as primeiras <strong>{horasMinutos(horas)}</strong> correspondem a impostos e contribuições.
        <ComoLer>A barra representa um dia de oito horas e cada traço branco é uma hora. As cores são os impostos, identificados na lista; o cinzento é o rendimento líquido.</ComoLer>
      </p>
      <div className="dia-horas-barra" aria-hidden="true" data-ativa={ativa ?? undefined}>
        {r.map((p) => (
          <span key={p.chave} data-imposto={p.chave} style={{ left: `${(p.inicio / DIAS_ANO) * 100}%`, width: `${(p.dias / DIAS_ANO) * 100}%` }} />
        ))}
        {Array.from({ length: HORAS_DIA - 1 }, (_, i) => <b key={i} style={{ left: `${((i + 1) / HORAS_DIA) * 100}%` }} />)}
      </div>
      <p className="dia-horas-escala" aria-hidden="true"><span>1.ª hora</span><span>8.ª hora</span></p>
    </div>
  );
}

/** O ano em 12 linhas de quadrados; cada dia toma a cor da parte que o paga. */
function Calendario({ partes, dias, ativa, diaPais }: { partes: ParteDia[]; dias: number; ativa: ChaveParte | null; diaPais: number | null }) {
  const parteDe = (i: number): ChaveParte | null => {
    if (i >= dias) return null;
    const meio = Math.min(i + 0.5, dias - 1e-6);
    return (partes.find((p) => meio >= p.inicio && meio < p.fim) ?? partes[partes.length - 1])?.chave ?? null;
  };
  const ultimo = Math.ceil(dias - 1e-9) - 1;
  let i = 0;
  return (
    <div className="dia-calendario" aria-hidden="true" data-ativa={ativa ?? undefined}>
      <div className="dia-calendario-grelha">
      {DIAS_MES.map((n, m) => (
        <div key={m} className="dia-mes">
          <span className="dia-mes-nome">{MESES_CURTOS[m]}</span>
          <span className="dia-mes-dias">
            {Array.from({ length: n }, (_, d) => {
              const k = i++;
              const parte = parteDe(k);
              return (
                <i
                  key={d}
                  data-imposto={parte ?? undefined}
                  data-ultimo={k === ultimo ? "" : undefined}
                  data-pais={diaPais !== null && k === diaPais - 1 ? "" : undefined}
                  style={{ "--k": k } as React.CSSProperties}
                />
              );
            })}
          </span>
        </div>
      ))}
      </div>
    </div>
  );
}
