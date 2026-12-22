/** As contas do Estado por dentro: receita por origem e despesa por função (data/temas/contas-estado.json, ver pipeline/contas_estado.py). */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { DadosContas, FuncaoDespesa, OrigemReceita } from "./contasEstadoTipos";

interface Rubrica { n: string; e: (number | null)[]; p: (number | null)[] }
interface Ficheiro {
  anos: string[];
  despesa: Record<string, Rubrica>; impostos: Record<string, Rubrica>; receitas: Record<string, Rubrica>;
  paises: { ano: string; valores: Record<string, Record<string, number>> };
  urls: Record<string, string>; atualizado: string;
}

/** Nomes curtos das funções, para os desenhos. */
const CURTO: Record<string, string> = { GF03: "Segurança e justiça", GF04: "Economia e transportes", GF06: "Habitação e urbanismo", GF08: "Cultura e desporto", GF10: "Proteção social", GF01: "Serviços gerais e juros" };
const EXPLICA: Record<string, string> = {
  GF01: "Os órgãos do Estado, as finanças, a diplomacia, as contribuições para o orçamento da União Europeia e os juros da dívida pública.",
  GF02: "As Forças Armadas e a ajuda militar a outros países.",
  GF03: "Polícias, bombeiros, tribunais e prisões.",
  GF04: "Estradas, comboios e transportes, agricultura, energia, turismo e apoios à economia.",
  GF05: "Resíduos, águas residuais e proteção da natureza.",
  GF06: "Habitação, abastecimento de água, iluminação das ruas e desenvolvimento local.",
  GF07: "Hospitais, centros de saúde e medicamentos.",
  GF08: "Desporto, cultura, rádio e televisão públicas.",
  GF09: "Do pré-escolar ao ensino superior.",
  GF10: "Pensões, subsídios de doença e de desemprego, abonos e apoios sociais.",
};

let cache: DadosContas | null | undefined;
export function dadosContasEstado(): DadosContas | null {
  if (cache !== undefined) return cache;
  const f = path.join(process.cwd(), "..", "data", "temas", "contas-estado.json");
  if (!existsSync(f)) return (cache = null);
  const d = JSON.parse(readFileSync(f, "utf-8")) as Ficheiro;
  const n = d.anos.length;
  const imp = (k: string, t: "e" | "p") => d.impostos[k][t].map((v) => v ?? 0);
  const rec = (k: string, t: "e" | "p") => d.receitas[k][t].map((v) => v ?? 0);
  const menos = (total: number[], ...partes: number[][]) => total.map((v, i) => Math.max(Math.round((v - partes.reduce((s, p) => s + p[i], 0)) * 10) / 10, 0));
  const soma = (...partes: number[][]) => Array.from({ length: n }, (_, i) => Math.round(partes.reduce((s, p) => s + p[i], 0) * 10) / 10);
  const duas = (g: (t: "e" | "p") => number[]) => ({ e: g("e"), p: g("p") });
  const origens: OrigemReceita[] = [
    { id: "contribuicoes", nome: "Contribuições sociais", curto: "Contribuições sociais", grupo: "contribuicoes", explica: "Os descontos dos trabalhadores e a parte das empresas para a Segurança Social e a Caixa Geral de Aposentações.", ...duas((t) => rec("D61REC", t)) },
    { id: "iva", nome: "IVA", curto: "IVA", grupo: "consumo", explica: "O imposto sobre o que se compra.", ...duas((t) => imp("D211", t)) },
    { id: "iec", nome: "Combustíveis, tabaco e álcool", curto: "Combustíveis e tabaco", grupo: "consumo", explica: "Os impostos especiais de consumo: produtos petrolíferos e energéticos, tabaco, álcool e bebidas.", ...duas((t) => imp("D214A", t)) },
    { id: "selo", nome: "Imposto do selo e IMT", curto: "Selo e IMT", grupo: "consumo", explica: "O imposto do selo e o imposto pago na compra de casas.", ...duas((t) => imp("D214C", t)) },
    { id: "isv", nome: "Imposto sobre veículos", curto: "Imposto sobre veículos", grupo: "consumo", explica: "O imposto pago na compra de um carro novo ou importado.", ...duas((t) => imp("D214D", t)) },
    { id: "outros-ind", nome: "Outros impostos sobre bens e atividade", curto: "Outros impostos indiretos", grupo: "consumo", explica: "IMI, contribuições setoriais, jogo, seguros e outros. É o total dos impostos sobre a produção e a importação menos os que aparecem à parte.", ...duas((t) => menos(rec("D2REC", t), imp("D211", t), imp("D214A", t), imp("D214C", t), imp("D214D", t))) },
    { id: "irs", nome: "IRS", curto: "IRS", grupo: "rendimento", explica: "O imposto sobre o rendimento das pessoas.", ...duas((t) => imp("D51A_C1", t)) },
    { id: "irc", nome: "IRC", curto: "IRC", grupo: "rendimento", explica: "O imposto sobre o lucro das empresas.", ...duas((t) => imp("D51B_C2", t)) },
    { id: "outros-dir", nome: "Outros impostos sobre rendimento e bens", curto: "Outros impostos diretos", grupo: "rendimento", explica: "O imposto único de circulação das famílias, impostos de capital e outros. É o total dos impostos sobre o rendimento e o património menos o IRS e o IRC.", ...duas((t) => menos(soma(rec("D5REC", t), rec("D91REC", t)), imp("D51A_C1", t), imp("D51B_C2", t))) },
    { id: "taxas", nome: "Taxas, propinas e serviços vendidos", curto: "Taxas e serviços", grupo: "resto", explica: "O que se paga por serviços públicos: taxas, propinas, água, refeições escolares.", ...duas((t) => rec("P11_P12_P131", t)) },
    { id: "transferencias", nome: "Fundos europeus e outras transferências", curto: "Fundos e transferências", grupo: "resto", explica: "Transferências correntes e de capital recebidas, onde entram os fundos europeus, e subsídios.", ...duas((t) => soma(rec("D7REC", t), rec("D9REC", t).map((v, i) => Math.max(v - rec("D91REC", t)[i], 0)), rec("D39REC", t))) },
    { id: "juros", nome: "Juros e dividendos", curto: "Juros e dividendos", grupo: "resto", explica: "Os dividendos do Banco de Portugal, da Caixa e de outras empresas, e juros.", ...duas((t) => rec("D4REC", t)) },
  ];
  const funcoes: FuncaoDespesa[] = Object.keys(d.despesa).filter((k) => /^GF\d\d$/.test(k)).map((k) => ({
    id: k, nome: CURTO[k] ?? d.despesa[k].n, explica: EXPLICA[k] ?? "",
    e: d.despesa[k].e.map((v) => v ?? 0), p: d.despesa[k].p.map((v) => v ?? 0),
    partes: Object.keys(d.despesa).filter((s) => s.startsWith(k) && s.length === 6).map((s) => ({ id: s, nome: d.despesa[s].n, e: d.despesa[s].e, p: d.despesa[s].p }))
      .filter((s) => s.e.some((v) => (v ?? 0) > 0)),
  }));
  const p1 = (l: (number | null)[]) => l.map((v) => v ?? 0);
  return (cache = {
    anos: d.anos, origens, funcoes,
    receita: { e: p1(d.receitas.TR.e), p: p1(d.receitas.TR.p) }, despesa: { e: p1(d.receitas.TE.e), p: p1(d.receitas.TE.p) }, saldo: { e: p1(d.receitas.B9.e), p: p1(d.receitas.B9.p) },
    carga: d.impostos.D2_D5_D91_D61_M_D995.p,
    paises: d.paises, urls: d.urls, atualizado: d.atualizado,
  });
}
