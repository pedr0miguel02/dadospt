/** "↑ 0,3 pp face ao mês anterior, piorou". A cor nunca vai sozinha: há seta e palavra. */
import { numero, palavraPontos, partesDoValor, unidadeCurta } from "@/lib/formato";
import { variacaoCurta } from "@/lib/ladrilho";
import { comparacaoExplicita } from "@/lib/frases";
import { periodoLongo } from "@/lib/periodos";
import type { Frequencia } from "@/lib/tipos";
import type { Variacao as V } from "@/lib/variacao";

const SETAS = { sobe: "↑", desce: "↓", estavel: "→" } as const;

export function Variacao({ v, freq, curta = false, semTexto = false, unidade, deTaxa = false }: {
  v: V;
  freq: Frequencia;
  curta?: boolean;
  /** Sem o "face a …" (quando o período já está dito ao lado, como na comparação do destaque). */
  semTexto?: boolean;
  unidade?: string;
  /** O valor é uma taxa de variação: a seta compara a taxa com a do período de comparação. */
  deTaxa?: boolean;
}) {
  // Quebra de série: a diferença não mede uma mudança real, por isso não se mostra (nem seta nem número).
  if (v.quebra && v.juizo === null) {
    return (
      <span className="variacao variacao-neutra">
        <span className="variacao-juizo variacao-quebra" title="A fonte mudou o método entre os dois valores">quebra de série</span>
        {!curta && !semTexto && <span className="variacao-texto"> sem comparação com {periodoLongo(v.anterior[0], freq)}</span>}
      </span>
    );
  }
  const juizo = v.juizo === "melhorou" ? "melhorou" : v.juizo === "piorou" ? "piorou" : v.juizo === "estavel" ? "estável" : null;
  // Diferenças na própria unidade com a escala do valor: "4,76 mil milhões de €", e não "4757 milhões de €".
  const abs = v.unidade === "abs" && unidade ? partesDoValor(Math.abs(v.diferenca), unidade, v.casas) : null;
  const sufixo = v.unidade === "pp" ? palavraPontos(unidade) : v.unidade === "%" ? "%" : abs ? unidadeCurta(abs.sufixo) : unidade ? unidadeCurta(unidade) : "";
  const sinal = v.direcao === "sobe" ? "+" : v.direcao === "desce" ? "−" : "";
  // Na versão curta (listas, tabelas) e ao lado do valor de comparação, a mesma escrita dos ladrilhos: sem repetir unidades longas.
  const valor =
    v.direcao === "estavel" ? "sem alteração"
    : curta || (semTexto && v.unidade === "abs") ? variacaoCurta({ variacao: v, unidade: unidade ?? "" })
    : `${sinal}${abs ? abs.numero : numero(Math.abs(v.diferenca), v.casas)}${sufixo ? `${sufixo === "%" ? "\u202f" : "\u00a0"}${sufixo}` : ""}`;
  return (
    <span className={`variacao variacao-${v.juizo ?? "neutra"}`}>
      <span className="variacao-seta" aria-hidden="true">{SETAS[v.direcao]}</span>
      <span className="variacao-valor">{valor}</span>
      {!curta && !semTexto && <span className="variacao-texto"> {comparacaoExplicita(freq, v, deTaxa)}</span>}
      {juizo && <span className="variacao-juizo">{juizo}</span>}
      {v.quebra && <span className="variacao-juizo variacao-quebra" title="A fonte mudou o método entre os dois valores">quebra de série</span>}
    </span>
  );
}
