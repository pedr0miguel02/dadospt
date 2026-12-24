"use client";

/**
 * "Os meus concelhos": os concelhos guardados nos favoritos (só neste navegador), com o brasão e o
 * distrito. Só aparece se houver algum; a lista dos nomes (/dados/concelhos.json) só se pede nesse caso.
 */
import { useEffect, useState } from "react";

import { retirarConcelho, useConcelhosFavoritos } from "@/lib/favoritos";
import { TituloSeccao } from "@/components/TituloSeccao";

interface Concelho { valor: string; rotulo: string; grupo: string; codigo: string; brasao: boolean }

let pedido: Promise<Concelho[]> | null = null;
const lista = (): Promise<Concelho[]> => (pedido ??= fetch("/dados/concelhos.json").then((r) => (r.ok ? (r.json() as Promise<Concelho[]>) : [])).catch(() => { pedido = null; return [] as Concelho[]; }));

export function MeusConcelhos({ titulo = "Os meus concelhos" }: { titulo?: string }) {
  const favoritos = useConcelhosFavoritos();
  const [todos, setTodos] = useState<Map<string, Concelho> | null>(null);
  useEffect(() => {
    if (!favoritos.length || todos) return;
    let ativo = true;
    lista().then((xs) => { if (ativo) setTodos(new Map(xs.map((x) => [x.valor, x]))); });
    return () => { ativo = false; };
  }, [favoritos.length, todos]);
  if (!favoritos.length) return null;
  const meus = favoritos.map((s) => todos?.get(s)).filter((c): c is Concelho => !!c);
  return (
    <section className="meus meus-concelhos" aria-labelledby="meus-concelhos">
      <TituloSeccao id="meus-concelhos">{titulo}</TituloSeccao>
      {!todos ? (
        <p className="meus-nota">A carregar…</p>
      ) : (
        <ul className="meus-concelhos-lista">
          {meus.map((c) => (
            <li key={c.valor}>
              {/* As páginas dos concelhos abrem-se por inteiro (lib/ligacoes.ts) */}
              <a href={`/concelhos/${c.valor}`} className="meu-concelho">
                {c.brasao ? <img src={`/brasoes/${c.codigo}.webp`} alt="" width={34} height={40} loading="lazy" /> : <span className="meu-concelho-sem" aria-hidden="true" />}
                <span><strong>{c.rotulo}</strong>{c.grupo !== c.rotulo && <small>{c.grupo}</small>}</span>
              </a>
              <button type="button" className="meus-retirar" onClick={() => retirarConcelho(c.valor)} aria-label={`Retirar ${c.rotulo} dos meus concelhos`}>
                <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="meus-nota">Guardados só neste navegador.</p>
    </section>
  );
}
