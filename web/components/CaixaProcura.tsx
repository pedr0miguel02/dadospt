"use client";

/**
 * Caixa de procura da página inicial: parece um campo de texto e abre a mesma procura do cabeçalho
 * (components/Procurar.tsx), para quem chega pela primeira vez saber logo que pode escrever o que
 * procura (um indicador, um concelho, um simulador).
 */
export function CaixaProcura() {
  const abrir = () => window.dispatchEvent(new CustomEvent("lusometro:procurar"));
  return (
    <button type="button" className="caixa-procura" onClick={abrir} aria-haspopup="dialog">
      <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <span className="caixa-procura-texto">Procurar um indicador ou um concelho</span>
      <kbd aria-hidden="true">/</kbd>
    </button>
  );
}
