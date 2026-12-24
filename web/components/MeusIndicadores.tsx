"use client";

/**
 * "Os meus indicadores" na página inicial: só aparece se o leitor tiver guardado algum. Os valores
 * dos indicadores com página própria vêm de /dados/indicadores.json (gerado na compilação); os dos
 * outros, da cópia guardada de cada um (ver lib/chaves.ts). Só se pedem neste caso.
 */
import Link from "@/components/Ligacao";
import { useEffect, useState } from "react";

import { lerChave, serieDaChave, urlDaChave } from "@/lib/chaves";
import { retirarFavorito, useFavoritos } from "@/lib/favoritos";
import { dadosLadrilho, type Ladrilho } from "@/lib/ladrilho";
import { variacaoSerie } from "@/lib/variacao";
import { TituloSeccao } from "@/components/TituloSeccao";

async function ladrilhoDaChave(chave: string): Promise<Ladrilho | null> {
  const r = await serieDaChave(chave);
  if (!r) return null;
  const s = r.serie;
  const ultimo = [...s.pontos].reverse().find((p) => p[1] !== null);
  if (!ultimo) return null;
  return dadosLadrilho({ slug: chave, nome: r.nome, tema: "", unidade: s.unidade, casas: s.casas, freq: s.freq, ultimo, variacao: variacaoSerie(s), serie: s });
}

export function MeusIndicadores() {
  const favoritos = useFavoritos();
  const [dados, setDados] = useState<Map<string, Ladrilho | null>>(new Map());

  useEffect(() => {
    const faltam = favoritos.filter((k) => !dados.has(k));
    if (!faltam.length) return;
    let ativo = true;
    const doSite = faltam.filter((k) => lerChave(k).tipo === "site");
    const outros = faltam.filter((k) => lerChave(k).tipo !== "site");
    Promise.all([
      doSite.length
        ? fetch("/dados/indicadores.json").then((r) => (r.ok ? (r.json() as Promise<Ladrilho[]>) : [])).catch(() => [] as Ladrilho[])
        : Promise.resolve([] as Ladrilho[]),
      Promise.all(outros.map((k) => ladrilhoDaChave(k).catch(() => null))),
    ]).then(([site, deOutros]) => {
      if (!ativo) return;
      const porSlug = new Map(site.map((d) => [d.slug, d]));
      setDados((m) => {
        const n = new Map(m);
        for (const k of doSite) n.set(k, porSlug.get(k) ?? null);
        outros.forEach((k, i) => n.set(k, deOutros[i]));
        return n;
      });
    });
    return () => { ativo = false; };
  }, [favoritos, dados]);

  if (favoritos.length === 0) return null;
  const carregando = favoritos.some((k) => !dados.has(k));
  const lista = favoritos.map((k) => dados.get(k)).filter((d): d is Ladrilho => !!d);

  return (
    <section className="meus" aria-labelledby="meus">
      <TituloSeccao id="meus">Os meus indicadores</TituloSeccao>
      {carregando && !lista.length ? (
        <p className="meus-nota">A carregar…</p>
      ) : (
        <ul className="painel-ladrilhos meus-ladrilhos">
          {lista.map((l) => (
            <li key={l.slug}>
              <Link href={urlDaChave(l.slug)} className="ladrilho" data-estado={l.estado} title={l.titulo}>
                <span className="ladrilho-nome">{l.nome}</span>
                <span className="ladrilho-valor">
                  <span>{l.numero}</span>
                  {l.sufixo && <small>{l.sufixo}</small>}
                </span>
                {l.quebra === "so-quebra" ? (
                  <span className="ladrilho-var">quebra de série</span>
                ) : l.variacao ? (
                  <span className="ladrilho-var">
                    <span aria-hidden="true">{l.seta}</span> {l.variacao}
                    <span className="sr-only">{l.estado === "neutro" ? "" : `, ${l.estado === "estavel" ? "estável" : l.estado}`}</span>
                    {l.quebra === "com-quebra" && <span className="ladrilho-quebra">mudança de método</span>}
                  </span>
                ) : null}
              </Link>
              <button type="button" className="meus-retirar" onClick={() => retirarFavorito(l.slug)} aria-label={`Retirar ${l.nome} dos meus indicadores`}>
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
