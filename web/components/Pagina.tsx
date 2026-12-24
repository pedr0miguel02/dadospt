import { ViewTransition } from "react";

/**
 * Envolve o conteúdo de cada página: ao navegar, a página antiga sai depressa
 * e a nova entra a subir (o cabeçalho fica parado). Os números com o mesmo
 * nome voam de uma página para a outra (ver Destaque e Resumos).
 */
export function Pagina({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="pagina-entra" exit="pagina-sai" default="none">
      <div className="pagina">{children}</div>
    </ViewTransition>
  );
}
