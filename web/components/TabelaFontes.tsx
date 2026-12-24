"use client";

/**
 * Tabela do estado de atualização (página Fontes e metodologia), com ordenação por coluna.
 * Clicar no título de uma coluna ordena por ela; clicar outra vez inverte a ordem.
 * Ordem inicial: por tema, como o resto do site.
 */
import Link from "@/components/Ligacao";
import { useMemo, useState } from "react";

export interface LinhaFonte {
  /** Endereço da página do indicador (também serve de chave). */
  href: string;
  nome: string;
  tema: string;
  /** Posição do tema na ordem do site (ordem inicial da tabela). */
  ordemTema: number;
  fonte: string;
  url: string | null;
  periodicidade: string;
  ordemPeriodicidade: number;
  ultimoPeriodo: string;
  /** Chave de ordenação do último período: a data do fim do período (ISO) ou "". */
  chavePeriodo: string;
  publicado: string;
  chavePublicado: string;
  verificado: string;
  chaveVerificado: string;
  estado: string;
  rotuloEstado: string;
}

type Coluna = "nome" | "tema" | "fonte" | "periodicidade" | "periodo" | "publicado" | "verificado" | "estado";

const COLUNAS: { id: Coluna; rotulo: string; num?: boolean }[] = [
  { id: "nome", rotulo: "Indicador" },
  { id: "tema", rotulo: "Tema" },
  { id: "fonte", rotulo: "Fonte" },
  { id: "periodicidade", rotulo: "Periodicidade" },
  { id: "periodo", rotulo: "Último período", num: true },
  { id: "publicado", rotulo: "Atualizado na fonte", num: true },
  { id: "verificado", rotulo: "Verificado", num: true },
  { id: "estado", rotulo: "Estado" },
];

const colador = new Intl.Collator("pt", { sensitivity: "base", numeric: true });

function comparar(a: LinhaFonte, b: LinhaFonte, c: Coluna): number {
  switch (c) {
    case "nome": return colador.compare(a.nome, b.nome);
    case "tema": return a.ordemTema - b.ordemTema;
    case "fonte": return colador.compare(a.fonte, b.fonte);
    case "periodicidade": return a.ordemPeriodicidade - b.ordemPeriodicidade;
    case "periodo": return a.chavePeriodo.localeCompare(b.chavePeriodo);
    case "publicado": return a.chavePublicado.localeCompare(b.chavePublicado);
    case "verificado": return a.chaveVerificado.localeCompare(b.chaveVerificado);
    case "estado": return colador.compare(a.rotuloEstado, b.rotuloEstado);
  }
}

export function TabelaFontes({ linhas }: { linhas: LinhaFonte[] }) {
  // null: ordem inicial (por tema). As datas começam pela mais recente; o texto, de A a Z.
  const [ordem, setOrdem] = useState<{ coluna: Coluna; crescente: boolean } | null>(null);

  const ordenadas = useMemo(() => {
    if (!ordem) return linhas;
    const { coluna, crescente } = ordem;
    return [...linhas].sort((a, b) => {
      // Sem data vai sempre para o fim, em qualquer sentido.
      const semA = (coluna === "periodo" && !a.chavePeriodo) || (coluna === "publicado" && !a.chavePublicado) || (coluna === "verificado" && !a.chaveVerificado);
      const semB = (coluna === "periodo" && !b.chavePeriodo) || (coluna === "publicado" && !b.chavePublicado) || (coluna === "verificado" && !b.chaveVerificado);
      if (semA !== semB) return semA ? 1 : -1;
      const r = comparar(a, b, coluna) || colador.compare(a.nome, b.nome) * (crescente ? 1 : -1);
      return crescente ? r : -r;
    });
  }, [linhas, ordem]);

  const clicar = (c: Coluna, num?: boolean) =>
    setOrdem((o) => (o && o.coluna === c ? { coluna: c, crescente: !o.crescente } : { coluna: c, crescente: !num }));

  return (
    <table className="tabela-fontes">
      <caption className="sr-only">Estado de atualização de cada indicador. Os títulos das colunas ordenam a tabela.</caption>
      <thead>
        <tr>
          {COLUNAS.map(({ id, rotulo, num }) => {
            const ativa = ordem?.coluna === id;
            return (
              <th key={id} scope="col" aria-sort={ativa ? (ordem.crescente ? "ascending" : "descending") : "none"} className={num ? "num" : undefined}>
                <button type="button" className={`ordenar${ativa ? " ativa" : ""}`} onClick={() => clicar(id, num)}>
                  {rotulo}
                  <svg width="9" height="12" viewBox="0 0 9 12" aria-hidden="true">
                    <path d="M4.5 1.5 8 5H1z" className={ativa && ordem.crescente ? "ligada" : undefined} />
                    <path d="M4.5 10.5 1 7h7z" className={ativa && !ordem.crescente ? "ligada" : undefined} />
                  </svg>
                </button>
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>
        {ordenadas.map((l) => (
          <tr key={l.href}>
            <th scope="row"><Link href={l.href}>{l.nome}</Link></th>
            <td>{l.tema}</td>
            <td>{l.url ? <a href={l.url}>{l.fonte}</a> : l.fonte}</td>
            <td>{l.periodicidade}</td>
            <td className="num">{l.ultimoPeriodo}</td>
            <td className="num">{l.publicado}</td>
            <td className="num">{l.verificado}</td>
            <td><span className={`estado-etiqueta estado-${l.estado}`}>{l.rotuloEstado}</span></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
