"use client";

/**
 * Simulador do IRS: o imposto de um ano de rendimentos de trabalho dependente ou de pensões, as
 * deduções à coleta e o reembolso (ou o que falta pagar) face ao que foi retido. Para casados ou
 * unidos de facto, as duas tributações lado a lado. As regras e os valores estão em lib/irsCalc.ts.
 */
import { useMemo, useState } from "react";

import { ListaPendente } from "@/components/ListaPendente";
import { Seletor } from "@/components/Seletor";
import { numero } from "@/lib/formato";
import { ANOS_IRS, JOVEM_PERCENTAGEM, PARAMETROS, simularIRS, type Agregado, type AnoIRS, type ResultadoIRS, type Titular } from "@/lib/irsCalc";
import { useAnimado } from "@/lib/useAnimado";

import { Info } from "../Info";
import { CampoValor } from "./CampoValor";
import { PartilharResultado, useImagemSimulador } from "./PartilharResultado";
import type { Visual } from "@/lib/cartaoPartilha";

const euros = (v: number) => `${numero(v, 2)} €`;

interface CamposTitular {
  trabalho: number | null;
  pensoes: number | null;
  retido: number | null;
  idade: number | null;
  jovem: string;
  ppr: number | null;
}

const VAZIO: CamposTitular = { trabalho: null, pensoes: null, retido: null, idade: 40, jovem: "nao", ppr: null };

function paraTitular(c: CamposTitular): Titular {
  const trabalho = c.trabalho ?? 0;
  return {
    trabalho,
    pensoes: c.pensoes ?? 0,
    // Contribuições do trabalhador para a Segurança Social: 11 % do salário bruto
    contribuicoes: trabalho * 0.11,
    retido: c.retido ?? 0,
    idade: c.idade ?? 40,
    jovem: c.jovem === "nao" ? null : Number(c.jovem),
    ppr: c.ppr ?? 0,
  };
}

const EXEMPLOS: { nome: string; casal: boolean; t1: Partial<CamposTitular>; t2?: Partial<CamposTitular>; deps: [number, number, number]; desp: Partial<Record<string, number>> }[] = [
  { nome: "Salário mínimo", casal: false, t1: { trabalho: 12180, retido: 0, idade: 30 }, deps: [0, 0, 0], desp: { gerais: 3000, saude: 200 } },
  { nome: "Solteiro, 1 800 € por mês", casal: false, t1: { trabalho: 25200, retido: 3900, idade: 32 }, deps: [0, 0, 0], desp: { gerais: 4000, saude: 400, rendas: 9000, iva: 60 } },
  { nome: "Casal com dois filhos", casal: true, t1: { trabalho: 30800, retido: 4800, idade: 41 }, t2: { trabalho: 21000, retido: 2400, idade: 39 }, deps: [0, 1, 1], desp: { gerais: 8000, saude: 1500, educacao: 2500, iva: 120 } },
  { nome: "IRS Jovem, 2.º ano", casal: false, t1: { trabalho: 22400, retido: 1500, idade: 25, jovem: "2" }, deps: [0, 0, 0], desp: { gerais: 3000, rendas: 7200 } },
  { nome: "Reformado", casal: false, t1: { pensoes: 16800, retido: 1700, idade: 72 }, deps: [0, 0, 0], desp: { gerais: 3000, saude: 1800, lares: 0 } },
];

/** Abre no ano que se declara a seguir: até ao fim de um ano, os rendimentos do anterior; de janeiro em diante, os do ano que acabou. */
export function SimuladorIrs({ anoInicial }: { anoInicial: AnoIRS }) {
  const [ano, setAno] = useState<AnoIRS>(anoInicial);
  const [casal, setCasal] = useState(false);
  const [t1, setT1] = useState<CamposTitular>({ ...VAZIO, trabalho: 25200, retido: 3900, idade: 32 });
  const [t2, setT2] = useState<CamposTitular>({ ...VAZIO, trabalho: 18000, retido: 1900 });
  const [ate3, setAte3] = useState<number | null>(0);
  const [de4a6, setDe4a6] = useState<number | null>(0);
  const [mais6, setMais6] = useState<number | null>(0);
  const [ascendentes, setAscendentes] = useState<number | null>(0);
  const [monoparental, setMonoparental] = useState(false);
  const [gerais, setGerais] = useState<number | null>(4000);
  const [saude, setSaude] = useState<number | null>(400);
  const [educacao, setEducacao] = useState<number | null>(null);
  const [rendas, setRendas] = useState<number | null>(9000);
  const [lares, setLares] = useState<number | null>(null);
  const [iva, setIva] = useState<number | null>(60);

  const usar = (x: (typeof EXEMPLOS)[number]) => {
    setCasal(x.casal);
    // O salário mínimo do ano: 14 vezes o salário mínimo mensal, que é o valor do mínimo de existência
    setT1({ ...VAZIO, ...x.t1, ...(x.nome === "Salário mínimo" ? { trabalho: PARAMETROS[ano].minimoExistencia } : {}) });
    if (x.t2) setT2({ ...VAZIO, ...x.t2 });
    setAte3(x.deps[0]); setDe4a6(x.deps[1]); setMais6(x.deps[2]);
    setAscendentes(0); setMonoparental(false);
    setGerais(x.desp.gerais ?? null); setSaude(x.desp.saude ?? null); setEducacao(x.desp.educacao ?? null);
    setRendas(x.desp.rendas ?? null); setLares(x.desp.lares ?? null); setIva(x.desp.iva ?? null);
  };

  const p = PARAMETROS[ano];
  const nDeps = (ate3 ?? 0) + (de4a6 ?? 0) + (mais6 ?? 0);
  const agregado: Agregado = {
    ano,
    titulares: casal ? [paraTitular(t1), paraTitular(t2)] : [paraTitular(t1)],
    conjunta: true,
    // Idades representativas de cada grupo (só conta o grupo: até 3, até 6, mais de 6 anos)
    dependentes: [...Array(Math.min(mais6 ?? 0, 20)).fill(10), ...Array(Math.min(de4a6 ?? 0, 20)).fill(5), ...Array(Math.min(ate3 ?? 0, 20)).fill(2)],
    ascendentes: Math.min(ascendentes ?? 0, 10),
    monoparental: !casal && monoparental && nDeps > 0,
    despesasGerais: gerais ?? 0,
    saude: saude ?? 0,
    educacao: educacao ?? 0,
    rendas: rendas ?? 0,
    lares: lares ?? 0,
    ivaFaturas: iva ?? 0,
  };
  const temRendimento = agregado.titulares.some((t) => t.trabalho + t.pensoes > 0);
  const sim = useMemo(() => (temRendimento ? simularIRS(agregado) : null), [JSON.stringify(agregado)]); // eslint-disable-line react-hooks/exhaustive-deps

  // Casados: a melhor das duas tributações (a AT faz a mesma comparação, se se pedir na declaração)
  const melhorConjunta = sim?.conjunta && sim.separada ? sim.conjunta.imposto <= sim.separada.imposto : true;
  const r: ResultadoIRS | null = sim ? (casal ? (melhorConjunta ? sim.conjunta! : null) : sim.principal) : null;
  const saldo = sim ? (casal ? (melhorConjunta ? sim.conjunta!.saldo : sim.separada!.saldo) : sim.principal.saldo) : 0;
  const animado = useAnimado(Math.abs(saldo));

  // A imagem para partilhar: o reembolso (ou o que há a pagar) em grande e o caminho do rendimento ao imposto
  useImagemSimulador(() => {
    if (!sim) return null;
    const estado = saldo < 0 ? "A receber de reembolso" : saldo > 0 ? "A pagar às Finanças" : "Nem reembolso nem pagamento";
    const comparar = casal && sim.conjunta && sim.separada
      ? Math.abs(sim.conjunta.imposto - sim.separada.imposto) < 0.5
        ? " A tributação conjunta e a separada resultam no mesmo imposto."
        : ` A tributação ${melhorConjunta ? "conjunta" : "separada"} poupa **${euros(Math.abs(sim.conjunta.imposto - sim.separada.imposto))}**.`
      : "";
    const partes: Visual[] = [{
      tipo: "manchete",
      rotulo: `IRS de ${ano}, a entregar em ${p.entrega}${casal ? (melhorConjunta ? ", tributação conjunta" : ", tributação separada") : ""}`,
      valor: numero(Math.abs(saldo), 2),
      sufixo: "€",
      frase: `**${estado}**.${comparar}`,
      lado: r ? [
        { rotulo: "IRS do ano", valor: euros(r.imposto) },
        { rotulo: "Escalão do rendimento coletável", valor: `${r.escalao}.º`, sufixo: `taxa de ${numero(r.taxaMarginal, 1)} %` },
      ] : undefined,
    }];
    if (r) {
      partes.push({
        tipo: "barras",
        coluna: r.saldo < 0 ? "Cálculo do reembolso" : "Cálculo do imposto",
        itens: [
          { nome: "Rendimento bruto", valor: r.rendimentoBruto, texto: euros(r.rendimentoBruto), cor: "#8fa6ea" },
          { nome: "Rendimento coletável", valor: r.rendimentoColetavel, texto: euros(r.rendimentoColetavel), cor: "#1764f2" },
          { nome: "IRS do ano", valor: r.imposto, texto: euros(r.imposto), cor: "#f2593d", detalhe: `${numero(r.taxaEfetiva, 1)} % do bruto` },
          { nome: "Já retido", valor: r.retido, texto: euros(r.retido), cor: "#6f7a96" },
          { nome: r.saldo < 0 ? "Reembolso" : "A pagar", valor: Math.abs(r.saldo), texto: euros(Math.abs(r.saldo)), cor: r.saldo < 0 ? "#0e9384" : "#b3261e", realce: true },
        ],
      });
    }
    return { visual: { tipo: "compor", partes } };
  });

  const opcoesJovem = [{ valor: "nao", rotulo: "Não" }, ...JOVEM_PERCENTAGEM.map((pc, i) => ({ valor: String(i + 1), rotulo: `${i + 1}.º ano (${pc} % isento)` }))];

  const camposTitular = (c: CamposTitular, set: (c: CamposTitular) => void, n: number) => (
    <fieldset className="irs-titular">
      {casal && <legend>{n === 1 ? "Primeiro titular" : "Segundo titular"}</legend>}
      <div className="sim-linha">
        <CampoValor
          rotulo="Salários no ano"
          valor={c.trabalho}
          onMudar={(v) => set({ ...c, trabalho: v })}
          unidade="€"
          casas={0}
          info="O rendimento bruto de trabalho dependente do ano inteiro, com os subsídios de férias e de Natal e os prémios, antes dos descontos. Está na declaração anual de rendimentos que a entidade patronal entrega (e no Portal das Finanças). A contribuição de 11 % para a Segurança Social é calculada automaticamente."
        />
        <CampoValor
          rotulo="Pensões no ano"
          valor={c.pensoes}
          onMudar={(v) => set({ ...c, pensoes: v })}
          unidade="€"
          casas={0}
          info="Pensões de reforma, de velhice, de invalidez ou de sobrevivência, brutas, do ano inteiro."
        />
      </div>
      <div className="sim-linha">
        <CampoValor
          rotulo="IRS retido no ano"
          valor={c.retido}
          onMudar={(v) => set({ ...c, retido: v })}
          unidade="€"
          casas={0}
          info="O IRS descontado nos recibos durante o ano (retenção na fonte), usado para calcular o reembolso."
        />
        <CampoValor
          rotulo="Idade"
          valor={c.idade}
          onMudar={(v) => set({ ...c, idade: v })}
          unidade="anos"
          casas={0}
          maximo={120}
          info={`A 31 de dezembro de ${ano}. Conta para o IRS Jovem (até 35 anos) e para o limite da dedução dos PPR.`}
        />
      </div>
      {(c.idade ?? 99) <= 35 && (c.trabalho ?? 0) > 0 && (
        <div className="sim-campo">
          <span className="sim-rotulo">
            IRS Jovem
            <Info sobre="o IRS Jovem">
              Até aos 35 anos, quem não é dependente pode isentar parte dos rendimentos do trabalho durante dez anos de rendimentos:
              100 % no 1.º ano, 75 % do 2.º ao 4.º, 50 % do 5.º ao 7.º e 25 % do 8.º ao 10.º, até {numero(55 * p.ias, 2)} € isentos por
              ano (55 vezes o IAS). Os anos contam-se desde o primeiro ano com rendimentos de trabalho, sem contar os anos como
              dependente. A parte isenta é considerada para determinar a taxa aplicável ao restante rendimento.
            </Info>
          </span>
          <ListaPendente rotulo="Ano do IRS Jovem" mostrarRotulo={false} opcoes={opcoesJovem} valor={c.jovem} onMudar={(v) => set({ ...c, jovem: v })} />
        </div>
      )}
      <CampoValor
        rotulo="Aplicado em PPR"
        valor={c.ppr}
        onMudar={(v) => set({ ...c, ppr: v })}
        unidade="€"
        casas={0}
        info="Montante aplicado em planos de poupança-reforma no ano. Deduz 20 %, até 400 € (menos de 35 anos), 350 € (35 a 50) ou 300 € (mais de 50)."
      />
    </fieldset>
  );

  return (
    <>
      <section className="sim-painel" aria-labelledby="sim-irs-titulo">
        <header className="sim-painel-cabeca">
          <h2 id="sim-irs-titulo">Simulador do IRS {ano}</h2>
          <p>Rendimentos de {ano}, a declarar entre abril e junho de {p.entrega}: trabalho dependente e pensões, no Continente.</p>
        </header>
        <div className="sim-campos">
          <div className="sim-campo">
            <span className="sim-rotulo" id="irs-exemplos">Exemplos</span>
            <div className="sim-atalhos" role="group" aria-labelledby="irs-exemplos">
              {EXEMPLOS.map((x) => <button key={x.nome} type="button" onClick={() => usar(x)}>{x.nome}</button>)}
            </div>
          </div>
          <Seletor
            legenda="Rendimentos de"
            opcoes={ANOS_IRS.map((a) => ({ valor: String(a), rotulo: `${a} (entrega em ${a + 1})` }))}
            valor={String(ano)}
            onMudar={(v) => setAno(Number(v) as AnoIRS)}
            info="O IRS é declarado no ano seguinte ao dos rendimentos: os de 2025 entre 1 de abril e 30 de junho de 2026. O de 2026 usa as taxas e os valores já aprovados para 2026."
          />
          <Seletor
            legenda="Agregado"
            opcoes={[{ valor: "um", rotulo: "Uma pessoa" }, { valor: "casal", rotulo: "Casados ou unidos de facto" }]}
            valor={casal ? "casal" : "um"}
            onMudar={(v) => setCasal(v === "casal")}
            info="Casados ou unidos de facto podem escolher entre a tributação conjunta (uma declaração para os dois) e a separada (uma para cada um). O simulador calcula as duas opções e indica a mais favorável."
          />
          {camposTitular(t1, setT1, 1)}
          {casal && camposTitular(t2, setT2, 2)}

          <fieldset className="irs-titular">
            <legend>Dependentes</legend>
            <div className="sim-linha irs-tres">
              <CampoValor rotulo="Até 3 anos" valor={ate3} onMudar={setAte3} unidade="" casas={0} maximo={20}
                info="Filhos (ou afilhados civis) no agregado, com a idade a 31 de dezembro. Até aos 25 anos, se estudarem e ganharem até ao salário mínimo anual." />
              <CampoValor rotulo="4 a 6 anos" valor={de4a6} onMudar={setDe4a6} unidade="" casas={0} maximo={20} />
              <CampoValor rotulo="Mais de 6" valor={mais6} onMudar={setMais6} unidade="" casas={0} maximo={20} />
            </div>
            <CampoValor rotulo="Ascendentes a cargo" valor={ascendentes} onMudar={setAscendentes} unidade="" casas={0} maximo={10}
              info="Pais ou avós que residam na mesma casa e tenham rendimentos até à pensão mínima do regime geral." />
            {!casal && nDeps > 0 && (
              <Seletor
                legenda="Família monoparental"
                opcoes={[{ valor: "nao", rotulo: "Não" }, { valor: "sim", rotulo: "Sim" }]}
                valor={monoparental ? "sim" : "nao"}
                onMudar={(v) => setMonoparental(v === "sim")}
                info="Só um adulto com os dependentes: as despesas gerais deduzem 45 %, até 335 €, em vez de 35 %, até 250 €."
              />
            )}
          </fieldset>

          <fieldset className="irs-titular">
            <legend>
              Despesas do agregado no ano
              <Info sobre="as despesas">
                Despesas de todo o agregado no ano, com o número de contribuinte nas faturas. Os valores estão no e-fatura do Portal das
                Finanças, por setor.
              </Info>
            </legend>
            <div className="sim-linha">
              <CampoValor rotulo="Despesas gerais" valor={gerais} onMudar={setGerais} unidade="€" casas={0}
                info="Supermercado, roupa, eletricidade, água, telecomunicações e outras faturas que não sejam de saúde, educação ou habitação. Deduzem 35 %, até 250 € por titular." />
              <CampoValor rotulo="Saúde" valor={saude} onMudar={setSaude} unidade="€" casas={0}
                info="Consultas, farmácia, exames, óculos e seguros de saúde, sem a parte comparticipada. Deduzem 15 %, até 1 000 €." />
            </div>
            <div className="sim-linha">
              <CampoValor rotulo="Educação" valor={educacao} onMudar={setEducacao} unidade="€" casas={0}
                info="Creche, escola, propinas, explicações em estabelecimentos reconhecidos, manuais e refeições escolares. Deduzem 30 %, até 800 €." />
              <CampoValor rotulo="Renda da habitação" valor={rendas} onMudar={setRendas} unidade="€" casas={0}
                info={`Rendas da habitação permanente, com contrato registado. Deduzem 15 %, até ${p.rendaLimite} € (até ${p.rendaLimiteBaixo} € para rendimentos mais baixos, a descer até aos 30 000 € de rendimento coletável).`} />
            </div>
            <div className="sim-linha">
              <CampoValor rotulo="Lares" valor={lares} onMudar={setLares} unidade="€" casas={0}
                info="Lares, apoio domiciliário e centros de dia para o próprio, dependentes ou ascendentes. Deduzem 25 %, até 403,75 €." />
              <CampoValor rotulo="Dedução do IVA" valor={iva} onMudar={setIva} unidade="€" casas={2}
                info="A dedução por exigência de fatura, tal como aparece no e-fatura: 15 % do IVA de restaurantes, cabeleireiros, oficinas, veterinários, ginásios, livros e cultura, e 100 % do dos passes. Até 250 €." />
            </div>
          </fieldset>
        </div>

        <div className="sim-resultado irs-resultado" aria-live="polite">
          <PartilharResultado />
          {!sim ? (
            <p className="sim-frase">Escreva os salários ou as pensões do ano para calcular o IRS.</p>
          ) : (
            <>
              <p className="sim-frase">
                IRS de {ano}, a entregar em {p.entrega}
                {casal && <span className="iuc-categoria">{melhorConjunta ? "Tributação conjunta" : "Tributação separada"}</span>}
              </p>
              <p className="sim-grande">
                <span className="numero">{numero(animado, 2)}</span>
                <span className="unidade">€</span>
              </p>
              <p className="sim-grande-nota">
                {saldo < 0 ? "a receber de reembolso" : saldo > 0 ? "a pagar às Finanças" : "nem reembolso nem pagamento"}
              </p>
              {casal && sim.conjunta && sim.separada && (
                <div className="irs-comparar">
                  <p><span>Tributação conjunta</span><strong>{sim.conjunta.saldo < 0 ? `reembolso de ${euros(-sim.conjunta.saldo)}` : `paga ${euros(sim.conjunta.saldo)}`}</strong></p>
                  <p><span>Tributação separada</span><strong>{sim.separada.saldo < 0 ? `reembolso de ${euros(-sim.separada.saldo)}` : `paga ${euros(sim.separada.saldo)}`}</strong></p>
                  <p className="irs-comparar-nota">
                    {Math.abs(sim.conjunta.imposto - sim.separada.imposto) < 0.5
                      ? "As duas opções resultam no mesmo imposto."
                      : `A ${melhorConjunta ? "conjunta" : "separada"} poupa ${euros(Math.abs(sim.conjunta.imposto - sim.separada.imposto))}.`}
                  </p>
                </div>
              )}
              {r ? <Conta r={r} conjunta={casal} /> : sim.separada && sim.separada.titulares.map((x, i) => (
                <div key={i}>
                  <p className="irs-subtitulo">{i === 0 ? "Primeiro titular" : "Segundo titular"}</p>
                  <Conta r={x} />
                </div>
              ))}
              {p.aviso && <p className="sim-grande-nota">{p.aviso}</p>}
            </>
          )}
        </div>
      </section>
      {sim && <Escaloes ano={ano} escalao={(r ?? sim.principal).escalao} />}
    </>
  );
}

function Conta({ r, conjunta = false }: { r: ResultadoIRS; conjunta?: boolean }) {
  return (
    <div className="sim-conta">
      <p className="sim-conta-linha"><span>Rendimento bruto</span><span>{euros(r.rendimentoBruto)}</span></p>
      {r.isentoJovem > 0 && <p className="sim-conta-linha"><span>Isento pelo IRS Jovem</span><span>− {euros(r.isentoJovem)}</span></p>}
      <p className="sim-conta-linha"><span>Dedução específica</span><span>− {euros(r.deducaoEspecifica)}</span></p>
      {r.minimoExistencia > 0 && <p className="sim-conta-linha"><span>Mínimo de existência</span><span>− {euros(r.minimoExistencia)}</span></p>}
      <p className="sim-conta-linha irs-forte"><span>Rendimento coletável <small className="iuc-detalhe">{r.escalao}.º escalão{conjunta ? " (com metade do rendimento)" : ""}, taxa de {numero(r.taxaMarginal, 1)} %</small></span><span>{euros(r.rendimentoColetavel)}</span></p>
      <p className="sim-conta-linha"><span>Coleta</span><span>{euros(r.coleta)}</span></p>
      {r.adicional > 0 && <p className="sim-conta-linha"><span>Taxa adicional de solidariedade</span><span>+ {euros(r.adicional)}</span></p>}
      {r.deducoes.map((d) => (
        <p key={d.nome} className="sim-conta-linha"><span>{d.nome}{d.detalhe && <small className="iuc-detalhe"> {d.detalhe}</small>}</span><span>− {euros(d.valor)}</span></p>
      ))}
      {r.cortadoPeloLimite > 0 && (
        <p className="sim-conta-linha"><span>Acima do limite global das deduções <small className="iuc-detalhe">até {euros(r.limiteGlobal ?? 0)}</small></span><span>+ {euros(r.cortadoPeloLimite)}</span></p>
      )}
      <p className="sim-conta-linha irs-forte"><span>IRS do ano <small className="iuc-detalhe">{numero(r.taxaEfetiva, 1)} % do rendimento bruto</small></span><span>{euros(r.imposto)}</span></p>
      <p className="sim-conta-linha"><span>Já retido</span><span>− {euros(r.retido)}</span></p>
      <p className="sim-conta-linha"><span>{r.saldo < 0 ? "Reembolso" : "A pagar"}</span><span>{euros(Math.abs(r.saldo))}</span></p>
    </div>
  );
}

/** A tabela das taxas do ano, com o escalão do agregado marcado. */
function Escaloes({ ano, escalao }: { ano: AnoIRS; escalao: number }) {
  const p = PARAMETROS[ano];
  const linhas = p.taxaA.map((t, i) => ({
    de: i === 0 ? null : p.limites[i - 1],
    ate: p.limites[i] ?? null,
    taxa: t,
    media: p.taxaB[i] ?? null,
  }));
  return (
    <section className="sim-secao" aria-labelledby="irs-escaloes">
      <h2 id="irs-escaloes">
        Os escalões de {ano}
        <Info sobre="os escalões">
          A taxa de cada escalão aplica-se apenas à parte do rendimento coletável incluída nesse escalão. A taxa média é a que resulta para todo o rendimento até ao fim do escalão. Na tributação conjunta, a tabela aplica-se a metade do rendimento coletável do casal.
        </Info>
      </h2>
      <div className="sim-tabela-caixa" tabIndex={0} role="region" aria-label="Tabela (desliza na horizontal)">
        <table className="sim-tabela">
          <thead><tr><th scope="col">Rendimento coletável</th><th scope="col">Taxa</th><th scope="col">Taxa média até ao fim</th></tr></thead>
          <tbody>
            {linhas.map((l, i) => (
              <tr key={i} data-atual={i + 1 === escalao || undefined}>
                <th scope="row">{l.de === null ? `Até ${numero(l.ate!, 0)} €` : l.ate === null ? `Mais de ${numero(l.de, 0)} €` : `${numero(l.de, 0)} € a ${numero(l.ate, 0)} €`}</th>
                <td className="numero">{numero(l.taxa, 1)} %</td>
                <td className="numero">{l.media === null ? "–" : `${numero(l.media, 3)} %`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
