/**
 * Dados da ferramenta «Encontrar concelhos» (/concelhos/encontrar): os indicadores com valores por concelho
 * e, para cada um, o valor de cada concelho no período mais recente com valores para quase todos (90 % dos
 * concelhos que alguma vez tiveram valor). Os valores são os publicados pelo INE; nada é calculado aqui.
 */
import { lerMapa, paginas } from "@/lib/dados";
import { concelhos, DISTRITOS, indicadoresTerritorio } from "@/lib/territorio";

export const dynamic = "force-static";

export async function GET() {
  const lista = await concelhos();
  const nomeDistrito = new Map(DISTRITOS.map((d) => [d.codigo, d.nome]));
  const polaridade = new Map(paginas().map((p) => [p.slug, p.ficheiro.polaridade]));
  const indicadores = [];
  for (const ind of indicadoresTerritorio("concelhos")) {
    const m = lerMapa(ind.id);
    if (!m || !m.periodos.length) continue;
    const contagens = m.periodos.map((p) => Object.keys(m.valores[p] ?? {}).length);
    const maximo = Math.max(...contagens);
    let k = m.periodos.length - 1;
    while (k > 0 && contagens[k] < maximo * 0.9) k--;
    const periodo = m.periodos[k];
    const doPeriodo = m.valores[periodo] ?? {};
    const pol = polaridade.get(ind.slug);
    indicadores.push({
      id: ind.id,
      nome: ind.nome,
      tema: ind.tema,
      temaNome: ind.temaNome,
      href: ind.href,
      unidade: m.unidade,
      casas: m.casas,
      freq: m.frequencia,
      periodo,
      // 1: quanto mais alto, melhor; −1: quanto mais baixo, melhor; 0: o site não avalia (escolhe quem usa)
      pol: pol === "mais_melhor" ? 1 : pol === "menos_melhor" ? -1 : 0,
      v: lista.map((c) => (Number.isFinite(doPeriodo[c.codigo]) ? doPeriodo[c.codigo] : null)),
    });
  }
  return Response.json({
    concelhos: lista.map((c) => ({ c: c.codigo, n: c.nome, s: c.slug, d: c.distrito === "20" ? "Açores" : c.distrito === "30" ? "Madeira" : nomeDistrito.get(c.distrito) ?? "" })),
    indicadores,
  });
}
