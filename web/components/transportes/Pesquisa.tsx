"use client";

/** Procurar uma estrada, uma linha, uma estação ou um aeroporto no mapa. */
import { useDeferredValue, useId, useMemo, useRef, useState } from "react";

import type { Estrada } from "@/lib/transportesTipos";

import type { Escolha } from "./MapaRedes";
import { Placa } from "./Placa";

export interface Achado { nome: string; detalhe: string; chaves: string[]; peso: number; escolha: Escolha; placa?: Estrada }
const limpo = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), junto = (s: string) => limpo(s).replace(/ /g, "");

export function Pesquisa({ achados, aoEscolher }: { achados: Achado[]; aoEscolher: (e: Escolha) => void }) {
  const id = useId(), [texto, setTexto] = useState(""), [aberto, setAberto] = useState(false), [k, setK] = useState(0), entrada = useRef<HTMLInputElement>(null), q = useDeferredValue(texto);
  const indice = useMemo(() => achados.map((a) => ({ a, cs: a.chaves.filter(Boolean).map((c) => [limpo(c), junto(c)]) })), [achados]);
  const lista = useMemo(() => {
    const t = limpo(q), j = junto(q);
    if (!j) return [];
    return indice.flatMap(({ a, cs }) => { let n = 0; for (const [c, cj] of cs) n = Math.max(n, cj === j ? 1000 : c.startsWith(t) || (/\d/.test(j) && cj.startsWith(j)) ? 500 : ` ${c}`.includes(` ${t}`) ? 250 : t.length > 3 && c.includes(t) ? 100 : 0); return n ? [{ a, n: n + a.peso }] : []; }).sort((x, y) => y.n - x.n || x.a.nome.length - y.a.nome.length).slice(0, 8).map((x) => x.a);
  }, [q, indice]);
  const escolher = (a: Achado) => { setTexto(""); setAberto(false); entrada.current?.blur(); aoEscolher(a.escolha); };
  return (
    <div className="tr-pesquisa">
      <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><circle cx="7.500" cy="7.500" r="5" /><path d="m11.500 11.500 4 4" /></svg>
      <input ref={entrada} type="search" value={texto} placeholder="Estrada, estação ou aeroporto" aria-label="Procurar no mapa uma estrada, uma linha, uma estação ou um aeroporto" role="combobox" aria-expanded={aberto && lista.length > 0} aria-controls={id} aria-autocomplete="list" aria-activedescendant={aberto && lista[k] ? `${id}-${k}` : undefined} autoComplete="off" enterKeyHint="search"
        onChange={(e) => { setTexto(e.target.value); setAberto(true); setK(0); }} onFocus={() => setAberto(true)} onBlur={() => setTimeout(() => setAberto(false), 160)}
        onKeyDown={(e) => { if (e.key === "ArrowDown") setK((x) => Math.min(lista.length - 1, x + 1)); else if (e.key === "ArrowUp") setK((x) => Math.max(0, x - 1)); else if (e.key === "Enter" && lista[k]) escolher(lista[k]); else if (e.key === "Escape") { setTexto(""); setAberto(false); } else return; e.preventDefault(); }} />
      {aberto && q.trim() && (
        <ul id={id} role="listbox" className="tr-sugestoes">
          {lista.map((a, i) => <li key={`${a.nome}${a.detalhe}${i}`} id={`${id}-${i}`} role="option" aria-selected={i === k} onPointerDown={(e) => e.preventDefault()} onClick={() => escolher(a)} onPointerMove={() => setK(i)}>{a.placa && /^(A|IP|IC|EN|ER)\d/.test(a.placa.n) ? <><Placa c={a.placa.c} n={a.placa.n} /><small>{a.placa.nome ?? a.detalhe}</small></> : <><b>{a.nome}</b><small>{a.detalhe}</small></>}</li>)}
          {!lista.length && <li className="tr-nada" role="option" aria-selected="false" aria-disabled="true">Nada com esse nome no mapa.</li>}
        </ul>
      )}
    </div>
  );
}
