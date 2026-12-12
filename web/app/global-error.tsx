"use client";

/**
 * Página mostrada se falhar a própria moldura do site (o "layout" de todas as páginas). Substitui
 * a página de erro genérica do Next.js, que é em inglês. Como a moldura falhou, não há cabeçalho
 * nem rodapé: só a folha de estilos do site e uma margem simples.
 */
import "./globals.css";

export default function ErroGeral({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="pt-PT">
      <body>
        <main style={{ maxWidth: "40rem", margin: "15vh auto", padding: "0 20px", lineHeight: 1.5 }}>
          <h1>Não foi possível mostrar esta página</h1>
          <p>
            Ocorreu um erro ao preparar o site. Os dados não foram afetados. Tente carregar a página de novo ou volte à{" "}
            <a href="/">página inicial</a>.
          </p>
          <p>
            <button type="button" className="botao-principal" onClick={() => reset()}>
              Tentar de novo
            </button>
          </p>
        </main>
      </body>
    </html>
  );
}
