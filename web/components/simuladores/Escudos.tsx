"use client";

/**
 * Conversor entre escudos e euros, à taxa fixa de 200,482 escudos por euro, com a conta explicada
 * e o arredondamento das regras europeias da passagem para o euro.
 */
import Link from "@/components/Ligacao";
import { useEffect, useState } from "react";

import { Seletor } from "@/components/Seletor";
import { guardarEndereco } from "@/lib/endereco";
import { numero } from "@/lib/formato";
import { escudo, escudosParaEuros, eurosParaEscudos, ESCUDOS_POR_EURO } from "@/lib/simuladoresCalc";
import { useAnimado } from "@/lib/useAnimado";

import { CampoValor } from "./CampoValor";
import { PartilharResultado, useImagemSimulador } from "./PartilharResultado";

type Sentido = "escudos" | "euros";

/** Atalhos em escudos: as notas da última série e os «contos» de que se falava. */
const ATALHOS_ESCUDOS: { valor: number; nome: string }[] = [
  { valor: 500, nome: "Meio conto" },
  { valor: 1000, nome: "1 conto" },
  { valor: 5000, nome: "5 contos" },
  { valor: 10000, nome: "10 contos" },
  { valor: 100000, nome: "100 contos" },
  { valor: 1000000, nome: "1 000 contos" },
];
const ATALHOS_EUROS = [1, 5, 10, 50, 100, 1000];

/** Escreve o número com todas as casas decimais significativas (até 6), para mostrar a conta exata. */
function exato(v: number, max = 6): { texto: string; cortado: boolean } {
  const arred = Number(v.toFixed(max));
  const casas = Math.min(max, (String(arred).split(".")[1] ?? "").length);
  return { texto: numero(arred, casas), cortado: Math.abs(arred - v) > 1e-12 };
}

/** «100 contos», «1 conto e 500 escudos» (só para valores redondos ou acima de um conto). */
function emContos(escudos: number): string | null {
  if (escudos < 1000) return null;
  const contos = Math.floor(escudos / 1000);
  const resto = Math.round(escudos - contos * 1000);
  if (resto !== 0) return null;
  return `${numero(contos, 0)} ${contos === 1 ? "conto" : "contos"}`;
}

export function ConversorEscudos({ ultimoAnoIpc }: { ultimoAnoIpc: number | null }) {
  const [sentido, setSentido] = useState<Sentido>("escudos");
  const [valor, setValor] = useState<number | null>(1000);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const v = Number(q.get("valor"));
    if (q.get("de") === "euros") setSentido("euros");
    if (q.get("valor") && Number.isFinite(v) && v >= 0) setValor(v);
  }, []);
  useEffect(() => {
    if (valor === null) return;
    const q = new URLSearchParams({ valor: String(valor) });
    if (sentido === "euros") q.set("de", "euros");
    guardarEndereco(`${window.location.pathname}?${q}`);
  }, [valor, sentido]);

  const conta = valor === null ? null : sentido === "escudos" ? escudosParaEuros(valor) : eurosParaEscudos(valor);
  const animado = useAnimado(conta?.arredondado ?? 0);
  const trocar = (s: string) => {
    if (s === sentido) return;
    // O resultado passa a ser o ponto de partida
    if (conta) setValor(conta.arredondado);
    setSentido(s as Sentido);
  };
  const de = (v: number) => (sentido === "escudos" ? escudo(v) : `${numero(v, Number.isInteger(v) ? 0 : 2)}\u00a0€`);
  const para = (v: number) => (sentido === "escudos" ? `${numero(v, 2)}\u00a0€` : escudo(v));
  const ex = conta ? exato(conta.exato) : null;
  const volta = conta ? (sentido === "escudos" ? eurosParaEscudos(conta.arredondado) : escudosParaEuros(conta.arredondado)) : null;
  const voltaDiferente = valor !== null && volta !== null && Math.abs(volta.arredondado - valor) >= 0.005;
  const contos = valor !== null && sentido === "escudos" ? emContos(valor) : null;
  const escudosDoValor = valor === null ? null : sentido === "escudos" ? valor : conta?.arredondado ?? null;
  // A imagem para partilhar: a conversão em grande
  useImagemSimulador(() => (conta === null || valor === null ? null : {
    visual: {
      tipo: "manchete",
      rotulo: `${de(valor)}${contos ? ` (${contos})` : ""} ${sentido === "escudos" ? "são" : "equivalem a"}`,
      valor: sentido === "escudos" ? numero(conta.arredondado, 2) : escudo(conta.arredondado),
      sufixo: sentido === "escudos" ? "€" : undefined,
      frase: `À taxa fixa de **1 € = 200,482 escudos**, arredondado ao ${sentido === "escudos" ? "cêntimo" : "centavo"}.`,
    },
  }));
  const ligacaoInflacao = ultimoAnoIpc && escudosDoValor !== null
    ? `/simuladores/inflacao?valor=${Math.round(escudosDoValor)}&de=2001&para=${ultimoAnoIpc}&moeda=escudos`
    : null;

  return (
    <>
      <section className="sim-painel" aria-label="Conversor de escudos e euros">
        <div className="sim-campos">
          <Seletor
            legenda="Converter de"
            opcoes={[{ valor: "escudos", rotulo: "Escudos" }, { valor: "euros", rotulo: "Euros" }]}
            valor={sentido}
            onMudar={trocar}
          />
          <CampoValor
            rotulo={sentido === "escudos" ? "Montante em escudos" : "Montante em euros"}
            valor={valor}
            onMudar={setValor}
            unidade={sentido === "escudos" ? "$" : "€"}
            maximo={sentido === "escudos" ? 2e14 : 1e12}
            info={sentido === "escudos" ? "Pode usar a notação antiga, com o cifrão no lugar da vírgula: 1.000$50." : undefined}
          />
          <div className="sim-campo">
            <span className="sim-rotulo" id="sim-atalhos-rotulo">Atalhos</span>
            <div className="sim-atalhos" role="group" aria-labelledby="sim-atalhos-rotulo">
              {sentido === "escudos"
                ? ATALHOS_ESCUDOS.map((a) => (
                    <button key={a.valor} type="button" aria-pressed={valor === a.valor} title={escudo(a.valor)} onClick={() => setValor(a.valor)}>
                      {a.nome}
                    </button>
                  ))
                : ATALHOS_EUROS.map((v) => (
                    <button key={v} type="button" aria-pressed={valor === v} onClick={() => setValor(v)}>{`${numero(v, 0)}\u00a0€`}</button>
                  ))}
            </div>
          </div>
        </div>

        <div className="sim-resultado" aria-live="polite">
          <PartilharResultado />
          {conta === null || valor === null ? (
            <p className="sim-frase">Escreva um montante para ver a conversão.</p>
          ) : (
            <>
              <p className="sim-frase">
                <strong>{de(valor)}</strong>{contos ? ` (${contos})` : ""} {sentido === "escudos" ? "são" : "equivalem a"}
              </p>
              <p className="sim-grande">
                {sentido === "escudos" ? (
                  <>
                    <span className="numero">{numero(animado, 2)}</span>
                    <span className="unidade">€</span>
                  </>
                ) : (
                  <span className="numero">{escudo(animado)}</span>
                )}
              </p>
              <div className="sim-conta">
                <p className="sim-conta-linha">
                  <span>Taxa fixa</span>
                  <span>1 € = 200,482 escudos</span>
                </p>
                <p className="sim-conta-linha">
                  <span>{sentido === "escudos" ? `${numero(valor, Number.isInteger(valor) ? 0 : 2)} ÷ 200,482` : `${numero(valor, Number.isInteger(valor) ? 0 : 2)} × 200,482`}</span>
                  <span>{ex!.texto}{ex!.cortado ? "…" : ""}</span>
                </p>
                <p className="sim-conta-linha">
                  <span>Arredondado ao {sentido === "escudos" ? "cêntimo" : "centavo"}</span>
                  <span>{para(conta.arredondado)}</span>
                </p>
              </div>
              {voltaDiferente && volta && (
                <p className="sim-aviso">
                  Por causa dos arredondamentos, a conversão inversa pode não resultar exatamente no valor inicial:{" "}
                  {para(conta.arredondado)} {sentido === "escudos" ? "equivalem a" : "são"} {sentido === "escudos" ? escudo(volta.arredondado) : `${numero(volta.arredondado, 2)}\u00a0€`}.
                </p>
              )}
            </>
          )}
        </div>
      </section>

      <section className="sim-secao" aria-labelledby="sim-regras">
        <h2 id="sim-regras">Método de cálculo</h2>
        <div className="sim-notas-texto">
          <p>
            Desde 1 de janeiro de 1999, um euro vale exatamente 200,482 escudos. A taxa foi fixada de forma irrevogável pelo{" "}
            <a href="https://eur-lex.europa.eu/legal-content/PT/TXT/?uri=CELEX:31998R2866">Regulamento (CE) n.º 2866/98 do Conselho</a>,
            de 31 de dezembro de 1998, e não muda com o tempo.
          </p>
          <ul>
            <li>De escudos para euros, divide-se por 200,482; de euros para escudos, multiplica-se por 200,482.</li>
            <li>
              A taxa é aplicada com os seis algarismos, sem arredondamentos, e não se usa a taxa inversa (1 escudo
              = 0,00498798 €), que daria resultados diferentes. O resultado arredonda-se ao cêntimo (ou ao centavo) mais próximo;
              exatamente a meio, arredonda-se para cima. São as regras do{" "}
              <a href="https://eur-lex.europa.eu/legal-content/PT/TXT/?uri=CELEX:31997R1103">Regulamento (CE) n.º 1103/97 do Conselho</a>{" "}
              (artigos 4.º e 5.º).
            </li>
            <li>Um conto eram mil escudos: 1 000$00 são {numero(escudosParaEuros(1000).arredondado, 2)} €.</li>
          </ul>
          <h3>As notas e moedas de escudo</h3>
          <p>
            As notas e moedas de euro começaram a circular a 1 de janeiro de 2002. As moedas de escudo puderam ser trocadas no
            Banco de Portugal até 31 de dezembro de 2002 e as últimas notas, da série «Descobrimentos», até 28 de fevereiro de
            2022. Atualmente já não podem ser trocadas.
          </p>
          <h3>Valor atual, com a inflação</h3>
          <p>
            A conversão não tem em conta a inflação: os preços subiram desde 2001, por isso {escudo(1000)} permitiam comprar, nessa altura, mais do que {numero(1000 / ESCUDOS_POR_EURO, 2)} € permitem comprar hoje.{" "}
            {ligacaoInflacao ? (
              <>Para atualizar um montante de 2000 ou 2001, use o <Link href={ligacaoInflacao}>simulador do poder de compra</Link>, que aceita valores em escudos.</>
            ) : null}
          </p>
          <p className="sim-fonte">
            Fontes: Regulamentos (CE) n.º 2866/98 e n.º 1103/97 do Conselho;{" "}
            <a href="https://www.ecb.europa.eu/euro/exchange/html/index.pt.html">Banco Central Europeu</a> (prazos de troca das notas e moedas).
          </p>
        </div>
      </section>
    </>
  );
}
