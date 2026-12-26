"use client";

/**
 * A minha inflação: a inflação do cabaz de cada pessoa, com a inflação de cada classe de despesa
 * (IHPC do Eurostat) pesada pelo que essa pessoa gasta em cada uma. Os valores iniciais são o cabaz
 * médio: como as famílias repartem cada 1000 € de despesa.
 */
import { useMemo, useState } from "react";

import { numero, numeroComSinal } from "@/lib/formato";
import { useAnimado } from "@/lib/useAnimado";

import { CampoValor } from "./CampoValor";
import { PartilharResultado, useImagemSimulador } from "./PartilharResultado";

export interface ClasseIhpc { codigo: string; nome: string; taxa: number; peso: number }

const euros = (v: number, casas = 0) => `${numero(v, casas)} €`;
const pct = (v: number, casas = 1) => `${numeroComSinal(v, casas)} %`;

export function MinhaInflacao({ classes, total, mes }: { classes: ClasseIhpc[]; total: number; mes: string }) {
  const media = useMemo(() => Object.fromEntries(classes.map((c) => [c.codigo, Math.round(c.peso)])), [classes]);
  const [gastos, setGastos] = useState<Record<string, number | null>>(media);

  const soma = classes.reduce((s, c) => s + (gastos[c.codigo] ?? 0), 0);
  const minha = soma > 0 ? classes.reduce((s, c) => s + (gastos[c.codigo] ?? 0) * c.taxa, 0) / soma : null;
  // Quanto mais custam hoje as mesmas compras do que há um ano
  const amais = classes.reduce((s, c) => s + (gastos[c.codigo] ?? 0) * (c.taxa / (100 + c.taxa)), 0);
  const animada = useAnimado(minha ?? 0);
  const pesos = classes
    .map((c) => ({ ...c, contributo: soma > 0 ? ((gastos[c.codigo] ?? 0) * c.taxa) / soma : 0 }))
    .filter((c) => (gastos[c.codigo] ?? 0) > 0)
    .sort((a, b) => Math.abs(b.contributo) - Math.abs(a.contributo));
  const eMedia = classes.every((c) => (gastos[c.codigo] ?? 0) === media[c.codigo]);
  const maxTaxa = Math.max(...classes.map((c) => Math.abs(c.taxa)), 1);

  // A imagem para partilhar: a minha inflação em grande e os preços de cada coisa, com o que gasto
  useImagemSimulador(() => {
    if (minha === null) return null;
    const frase = Math.abs(minha - total) < 0.05
      ? "O custo do cabaz subiu ao ritmo da média."
      : minha > total
        ? `O custo do cabaz subiu mais do que a média, sobretudo por causa de **${pesos[0]?.nome.toLowerCase()}**.`
        : `O custo do cabaz subiu menos do que a média${pesos[0] && pesos[0].contributo > 0 ? `; a classe com maior contributo foi **${pesos[0].nome.toLowerCase()}**` : ""}.`;
    return {
      semDados: true,
      visual: {
        tipo: "compor",
        partes: [
          {
            tipo: "manchete",
            rotulo: `Inflação pessoal: preços de ${mes} face a um ano antes`,
            valor: numeroComSinal(minha, 1),
            sufixo: "%",
            frase,
            lado: [
              { rotulo: "Inflação média (IHPC)", valor: pct(total) },
              { rotulo: "Cabaz mensal", valor: euros(soma) },
            ],
          },
          {
            tipo: "barras",
            coluna: "Variação anual dos preços e despesa mensal",
            itens: pesos.map((c) => ({ nome: c.nome, valor: c.taxa, texto: pct(c.taxa), cor: c.taxa >= 0 ? "#f2593d" : "#2463c7", detalhe: euros(gastos[c.codigo] ?? 0) })),
          },
        ],
      },
    };
  });

  return (
    <div className="sim-painel mi-painel">
      <div className="sim-painel-cabeca">
        <h2>Despesa mensal por classe</h2>
        <p>Comece pelo cabaz médio ou escreva os seus valores; os campos em branco contam como zero.</p>
      </div>
      <div className="sim-campos mi-campos">
        <div className="mi-botoes">
          <button type="button" className="botao-secundario" onClick={() => setGastos(media)} disabled={eMedia}>Repor o cabaz médio</button>
          <button type="button" className="botao-secundario" onClick={() => setGastos(Object.fromEntries(classes.map((c) => [c.codigo, null])))}>Começar do zero</button>
        </div>
        <ol className="mi-lista">
          {classes.map((c) => (
            <li key={c.codigo} className="mi-linha">
              <CampoValor
                rotulo={c.nome}
                valor={gastos[c.codigo] ?? null}
                onMudar={(v) => setGastos((g) => ({ ...g, [c.codigo]: v }))}
                unidade="€/mês"
                casas={0}
                maximo={1_000_000}
              />
              <span className="mi-taxa" data-sinal={c.taxa > 0 ? "mais" : c.taxa < 0 ? "menos" : "zero"} style={{ "--t": Math.abs(c.taxa) / maxTaxa } as React.CSSProperties}>
                <span className="sr-only">Preços desta classe num ano: </span>{pct(c.taxa)}
              </span>
            </li>
          ))}
        </ol>
      </div>
      <div className="sim-resultado mi-resultado" aria-live="polite">
        <PartilharResultado />
        <div className="mi-talao">
          <p className="mi-talao-titulo">Cabaz indicado</p>
          <p className="mi-talao-sub">Preços de {mes} face a um ano antes</p>
          <ul className="mi-talao-linhas">
            {pesos.length === 0 && <li className="mi-talao-vazio">Escreva pelo menos um valor.</li>}
            {pesos.map((c) => (
              <li key={c.codigo}>
                <span className="mi-talao-nome">{c.nome}</span>
                <span className="mi-talao-euros">{euros(gastos[c.codigo] ?? 0)}</span>
                <span className="mi-talao-taxa" data-sinal={c.taxa > 0 ? "mais" : c.taxa < 0 ? "menos" : "zero"}>{pct(c.taxa)}</span>
              </li>
            ))}
          </ul>
          <dl className="mi-talao-total">
            <div><dt>Total por mês</dt><dd>{euros(soma)}</dd></div>
            <div className="mi-talao-forte"><dt>Inflação pessoal</dt><dd>{minha === null ? "—" : pct(animada)}</dd></div>
            <div><dt>Inflação média (IHPC)</dt><dd>{pct(total)}</dd></div>
            {minha !== null && <div><dt>Custo do mesmo cabaz há um ano</dt><dd>{amais >= 0 ? "menos " : "mais "}{euros(Math.abs(amais), 2)}</dd></div>}
          </dl>
        </div>
        {minha !== null && (
          <p className="mi-frase">
            {Math.abs(minha - total) < 0.05
              ? <>O custo do cabaz subiu ao ritmo da média.</>
              : minha > total
                ? <>O custo do cabaz subiu mais do que a média, sobretudo por causa de <strong>{pesos[0]?.nome.toLowerCase()}</strong>.</>
                : <>O custo do cabaz subiu menos do que a média{pesos[0] && pesos[0].contributo > 0 ? <>; a classe com maior contributo foi <strong>{pesos[0].nome.toLowerCase()}</strong></> : null}.</>}
          </p>
        )}
      </div>
    </div>
  );
}
