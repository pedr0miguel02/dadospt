"use client";

/** Os concursos anunciados em cada ano, por tipo. */
import { useState } from "react";

import { AreasEmpilhadas, type Camada } from "@/components/graficos/AreasEmpilhadas";
import { TIPOS, type AnoAnuncios } from "@/lib/concursosTipos";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
export function PorAno({ anos }: { anos: AnoAnuncios[] }) {
  const [k, setK] = useState(anos.length - 1);
  const [so, setSo] = useState<string | null>(null);
  const camadas: Camada[] = [TIPOS[1], TIPOS[2], TIPOS[0], TIPOS[3], TIPOS[4]].map((t) => ({ chave: t.chave, nome: t.nome, cor: t.cor, valores: anos.map((a) => a.tipos[t.chave] ?? 0) }));
  const a = anos[k];
  return (
    <div className="cpa">
      <div className="cpa-texto">
        <p className="cc-frase" aria-live="polite">Em <b>{a.ano}</b> anunciaram-se <b>{n(a.n)}</b> concursos{a.prazo ? <>, com <b>{a.prazo.toLocaleString("pt-PT", { useGrouping: "always" })} dias</b> de prazo mediano para responder</> : null}.</p>
        <ul className="cc-legenda">{camadas.map((c) => <li key={c.chave} className={so && so !== c.chave ? "apagada" : undefined}><button type="button" aria-pressed={so === c.chave} onClick={() => setSo(so === c.chave ? null : c.chave)}><span className={`gc-ponto gc-${c.cor}`} /><span>{c.nome}</span><b>{n(c.valores[k] ?? 0)}</b></button></li>)}</ul>
      </div>
      <AreasEmpilhadas anos={anos.map((x) => String(x.ano))} camadas={camadas} atual={k} aoMudar={setK} escolhida={so} aoEscolher={setSo} formatar={n} rotulo="Concursos anunciados por ano" altura={320} passo={2} />
    </div>
  );
}
