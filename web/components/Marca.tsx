/**
 * Símbolo do site: a Agulha. O «ó» de Lusómetro visto como um instrumento de medida: o aro é o mostrador e o
 * acento, inclinado, é a agulha que aponta o valor.
 *
 * Desenhado numa grelha de 100 por 100. O aro é um círculo de traço grosso; a agulha, um traço de pontas redondas
 * da mesma grossura, a 38 graus. As cores e o movimento vêm do CSS (.marca). Com `anima`, o aro fecha-se e a agulha
 * roda até ao lugar, como a de um mostrador (o arranque, depois de a página carregar, é do MarcaViva). O mesmo
 * desenho serve o ícone do separador (app/icon.svg), as imagens de partilha e os cartões das redes sociais.
 */
export const ARO = { x: 46, y: 62, r: 31.5, traco: 13 };
/** A agulha, já inclinada: um segmento de pontas redondas com a grossura do aro. */
export const AGULHA = "M75.86 23.78L80.79 17.48";

export function Marca({ tamanho = 40, classe = "", anima = false }: { tamanho?: number; classe?: string; anima?: boolean }) {
  return (
    <svg
      className={`marca${anima ? " marca-anima" : ""} ${classe}`}
      width={tamanho}
      height={tamanho}
      viewBox="0 0 100 100"
      aria-hidden="true"
    >
      <circle className="marca-aro" pathLength={1} cx={ARO.x} cy={ARO.y} r={ARO.r} />
      <path className="marca-agulha" d={AGULHA} />
    </svg>
  );
}
