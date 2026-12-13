/**
 * O símbolo do partido de um grupo parlamentar (registo do Tribunal Constitucional, em public/partidos) e o
 * chip do grupo com o símbolo. Sem estado, por isso serve no servidor e no navegador. Um grupo sem símbolo no
 * registo fica com a bola da sua cor.
 */
import TAMANHOS from "@/lib/simbolosPartidos.json";

const SIMBOLOS = TAMANHOS as unknown as Record<string, [number, number]>;
/** A sigla do grupo parlamentar -> o símbolo do partido. */
export const SIMBOLO_GP: Record<string, string> = { PS: "ps", PSD: "psd", CH: "ch", IL: "il", L: "livre", PCP: "pcp", BE: "be", "CDS-PP": "cds", PAN: "pan", JPP: "jpp", PEV: "pev" };

export function SimboloGrupo({ sigla, altura = 16 }: { sigla: string; altura?: number }) {
  const s = SIMBOLO_GP[sigla];
  const t = s ? SIMBOLOS[s] : undefined;
  if (!t) return <i aria-hidden="true" />;
  const w = Math.min(Math.round((t[0] / t[1]) * altura), altura * 2.2);
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="gp-simbolo" src={`/partidos/${s}.webp`} alt="" width={w} height={altura} loading="lazy" decoding="async" />;
}

/** O chip de um grupo: o símbolo e a sigla (ou outro texto, como "6 do PS"). */
export function GrupoChip({ sigla, nome, texto, conhecido = true }: { sigla: string; nome?: string; texto?: string; conhecido?: boolean }) {
  return (
    <span className="gp" data-gp={conhecido ? sigla : undefined} title={nome ?? sigla}>
      <SimboloGrupo sigla={sigla} />
      {texto ?? sigla}
    </span>
  );
}
