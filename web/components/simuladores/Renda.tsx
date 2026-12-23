"use client";

/**
 * Quanto sobe a minha renda: a renda atualizada com o coeficiente legal do ano e, se o senhorio não
 * atualizou nos anos anteriores, com os coeficientes desses anos que ainda se podem aplicar (até três
 * anos depois da data em que se podiam ter aplicado).
 */
import { useState } from "react";

import { numero } from "@/lib/formato";
import { useAnimado } from "@/lib/useAnimado";

import { CampoValor } from "./CampoValor";
import { Seletor } from "../Seletor";
import { PartilharResultado, useImagemSimulador } from "./PartilharResultado";
import type { Visual } from "@/lib/cartaoPartilha";

export interface Coef { ano: number; coeficiente: number; diploma: string }

const euros = (v: number) => `${numero(v, 2)} €`;
const coef = (v: number) => numero(v, 4);

export function SimuladorRenda({ coeficientes }: { coeficientes: Coef[] }) {
  const ultimo = coeficientes[coeficientes.length - 1];
  const Y = ultimo.ano;
  const [renda, setRenda] = useState<number | null>(750);
  const [desde, setDesde] = useState(String(Y - 1));
  const U = Number(desde);
  // Os coeficientes por aplicar: dos anos depois da última atualização, no máximo três anos para trás
  const aplicar = coeficientes.filter((c) => c.ano > U && c.ano >= Y - 3 && c.ano <= Y);
  const passos: { ano: number; c: number; antes: number; depois: number }[] = [];
  let r = renda ?? 0;
  for (const c of aplicar) {
    const f = Math.max(1, c.coeficiente);
    passos.push({ ano: c.ano, c: c.coeficiente, antes: r, depois: r * f });
    r *= f;
  }
  const nova = r;
  const aumento = nova - (renda ?? 0);
  const animada = useAnimado(nova);
  const opcoes = [Y - 1, Y - 2, Y - 3].map((a) => ({ valor: String(a), rotulo: String(a) }))
    .concat([{ valor: String(Y - 4), rotulo: `${Y - 4} ou antes` }]);
  const maxR = Math.max(nova, 1);

  // A imagem para partilhar: a nova renda em grande e os degraus de cada coeficiente
  useImagemSimulador(() => {
    if (renda === null) return null;
    const partes: Visual[] = [{
      tipo: "manchete",
      rotulo: `Nova renda mensal, no máximo, em ${Y}`,
      valor: numero(nova, 2),
      sufixo: "€",
      frase: aumento > 0 ? `Mais **${euros(aumento)}** por mês, ${euros(aumento * 12)} por ano (${numero((nova / (renda || 1) - 1) * 100, 2)} %).` : "Sem aumento.",
      lado: [
        { rotulo: "Renda atual", valor: euros(renda) },
        { rotulo: `Coeficiente de ${Y}`, valor: coef(ultimo.coeficiente) },
      ],
    }];
    if (passos.length) {
      partes.push({
        tipo: "barras",
        coluna: "A renda com cada coeficiente",
        itens: [
          { nome: "Renda atual", valor: renda, texto: euros(renda), cor: "#8fa6ea" },
          ...passos.map((q, i) => ({ nome: `Em ${q.ano}`, detalhe: `× ${coef(q.c)}`, valor: q.depois, texto: euros(q.depois), cor: "#1764f2", realce: i === passos.length - 1 })),
        ],
      });
    }
    return { visual: { tipo: "compor", partes } };
  });

  return (
    <div className="sim-painel">
      <div className="sim-painel-cabeca">
        <h2>A renda em {Y}</h2>
        <p>Com o coeficiente de {Y}, {coef(ultimo.coeficiente)}, fixado pelo {ultimo.diploma}.</p>
      </div>
      <div className="sim-campos">
        <CampoValor rotulo="Renda mensal atual" valor={renda} onMudar={setRenda} unidade="€" casas={2} maximo={100_000} />
        <Seletor
          legenda="Ano da última atualização (ou do início do contrato)"
          opcoes={opcoes}
          valor={desde}
          onMudar={setDesde}
        />
        <p className="sim-ajuda">
          A renda só pode subir um ano depois do início do contrato ou da última atualização. Os coeficientes de anos em que o
          senhorio não atualizou ainda se podem aplicar, até três anos depois.
        </p>
      </div>
      <div className="sim-resultado" aria-live="polite">
        <PartilharResultado />
        <p className="sim-rotulo">Nova renda mensal, no máximo</p>
        <p className="sim-grande"><span className="numero">{numero(animada, 2)}</span><span className="unidade">€</span></p>
        <p className="sim-grande-nota">
          {aumento > 0
            ? <>Mais {euros(aumento)} por mês, {euros(aumento * 12)} por ano ({numero((nova / (renda || 1) - 1) * 100, 2)}{" "}%).</>
            : <>Sem aumento.</>}
        </p>
        <ol className="rd-degraus">
          {passos.map((p) => (
            <li key={p.ano} style={{ "--a": p.antes / maxR, "--d": p.depois / maxR } as React.CSSProperties}>
              <span className="rd-ano">{p.ano}</span>
              <span className="rd-barra" aria-hidden="true"><i /><b /></span>
              <span className="rd-conta">{euros(p.antes)} × {coef(p.c)} = <strong>{euros(p.depois)}</strong></span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
