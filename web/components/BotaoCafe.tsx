import { CAFE_URL } from "@/lib/site";

/**
 * "Oferecer um café": a página do Lusómetro no Buy Me a Coffee, num separador novo. No cabeçalho
 * (só a chávena quando falta espaço) e no rodapé. Ao passar o rato, o vapor sobe.
 */
export function BotaoCafe({ classe = "" }: { classe?: string }) {
  return (
    <a
      href={CAFE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={`botao-cafe ${classe}`.trim()}
      title="Oferecer um café ao Lusómetro (Buy Me a Coffee, abre noutro separador)"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="cafe-icone">
        <g className="cafe-vapor" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <path d="M8.5 3.2c-.9 1 .9 1.8 0 2.8" />
          <path d="M12 2.4c-.9 1 .9 1.9 0 3" />
          <path d="M15.5 3.2c-.9 1 .9 1.8 0 2.8" />
        </g>
        <path d="M4.5 8.5h12v5.2a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M16.5 10h1.3a2.4 2.4 0 0 1 0 4.8h-1.6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        <path d="M3.5 21h15" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
      <span className="botao-cafe-texto">Oferecer um café</span>
      <span className="sr-only"> ao Lusómetro (abre noutro separador)</span>
    </a>
  );
}
