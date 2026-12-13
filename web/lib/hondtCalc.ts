/**
 * O método de Hondt, como na lei eleitoral da Assembleia da República (Lei n.º 14/79, artigo 16.º):
 * em cada círculo, os votos de cada lista dividem-se por 1, 2, 3… e os mandatos vão para os maiores
 * quocientes. Se o último mandato couber a quocientes iguais de listas diferentes, fica com a lista
 * menos votada. Serve no servidor e no navegador.
 */

export interface Quociente { sigla: string; divisor: number; valor: number; eleito: boolean; ordem: number | null }

export interface Distribuicao {
  mandatos: Record<string, number>;
  /** Os quocientes que contam (os eleitos e, de cada lista, o primeiro que ficou de fora). */
  quocientes: Quociente[];
  /** O quociente do último mandato atribuído. */
  ultimo: number;
}

export function hondt(votos: Record<string, number>, lugares: number): Distribuicao {
  const listas = Object.entries(votos).filter(([, v]) => v > 0);
  const todos: Quociente[] = [];
  for (const [sigla, v] of listas) {
    for (let d = 1; d <= lugares; d++) todos.push({ sigla, divisor: d, valor: v / d, eleito: false, ordem: null });
  }
  // Do maior para o menor; empates: primeiro a lista menos votada (artigo 16.º, n.º 2)
  todos.sort((a, b) => b.valor - a.valor || votos[a.sigla] - votos[b.sigla]);
  const mandatos: Record<string, number> = Object.fromEntries(listas.map(([s]) => [s, 0]));
  let ultimo = 0;
  for (let i = 0; i < Math.min(lugares, todos.length); i++) {
    todos[i].eleito = true;
    todos[i].ordem = i + 1;
    mandatos[todos[i].sigla] += 1;
    ultimo = todos[i].valor;
  }
  // Os quocientes eleitos e, de cada lista, o seguinte (o que ficou à porta)
  const quocientes = todos.filter((q) => q.eleito || q.divisor === mandatos[q.sigla] + 1);
  return { mandatos, quocientes, ultimo };
}

/**
 * Quantos votos faltaram a uma lista para mais um mandato no círculo, mantendo os votos das
 * outras: o quociente seguinte dela tem de passar o último eleito (ou igualá-lo sendo a menos
 * votada). Conta aproximada a um voto, para mostrar ao leitor.
 */
export function votosEmFalta(votos: number, mandatos: number, ultimo: number): number {
  const precisa = ultimo * (mandatos + 1);
  return Math.max(1, Math.floor(precisa - votos) + 1);
}
