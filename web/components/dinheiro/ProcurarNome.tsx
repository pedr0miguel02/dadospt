"use client";

/** Procurar uma entidade numa lista oficial grande. A lista só se pede quando se chega a esta parte da página. */
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";

import { CampoProcura } from "@/components/filtros/Filtros";
import { limparTexto, procurador } from "@/components/filtros/useFiltros";
import type { ListaDinheiro } from "@/lib/dinheiroTipos";
import { euros } from "@/lib/euros";

import "@/components/filtros/filtros.css";

export function ProcurarNome({ ficheiro, exemplo, unidade, nomes, principal, sugestoes }: {
  ficheiro: string; exemplo: string;
  /** «apoio» e «apoios», ou «imposto» e «impostos». */
  unidade: [string, string];
  /** Os nomes por extenso das siglas da lista (impostos). */
  nomes?: Record<string, string>;
  /** Antes do nome de quem mais deu ou do imposto maior. */
  principal: string;
  /** Palavras para experimentar; com elas, a lista só aparece depois de se escrever. */
  sugestoes?: string[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [lista, setLista] = useState<ListaDinheiro | null | "erro">(null);
  const [texto, setTexto] = useState("");
  const [quantas, setQuantas] = useState(12);
  const adiado = useDeferredValue(texto);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const o = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return;
      o.disconnect();
      fetch(`/dados/temas/${ficheiro}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then(setLista, () => setLista("erro"));
    }, { rootMargin: "500px" });
    o.observe(el);
    return () => o.disconnect();
  }, [ficheiro]);
  const indice = useMemo(() => (lista && lista !== "erro" ? lista.linhas.map((l) => limparTexto(l[0])) : []), [lista]);
  const achadas = useMemo(() => {
    if (!lista || lista === "erro") return [];
    if (!adiado.trim()) return lista.linhas;
    const p = procurador(adiado);
    return lista.linhas.filter((_, i) => p(indice[i]));
  }, [lista, adiado, indice]);
  const ok = lista && lista !== "erro" ? lista : null;
  const mostrar = !sugestoes || !!adiado.trim();
  const max = Math.max(...achadas.slice(0, quantas).map((l) => l[1]), 1);
  return (
    <div className="din-procura" ref={ref}>
      <div className="fl"><CampoProcura rotulo="Procurar" valor={texto} exemplo={exemplo} aoMudar={(t) => { setTexto(t); setQuantas(12); }} /></div>
      <p className="din-conta" aria-live="polite">
        {lista === "erro" ? "Não foi possível abrir a lista. Atualize a página." : !ok ? "A carregar a lista…"
          : adiado.trim() ? <><b>{achadas.length.toLocaleString("pt-PT", { useGrouping: "always" })}</b> com este nome, {euros(achadas.reduce((s, l) => s + l[1], 0))} no total</>
            : <><b>{ok.linhas.length.toLocaleString("pt-PT", { useGrouping: "always" })}</b> entidades com {euros(ok.minimo)} ou mais em {ok.ano}</>}
      </p>
      {!mostrar && <ul className="din-sugestoes" aria-label="Experimentar">{sugestoes!.map((q) => <li key={q}><button type="button" onClick={() => setTexto(q)}>{q}</button></li>)}</ul>}
      {ok && mostrar && (
        <ol className="din-lista">
          {achadas.slice(0, quantas).map((l, i) => {
            const de = ok.de[l[3]] ?? "";
            return (
              <li key={`${l[0]}-${i}`} data-dica={`${l[0]}: ${Math.round(l[1]).toLocaleString("pt-PT", { useGrouping: "always" })} €`}>
                <span className="din-nome">{l[0]}</span>
                <b>{euros(l[1])}</b>
                <i aria-hidden="true"><i style={{ width: `${(l[1] / max) * 100}%` }} /></i>
                <small>{l[2].toLocaleString("pt-PT", { useGrouping: "always" })} {l[2] === 1 ? unidade[0] : unidade[1]}{de && `. ${principal}: ${nomes?.[de] ?? de}`}</small>
              </li>
            );
          })}
        </ol>
      )}
      {mostrar && achadas.length > quantas && <button type="button" className="din-mais" onClick={() => setQuantas((q) => q + 24)}>Mostrar mais</button>}
      {ok && achadas.length === 0 && <p className="din-conta">Nenhuma entidade com este nome na lista de {ok.ano}.</p>}
    </div>
  );
}
