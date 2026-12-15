/**
 * A fonte da página que está aberta (a mesma da imagem de partilha da página), para as imagens das secções que
 * não dizem a fonte por perto. Quem a define é o botão «Partilhar» da página (components/PartilharPagina.tsx).
 */
let obter: (() => string) | null = null;

export function definirFontePagina(f: (() => string) | null) {
  obter = f;
}

export function fontePagina(): string | null {
  try {
    return obter?.() ?? null;
  } catch {
    return null;
  }
}
