"use client";

/**
 * As ações de cada indicador, iguais em todas as páginas: guardar nos meus indicadores, comparar
 * com outro indicador, descarregar os valores e abrir a fonte.
 */
import Link from "@/components/Ligacao";

import { csvDaSerie, descarregar as descarregarCsv } from "@/lib/csv";
import { alternarFavorito, useFavoritos } from "@/lib/favoritos";
import type { SerieCliente } from "@/lib/tipos";

interface Props {
  /** Chave do indicador (ver lib/chaves.ts). */
  chave: string;
  /** Página do indicador na fonte (nunca o endereço de dados). */
  urlFonte: string | null;
  entidade: string;
  /** Descarrega os valores em CSV (null enquanto não há valores). */
  descarregar: (() => void) | null;
  /** Feed RSS só deste indicador, quando existe (páginas próprias). */
  rss?: string | null;
}

export function AcoesIndicador({ chave, urlFonte, entidade, descarregar, rss = null }: Props) {
  const guardado = useFavoritos().includes(chave);
  return (
    <div className="acoes-indicador" role="group" aria-label="Ações">
      <button
        type="button"
        className="acao"
        data-ativo={guardado || undefined}
        aria-pressed={guardado}
        title={guardado ? "Retirar dos meus indicadores (página inicial)" : "Guardar nos meus indicadores (aparecem na página inicial)"}
        onClick={() => alternarFavorito(chave)}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" fill={guardado ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
        </svg>
        {guardado ? "Nos favoritos" : "Favoritos"}
      </button>
      <Link href={`/comparar?a=${encodeURIComponent(chave)}`} className="acao">
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 17l5-6 4 3 6-8" /><path d="M3 20h18" />
        </svg>
        Comparar
      </Link>
      <button type="button" className="acao" onClick={() => descarregar?.()} disabled={!descarregar}>
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 4v11" /><path d="M7 10.5l5 5 5-5" /><path d="M5 20h14" />
        </svg>
        Descarregar CSV
      </button>
      {rss && (
        <a href={rss} className="acao" type="application/rss+xml" title="Seguir os novos valores deste indicador num leitor de RSS">
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 5a14 14 0 0 1 14 14" /><path d="M5 11a8 8 0 0 1 8 8" /><circle cx="6" cy="18" r="1.3" fill="currentColor" stroke="none" />
          </svg>
          Seguir (RSS)
        </a>
      )}
      {urlFonte && (
        <a href={urlFonte} className="acao" rel="noopener" title={`Abre o indicador na página da fonte (${entidade})`}>
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 4h6v6" /><path d="M20 4l-9 9" /><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
          </svg>
          Ver na fonte
        </a>
      )}
    </div>
  );
}

/** As mesmas ações, para uma página com a série já pronta (descarrega essa série). */
export function AcoesSerie({ chave, serie, nome, urlFonte, entidade, rss = null }: { chave: string; serie: SerieCliente; nome: string; urlFonte: string | null; entidade: string; rss?: string | null }) {
  return (
    <AcoesIndicador
      chave={chave}
      rss={rss}
      urlFonte={urlFonte}
      entidade={entidade}
      descarregar={() => descarregarCsv(`lusometro-${chave}.csv`, csvDaSerie(serie, nome))}
    />
  );
}
