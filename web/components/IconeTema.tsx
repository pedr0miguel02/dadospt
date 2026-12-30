import ICONES from "@/lib/icones.json";

const NOMES = new Set(ICONES.nomes);

/**
 * Um ícone do site. Os desenhos (components/iconesDesenhos.tsx) estão todos num só ficheiro, guardado no browser: repetidos dentro de
 * cada página, eram mais de metade do seu tamanho (o menu tem mais de cem, duas vezes).
 */
export function IconeTema({ tema, tamanho = 24, classe = "" }: { tema: string; tamanho?: number; classe?: string }) {
  if (!NOMES.has(tema)) return null;
  return <svg className={`icone ${classe}`} width={tamanho} height={tamanho} aria-hidden="true"><use href={`${ICONES.ficheiro}#${tema}`} /></svg>;
}
