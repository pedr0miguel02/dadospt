"use client";

/**
 * Página mostrada se um componente falhar no navegador (por exemplo, um gráfico com dados
 * inesperados). Não mostra pormenores técnicos: só o que aconteceu e como continuar.
 */
import Link from "@/components/Ligacao";

export default function Erro({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="pagina">
      <div className="pagina-texto">
        <header className="tema-cabeca">
          <h1>Não foi possível mostrar esta página</h1>
          <p className="tema-resumo">
            Ocorreu um erro ao preparar o conteúdo no navegador. Os dados não foram afetados. Tente carregar a página de novo
            ou volte à <Link href="/">página inicial</Link>.
          </p>
          <p>
            <button type="button" className="botao-principal" onClick={() => reset()}>
              Tentar de novo
            </button>
          </p>
        </header>
      </div>
    </div>
  );
}
