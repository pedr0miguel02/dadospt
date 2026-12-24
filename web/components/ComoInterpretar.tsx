"use client";

/**
 * A caixa "Como interpretar" de cada indicador. Acompanha o gráfico: se o leitor
 * passar, por exemplo, de trimestral para anual, a caixa diz o que é agora cada
 * valor (média, total ou valor no fim do ano) e usa o texto escrito para essa
 * leitura, em vez de falar do trimestre.
 */
import type { Agregacao, Frequencia } from "@/lib/tipos";

import { textoComNumeros } from "@/lib/formato";

import { usarEstadoDestaque } from "./Destaque";

const NOME_PERIODO: Partial<Record<Frequencia, string>> = { mensal: "mês", trimestral: "trimestre", semestral: "semestre", anual: "ano" };
const PARTES: Record<string, string> = {
  "mensal>trimestral": "três meses",
  "mensal>semestral": "seis meses",
  "mensal>anual": "doze meses",
  "trimestral>semestral": "dois trimestres",
  "trimestral>anual": "quatro trimestres",
  "semestral>anual": "dois semestres",
};

/** "Na vista anual, cada valor é a média dos quatro trimestres de cada ano, ..." */
export function fraseAgregacao(agregacao: Agregacao | null, origem: Frequencia, alvo: Frequencia): string | null {
  const partes = PARTES[`${origem}>${alvo}`];
  const periodo = NOME_PERIODO[alvo];
  const unidade = NOME_PERIODO[origem];
  if (!partes || !periodo || !unidade) return null;
  const vista = `Na vista ${alvo}, cada valor`;
  if (agregacao === "media") return `${vista} é a média dos ${partes} de cada ${periodo}, calculada a partir dos valores publicados pela fonte.`;
  if (agregacao === "soma") return `${vista} é o total dos ${partes} de cada ${periodo}, calculado a partir dos valores publicados pela fonte.`;
  if (agregacao === "fim") return `${vista} é o do último ${unidade} de cada ${periodo}.`;
  return null;
}

export function ComoInterpretar({ texto, agregado, freq }: {
  texto: string;
  /** Texto para as frequências mais baixas do que a publicada, quando os valores são calculados; sem ele, usa-se o `texto`. */
  agregado: string | null;
  freq: Frequencia;
}) {
  const estado = usarEstadoDestaque();
  const alvo = estado && estado.freq !== freq ? estado.freq : null;
  // Série oficial noutra frequência: o texto dela diz o que é cada valor.
  const oficial = alvo && estado?.oficial ? estado.comoLer : null;
  const frase = alvo && estado?.agregada ? fraseAgregacao(estado.metodo, estado.origem, alvo) : null;
  // Outra vista da página (ex.: a variação em vez do valor): o texto dessa série.
  const daVista = !estado?.oficial && estado?.serie.comoLer ? estado.serie.comoLer : null;
  const corpo = oficial ?? daVista ?? (alvo && estado?.agregada ? (agregado ?? texto) : texto);
  return (
    <div className="nota-leitura" aria-live="polite">
      <h2 className="nota-leitura-titulo">Como interpretar</h2>
      <div key={`${estado?.serie.id ?? ""}|${alvo ?? freq}`} className="nota-leitura-texto">
        {frase && <p>{frase}</p>}
        <p>{textoComNumeros(corpo)}</p>
      </div>
    </div>
  );
}
