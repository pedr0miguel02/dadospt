"use client";

/**
 * Participação, abstenção, votantes, inscritos, brancos e nulos de um território. Cada número diz
 * o que é a linha pequena por baixo: a diferença para a eleição anterior (em pontos percentuais) ou
 * a parte dos votantes. Os números deslizam quando mudam.
 */
import { participacao, pctBrancos, pctNulos, type Resultado } from "@/lib/eleicoesCalc";
import { numero } from "@/lib/formato";
import { useAnimado } from "@/lib/useAnimado";

import { Info } from "../Info";
import { pct } from "./Pecas";

/** O que é cada número, no ícone "i" ao lado do nome. */
const SIGNIFICADO: Record<string, string> = {
  Participação: "Votantes em percentagem dos eleitores inscritos.",
  Abstenção: "Inscritos que não votaram, em percentagem dos inscritos.",
  Votantes: "Eleitores que votaram, contando os votos em branco e os nulos.",
  Inscritos: "Eleitores recenseados nos cadernos eleitorais do território.",
  "Votos em branco": "Boletins sem nenhuma escolha marcada.",
  "Votos em branco e nulos": "Boletins sem nenhuma escolha marcada ou em que não é possível identificar a escolha. O ficheiro oficial desta eleição só tem os dois somados.",
  "Votos nulos": "Boletins com mais de uma escolha, rasurados ou com outra marca que não permite identificar a escolha. Não contam para nenhuma candidatura.",
};

export const NOMES_CIRCULOS: Record<string, string> = {
  "01": "Aveiro", "02": "Beja", "03": "Braga", "04": "Bragança", "05": "Castelo Branco", "06": "Coimbra",
  "07": "Évora", "08": "Faro", "09": "Guarda", "10": "Leiria", "11": "Lisboa", "12": "Portalegre",
  "13": "Porto", "14": "Santarém", "15": "Setúbal", "16": "Viana do Castelo", "17": "Vila Real", "18": "Viseu",
  "20": "Açores", "30": "Madeira", EU: "Europa", FE: "Fora da Europa",
};

function Valor({ v, casas, sufixo = "" }: { v: number; casas: number; sufixo?: string }) {
  const a = useAnimado(v);
  return <span className="numero">{numero(casas ? a : Math.round(a), casas)}{sufixo}</span>;
}

function Variacao({ dif, face }: { dif: number | null; face?: string }) {
  if (dif === null || !face) return null;
  const r = Math.round(dif * 10) / 10;
  return (
    <span className={`ele-num-nota${r > 0 ? " sobe" : r < 0 ? " desce" : ""}`}>
      <span aria-hidden="true">{r > 0 ? "▲ " : r < 0 ? "▼ " : ""}</span>
      {r === 0 ? "igual" : `${r > 0 ? "+" : "−"}${numero(Math.abs(r), 1)} pontos`} face a {face}
    </span>
  );
}

export function Numeros({ r, anterior, rotuloAnterior, lado = false, juntos = false }: {
  r: Resultado;
  anterior?: Resultado;
  /** A eleição anterior, para as diferenças ("2024", "2026, 1.ª volta"). */
  rotuloAnterior?: string;
  /** Ao lado da tabela, em duas colunas. */
  lado?: boolean;
  /** Os nulos estão somados aos brancos (1975). */
  juntos?: boolean;
}) {
  const part = participacao(r);
  const partA = anterior ? participacao(anterior) : null;
  const dif = (a: number | null, b: number | null) => (a !== null && b !== null ? a - b : null);
  const b = pctBrancos(r);
  const n = pctNulos(r);
  const itens: { k: string; valor: React.ReactNode; nota?: React.ReactNode }[] = [];
  if (part !== null) {
    itens.push({ k: "Participação", valor: <Valor v={part} casas={1} sufixo=" %" />, nota: <Variacao dif={dif(part, partA)} face={rotuloAnterior} /> });
    itens.push({ k: "Abstenção", valor: <Valor v={100 - part} casas={1} sufixo=" %" />, nota: <Variacao dif={dif(100 - part, partA === null ? null : 100 - partA)} face={rotuloAnterior} /> });
  }
  if (r.votantes) itens.push({ k: "Votantes", valor: <Valor v={r.votantes} casas={0} /> });
  if (r.inscritos) itens.push({ k: "Inscritos", valor: <Valor v={r.inscritos} casas={0} /> });
  if (r.brancos !== undefined) itens.push({ k: juntos ? "Votos em branco e nulos" : "Votos em branco", valor: <Valor v={r.brancos} casas={0} />, nota: b !== null && <span className="ele-num-nota">{pct(b)} % dos votantes</span> });
  if (!juntos && r.nulos !== undefined && n !== null) itens.push({ k: "Votos nulos", valor: <Valor v={r.nulos} casas={0} />, nota: n !== null && <span className="ele-num-nota">{pct(n)} % dos votantes</span> });
  if (itens.length === 0) return null;
  return (
    <dl className={`ele-numeros${lado ? " lado" : ""}`} aria-label="Participação">
      {itens.map(({ k, valor, nota }) => (
        <div key={k}>
          <dt>{k}{SIGNIFICADO[k] && <Info sobre={k === "Participação" || k === "Abstenção" ? `a ${k.toLowerCase()}` : k.toLowerCase()}>{SIGNIFICADO[k]}</Info>}</dt>
          <dd>{valor}</dd>
          {nota && <dd className="ele-num-linha">{nota}</dd>}
        </div>
      ))}
    </dl>
  );
}
