/** O símbolo oficial de um partido ou coligação (registo do Tribunal Constitucional, em public/partidos), num espaço de largura fixa para alinhar as listas. */
import TAMANHOS from "@/lib/simbolosPartidos.json";

const T = TAMANHOS as unknown as Record<string, [number, number]>;
/** A sigla usada nas páginas -> os símbolos: uma coligação leva os dos seus partidos. */
const SIMBOLOS: Record<string, string[]> = {
  AD: ["psd", "cds"], PSD: ["psd"], "CDS-PP": ["cds"], CH: ["ch"], PS: ["ps"], IL: ["il"], L: ["livre"], PCP: ["pcp"], CDU: ["pcp", "pev"], BE: ["be"], PAN: ["pan"], JPP: ["jpp"],
  ADN: ["adn"], MPT: ["mpt"], "Nova Direita": ["nd"], "Nós, Cidadãos!": ["nc"], "PCTP/MRPP": ["pctp"], PLS: ["pls"], PPM: ["ppm"], PTP: ["ptp"], RIR: ["rir"], Volt: ["volt"], PEV: ["pev"], MAS: ["mas"], ND: ["nd"], NC: ["nc"], "(A)TUA": ["atua"],
};

export const temSimbolo = (sigla: string) => SIMBOLOS[sigla] !== undefined;

export function SimboloPartido({ sigla, largura = 30, altura = 18 }: { sigla: string; largura?: number; altura?: number }) {
  const l = SIMBOLOS[sigla]; if (!l) return <span className="simbolo-partido" data-vazio="" aria-hidden="true" style={{ width: largura, height: altura }}><i /></span>;
  // Dentro do espaço, cada símbolo ocupa a largura que a sua proporção pede; todos ficam com a mesma altura
  const rs = l.map((x) => T[x][0] / T[x][1]), h = Math.min(altura, (largura - 2 * (l.length - 1)) / rs.reduce((a, b) => a + b, 0));
  // eslint-disable-next-line @next/next/no-img-element
  return <span className="simbolo-partido" aria-hidden="true" style={{ width: largura, height: altura }}>{l.map((x, k) => <img key={x} src={`/partidos/${x}.png`} alt="" width={Math.round(h * rs[k] * 10) / 10} height={Math.round(h * 10) / 10} decoding="async" />)}</span>;
}
