/** Lê as séries do «mês em números». Só no servidor. */
import "server-only";

import { lerSerie, ultimaRecolha } from "./dados";
import { casasPadrao } from "./formato";
import type { DadosMes, SerieMes } from "./mesTipos";

/** A lista é sempre a mesma em todos os meses: indicadores mensais de Portugal, por tema, com um ou dois por tema. */
const LISTA: [string, string?, string?][] = [
  ["pt.precos.ipc.homologa", "Inflação"], ["pt.emprego.desemprego.taxa", "Taxa de desemprego"], ["pt.emprego.desemprego-registado", "Desempregados inscritos"],
  ["pt.economia.exportacoes-bens", "Exportações de bens"], ["pt.economia.importacoes-bens", "Importações de bens"], ["pt.financas.divida-euros", "Dívida pública"],
  ["pt.empresas.constituicoes", "Empresas criadas"], ["pt.empresas.dissolucoes", "Empresas encerradas"], ["pt.habitacao.fogos-licenciados", "Casas licenciadas"],
  ["pt.habitacao.avaliacao-bancaria", "Avaliação das casas"], ["pt.habitacao.prestacao", "Prestação média da casa"], ["pt.saude.sem-medico-familia", "Pessoas sem médico de família"],
  ["pt.populacao.nascimentos", "Nascimentos"], ["pt.populacao.obitos", "Óbitos"], ["pt.transportes.passageiros-aeroportos", "Passageiros nos aeroportos"],
  ["pt.economia.turismo", "Dormidas de turistas"], ["pt.energia.consumo-eletricidade", "Consumo de eletricidade"], ["pt.energia.eletricidade-renovavel", "Eletricidade renovável"],
];

let guardado: DadosMes | null | undefined;
export function dadosMes(): DadosMes | null {
  if (guardado !== undefined) return guardado;
  const fs = LISTA.flatMap(([id, nome]) => { const f = lerSerie(id); return f && f.observacoes.length && f.slug ? [{ f, nome: nome ?? f.nome }] : []; });
  if (fs.length < LISTA.length - 3) return (guardado = null);
  const fim = fs.map((x) => x.f.observacoes.at(-1)!.periodo).sort().at(-1)!, meses: string[] = [];
  for (let a = 2015, m = 1; `${a}-${String(m).padStart(2, "0")}` <= fim; m === 12 ? (a++, m = 1) : m++) meses.push(`${a}-${String(m).padStart(2, "0")}`);
  const series: SerieMes[] = fs.map(({ f, nome }) => { const o = new Map(f.observacoes.map((x) => [x.periodo, x])), taxa = f.unidade.startsWith("%"); return { slug: f.slug!, nome, tema: f.tema, unidade: f.unidade, casas: casasPadrao(f.unidade, f.tipo_valor, f.casas), fonte: f.fonte.entidade, taxa, v: meses.map((m) => o.get(m)?.valor ?? null), prov: meses.map((m) => o.get(m)?.provisorio ?? false) }; });
  // O mês que abre é o último em que pelo menos nove em cada dez indicadores já têm valor
  const ultimo = meses.findLastIndex((_, k) => series.filter((s) => s.v[k] !== null).length >= series.length * 0.9);
  return (guardado = { meses, ultimo, series, atualizado: ultimaRecolha() ?? "" });
}
