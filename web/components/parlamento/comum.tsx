"use client";

/**
 * Peças comuns da página do Parlamento: os ícones do sentido de voto, a "fotografia" de cada
 * deputado (as iniciais, na cor do grupo: a Assembleia não publica as fotografias como dados
 * abertos), o chip de um grupo, a disposição dos lugares no hemiciclo e o sentido de voto de cada
 * grupo e de cada deputado numa votação, tal como a Assembleia o regista.
 */
import TAMANHOS from "@/lib/simbolosPartidos.json";
import { semJuntor } from "@/lib/texto";

const SIMBOLOS = TAMANHOS as unknown as Record<string, [number, number]>;
/** A sigla do grupo parlamentar -> o símbolo do partido (registo do Tribunal Constitucional). */
const SIMBOLO_GP: Record<string, string> = { PS: "ps", PSD: "psd", CH: "ch", IL: "il", L: "livre", PCP: "pcp", BE: "be", "CDS-PP": "cds", PAN: "pan", JPP: "jpp", PEV: "pev" };

export type Sentido = "favor" | "contra" | "abstencao";
export const SENTIDOS: { chave: Sentido; rotulo: string; plural: string }[] = [
  { chave: "favor", rotulo: "A favor", plural: "a favor" },
  { chave: "contra", rotulo: "Contra", plural: "contra" },
  { chave: "abstencao", rotulo: "Abstenção", plural: "abstenções" },
];

export interface Votacao {
  k: string;
  id: string;
  tipo: string;
  nr: string;
  titulo: string;
  autores: string[];
  fase: string;
  data: string;
  resultado: string;
  unanime?: boolean;
  favor?: string[];
  contra?: string[];
  abstencao?: string[];
  ausentes?: string[];
  nominais?: [string, string, string][];
}
export interface Grupo { sigla: string; nome: string; lugares: number }
export interface Deputado { id: string; nome: string; grupo: string; circulo: string; foto?: boolean }

/** Círculo verde com um visto, vermelho com uma cruz, cinzento com um traço. */
export function VotoIcone({ sentido, tamanho = 18, comTexto = false }: { sentido: Sentido; tamanho?: number; comTexto?: boolean }) {
  const rotulo = SENTIDOS.find((s) => s.chave === sentido)!.rotulo;
  return (
    <span className="voto-icone" data-sentido={sentido} title={rotulo}>
      <svg width={tamanho} height={tamanho} viewBox="0 0 20 20" aria-hidden="true" focusable="false">
        <circle cx="10" cy="10" r="10" />
        {sentido === "favor" && <path d="M5.6 10.4l3 3 5.8-6.4" />}
        {sentido === "contra" && <path d="M6.6 6.6l6.8 6.8M13.4 6.6l-6.8 6.8" />}
        {sentido === "abstencao" && <path d="M6 10h8" />}
      </svg>
      {comTexto ? <span>{rotulo}</span> : <span className="sr-only">{rotulo}</span>}
    </span>
  );
}

/** O resultado: um visto ou uma cruz grandes, com a palavra. */
export function Resultado({ resultado, unanime = false }: { resultado: string; unanime?: boolean }) {
  const aprovado = resultado === "Aprovado";
  const outro = !aprovado && resultado !== "Rejeitado";
  return (
    <span className="resultado" data-resultado={aprovado ? "aprovado" : outro ? "outro" : "rejeitado"}>
      {!outro && <VotoIcone sentido={aprovado ? "favor" : "contra"} tamanho={16} />}
      {resultado}{unanime ? " por unanimidade" : ""}
    </span>
  );
}

export function iniciais(nome: string): string {
  const partes = semJuntor(nome).split(/\s+/).filter((p) => p.length > 2 || /^[A-ZÁÉÍÓÚ]/.test(p)).filter((p) => !/^(da|de|do|das|dos|e)$/i.test(p));
  if (!partes.length) return "?";
  return (partes[0][0] + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
}

/** As iniciais do deputado num círculo com a cor do grupo. */
/** A fotografia oficial (o número de cadastro na AR) num círculo com a cor do grupo; sem fotografia, as iniciais. */
export function Avatar({ nome, grupo, tamanho = 40, foto = null }: { nome: string; grupo: string; tamanho?: number; foto?: string | null }) {
  return (
    <span className="avatar" data-gp={grupo} data-foto={foto ? "" : undefined} style={{ "--tam": `${tamanho}px` } as React.CSSProperties} aria-hidden="true">
      {iniciais(nome)}
      {foto && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/parlamento/fotos/${foto}.webp`} alt="" loading="lazy" decoding="async" width={tamanho} height={tamanho} onError={(e) => e.currentTarget.remove()} />
      )}
    </span>
  );
}

/** "PS" → chip do grupo; "PS:6" → "6 do PS". */
export function ChipGrupo({ g, nomes }: { g: string; nomes: Record<string, string> }) {
  const [sigla, n] = g.split(":");
  const conhecido = sigla in nomes;
  return (
    <span className="gp" data-gp={conhecido ? sigla : undefined} title={nomes[sigla] ? semJuntor(nomes[sigla]) : sigla}>
      {SIMBOLOS[SIMBOLO_GP[sigla]] ? (
        <img className="gp-simbolo" src={`/partidos/${SIMBOLO_GP[sigla]}.webp`} alt="" width={16} height={16} loading="lazy" decoding="async" />
      ) : (
        <i aria-hidden="true" />
      )}
      {n ? `${n} do ${sigla}` : sigla}
    </span>
  );
}

/** O sentido de voto de um grupo numa votação (o do grupo, não o dos deputados que votaram à parte). */
export function sentidoDoGrupo(v: Votacao, sigla: string): Sentido | null {
  if (v.ausentes?.includes(sigla)) return null;
  for (const s of ["favor", "contra", "abstencao"] as Sentido[]) if (v[s]?.includes(sigla)) return s;
  if (v.unanime && v.resultado === "Aprovado") return "favor";
  return null;
}

/** O sentido de voto de cada deputado: o do grupo, salvo quando a AR o regista pelo nome. */
export function sentidoDoDeputado(v: Votacao, d: Deputado): Sentido | null {
  const nome = semJuntor(d.nome);
  const proprio = v.nominais?.find(([, n, g]) => n === nome && g === d.grupo);
  if (proprio) return proprio[0] as Sentido;
  return sentidoDoGrupo(v, d.grupo);
}

export interface Lugar { x: number; y: number; r: number; angulo: number }

/**
 * Os lugares de um hemiciclo com `n` lugares em `linhas` filas concêntricas (cada fila com lugares
 * em proporção do seu raio), ordenados da esquerda para a direita: os grupos, distribuídos por esta
 * ordem, ficam em fatias. Coordenadas num quadro de 1000 × 520.
 */
export function lugaresHemiciclo(n: number, linhas = 8): Lugar[] {
  const R = 480;
  const cx = 500;
  const cy = 500;
  const r0 = 0.36;
  const raios = Array.from({ length: linhas }, (_, i) => r0 + ((1 - r0) * i) / (linhas - 1));
  const soma = raios.reduce((a, b) => a + b, 0);
  const porLinha = raios.map((r) => Math.round((n * r) / soma));
  let dif = n - porLinha.reduce((a, b) => a + b, 0);
  for (let i = linhas - 1; dif !== 0; i = (i - 1 + linhas) % linhas) {
    porLinha[i] += Math.sign(dif);
    dif -= Math.sign(dif);
  }
  const raioLugar = ((1 - r0) * R) / (linhas - 1) * 0.42;
  const pts: Lugar[] = [];
  raios.forEach((rr, i) => {
    const k = porLinha[i];
    for (let j = 0; j < k; j++) {
      const a = Math.PI * (1 - (k === 1 ? 0.5 : j / (k - 1)));
      pts.push({ x: cx + R * rr * Math.cos(a), y: cy - R * rr * Math.sin(a), r: raioLugar, angulo: a });
    }
  });
  return pts.sort((p, q) => q.angulo - p.angulo || Math.hypot(p.x - cx, p.y - cy) - Math.hypot(q.x - cx, q.y - cy));
}

/** As fatias de um hemiciclo pequeno: um caminho por grupo, com a sua parte dos lugares. */
export function fatias(grupos: Grupo[], raioFora = 46, raioDentro = 20, cx = 50, cy = 50): { sigla: string; d: string }[] {
  const total = grupos.reduce((a, g) => a + g.lugares, 0);
  let acum = 0;
  const p = (a: number, r: number) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy - r * Math.sin(a)).toFixed(2)}`;
  return grupos.map((g) => {
    const a0 = Math.PI * (1 - acum / total);
    acum += g.lugares;
    const a1 = Math.PI * (1 - acum / total);
    const grande = a0 - a1 > Math.PI ? 1 : 0;
    const d = `M${p(a0, raioFora)}A${raioFora} ${raioFora} 0 ${grande} 1 ${p(a1, raioFora)}L${p(a1, raioDentro)}A${raioDentro} ${raioDentro} 0 ${grande} 0 ${p(a0, raioDentro)}Z`;
    return { sigla: g.sigla, d };
  });
}
