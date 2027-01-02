"use client";

/** A pauta do ano: uma linha por disciplina, com a distribuição das notas, a média, a mudança face ao ano anterior e as negativas. */
import { useState } from "react";

import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { diferenca, n0, n1, NIVEL, type Nivel, type NivelExame, nota, sinal } from "@/lib/examesTipos";

import { TINTAS } from "./Lapis";

type Ordem = "nome" | "media" | "muda" | "provas";

export function Pauta({ d, nivel, prova, aoEscolher }: { d: Nivel; nivel: NivelExame; prova: string; aoEscolher: (c: string) => void }) {
  const [ordem, setOrdem] = useState<Ordem>("nome");
  const q = NIVEL[nivel], muda = (c: string) => (d.provas[c].antes ? diferenca(d.provas[c].media, d.provas[c].antes![1], nivel) : -99);
  const l = Object.keys(d.provas).sort((a, b) => (ordem === "media" ? d.provas[b].media - d.provas[a].media : ordem === "muda" ? muda(b) - muda(a) : ordem === "provas" ? d.provas[b].n - d.provas[a].n : 0) || d.nomes[a].localeCompare(d.nomes[b], "pt"));
  return (
    <section aria-labelledby="exn-pauta">
      <TituloSeccao id="exn-pauta" ler={<>Cada linha é {nivel === "s" ? "um exame" : "uma prova"}. As barras mostram quantos alunos tiveram cada nota, de 0 a {q.maximo}, com as negativas a vermelho, e o traço escuro marca a média. Uma média negativa aparece a vermelho. A mudança compara com {d.ano - 1}. {nivel === "s" ? "Nas línguas estrangeiras, a fonte só publica a distribuição da parte escrita, por isso não há barras nem negativas." : "Nas provas de português não materno, a fonte só publica a média."}</>}>{nivel === "s" ? "A pauta dos exames" : "A pauta das provas finais"} de {d.ano}</TituloSeccao>
      <div className="exn-comandos" data-sem-imagem><Seletor legenda="Ordenar" valor={ordem} onMudar={(v) => setOrdem(v as Ordem)} opcoes={[{ valor: "nome", rotulo: "Nome" }, { valor: "media", rotulo: "Média" }, { valor: "muda", rotulo: "Mudança" }, { valor: "provas", rotulo: "Provas" }]} /></div>
      <div className="exn-pauta">
        <div className="cab" aria-hidden="true"><span>{nivel === "s" ? "Exame" : "Prova final"}</span><span className="eixo"><i>0</i><i>{q.maximo / 2}</i><i>{q.maximo}</i></span><span>Média</span><span>Face a {d.ano - 1}</span><span>Negativas</span><span>Provas</span></div>
        <ul>
          {l.map((c) => {
            const p = d.provas[c], max = Math.max(...(p.hist ?? [1])), m = p.antes ? muda(c) : null, abre = !!d.serie[c];
            return (
              <li key={c} data-escolhida={c === prova || undefined}>
                <b>{abre ? <button type="button" onClick={() => aoEscolher(c)} aria-label={`Ver ${d.nomes[c]} nos outros gráficos`}>{d.nomes[c]}</button> : d.nomes[c]}</b>
                {p.hist ? (
                  <span className="barras" data-dica={`${d.nomes[c]}\n${n0(p.n)} provas\nMédia: ${nota(p.media, nivel)} ${q.unidade}`}>
                    {p.hist.map((v, i) => <i key={i} style={{ height: `${(v / max) * 100}%`, background: nivel === "s" && i === 9 ? `linear-gradient(90deg, ${TINTAS.negativa} 50%, ${TINTAS.positiva} 50%)` : i < (nivel === "s" ? 9 : 10) ? TINTAS.negativa : TINTAS.positiva }} />)}
                    <em style={{ left: `${((p.media / q.passo + (nivel === "s" ? 0 : 0.1)) / 21) * 100}%` }} />
                  </span>
                ) : <span className="sem">Sem distribuição publicada</span>}
                <strong className={p.media < q.positiva ? "neg" : undefined}>{nota(p.media, nivel)}</strong>
                <span className="muda" data-sentido={m === null || Math.abs(m) < 0.05 ? undefined : m > 0 ? "sobe" : "desce"}>{m === null ? "s/d" : sinal(m, nivel)}<small> face a {d.ano - 1}</small></span>
                <span className="negs">{p.neg == null ? "s/d" : `${n1((p.neg / p.n) * 100)} %`}<small> negativas</small></span>
                <span className="quantas">{n0(p.n)}<small> provas</small></span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
