"use client";

/**
 * Simulador do poder de compra: quanto é preciso num ano para comprar o mesmo que um montante
 * comprava noutro, com as taxas de variação média anual do IPC publicadas pelo INE.
 */
import { useEffect, useMemo, useState } from "react";

import { ListaPendente } from "@/components/ListaPendente";
import { Seletor } from "@/components/Seletor";
import { numero, numeroComSinal } from "@/lib/formato";
import {
  aoCentimo, ESCUDOS_POR_EURO, escudo, fatorInflacao, passosInflacao, type AnoIpc,
} from "@/lib/simuladoresCalc";
import { useAnimado } from "@/lib/useAnimado";

import { Info, Ler } from "../Info";
import { CampoValor } from "./CampoValor";
import { GraficoCaminho } from "./GraficoCaminho";
import { PartilharResultado, useImagemSimulador } from "./PartilharResultado";

type Moeda = "euros" | "escudos";
/** Último ano em que os preços eram em escudos. */
const ULTIMO_ESCUDO = 2001;

const euros = (v: number) => `${numero(v, 2)}\u00a0€`;
/** Montante escrito pelo leitor: sem casas decimais quando é inteiro. */
const montanteEuros = (v: number) => `${numero(v, Number.isInteger(v) ? 0 : 2)}\u00a0€`;

function IconeTrocar() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h15l-4-4M20 16H5l4 4" />
    </svg>
  );
}

export function SimuladorInflacao({ anos }: { anos: AnoIpc[] }) {
  const primeiro = anos[0].ano;
  const ultimo = anos[anos.length - 1].ano;
  const [montante, setMontante] = useState<number | null>(1000);
  const [de, setDe] = useState(Math.max(primeiro, Math.min(2010, ultimo)));
  const [para, setPara] = useState(ultimo);
  const [moeda, setMoeda] = useState<Moeda>("euros");

  // Ligação partilhável: ?valor=1000&de=2010&para=2025&moeda=escudos
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const ano = (k: string) => {
      const v = Number(q.get(k));
      return Number.isInteger(v) && v >= primeiro && v <= ultimo ? v : null;
    };
    const v = Number(q.get("valor"));
    const d = ano("de");
    const p = ano("para");
    if (q.get("valor") && Number.isFinite(v) && v >= 0) setMontante(v);
    if (d !== null) setDe(d);
    if (p !== null) setPara(p);
    if (q.get("moeda") === "escudos" && (d ?? 9999) <= ULTIMO_ESCUDO) setMoeda("escudos");
  }, [primeiro, ultimo]);
  useEffect(() => {
    if (montante === null) return;
    const q = new URLSearchParams({ valor: String(montante), de: String(de), para: String(para) });
    if (moeda === "escudos") q.set("moeda", "escudos");
    window.history.replaceState(null, "", `${window.location.pathname}?${q}`);
  }, [montante, de, para, moeda]);

  // Os escudos só fazem sentido para montantes de 2001 ou antes
  useEffect(() => {
    if (de > ULTIMO_ESCUDO && moeda === "escudos") {
      setMontante((m) => (m === null ? m : aoCentimo(m / ESCUDOS_POR_EURO)));
      setMoeda("euros");
    }
  }, [de, moeda]);
  const mudarMoeda = (m: string) => {
    if (m === moeda) return;
    setMontante((v) => (v === null ? v : m === "escudos" ? Math.round(v * ESCUDOS_POR_EURO) : aoCentimo(v / ESCUDOS_POR_EURO)));
    setMoeda(m as Moeda);
  };

  const emEuros = montante === null ? null : moeda === "escudos" ? montante / ESCUDOS_POR_EURO : montante;
  const fator = fatorInflacao(anos, de, para);
  const resultado = emEuros === null ? null : aoCentimo(emEuros * fator);
  const [a, b] = de <= para ? [de, para] : [para, de];
  const F = fatorInflacao(anos, a, b);
  const acumulada = (F - 1) * 100;
  const perda = (1 - 1 / F) * 100;
  const media = b > a ? (F ** (1 / (b - a)) - 1) * 100 : 0;
  const passos = useMemo(() => (emEuros === null ? [] : passosInflacao(anos, de, para, emEuros)), [anos, de, para, emEuros]);
  const taxaDe = new Map(anos.map((x) => [x.ano, x.media]));

  const animado = useAnimado(resultado ?? 0);
  const opcoesAnos = [...anos].reverse().map((x) => ({ valor: String(x.ano), rotulo: String(x.ano) }));
  const montanteTexto = montante === null ? "" : moeda === "escudos" ? `${escudo(montante)} (${euros(emEuros!)})` : montanteEuros(montante);
  const exemplos = [primeiro, 2010, 2020].filter((x, i, xs) => x >= primeiro && x < ultimo && xs.indexOf(x) === i);

  // A imagem para partilhar: o valor em grande, a perda de poder de compra, a inflação e o que custam as mesmas compras nos dois anos
  useImagemSimulador(() => {
    if (resultado === null || emEuros === null || de === para) return null;
    const anosBarras = [{ ano: de, v: emEuros }, { ano: para, v: resultado }].sort((x, y) => x.ano - y.ano);
    return {
      visual: {
        tipo: "compor",
        partes: [
          {
            tipo: "manchete",
            rotulo: para > de ? `Para comprar em ${para} o mesmo que ${montanteTexto} compravam em ${de}, seriam precisos` : `${montanteTexto} de ${de} equivaliam, em ${para}, a`,
            valor: numero(resultado, 2),
            sufixo: "€",
            frase: para > de
              ? `Com a inflação oficial, medida pelo INE, ${montanteTexto} de ${de} valem, em ${para}, apenas **${euros(emEuros / F)}** de poder de compra.`
              : `Com a inflação oficial, medida pelo INE, com **${euros(resultado)}** em ${para} comprava-se o mesmo que com ${montanteTexto} em ${de}.`,
            lado: [
              { rotulo: `Perda de poder de compra, ${a} a ${b}`, valor: `${numeroComSinal(-perda, 2)} %` },
              { rotulo: `Inflação acumulada, ${a} a ${b}`, valor: `${numeroComSinal(acumulada, 2)} %` },
              { rotulo: "Inflação média por ano", valor: `${numero(media, 2)} %` },
            ],
          },
          {
            tipo: "barras",
            coluna: "O que custam as mesmas compras",
            itens: anosBarras.map((x) => ({ nome: `Em ${x.ano}`, valor: x.v, texto: euros(x.v), cor: x.ano === Math.max(de, para) ? "#1764f2" : "#8fa6ea" })),
          },
        ],
      },
    };
  });

  return (
    <>
      <section className="sim-painel" aria-label="Simulador do poder de compra">
        <div className="sim-campos">
          <CampoValor
            rotulo={moeda === "escudos" ? "Montante, em escudos" : "Montante"}
            valor={montante}
            onMudar={setMontante}
            unidade={moeda === "escudos" ? "$" : "€"}
            maximo={moeda === "escudos" ? 2e14 : 1e12}
          />
          {de <= ULTIMO_ESCUDO && (
            <Seletor
              legenda="Moeda do montante"
              opcoes={[{ valor: "euros", rotulo: "Euros" }, { valor: "escudos", rotulo: "Escudos" }]}
              valor={moeda}
              onMudar={mudarMoeda}
            />
          )}
          <div className="sim-linha">
            <div className="sim-campo">
              <span className="sim-rotulo">
                Ano do montante
                <Info sobre="o período coberto">
                  Dados do INE de {primeiro} a {ultimo}, o último ano completo publicado. Os anos seguintes entram quando o INE publicar a
                  inflação média de cada ano, em janeiro do ano a seguir.
                </Info>
              </span>
              <ListaPendente rotulo="Ano do montante" mostrarRotulo={false} opcoes={opcoesAnos} valor={String(de)} onMudar={(v) => setDe(Number(v))} />
            </div>
            <button
              type="button"
              className="sim-trocar"
              aria-label="Trocar os anos"
              title="Trocar os anos"
              onClick={() => { setDe(para); setPara(de); }}
            >
              <IconeTrocar />
            </button>
            <div className="sim-campo">
              <span className="sim-rotulo">Comparar com</span>
              <ListaPendente rotulo="Comparar com o ano" mostrarRotulo={false} opcoes={opcoesAnos} valor={String(para)} onMudar={(v) => setPara(Number(v))} />
            </div>
          </div>
          {exemplos.length > 0 && (
            <div className="sim-campo">
              <span className="sim-rotulo">Exemplos</span>
              <div className="sim-atalhos">
                {exemplos.map((x) => (
                  <button key={x} type="button" aria-pressed={de === x && para === ultimo} onClick={() => { setDe(x); setPara(ultimo); }}>
                    De {x} a {ultimo}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="sim-resultado" aria-live="polite">
          <PartilharResultado />
          {resultado === null || emEuros === null ? (
            <p className="sim-frase">Escreva um montante para ver o resultado.</p>
          ) : de === para ? (
            <>
              <p className="sim-frase">Escolha dois anos diferentes para comparar o poder de compra.</p>
              <p className="sim-grande"><span className="numero">{numero(emEuros, 2)}</span><span className="unidade">€</span></p>
            </>
          ) : (
            <>
              <p className="sim-frase">
                {para > de
                  ? <>Para comprar em {para} o mesmo que <strong>{montanteTexto}</strong> compravam em {de}, seriam precisos</>
                  : <><strong>{montanteTexto}</strong> de {de} equivaliam, em {para}, a</>}
              </p>
              <p className="sim-grande">
                <span className="numero">{numero(animado, 2)}</span>
                <span className="unidade">€</span>
              </p>
              <p className="sim-resumo">
                {para > de ? (
                  <>
                    Com a inflação oficial, medida pelo INE, {montanteTexto} de {de} valem, em {para}, apenas{" "}
                    <strong>{euros(emEuros / F)}</strong> de poder de compra: o dinheiro parado encolheu {numero(perda, 2)} % em{" "}
                    {b - a} {b - a === 1 ? "ano" : "anos"}, com uma inflação acumulada de {numero(acumulada, 2)} % (média de{" "}
                    {numero(media, 2)} % ao ano).
                  </>
                ) : (
                  <>
                    Com a inflação oficial, medida pelo INE, os preços subiram {numero(acumulada, 2)} % de {para} a {de} (média de{" "}
                    {numero(media, 2)} % ao ano): com <strong>{euros(resultado)}</strong> em {para} comprava-se o mesmo que com{" "}
                    {montanteTexto} em {de}.
                  </>
                )}
                {para <= ULTIMO_ESCUDO && <> Em escudos, {escudo(resultado * ESCUDOS_POR_EURO)}.</>}
              </p>
              <dl className="sim-numeros sim-numeros-4">
                <div>
                  {para > de ? (
                    <>
                      <dt>Poder de compra em {b}<Info sobre="o poder de compra">O que {montanteTexto} compram em {b}, a preços de {a}.</Info></dt>
                      <dd>{euros(emEuros / F)}</dd>
                    </>
                  ) : (
                    <>
                      <dt>{montanteTexto} em {a}<Info sobre="este valor">Era quanto valiam, a preços de {b}.</Info></dt>
                      <dd>{euros(emEuros * F)}</dd>
                    </>
                  )}
                </div>
                <div>
                  <dt>Perda de poder de compra<Info sobre="a perda de poder de compra">Do dinheiro parado, sem juros, de {a} a {b}.</Info></dt>
                  <dd>{numeroComSinal(-perda, 2)} %</dd>
                </div>
                <div>
                  <dt>Inflação acumulada<Info sobre="a inflação acumulada">{acumulada >= 0 ? "Subida" : "Descida"} dos preços de {a} a {b}.</Info></dt>
                  <dd>{numeroComSinal(acumulada, 2)} %</dd>
                </div>
                <div>
                  <dt>Inflação média por ano<Info sobre="a inflação média por ano">Taxa que, repetida todos os anos, daria a mesma subida.</Info></dt>
                  <dd>{numero(media, 2)} %</dd>
                </div>
              </dl>
            </>
          )}
        </div>
      </section>

      {resultado !== null && emEuros !== null && de !== para && (
        <section className="sim-secao" aria-labelledby="sim-conta">
          <h2 id="sim-conta">Como chegámos a este valor<Info rotulo="Como se lê este gráfico"><Ler>A linha começa no valor que escreveu e sobe com os preços de cada ano. Onde sobe mais depressa, a inflação foi maior. O último ponto é o dinheiro que hoje compra o mesmo.</Ler></Info></h2>
          <p className="sim-sub">
            Em cada ano, o montante cresce (ou diminui) tanto quanto os preços: multiplica-se pela inflação média desse ano.
            {de > para && " Como o ano de comparação é anterior, a conta faz-se ao contrário: divide-se pela inflação de cada ano que fica para trás."}
          </p>
          <GraficoCaminho
            passos={passos}
            partida={emEuros}
            rotulo={`Valor equivalente a ${montanteTexto} de ${de}, ano a ano, até ${para}. Em ${para}: ${euros(resultado)}.`}
          />
          <div className="sim-formula">
            {moeda === "escudos" ? euros(emEuros) : montanteEuros(emEuros)} {de < para ? "×" : "÷"} {numero(de < para ? fator : 1 / fator, 6)} = <strong>{euros(resultado)}</strong>
            <Info sobre="o fator">
              O fator {numero(F, 6)} é o produto de (1 + inflação média anual) de {a + 1} a {b}
              {b - a > 1 ? `: (1 + ${numero(taxaDe.get(a + 1) ?? 0, 2)} %) × … × (1 + ${numero(taxaDe.get(b) ?? 0, 2)} %)` : `: 1 + ${numero(taxaDe.get(b) ?? 0, 2)} %`}.
            </Info>
          </div>
          <details className="por-distrito-valores">
            <summary>A conta ano a ano</summary>
            <div className="sim-tabela-caixa" tabIndex={0} role="region" aria-label="Tabela (desliza na horizontal)">
              <table className="sim-tabela">
                <thead>
                  <tr>
                    <th scope="col">Ano</th>
                    <th scope="col">
                      Inflação média anual
                      {de > para && <Info sobre="a inflação usada ao recuar">Ao recuar, cada linha usa a inflação do ano seguinte (o que fica para trás).</Info>}
                    </th>
                    <th scope="col">Fator acumulado</th>
                    <th scope="col">Valor equivalente</th>
                  </tr>
                </thead>
                <tbody>
                  {passos.map((p) => (
                    <tr key={p.ano}>
                      <td className="sim-ano">{p.ano}</td>
                      <td>{p.taxa === null ? "partida" : `${numero(p.taxa, 2)} %`}</td>
                      <td>{numero(p.fator, 6)}</td>
                      <td>{euros(aoCentimo(p.valor))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
      )}

      <section className="sim-secao" aria-labelledby="sim-ipc">
        <h2 id="sim-ipc">A inflação em Portugal desde {primeiro}<Info rotulo="Como se lê este gráfico"><Ler>Cada barra é um ano e o comprimento é quanto subiram os preços, em média. As que vão para o outro lado são anos em que os preços desceram.</Ler></Info></h2>
        <p className="sim-sub">
          Taxas do Índice de Preços no Consumidor publicadas pelo INE. A inflação média anual compara o nível médio dos preços
          de um ano com o do ano anterior; a homóloga de dezembro compara dezembro com dezembro do ano anterior.
        </p>
        <TabelaIpc anos={anos} de={a} para={b} />
      </section>
    </>
  );
}

function TabelaIpc({ anos, de, para }: { anos: AnoIpc[]; de: number; para: number }) {
  const min = Math.min(0, ...anos.map((x) => x.media));
  const max = Math.max(...anos.map((x) => x.media));
  const pos = (v: number) => ((v - min) / (max - min)) * 100;
  const zero = pos(0);
  return (
    <div className="sim-tabela-caixa" tabIndex={0} role="region" aria-label="Tabela (desliza na horizontal)">
      <table className="sim-tabela">
        <caption>As linhas destacadas são os anos que entram na conta do simulador ({de + 1} a {para}).</caption>
        <thead>
          <tr>
            <th scope="col">Ano</th>
            <th scope="col">Inflação média anual</th>
            <th scope="col" className="sim-barra-celula"><span className="sr-only">Gráfico da inflação média anual</span></th>
            <th scope="col">Homóloga de dezembro</th>
          </tr>
        </thead>
        <tbody>
          {[...anos].reverse().map((x) => (
            <tr key={x.ano} data-no-periodo={x.ano > de && x.ano <= para ? "" : undefined}>
              <td className="sim-ano">{x.ano}</td>
              <td>{numero(x.media, 2)} %</td>
              <td className="sim-barra-celula" aria-hidden="true">
                <div className="sim-barra" style={{ "--zero": `${zero}%` } as React.CSSProperties}>
                  <span
                    data-negativo={x.media < 0 ? "" : undefined}
                    style={{ left: `${Math.min(zero, pos(x.media))}%`, width: `${Math.max(0.6, Math.abs(pos(x.media) - zero))}%` }}
                  />
                </div>
              </td>
              <td>{x.dezembro === null ? "—" : `${numero(x.dezembro, 1)} %`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
