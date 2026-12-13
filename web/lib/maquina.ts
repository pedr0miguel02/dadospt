/**
 * A máquina do tempo: o país num ano à escolha, ao lado do valor mais recente de cada indicador. Só valores
 * publicados: as séries anuais dão o valor do ano; as mensais, o de dezembro; as trimestrais, o do 4.º trimestre; as
 * semestrais, o do 1.º semestre. Nada se soma nem se faz média aqui.
 */
import { lerSerie } from "./dados";
import type { IndicadorMaquina } from "./maquinaTipos";
import { periodoLongo } from "./periodos";

export type { IndicadorMaquina } from "./maquinaTipos";

const NB = " ";
interface Def { serie: string; nome: string; grupo: string; sufixo: string; casas: number; escala?: number; sentido: 1 | -1 | 0 }
const DEFS: Def[] = [
  { serie: "pt.populacao.residente", nome: "População residente", grupo: "As pessoas", sufixo: `${NB}milhões`, casas: 2, sentido: 0 },
  { serie: "pt.populacao.esperanca-vida", nome: "Esperança de vida à nascença", grupo: "As pessoas", sufixo: `${NB}anos`, casas: 1, sentido: 1 },
  { serie: "pt.populacao.idade-mediana", nome: "Idade mediana", grupo: "As pessoas", sufixo: `${NB}anos`, casas: 1, sentido: 0 },
  { serie: "pt.populacao.fecundidade", nome: "Filhos por mulher", grupo: "As pessoas", sufixo: "", casas: 2, sentido: 0 },
  { serie: "pt.populacao.idade-mae-primeiro-filho", nome: "Idade da mãe ao primeiro filho", grupo: "As pessoas", sufixo: `${NB}anos`, casas: 1, sentido: 0 },
  { serie: "pt.saude.mortalidade-infantil", nome: "Mortalidade infantil", grupo: "As pessoas", sufixo: `${NB}‰`, casas: 1, sentido: -1 },
  { serie: "pt.populacao.fora-casamento", nome: "Nascimentos fora do casamento", grupo: "As pessoas", sufixo: `${NB}%`, casas: 1, sentido: 0 },
  { serie: "pt.populacao.estrangeiros", nome: "População estrangeira", grupo: "As pessoas", sufixo: `${NB}mil`, casas: 0, sentido: 0 },
  { serie: "pt.precos.ipc.media12", nome: "Inflação média do ano", grupo: "O dinheiro", sufixo: `${NB}%`, casas: 1, sentido: -1 },
  { serie: "pt.emprego.desemprego.taxa", nome: "Taxa de desemprego", grupo: "O dinheiro", sufixo: `${NB}%`, casas: 1, sentido: -1 },
  { serie: "pt.emprego.salario-minimo", nome: "Salário mínimo", grupo: "O dinheiro", sufixo: `${NB}€`, casas: 0, sentido: 1 },
  { serie: "pt.rendimentos.salario-real", nome: "Salário médio anual, a preços de hoje", grupo: "O dinheiro", sufixo: `${NB}€`, casas: 0, sentido: 1 },
  { serie: "pt.financas.juro-ot-10a", nome: "Juro da dívida a 10 anos", grupo: "O Estado", sufixo: `${NB}%`, casas: 1, sentido: -1 },
  { serie: "pt.financas.divida-pib", nome: "Dívida pública", grupo: "O Estado", sufixo: `${NB}% do PIB`, casas: 1, sentido: -1 },
  { serie: "pt.financas.saldo-pib", nome: "Saldo orçamental", grupo: "O Estado", sufixo: `${NB}% do PIB`, casas: 1, sentido: 1 },
  { serie: "pt.energia.potencia-renovavel", nome: "Potência renovável instalada", grupo: "A energia", sufixo: `${NB}MW`, casas: 0, sentido: 1 },
  { serie: "pt.ambiente.area-ardida", nome: "Área ardida", grupo: "A energia", sufixo: `${NB}mil ha`, casas: 1, sentido: -1 },
];

export function indicadoresMaquina(): IndicadorMaquina[] {
  const out: IndicadorMaquina[] = [];
  for (const d of DEFS) {
    const f = lerSerie(d.serie);
    if (!f) continue;
    const obs = f.observacoes.filter((o) => o.valor !== null);
    if (!obs.length) continue;
    const valores: Record<number, number> = {};
    let qual = "";
    for (const o of obs) {
      const ano = Number(o.periodo.slice(0, 4));
      if (f.frequencia === "anual") valores[ano] = o.valor as number;
      else if (f.frequencia === "mensal" && o.periodo.endsWith("-12")) { valores[ano] = o.valor as number; qual = "dezembro"; }
      else if (f.frequencia === "trimestral" && o.periodo.endsWith("Q4")) { valores[ano] = o.valor as number; qual = "4.º trimestre"; }
      else if (f.frequencia === "semestral" && o.periodo.endsWith("S1")) { valores[ano] = o.valor as number; qual = "1.º semestre"; }
    }
    if (!Object.keys(valores).length) continue;
    const ult = obs[obs.length - 1];
    const vs = obs.map((o) => o.valor as number);
    out.push({
      id: d.serie, nome: d.nome, grupo: d.grupo, sufixo: d.sufixo, casas: d.casas, sentido: d.sentido,
      href: f.slug ? `/indicadores/${f.slug}` : "/indicadores",
      qual, valores,
      agora: { v: ult.valor as number, quando: periodoLongo(ult.periodo, f.frequencia) },
      min: Math.min(...vs), max: Math.max(...vs),
    });
  }
  return out;
}
