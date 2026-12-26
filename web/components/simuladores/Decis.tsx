"use client";

/**
 * Onde fico eu? O lugar de um agregado na distribuição do rendimento em Portugal: o rendimento
 * líquido do agregado, dividido pelos adultos equivalentes (escala da OCDE modificada, a do
 * Eurostat e do INE), comparado com os limites dos decis publicados pelo Eurostat (EU-SILC).
 * Só se diz o decil: os limites oficiais não permitem mais precisão do que essa.
 */
import { useEffect, useMemo, useState } from "react";

import { ListaPendente } from "@/components/ListaPendente";
import { Seletor } from "@/components/Seletor";
import { guardarEndereco } from "@/lib/endereco";
import { numero } from "@/lib/formato";
import type { AnoDecis } from "@/lib/simuladores";
import { useAnimado } from "@/lib/useAnimado";

import { Info, Ler } from "../Info";
import { CampoValor } from "./CampoValor";
import { PartilharResultado, useImagemSimulador } from "./PartilharResultado";

type Periodo = "mes14" | "mes12" | "ano";
const VEZES: Record<Periodo, number> = { mes14: 14, mes12: 12, ano: 1 };

const euros = (v: number) => `${numero(Math.round(v), 0)} €`;
const ordinal = (k: number) => `${k}.º`;

/** Escala de equivalência da OCDE modificada: 1 para o primeiro adulto, 0,5 para cada pessoa com 14 ou mais anos, 0,3 para cada criança. */
export function adultosEquivalentes(pessoas14: number, criancas: number): number {
  return 1 + 0.5 * Math.max(0, pessoas14 - 1) + 0.3 * Math.max(0, criancas);
}

/** Decil (1 a 10) de um rendimento por adulto equivalente: o limite de cada decil ainda lhe pertence. */
export function decilDe(x: number, limites: number[]): number {
  let k = 0;
  while (k < limites.length && x > limites[k]) k++;
  return k + 1;
}

export function SimuladorDecis({ anos }: { anos: AnoDecis[] }) {
  const ultimo = anos[anos.length - 1];
  const [valor, setValor] = useState<number | null>(1500);
  const [periodo, setPeriodo] = useState<Periodo>("mes14");
  const [pessoas, setPessoas] = useState<number | null>(1);
  const [criancas, setCriancas] = useState<number | null>(0);
  const [ano, setAno] = useState(ultimo.ano);

  // Ligação partilhável: ?valor=1500&periodo=mes14&pessoas=2&criancas=1&ano=2025
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const n = (k: string, min: number, max: number) => {
      const v = Number(q.get(k));
      return q.get(k) !== null && Number.isFinite(v) && v >= min && v <= max ? v : null;
    };
    const v = n("valor", 0, 1e9);
    const p = q.get("periodo");
    const a = n("pessoas", 1, 20);
    const c = n("criancas", 0, 20);
    const t = n("ano", 0, 9999);
    if (v !== null) setValor(v);
    if (p === "mes14" || p === "mes12" || p === "ano") setPeriodo(p);
    if (a !== null) setPessoas(Math.round(a));
    if (c !== null) setCriancas(Math.round(c));
    if (t !== null && anos.some((x) => x.ano === t)) setAno(t);
  }, [anos]);
  useEffect(() => {
    if (valor === null) return;
    const q = new URLSearchParams({ valor: String(valor), periodo, pessoas: String(pessoas ?? 1), criancas: String(criancas ?? 0) });
    if (ano !== ultimo.ano) q.set("ano", String(ano));
    guardarEndereco(`${window.location.pathname}?${q}`);
  }, [valor, periodo, pessoas, criancas, ano, ultimo.ano]);

  const dados = anos.find((x) => x.ano === ano) ?? ultimo;
  const L = dados.limites;
  const n14 = Math.max(1, Math.round(pessoas ?? 1));
  const n0 = Math.max(0, Math.round(criancas ?? 0));
  const escala = adultosEquivalentes(n14, n0);
  const anual = valor === null ? null : valor * VEZES[periodo];
  const equivalente = anual === null ? null : anual / escala;
  const decil = equivalente === null ? null : decilDe(equivalente, L);
  const animado = useAnimado(equivalente ?? 0);
  const porPeriodo = (v: number) => v / VEZES[periodo];
  const nomePeriodo = periodo === "ano" ? "por ano" : periodo === "mes14" ? "por mês (14 meses)" : "por mês (12 meses)";
  const noTexto = periodo === "mes14" ? "por mês, 14 vezes por ano" : "por mês, 12 vezes por ano";

  // O que falta ao agregado para chegar ao decil seguinte (até ao 10.º)
  const falta = decil !== null && equivalente !== null && decil < 10 ? (L[decil - 1] - equivalente) * escala : null;

  // A imagem para partilhar: o decil em grande e os dez decis, com o meu realçado
  useImagemSimulador(() => {
    if (decil === null || equivalente === null) return null;
    const resumo = decil === 1
      ? "Está entre os **10 % da população com menos rendimento**."
      : decil === 10
        ? dados.p99 !== null && equivalente > dados.p99 ? "Está entre os **1 % da população com mais rendimento**."
          : dados.p95 !== null && equivalente > dados.p95 ? "Está entre os **5 % da população com mais rendimento**."
            : "Está entre os **10 % da população com mais rendimento**."
        : `Tem mais rendimento do que **${(decil - 1) * 10} %** da população e menos do que **${(10 - decil) * 10} %**.`;
    return {
      visual: {
        tipo: "compor",
        partes: [
          {
            tipo: "manchete",
            rotulo: "O rendimento do agregado, por adulto equivalente, fica no",
            valor: ordinal(decil),
            sufixo: "decil",
            frase: resumo,
            lado: [
              { rotulo: "Por adulto equivalente, por ano", valor: euros(equivalente) },
              { rotulo: "Mediana do país, por adulto equivalente", valor: euros(L[4]) },
            ],
          },
          {
            tipo: "escala",
            titulo: `Os dez decis do rendimento por adulto equivalente, por ano (rendimentos de ${dados.ano - 1})`,
            degraus: Array.from({ length: 10 }, (_, j) => ({ rotulo: ordinal(j + 1), detalhe: j === 9 ? `mais de ${euros(L[8])}` : `até ${euros(L[j])}` })),
            ativo: decil - 1,
            nota: "O meu agregado",
          },
        ],
      },
    };
  });

  const opcoesAnos = useMemo(() => [...anos].reverse().map((x) => ({
    valor: String(x.ano),
    rotulo: `Rendimentos de ${x.ano - 1} (inquérito de ${x.ano})${x.provisorio ? ", provisório" : ""}`,
  })), [anos]);

  return (
    <>
      <section className="sim-painel" aria-label="Simulador do lugar na distribuição do rendimento">
        <div className="sim-campos">
          <CampoValor
            rotulo="Rendimento líquido do agregado"
            valor={valor}
            onMudar={setValor}
            unidade="€"
            maximo={1e9}
            info="Rendimento depois de impostos e descontos, somando todas as pessoas do agregado: salários, pensões, rendimentos de trabalho por conta própria, rendas, juros e prestações sociais (abono, subsídios)."
          />
          <Seletor
            legenda="O valor é"
            opcoes={[{ valor: "mes14", rotulo: "Por mês, 14 vezes" }, { valor: "mes12", rotulo: "Por mês, 12 vezes" }, { valor: "ano", rotulo: "Por ano" }]}
            valor={periodo}
            onMudar={(v) => setPeriodo(v as Periodo)}
            info="Quem recebe subsídio de férias e de Natal recebe 14 vezes por ano. Se escrever um valor por mês, o simulador multiplica-o por 14 ou por 12 para chegar ao rendimento do ano."
          />
          <div className="sim-linha decis-agregado">
            <CampoValor
              rotulo="Pessoas com 14 ou mais anos"
              valor={pessoas}
              onMudar={setPessoas}
              unidade=""
              casas={0}
              maximo={20}
              info="Todas as pessoas do agregado com 14 ou mais anos, incluindo a própria."
            />
            <CampoValor rotulo="Crianças com menos de 14 anos" valor={criancas} onMudar={setCriancas} unidade="" casas={0} maximo={20} />
          </div>
          {anos.length > 1 && (
            <div className="sim-campo">
              <span className="sim-rotulo">
                Limites do ano
                <Info sobre="o ano dos limites">
                  O inquérito de cada ano refere-se aos rendimentos do ano anterior. Para uma comparação correta, use o rendimento do
                  agregado nesse ano: os rendimentos de hoje são, em geral, mais altos.
                </Info>
              </span>
              <ListaPendente rotulo="Limites do ano" mostrarRotulo={false} opcoes={opcoesAnos} valor={String(ano)} onMudar={(v) => setAno(Number(v))} />
            </div>
          )}
        </div>

        <div className="sim-resultado" aria-live="polite">
          <PartilharResultado />
          {decil === null || equivalente === null || anual === null ? (
            <p className="sim-frase">Escreva o rendimento do agregado para ver em que decil fica.</p>
          ) : (
            <>
              <p className="sim-frase">O rendimento do agregado, por adulto equivalente, fica no</p>
              <p className="sim-grande"><span className="numero">{ordinal(decil)}</span><span className="unidade">decil</span></p>
              <p className="sim-resumo">
                {decil === 1 ? (
                  <>Está entre os <strong>10 % da população com menos rendimento</strong>.</>
                ) : decil === 10 ? (
                  dados.p99 !== null && equivalente > dados.p99 ? <>Está entre os <strong>1 % da população com mais rendimento</strong>.</>
                    : dados.p95 !== null && equivalente > dados.p95 ? <>Está entre os <strong>5 % da população com mais rendimento</strong>.</>
                      : <>Está entre os <strong>10 % da população com mais rendimento</strong>.</>
                ) : (
                  <>
                    Tem mais rendimento do que <strong>{(decil - 1) * 10} %</strong> da população e menos do que{" "}
                    <strong>{(10 - decil) * 10} %</strong>.
                  </>
                )}
                {falta !== null && falta > 0 && (
                  <>
                    {" "}Para chegar ao {ordinal(decil + 1)} decil, o agregado precisaria de mais {euros(falta)} por ano
                    {periodo !== "ano" && <> ({euros(porPeriodo(falta))} {noTexto})</>}.
                  </>
                )}
              </p>
              <dl className="sim-numeros sim-numeros-4">
                <div>
                  <dt>Rendimento do agregado no ano</dt>
                  <dd>{euros(anual)}</dd>
                </div>
                <div>
                  <dt>Adultos equivalentes<Info sobre="os adultos equivalentes">Escala da OCDE modificada: 1 para o primeiro adulto, 0,5 para cada pessoa com 14 ou mais anos e 0,3 para cada criança. Uma casa com mais pessoas precisa de mais rendimento, mas não na mesma proporção (despesas como a renda e a eletricidade são partilhadas).</Info></dt>
                  <dd>{numero(escala, 1)}</dd>
                </div>
                <div>
                  <dt>Por adulto equivalente</dt>
                  <dd>{euros(animado)}<small>por ano</small></dd>
                </div>
                <div>
                  <dt>Mediana do país<Info sobre="a mediana">Metade da população tem um rendimento por adulto equivalente abaixo deste valor e metade acima. É o limite do 5.º decil.</Info></dt>
                  <dd>{euros(L[4])}<small>por ano, por adulto equivalente</small></dd>
                </div>
              </dl>
            </>
          )}
        </div>
      </section>

      <section className="sim-secao" aria-labelledby="decis-mapa">
        <h2 id="decis-mapa">
          Distribuição da população por decis
          <Info sobre="o gráfico"><Ler>Em cima, a população dividida em dez partes com o mesmo número de pessoas, da que tem menos rendimento para a que tem mais.
            Em baixo, o rendimento por adulto equivalente de cada parte: as primeiras ocupam pouco espaço, porque têm rendimentos
            parecidos; a última ocupa muito mais.</Ler></Info>
        </h2>
        <GraficoDecis dados={dados} equivalente={equivalente} decil={decil} />
      </section>

      <section className="sim-secao" aria-labelledby="decis-tabela">
        <h2 id="decis-tabela">Limites de cada decil</h2>
        <p className="sim-sub">
          Inquérito de {dados.ano}, com os rendimentos de {dados.ano - 1}{dados.provisorio ? " (valores provisórios)" : ""}. Na última coluna,
          o rendimento que um agregado como o seu ({n14} {n14 === 1 ? "pessoa" : "pessoas"} com 14 ou mais anos
          {n0 > 0 ? ` e ${n0} ${n0 === 1 ? "criança" : "crianças"}` : ""}) teria de ter, {periodo === "ano" ? "por ano" : noTexto}.
        </p>
        <div className="sim-tabela-caixa" tabIndex={0} role="region" aria-label="Tabela (desliza na horizontal)">
          <table className="sim-tabela decis-tabela">
            <thead>
              <tr>
                <th scope="col">Decil</th>
                <th scope="col">Por adulto equivalente, por ano</th>
                <th scope="col">Um agregado como o seu, {nomePeriodo}</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 10 }, (_, j) => {
                const k = j + 1;
                const de = k === 1 ? null : L[k - 2];
                const ate = k === 10 ? null : L[k - 1];
                const intervalo = (f: (v: number) => number) =>
                  de === null ? `até ${euros(f(ate!))}` : ate === null ? `mais de ${euros(f(de))}` : `${euros(f(de))} a ${euros(f(ate))}`;
                return (
                  <tr key={k} aria-current={k === decil ? "true" : undefined} className={k === decil ? "decis-atual" : undefined}>
                    <th scope="row">{ordinal(k)}{k === 5 ? <span className="decis-nota"> (até à mediana)</span> : null}</th>
                    <td>{intervalo((v) => v)}</td>
                    <td>{intervalo((v) => porPeriodo(v * escala))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

/**
 * Em cima, dez blocos iguais (cada um com 10 % das pessoas); em baixo, o eixo do rendimento por
 * adulto equivalente, com os limites oficiais; entre os dois, a faixa que liga cada decil ao
 * seu intervalo de rendimento. O decil do agregado fica a azul e o seu rendimento marcado no eixo.
 */
function GraficoDecis({ dados, equivalente, decil }: { dados: AnoDecis; equivalente: number | null; decil: number | null }) {
  const L = dados.limites;
  // O eixo vai até ao percentil 95 (ou um pouco além do 9.º decil): o 10.º decil não tem limite de cima
  const fim = Math.max(dados.p95 ?? L[8] * 1.4, L[8] * 1.15);
  const x = (v: number) => Math.min(100, (v / fim) * 100);
  const bordas = [0, ...L.map(x), 100];
  const marca = equivalente === null ? null : x(equivalente);
  const alem = equivalente !== null && equivalente > fim;
  const descricao = `Limites dos decis do rendimento por adulto equivalente em Portugal, inquérito de ${dados.ano}: ${L.map((v, k) => `${k + 1}.º decil até ${euros(v)}`).join("; ")}.${equivalente !== null && decil !== null ? ` O seu agregado: ${euros(equivalente)}, no ${decil}.º decil.` : ""}`;
  return (
    <figure className="decis-grafico" role="img" aria-label={descricao}>
      <div className="decis-blocos" aria-hidden="true">
        {Array.from({ length: 10 }, (_, j) => (
          <span key={j} className="decis-bloco" data-atual={decil === j + 1 ? "" : undefined}>{j + 1}.º</span>
        ))}
      </div>
      <svg className="decis-ligacoes" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        {Array.from({ length: 10 }, (_, j) => (
          <polygon
            key={j}
            points={`${j * 10},0 ${(j + 1) * 10},0 ${bordas[j + 1]},100 ${bordas[j]},100`}
            className="decis-faixa"
            data-atual={decil === j + 1 ? "" : undefined}
            data-par={j % 2 ? "" : undefined}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      <div className="decis-eixo" aria-hidden="true">
        {L.map((v, k) => <span key={k} className="decis-traco" style={{ left: `${x(v)}%` }} />)}
        {marca !== null && (
          <span className="decis-marca" style={{ left: `${marca}%` }} data-alem={alem ? "" : undefined} />
        )}
      </div>
      <div className="decis-rotulos" aria-hidden="true">
        <span style={{ left: "0%" }} data-lado="inicio">0 €</span>
        <span style={{ left: `${x(L[0])}%` }}>{euros(L[0])}<small>1.º decil</small></span>
        <span style={{ left: `${x(L[4])}%` }}>{euros(L[4])}<small>mediana</small></span>
        <span style={{ left: `${x(L[8])}%` }}>{euros(L[8])}<small>9.º decil</small></span>
        {dados.p95 !== null && <span style={{ left: "100%" }} data-lado="fim">{euros(dados.p95)}<small>percentil 95</small></span>}
      </div>
      {marca !== null && equivalente !== null && (
        <div className="decis-voce" aria-hidden="true">
          <span
            style={{ left: `${marca}%` }}
            data-lado={marca < 30 ? "inicio" : marca > 70 ? "fim" : undefined}
          >
            O seu agregado: <strong>{euros(equivalente)}</strong>{alem ? " (fora da escala)" : ""}
          </span>
        </div>
      )}
      <figcaption className="decis-legenda">
        Rendimento líquido anual por adulto equivalente. Fonte: Eurostat, inquérito às condições de vida e rendimento (EU-{"\u2060"}SILC) de {dados.ano}.
      </figcaption>
    </figure>
  );
}
