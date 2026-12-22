/**
 * A máquina do tempo: o país em cada ano desde 1960. Só valores publicados: as séries anuais dão o valor do ano; as mensais, o de
 * dezembro (ou a soma dos doze meses, nas que contam acontecimentos); as trimestrais, o do 4.º trimestre; as semestrais, o do 1.º
 * semestre. Às séries dos indicadores do site juntam-se as do Banco Mundial que recuam mais e a população por idades do Eurostat.
 */
import "server-only";

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { lerSerie } from "./dados";
import { dadosDemocracia } from "./democracia";
import { nomeGoverno } from "./democraciaTipos";
import { nacionais, type TipoNacional } from "./eleicoes";
import { candidaturas } from "./eleicoesCalc";
import type { DadosMaquina, IndicadorMaquina, PoliticaAno, SerieMaquina } from "./maquinaTipos";
import { partido } from "./partidos";
import { periodoLongo } from "./periodos";

export type { IndicadorMaquina } from "./maquinaTipos";

const NB = " ";
export const PRIMEIRO_ANO_MAQUINA = 1960;
type Sentido = 1 | -1 | 0;
/** série, nome, grupo, sufixo, casas, sentido, e "soma" nas mensais que contam acontecimentos. */
type Def = [string, string, string, string, number, Sentido, "soma"?];
const DEFS: Def[] = [
  ["pt.populacao.residente", "População residente", "pessoas", " milhões", 2, 0],
  ["pt.populacao.nascimentos", "Nascimentos", "pessoas", "", 0, 0, "soma"],
  ["pt.populacao.natalidade-taxa", "Nascimentos por mil habitantes", "pessoas", " ‰", 1, 0],
  ["pt.populacao.fecundidade", "Filhos por mulher", "pessoas", "", 2, 0],
  ["pt.populacao.saldo-natural", "Nascimentos menos óbitos", "pessoas", "", 0, 0],
  ["pt.populacao.saldo-migratorio", "Entradas menos saídas de pessoas", "pessoas", "", 0, 0],
  ["pt.populacao.esperanca-vida", "Esperança de vida à nascença", "pessoas", " anos", 1, 1],
  ["pt.populacao.esperanca-vida-65", "Esperança de vida aos 65 anos", "pessoas", " anos", 1, 1],
  ["pt.populacao.idade-mediana", "Idade mediana", "pessoas", " anos", 1, 0],
  ["pt.populacao.idosos", "População com 65 ou mais anos", "pessoas", " %", 1, 0],
  ["pt.populacao.envelhecimento", "Idosos por cada 100 jovens", "pessoas", "", 0, 0],
  ["pt.populacao.estrangeiros", "População estrangeira", "pessoas", " mil", 0, 0],
  ["pt.populacao.densidade", "Habitantes por km²", "pessoas", "", 1, 0],
  ["pt.populacao.nupcialidade", "Casamentos por mil habitantes", "familia", " ‰", 1, 0],
  ["pt.populacao.casamentos-catolicos", "Casamentos católicos", "familia", " %", 1, 0],
  ["pt.populacao.idade-primeiro-casamento", "Idade ao primeiro casamento", "familia", " anos", 1, 0],
  ["pt.populacao.divorcio", "Divórcios por mil habitantes", "familia", " ‰", 1, 0],
  ["pt.populacao.divorcio-casamentos", "Divórcios por cada 100 casamentos", "familia", "", 1, 0],
  ["pt.populacao.idade-mae-primeiro-filho", "Idade da mãe ao primeiro filho", "familia", " anos", 1, 0],
  ["pt.populacao.fora-casamento", "Nascimentos fora do casamento", "familia", " %", 1, 0],
  ["pt.populacao.fecundidade-adolescencia", "Mães adolescentes, por mil raparigas", "familia", " ‰", 1, -1],
  ["pt.saude.mortalidade-infantil", "Mortalidade infantil", "saude", " ‰", 1, -1],
  ["pt.saude.mortalidade-neonatal", "Mortalidade até aos 28 dias", "saude", " ‰", 1, -1],
  ["pt.populacao.mortalidade-taxa", "Óbitos por mil habitantes", "saude", " ‰", 1, 0],
  ["pt.saude.medicos-inscritos", "Médicos por 100 mil habitantes", "saude", "", 0, 1],
  ["pt.saude.camas-hospitalares", "Camas de hospital por 100 mil habitantes", "saude", "", 0, 0],
  ["pt.saude.mortalidade-circulatorio", "Mortes por doenças do coração e AVC, por mil", "saude", " ‰", 1, -1],
  ["pt.saude.mortalidade-cancro", "Mortes por cancro, por mil", "saude", " ‰", 1, -1],
  ["pt.saude.despesa-publica", "Saúde na despesa pública", "saude", " %", 1, 0],
  ["pt.educacao.analfabetismo", "Analfabetismo", "escola", " %", 1, -1],
  ["pt.educacao.abandono-precoce", "Abandono escolar precoce", "escola", " %", 1, -1],
  ["pt.educacao.secundario-25-64", "Adultos com o ensino secundário", "escola", " %", 1, 1],
  ["pt.educacao.superior-25-34", "Jovens adultos com curso superior", "escola", " %", 1, 1],
  ["pt.educacao.diplomados", "Diplomados do ensino superior", "escola", " mil", 1, 1],
  ["pt.educacao.vagas-superior", "Vagas no ensino superior", "escola", " mil", 1, 0],
  ["pt.educacao.despesa-publica-total", "Educação na despesa pública", "escola", " %", 1, 0],
  ["pt.ciencia.despesa-id", "Despesa em investigação", "escola", " % do PIB", 2, 1],
  ["pt.emprego.salario-minimo", "Salário mínimo", "trabalho", " €", 0, 1],
  ["pt.rendimentos.salario-real", "Salário médio anual, a preços de hoje", "trabalho", " €", 0, 1],
  ["pt.emprego.desemprego.taxa", "Taxa de desemprego", "trabalho", " %", 1, -1],
  ["pt.emprego.desemprego-jovem", "Desemprego jovem", "trabalho", " %", 1, -1],
  ["pt.emprego.horas-trabalhadas", "Horas de trabalho por semana", "trabalho", " h", 1, 0],
  ["pt.emprego.tempo-parcial", "Trabalho a tempo parcial", "trabalho", " %", 1, 0],
  ["pt.emprego.teletrabalho", "Trabalho a partir de casa", "trabalho", " %", 1, 0],
  ["pt.rendimentos.poupanca", "Poupança das famílias", "trabalho", " % do rendimento", 1, 0],
  ["pt.rendimentos.pobreza", "Risco de pobreza", "trabalho", " %", 1, -1],
  ["pt.protecao-social.pensao-media", "Pensão média anual", "trabalho", " €", 0, 1],
  ["pt.protecao-social.pensionistas", "Pensionistas da Segurança Social", "trabalho", " mil", 0, 0],
  ["pt.precos.ipc.media12", "Inflação média do ano", "precos", " %", 1, -1],
  ["pt.precos.ipc.alimentos.media12", "Subida dos preços dos alimentos", "precos", " %", 1, -1],
  ["pt.precos.ipc.energia.media12", "Subida dos preços da energia", "precos", " %", 1, -1],
  ["pt.habitacao.rendas-ipc.media12", "Subida das rendas", "precos", " %", 1, -1],
  ["pt.financas.juro-ot-10a", "Juro da dívida a 10 anos", "precos", " %", 1, -1],
  ["pt.europa.nivel-precos", "Preços face à UE (UE = 100)", "precos", "", 0, 0],
  ["pt.europa.pib-per-capita-ppc", "PIB por habitante face à UE", "economia", " %", 0, 1],
  ["pt.economia.produtividade", "Produtividade face à UE", "economia", " %", 1, 1],
  ["pt.economia.investimento-pib", "Investimento", "economia", " % do PIB", 1, 0],
  ["pt.economia.peso-industria", "Peso da indústria", "economia", " %", 1, 0],
  ["pt.economia.exportacoes-bens", "Exportações de bens", "economia", " M€", 0, 1, "soma"],
  ["pt.economia.importacoes-bens", "Importações de bens", "economia", " M€", 0, 0, "soma"],
  ["pt.economia.receitas-turismo", "Receitas do turismo", "economia", " M€", 0, 1, "soma"],
  ["pt.economia.remessas", "Remessas dos emigrantes", "economia", " M€", 0, 0, "soma"],
  ["pt.financas.divida-pib", "Dívida pública", "estado", " % do PIB", 1, -1],
  ["pt.financas.saldo-pib", "Saldo das contas públicas", "estado", " % do PIB", 1, 1],
  ["pt.financas.despesas", "Despesa pública", "estado", " % do PIB", 1, 0],
  ["pt.financas.carga-fiscal", "Carga fiscal", "estado", " % do PIB", 1, 0],
  ["pt.financas.impostos-bens-servicos", "Impostos sobre bens e serviços", "estado", " % do PIB", 1, 0],
  ["pt.financas.juros-pib", "Juros da dívida", "estado", " % do PIB", 1, -1],
  ["pt.financas.investimento", "Investimento público", "estado", " % do PIB", 1, 1],
  ["pt.financas.prestacoes-sociais", "Pensões e prestações sociais", "estado", " % do PIB", 1, 0],
  ["pt.justica.reclusos", "Pessoas presas", "justica", " mil", 1, 0],
  ["pt.justica.condenados", "Condenados em tribunal", "justica", "", 0, 0],
  ["pt.justica.processos-civeis-pendentes", "Processos cíveis à espera", "justica", " mil", 0, -1],
  ["pt.justica.duracao-processos-laborais", "Duração de um processo de trabalho", "justica", " meses", 0, -1],
  ["pt.justica.controlo-corrupcao", "Controlo da corrupção (0 a 100)", "justica", "", 0, 1],
  ["pt.transportes.autoestradas", "Autoestradas", "casa", " km", 0, 0],
  ["pt.transportes.rede-ferroviaria", "Rede ferroviária", "casa", " km", 0, 0],
  ["pt.transportes.automoveis", "Automóveis por mil habitantes", "casa", "", 0, 0],
  ["pt.transportes.passageiros-aeroportos", "Passageiros nos aeroportos", "casa", " milhões", 1, 0, "soma"],
  ["pt.energia.potencia-renovavel", "Potência renovável instalada", "energia", " MW", 0, 1],
  ["pt.energia.dependencia", "Dependência energética", "energia", " %", 1, -1],
  ["pt.ambiente.emissoes-gee", "Gases com efeito de estufa por habitante", "energia", " t", 1, -1],
  ["pt.ambiente.area-ardida", "Área ardida", "energia", " mil ha", 1, -1],
  ["pt.ambiente.residuos-urbanos", "Lixo por habitante", "energia", " kg", 0, 0],
  ["pt.ambiente.recolha-seletiva", "Lixo recolhido em separado", "energia", " %", 0, 1],
  ["pt.agricultura.emprego", "Pessoas a trabalhar na agricultura e pescas", "campo", " mil", 0, 0],
  ["pt.agricultura.pescadores", "Pescadores matriculados", "campo", "", 0, 0],
  ["pt.agricultura.capturas-pescado", "Peixe descarregado", "campo", " mil t", 0, 0],
  ["pt.agricultura.producao-vinho", "Vinho produzido", "campo", " milhões de hl", 1, 0],
  ["pt.agricultura.producao-azeite", "Azeite produzido", "campo", " milhões de hl", 2, 0],
  ["pt.cultura.espetadores-cinema", "Bilhetes de cinema", "cultura", " milhões", 1, 0],
  ["pt.cultura.espetadores-teatro", "Espetadores de teatro", "cultura", " milhões", 1, 0],
  ["pt.cultura.visitantes-museus", "Visitantes de museus", "cultura", " milhões", 1, 0],
];

const sufixo = (s: string) => s.replace(/ /g, NB);

/** Os valores de cada ano de uma série do site, e que valor é. */
function porAno(serie: string, soma: boolean) {
  const f = lerSerie(serie);
  if (!f) return null;
  const obs = f.observacoes.filter((o) => o.valor !== null) as { periodo: string; valor: number }[];
  if (!obs.length) return null;
  const valores: Record<number, number> = {};
  let qual = "";
  if (soma && f.frequencia === "mensal") {
    const meses: Record<number, number[]> = {};
    for (const o of obs) (meses[Number(o.periodo.slice(0, 4))] ??= []).push(o.valor);
    for (const [a, l] of Object.entries(meses)) if (l.length === 12) valores[Number(a)] = l.reduce((x, y) => x + y, 0);
    qual = "soma dos 12 meses";
  } else {
    for (const o of obs) {
      const ano = Number(o.periodo.slice(0, 4));
      if (f.frequencia === "anual" || f.frequencia === "letivo") valores[ano] = o.valor;
      else if (f.frequencia === "mensal" && o.periodo.endsWith("-12")) { valores[ano] = o.valor; qual = serie.endsWith(".media12") ? "" : "dezembro"; }
      else if (f.frequencia === "trimestral" && o.periodo.endsWith("Q4")) { valores[ano] = o.valor; qual = "4.º trimestre"; }
      else if (f.frequencia === "semestral" && o.periodo.endsWith("S1")) { valores[ano] = o.valor; qual = "1.º semestre"; }
    }
  }
  return Object.keys(valores).length ? { f, obs, valores, qual } : null;
}

/** Os indicadores do site, com o valor mais recente (para o cartão de partilha e a página inicial). */
export function indicadoresMaquina(): IndicadorMaquina[] {
  const out: IndicadorMaquina[] = [];
  for (const [serie, nome, grupo, suf, casas, sentido, soma] of DEFS) {
    const d = porAno(serie, soma === "soma");
    if (!d) continue;
    const ult = soma ? { valor: Object.values(d.valores).at(-1)!, periodo: String(Object.keys(d.valores).at(-1)) } : d.obs[d.obs.length - 1];
    const vs = Object.values(d.valores);
    out.push({
      id: serie, nome, grupo, sufixo: sufixo(suf), casas, sentido, href: d.f.slug ? `/indicadores/${d.f.slug}` : null, qual: d.qual, valores: d.valores,
      agora: { v: ult.valor, quando: soma ? ult.periodo : periodoLongo(ult.periodo, d.f.frequencia) }, min: Math.min(...vs), max: Math.max(...vs),
    });
  }
  return out;
}

interface Bruto {
  piramides: { anos: number[]; grupos: string[]; h: number[][]; m: number[][] };
  mundial: Record<string, { n: string; s: string; c: number; g: string; b: Sentido; v: Record<string, number> }>;
}
/** Séries do Banco Mundial que repetem um indicador do site: só entram onde o do site não existe. */
const REPETIDAS = new Set(["SP.POP.TOTL", "SP.DYN.CDRT.IN", "SH.MED.PHYS.ZS", "SH.MED.BEDS.ZS", "SP.ADO.TFRT", "FP.CPI.TOTL.ZG", "SP.DYN.TFRT.IN", "BX.TRF.PWKR.DT.GD.ZS"]);
const GRUPO_WB: Record<string, string> = { "AG.LND.ARBL.ZS": "campo", "AG.YLD.CREL.KG": "campo", "AG.LND.FRST.ZS": "campo", "SL.AGR.EMPL.ZS": "campo" };

function linha(valores: Record<number, number>, casas: number): { de: number; v: (number | null)[] } {
  const anos = Object.keys(valores).map(Number).filter((a) => a >= PRIMEIRO_ANO_MAQUINA);
  const de = Math.min(...anos), ate = Math.max(...anos);
  const p = 10 ** Math.max(casas, 0);
  return { de, v: Array.from({ length: ate - de + 1 }, (_, i) => (valores[de + i] === undefined ? null : Math.round(valores[de + i] * p) / p)) };
}

function politicaDoAno(ano: number): PoliticaAno {
  const d = dadosDemocracia();
  const no = (x: { inicio: string; fim: string | null }) => x.inicio.slice(0, 4) <= String(ano) && (!x.fim || x.fim.slice(0, 4) >= String(ano));
  const TITULO: Record<TipoNacional, string> = { legislativas: "Legislativas", presidenciais: "Presidenciais", europeias: "Europeias" } as Record<TipoNacional, string>;
  const eleicoes = (["legislativas", "presidenciais", "europeias"] as TipoNacional[]).flatMap((t) => nacionais(t).eleicoes.filter((e) => e.data.startsWith(String(ano))).map((e) => {
    const pr = t === "presidenciais" ? e.id : undefined;
    const volta = /-(\d)$/.exec(e.id)?.[1];
    return {
      titulo: `${TITULO[t]}${volta ? `, ${volta}.ª volta` : ""}`, data: e.data, href: `/eleicoes/${t}`,
      primeiros: candidaturas(e.total, pr).slice(0, 3).map((c) => ({ nome: c.sigla, pct: Math.round(c.pct * 10) / 10, cor: c.cores[0] ?? "var(--tinta-3)" })),
    };
  })).sort((a, b) => (a.data < b.data ? -1 : 1));
  return {
    governos: d.governos.filter(no).map((g) => ({ pm: g.pm, nome: nomeGoverno(g), de: g.inicio, ate: g.fim, partidos: g.partidos.map((p) => ({ sigla: partido(p).sigla, cor: partido(p).claro })) })),
    presidentes: d.presidentes.filter(no).map((p) => p.nome),
    eleicoes,
  };
}

let cache: DadosMaquina | null | undefined;
export function dadosMaquina(): DadosMaquina | null {
  if (cache !== undefined) return cache;
  const f = path.join(process.cwd(), "..", "data", "temas", "maquina.json");
  if (!existsSync(f)) return (cache = null);
  const bruto = JSON.parse(readFileSync(f, "utf-8")) as Bruto;
  const series: SerieMaquina[] = [];
  const fontes = new Set<string>();
  for (const i of indicadoresMaquina()) {
    const fonte = lerSerie(i.id)!.fonte.entidade;
    fontes.add(fonte);
    if (!Object.keys(i.valores).some((a) => Number(a) >= PRIMEIRO_ANO_MAQUINA)) continue;
    series.push({ id: i.id, n: i.nome, g: i.grupo, s: i.sufixo, c: i.casas, h: i.href, q: i.qual, b: i.sentido, f: fonte, ...linha(i.valores, i.casas) });
  }
  for (const [cod, s] of Object.entries(bruto.mundial)) {
    if (REPETIDAS.has(cod)) continue;
    const suf = s.s && !/^(%|‰)/.test(s.s) ? ` ${s.s}` : s.s ? ` ${s.s}` : "";
    const milhoes = cod === "IS.AIR.PSGR";
    const valores = Object.fromEntries(Object.entries(s.v).map(([a, v]) => [a, milhoes ? v / 1e6 : v])) as Record<number, number>;
    series.push({ id: cod, n: s.n, g: GRUPO_WB[cod] ?? s.g, s: sufixo(milhoes ? " milhões" : suf), c: milhoes ? 1 : s.c, h: null, q: "", b: s.b, f: "Banco Mundial", ...linha(valores, milhoes ? 1 : s.c) });
  }
  fontes.add("Banco Mundial"); fontes.add("Eurostat");
  const inf = porAno("pt.precos.ipc.media12", false);
  const ultimo = bruto.piramides.anos.at(-1)!;
  const politica: Record<number, PoliticaAno> = {};
  for (let a = 1974; a <= new Date().getUTCFullYear(); a++) politica[a] = politicaDoAno(a);
  return (cache = {
    primeiro: PRIMEIRO_ANO_MAQUINA, ultimo, series, piramides: bruto.piramides, politica,
    inflacao: Object.fromEntries(Object.entries(inf?.valores ?? {}).filter(([a]) => Number(a) > PRIMEIRO_ANO_MAQUINA)), fontes: [...fontes],
  });
}
