/**
 * As manchetes da abertura: uma frase curta por indicador, escrita por regras fixas a partir do último valor (nada é
 * gerado por IA). O valor vem à parte, para a página o pôr a azul. Corre também no navegador, com os valores em tempo real.
 */
import { arredondar, numero, partesDoValor } from "./formato";
import { fraseDeContexto } from "./frases";
import { periodoLongo } from "./periodos";
import type { Ponto, SerieCliente } from "./tipos";
import { variacaoSerie } from "./variacao";

export interface Manchete { antes: string; valor: string; depois: string; apoio: string }

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const NB = "\u00a0";

export function ultimoDe(s: SerieCliente): Ponto | null {
  for (let i = s.pontos.length - 1; i >= 0; i--) if (s.pontos[i][1] !== null) return s.pontos[i];
  return null;
}

export function manchete(slug: string, s: SerieCliente): Manchete {
  const u = ultimoDe(s);
  const v = (u?.[1] as number) ?? 0;
  const n = (x: number) => numero(x, s.casas);
  const p = partesDoValor(v, s.unidade, s.casas);
  const frase = fraseDeContexto(s, variacaoSerie(s));
  const apoio = u ? `${maiuscula(periodoLongo(u[0], s.freq))}${u[2] ? ", valor provisório" : ""}. ${frase ?? ""}`.trim() : "";
  // Um valor que arredonda a zero pede outra frase
  const zero = arredondar(v, s.casas) === 0;
  switch (slug) {
    case "inflacao":
      return zero ? { antes: "Os preços estão", valor: "iguais", depois: "aos de há um ano", apoio } : { antes: v > 0 ? "Os preços subiram" : "Os preços desceram", valor: `${n(Math.abs(v))}${NB}%`, depois: "num ano", apoio };
    case "crescimento-do-pib":
      return zero ? { antes: "A economia produziu", valor: "o mesmo", depois: "que há um ano", apoio } : { antes: v > 0 ? "A economia cresceu" : "A economia contraiu-se", valor: `${n(Math.abs(v))}${NB}%`, depois: "num ano", apoio };
    case "desemprego":
      return { antes: "A taxa de desemprego é de", valor: `${n(v)}${NB}%`, depois: "da população ativa", apoio };
    case "salario-medio":
      return { antes: "O salário médio é de", valor: `${p.numero.replace(/\s/g, NB)}${NB}€`, depois: "por mês", apoio };
    case "preco-das-casas":
      return zero ? { antes: "As casas custam", valor: "o mesmo", depois: "que há um ano", apoio } : { antes: "As casas estão", valor: `${n(Math.abs(v))}${NB}%`, depois: v > 0 ? "mais caras num ano" : "mais baratas num ano", apoio };
    case "divida-publica":
      return { antes: "A dívida pública é de", valor: `${n(v)}${NB}%`, depois: "do PIB", apoio };
    default:
      return { antes: s.nome, valor: `${p.numero}${p.sufixo ? NB + p.sufixo.split(" ")[0] : ""}`, depois: "", apoio };
  }
}
