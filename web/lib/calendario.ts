/**
 * Feriados, dias úteis, fins de semana prolongados e mudanças da hora em Portugal.
 *
 * Não há aqui estatísticas: são as regras da lei, aplicadas a cada ano.
 *  - Feriados obrigatórios: Código do Trabalho, artigo 234.º (Lei n.º 7/2009, com a redação da
 *    Lei n.º 8/2016, que repôs o Corpo de Deus, o 5 de Outubro, o 1 de Novembro e o 1 de Dezembro).
 *  - Feriados facultativos: artigo 235.º (terça-feira de Carnaval e feriado municipal).
 *  - Feriados regionais: Açores, Decreto Regional n.º 13/80/A (Segunda-feira do Espírito Santo);
 *    Madeira, Decreto Regional n.º 27/79/M e Decreto Legislativo Regional n.º 1/89/M (1 de julho),
 *    Decreto Legislativo Regional n.º 18/2002/M (26 de dezembro) e n.º 17/2024/M (2 de abril, desde 2025).
 *  - Feriados municipais: fixados por cada assembleia municipal (Lei n.º 75/2013, artigo 25.º,
 *    n.º 2, alínea m)); a lista dos 308 concelhos está em lib/feriados-municipais.json.
 *  - Hora legal: Decreto-Lei n.º 17/96 e Diretiva 2000/84/CE (a hora de verão começa no último
 *    domingo de março e acaba no último domingo de outubro, à 1h00 UTC).
 *
 * As datas são texto "AAAA-MM-DD" e as contas fazem-se em UTC, para não dependerem do fuso
 * horário de quem abre a página. Corre no servidor e no browser.
 */

export type TipoFeriado = "nacional" | "regional" | "municipal" | "facultativo";
export type Regiao = "continente" | "acores" | "madeira";

export interface Feriado {
  data: string;
  nome: string;
  tipo: TipoFeriado;
  /** Base legal ou origem, para mostrar ao lado. */
  base: string;
  nota?: string;
}

/** Regra de um feriado municipal (ver lib/feriadosMunicipais.ts). */
export type RegraData =
  | { tipo: "fixa"; mes: number; dia: number }
  | { tipo: "pascoa"; desvio: number }
  /** O `ordem`-ésimo `diaSemana` (0 = domingo) do mês (-1 = o último), mais `desvio` dias. */
  | { tipo: "semana"; mes: number; ordem: number; diaSemana: number; desvio: number }
  /** Datas dadas ano a ano pela fonte, quando não seguem nenhuma regra fixa. */
  | { tipo: "datas"; datas: Record<string, string> };

export interface FeriadoMunicipal {
  codigo: string;        // código do concelho (DTMN, ex.: "1106" = Lisboa)
  concelho: string;
  regiao: Regiao;
  nome: string;          // ex.: "Santo António"
  regra: RegraData;
}

const DIA = 86_400_000;
export const DIAS_SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
export const DIAS_SEMANA_CURTOS = ["dom.", "seg.", "ter.", "qua.", "qui.", "sex.", "sáb."];
export const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

// --- Datas ---------------------------------------------------------------------------

export function iso(ano: number, mes: number, dia: number): string {
  return new Date(Date.UTC(ano, mes - 1, dia)).toISOString().slice(0, 10);
}
export function paraMs(d: string): number {
  return Date.parse(`${d}T00:00:00Z`);
}
export function deMs(t: number): string {
  return new Date(t).toISOString().slice(0, 10);
}
export function somar(d: string, dias: number): string {
  return deMs(paraMs(d) + dias * DIA);
}
export function diaDaSemana(d: string): number {
  return new Date(paraMs(d)).getUTCDay();
}
export function diasEntre(a: string, b: string): number {
  return Math.round((paraMs(b) - paraMs(a)) / DIA);
}
/** "sexta-feira, 3 de abril" (com o ano, se pedido). */
export function dataExtenso(d: string, comAno = false): string {
  const [a, m, dd] = d.split("-").map(Number);
  return `${DIAS_SEMANA[diaDaSemana(d)]}, ${dd} de ${MESES[m - 1]}${comAno ? ` de ${a}` : ""}`;
}
export function dataCurtaPt(d: string, comAno = false): string {
  const [a, m, dd] = d.split("-").map(Number);
  return `${dd} de ${MESES[m - 1]}${comAno ? ` de ${a}` : ""}`;
}

export const MESES_CURTOS = ["jan.", "fev.", "mar.", "abr.", "maio", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
/** "24 dez." (com o ano: "24 dez. 2026"). */
export function dataAbrev(d: string, comAno = false): string {
  const [a, m, dd] = d.split("-").map(Number);
  return `${dd} ${MESES_CURTOS[m - 1]}${comAno ? ` ${a}` : ""}`;
}
/** "19 a 28 mar.", "28 maio a 3 jun.", "24 dez. 2026 a 3 jan. 2027" (com o ano no fim, se pedido). */
export function periodoAbrev(a: string, b: string, comAno = false): string {
  if (a === b) return dataAbrev(a, comAno);
  if (a.slice(0, 4) !== b.slice(0, 4)) return `${dataAbrev(a, true)} a ${dataAbrev(b, true)}`;
  const fimTxt = dataAbrev(b, comAno);
  return a.slice(0, 7) === b.slice(0, 7) ? `${Number(a.slice(8))} a ${fimTxt}` : `${dataAbrev(a)} a ${fimTxt}`;
}
/** Segunda-feira da semana de uma data (as semanas começam à segunda). */
export function segundaDaSemana(d: string): string {
  return somar(d, -((diaDaSemana(d) + 6) % 7));
}
/** Instante exato de uma mudança da hora (01:00 UTC desse domingo). */
export function instanteDaMudanca(m: { data: string }): number {
  return Date.parse(`${m.data}T01:00:00Z`);
}

/** Hoje, em Lisboa. */
export function hojeLisboa(agora = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
}

/** Domingo de Páscoa (calendário gregoriano; algoritmo de Meeus, Jones e Butcher). */
export function pascoa(ano: number): string {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return iso(ano, mes, dia);
}

/** A data de uma regra num ano (null se a regra não der data nesse ano). */
export function dataDaRegra(r: RegraData, ano: number): string | null {
  switch (r.tipo) {
    case "fixa":
      return iso(ano, r.mes, r.dia);
    case "pascoa":
      return somar(pascoa(ano), r.desvio);
    case "semana": {
      let base: string;
      if (r.ordem > 0) {
        const primeiro = iso(ano, r.mes, 1);
        const ate = (r.diaSemana - diaDaSemana(primeiro) + 7) % 7;
        base = somar(primeiro, ate + (r.ordem - 1) * 7);
      } else {
        const ultimo = somar(iso(ano, r.mes + 1, 1), -1);
        const volta = (diaDaSemana(ultimo) - r.diaSemana + 7) % 7;
        base = somar(ultimo, -volta);
      }
      return somar(base, r.desvio);
    }
    case "datas":
      return r.datas[String(ano)] ?? null;
  }
}

// --- Feriados --------------------------------------------------------------------------

const CT234 = "Código do Trabalho, artigo 234.º";
const CT235 = "Código do Trabalho, artigo 235.º";

export function feriadosNacionais(ano: number): Feriado[] {
  const p = pascoa(ano);
  return [
    { data: iso(ano, 1, 1), nome: "Ano Novo", tipo: "nacional", base: CT234 },
    { data: somar(p, -2), nome: "Sexta-feira Santa", tipo: "nacional", base: CT234, nota: "Pode ser observado noutro dia com significado local no período da Páscoa." },
    { data: p, nome: "Domingo de Páscoa", tipo: "nacional", base: CT234 },
    { data: iso(ano, 4, 25), nome: "Dia da Liberdade", tipo: "nacional", base: CT234 },
    { data: iso(ano, 5, 1), nome: "Dia do Trabalhador", tipo: "nacional", base: CT234 },
    { data: somar(p, 60), nome: "Corpo de Deus", tipo: "nacional", base: CT234 },
    { data: iso(ano, 6, 10), nome: "Dia de Portugal, de Camões e das Comunidades Portuguesas", tipo: "nacional", base: CT234 },
    { data: iso(ano, 8, 15), nome: "Assunção de Nossa Senhora", tipo: "nacional", base: CT234 },
    { data: iso(ano, 10, 5), nome: "Implantação da República", tipo: "nacional", base: CT234 },
    { data: iso(ano, 11, 1), nome: "Dia de Todos os Santos", tipo: "nacional", base: CT234 },
    { data: iso(ano, 12, 1), nome: "Restauração da Independência", tipo: "nacional", base: CT234 },
    { data: iso(ano, 12, 8), nome: "Imaculada Conceição", tipo: "nacional", base: CT234 },
    { data: iso(ano, 12, 25), nome: "Natal", tipo: "nacional", base: CT234 },
  ];
}

export function carnaval(ano: number): Feriado {
  return {
    data: somar(pascoa(ano), -47), nome: "Carnaval", tipo: "facultativo", base: CT235,
    nota: "Não é feriado obrigatório: só é dia de descanso quando a convenção coletiva, o contrato ou o empregador o preveem.",
  };
}

export function feriadosRegionais(ano: number, regiao: Regiao): Feriado[] {
  if (regiao === "acores") {
    return [{ data: somar(pascoa(ano), 50), nome: "Dia da Região Autónoma dos Açores (Segunda-feira do Espírito Santo)", tipo: "regional", base: "Decreto Regional n.º 13/80/A" }];
  }
  if (regiao === "madeira") {
    const res: Feriado[] = [];
    if (ano >= 2025) res.push({ data: iso(ano, 4, 2), nome: "Dia da Autonomia", tipo: "regional", base: "Decreto Legislativo Regional n.º 17/2024/M" });
    res.push(
      { data: iso(ano, 7, 1), nome: "Dia da Região Autónoma da Madeira e das Comunidades Madeirenses", tipo: "regional", base: "Decreto Regional n.º 27/79/M e Decreto Legislativo Regional n.º 1/89/M" },
      { data: iso(ano, 12, 26), nome: "Primeira Oitava", tipo: "regional", base: "Decreto Legislativo Regional n.º 18/2002/M" },
    );
    return res;
  }
  return [];
}

export interface Escolha {
  regiao: Regiao;
  municipal?: FeriadoMunicipal | null;
  /** Conta a terça-feira de Carnaval como dia de descanso. */
  comCarnaval: boolean;
}

/**
 * Os feriados de um ano para quem vive (ou trabalha) num sítio. O Carnaval entra sempre na lista,
 * como facultativo; `diasDeDescanso` só o conta quando `comCarnaval`.
 */
export function feriadosDoAno(ano: number, e: Escolha): Feriado[] {
  const lista: Feriado[] = [...feriadosNacionais(ano), carnaval(ano), ...feriadosRegionais(ano, e.regiao)];
  if (e.municipal) {
    const d = dataDaRegra(e.municipal.regra, ano);
    if (d) lista.push({ data: d, nome: `${e.municipal.nome} (feriado municipal, ${e.municipal.concelho})`, tipo: "municipal", base: CT235 });
  }
  return lista.sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
}

/** Os dias de descanso (feriados que contam) de um ano, por data. Fins de semana à parte. */
export function diasDeDescanso(ano: number, e: Escolha): Map<string, Feriado[]> {
  const m = new Map<string, Feriado[]>();
  for (const f of feriadosDoAno(ano, e)) {
    if (f.tipo === "facultativo" && !e.comCarnaval) continue;
    m.set(f.data, [...(m.get(f.data) ?? []), f]);
  }
  return m;
}

export function fimDeSemana(d: string): boolean {
  const w = diaDaSemana(d);
  return w === 0 || w === 6;
}

/** Dias úteis de cada mês (segunda a sexta que não sejam feriado). */
export function diasUteisPorMes(ano: number, e: Escolha): { mes: number; uteis: number; feriadosEmDiaUtil: number }[] {
  const descanso = diasDeDescanso(ano, e);
  return MESES.map((_, k) => {
    let uteis = 0, fer = 0;
    for (let d = iso(ano, k + 1, 1); d.startsWith(`${ano}-${String(k + 1).padStart(2, "0")}`); d = somar(d, 1)) {
      if (fimDeSemana(d)) continue;
      if (descanso.has(d)) fer++;
      else uteis++;
    }
    return { mes: k + 1, uteis, feriadosEmDiaUtil: fer };
  });
}

// --- Fins de semana prolongados e pontes ----------------------------------------------------

export interface Folga {
  inicio: string;
  fim: string;
  dias: number;
  /** Dias de férias a marcar para a ter (vazio num fim de semana prolongado). */
  ferias: string[];
  feriados: Feriado[];
}

/** Os feriados que contam entre duas datas (junta os anos vizinhos, para as folgas que passam de um ano para o outro). */
export function descansoEntre(inicio: string, fim: string, e: Escolha): Map<string, Feriado[]> {
  const m = new Map<string, Feriado[]>();
  for (let a = Number(inicio.slice(0, 4)) - 1; a <= Number(fim.slice(0, 4)) + 1; a++) {
    for (const [d, f] of diasDeDescanso(a, e)) m.set(d, f);
  }
  return m;
}

/** Sequências de 3 ou mais dias seguidos de descanso, sem gastar férias, que incluem um feriado. */
export function finsDeSemanaProlongados(ano: number, e: Escolha): Folga[] {
  const descanso = descansoEntre(iso(ano, 1, 1), iso(ano, 12, 31), e);
  const livre = (d: string) => fimDeSemana(d) || descanso.has(d);
  const res: Folga[] = [];
  for (let d = iso(ano, 1, 1); d <= iso(ano, 12, 31); d = somar(d, 1)) {
    if (!livre(d) || livre(somar(d, -1))) continue;
    let fim = d;
    while (livre(somar(fim, 1))) fim = somar(fim, 1);
    const dias = diasEntre(d, fim) + 1;
    const feriados = intervalo(d, fim).flatMap((x) => descanso.get(x) ?? []);
    if (dias >= 3 && feriados.length) res.push({ inicio: d, fim, dias, ferias: [], feriados });
    d = fim;
  }
  return res;
}

/** Pontes: um só dia de férias que junta um feriado a um fim de semana (ou a outro feriado). */
export function pontes(ano: number, e: Escolha): Folga[] {
  const descanso = descansoEntre(iso(ano, 1, 1), iso(ano, 12, 31), e);
  const livre = (d: string) => fimDeSemana(d) || descanso.has(d);
  const res: Folga[] = [];
  for (let d = iso(ano, 1, 1); d <= iso(ano, 12, 31); d = somar(d, 1)) {
    if (livre(d) || !livre(somar(d, -1)) || !livre(somar(d, 1))) continue;
    let ini = somar(d, -1), fim = somar(d, 1);
    while (livre(somar(ini, -1))) ini = somar(ini, -1);
    while (livre(somar(fim, 1))) fim = somar(fim, 1);
    const feriados = intervalo(ini, fim).flatMap((x) => descanso.get(x) ?? []);
    if (!feriados.length) continue;
    res.push({ inicio: ini, fim, dias: diasEntre(ini, fim) + 1, ferias: [d], feriados });
  }
  return res;
}

export function intervalo(a: string, b: string): string[] {
  const res: string[] = [];
  for (let d = a; d <= b; d = somar(d, 1)) res.push(d);
  return res;
}

/** O próximo feriado (a partir de hoje, inclusive) para uma escolha. */
export function proximoFeriado(hoje: string, e: Escolha): Feriado | null {
  const ano = Number(hoje.slice(0, 4));
  for (const a of [ano, ano + 1]) {
    const f = feriadosDoAno(a, e).find((x) => x.data >= hoje && (x.tipo !== "facultativo" || e.comCarnaval));
    if (f) return f;
  }
  return null;
}

// --- Planeador de férias ------------------------------------------------------------------

export interface PlanoFerias extends Folga {
  /** Dias de descanso por cada dia de férias gasto. */
  rendimento: number;
}

/**
 * As melhores sequências de dias seguidos de descanso dentro de [inicio, fim], gastando no máximo
 * `diasFerias` dias úteis de férias. Cada opção junta os dias de férias a marcar aos fins de semana
 * e feriados à volta (que podem ficar fora do período escolhido, porque não gastam férias).
 * Ordena por total de dias seguidos e, em empate, pelos que gastam menos férias; não repete
 * opções que se sobrepõem a uma melhor.
 */
export function planearFerias(inicio: string, fim: string, diasFerias: number, e: Escolha, maximo = 5): PlanoFerias[] {
  if (inicio > fim || diasFerias < 1) return [];
  const descanso = descansoEntre(inicio, fim, e);
  const livre = (d: string) => fimDeSemana(d) || descanso.has(d);
  const dias = intervalo(inicio, fim);
  const uteis = dias.filter((d) => !livre(d));
  if (!uteis.length) return [];
  const candidatos: PlanoFerias[] = [];
  const vistos = new Set<string>();
  // Janela deslizante sobre os dias úteis: de uteis[i] a uteis[j], com j - i + 1 <= diasFerias.
  for (let i = 0; i < uteis.length; i++) {
    const j = Math.min(uteis.length - 1, i + diasFerias - 1);
    // Os dias úteis i..j têm de ser seguidos entre si (sem outro dia útil pelo meio): são-no, porque a lista os tem por ordem.
    let ini = uteis[i], fimP = uteis[j];
    while (livre(somar(ini, -1))) ini = somar(ini, -1);
    while (livre(somar(fimP, 1))) fimP = somar(fimP, 1);
    const chave = `${ini}|${fimP}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    const ferias = uteis.slice(i, j + 1);
    const total = diasEntre(ini, fimP) + 1;
    const feriados = intervalo(ini, fimP).flatMap((x) => descanso.get(x) ?? []);
    candidatos.push({ inicio: ini, fim: fimP, dias: total, ferias, feriados, rendimento: total / ferias.length });
  }
  candidatos.sort((a, b) => b.dias - a.dias || a.ferias.length - b.ferias.length || (a.inicio < b.inicio ? -1 : 1));
  const escolhidos: PlanoFerias[] = [];
  for (const c of candidatos) {
    if (escolhidos.some((x) => !(c.fim < x.inicio || c.inicio > x.fim))) continue;
    escolhidos.push(c);
    if (escolhidos.length >= maximo) break;
  }
  return escolhidos;
}

// --- Plano de férias em vários períodos ------------------------------------------------------

export interface PlanoOtimo {
  /** Os períodos, por ordem de datas (cada um com os dias de férias a marcar e os dias seguidos de descanso). */
  periodos: PlanoFerias[];
  /** Soma dos dias seguidos de descanso de todos os períodos. */
  descanso: number;
  /** Dias de férias usados (no máximo os pedidos). */
  ferias: number;
}

/**
 * O melhor plano de férias com `nPeriodos` períodos separados, cada um com pelo menos `minimo` dias
 * úteis de férias seguidos, gastando no máximo `diasFerias` dias de férias dentro de [inicio, fim].
 * Com `umLongo` (por exemplo 10), pelo menos um dos períodos tem de ter esse número de dias úteis
 * seguidos: é a regra do Código do Trabalho para as férias repartidas (artigo 241.º, n.º 8).
 *
 * "Melhor" significa o maior número total de dias de descanso (os dias de férias mais os fins de
 * semana e os feriados que ficam colados a cada período); em empate, o que gasta menos dias de férias
 * e, depois, o que começa mais cedo. Os períodos têm de ficar separados por pelo menos um dia útil de
 * trabalho; se não, seriam um só.
 *
 * A solução é exata (programação dinâmica sobre os dias úteis do período): para cada número de
 * períodos k, cada dia útil j, cada total de dias de férias n e se já há um período longo, guarda-se
 * o melhor descanso possível com k períodos que acabam até ao dia útil j. Um período é sempre um bloco
 * de dias úteis seguidos (um buraco no meio partia-o em dois). São 2 × K × M × N × N passos (para dois
 * anos, 6 períodos e 30 dias: uns seis milhões de contas, poucos milissegundos).
 */
export function otimizarFerias(inicio: string, fim: string, diasFerias: number, nPeriodos: number, minimo: number, e: Escolha, umLongo = 0): PlanoOtimo | null {
  const longo = Math.max(umLongo, minimo);
  if (inicio > fim || diasFerias < 1 || nPeriodos < 1 || minimo < 1 || longo + (nPeriodos - 1) * minimo > diasFerias) return null;
  const descanso = descansoEntre(inicio, fim, e);
  const livre = (d: string) => fimDeSemana(d) || descanso.has(d);
  const uteis = intervalo(inicio, fim).filter((d) => !livre(d));
  const M = uteis.length;
  if (M < longo + (nPeriodos - 1) * minimo) return null;
  // O descanso de um bloco de dias úteis [i, j] vai do dia a seguir ao dia útil anterior até ao dia
  // antes do dia útil seguinte (fora do período escolhido, conta-se até ao primeiro dia útil).
  const dia = (d: string) => Math.round(paraMs(d) / DIA);
  const antes = (i: number) => {
    if (i > 0) return dia(uteis[i - 1]) + 1;
    let d = uteis[0];
    while (livre(somar(d, -1))) d = somar(d, -1);
    return dia(d);
  };
  const depois = (j: number) => {
    if (j < M - 1) return dia(uteis[j + 1]) - 1;
    let d = uteis[M - 1];
    while (livre(somar(d, 1))) d = somar(d, 1);
    return dia(d);
  };
  const ini = Array.from({ length: M }, (_, i) => antes(i));
  const fimB = Array.from({ length: M }, (_, j) => depois(j));

  const K = nPeriodos, N = Math.min(diasFerias, M);
  const NADA = -1;
  // melhor[k][b][j][n]: k períodos, todos nos primeiros j dias úteis, n dias de férias gastos e
  // b = 1 se um deles já tem `longo` dias (ou mais). j de 0 a M.
  const tam = (M + 1) * (N + 1);
  const at = (j: number, n: number) => j * (N + 1) + n;
  const melhor = Array.from({ length: K + 1 }, () => [new Int32Array(tam).fill(NADA), new Int32Array(tam).fill(NADA)]);
  // Para refazer o plano: o tamanho do período que acaba no dia útil j (0 se nenhum) e o b de antes
  const escolha = Array.from({ length: K + 1 }, () => [new Int16Array(tam), new Int16Array(tam)]);
  const bAntes = Array.from({ length: K + 1 }, () => [new Int8Array(tam), new Int8Array(tam)]);
  for (let j = 0; j <= M; j++) melhor[0][0][at(j, 0)] = 0;
  for (let k = 1; k <= K; k++) {
    for (let b = 0; b <= 1; b++) {
      const atual = melhor[k][b], esc = escolha[k][b], ba = bAntes[k][b];
      for (let j = 1; j <= M; j++) {
        for (let n = 0; n <= N; n++) {
          let v = atual[at(j - 1, n)], c0 = 0, b0 = 0;
          // Um período que acaba no dia útil j (índice j - 1) com c dias de férias
          const maxC = Math.min(n - (k - 1) * minimo, j);
          for (let c = minimo; c <= maxC; c++) {
            const s = j - c; // índice (a contar de 0) do primeiro dia útil do período
            if (s === 0 && k > 1) continue;
            const prefixo = s >= 1 ? s - 1 : 0; // o dia útil s - 1 fica a trabalhar
            const comprido = c >= longo;
            // De onde se pode vir: se este período é longo, de b = 0 ou 1; se não, só do mesmo b
            for (let bp = 0; bp <= 1; bp++) {
              if ((bp === 1 || comprido ? 1 : 0) !== b) continue;
              const base = melhor[k - 1][bp][at(prefixo, n - c)];
              if (base === NADA) continue;
              const total = base + (fimB[j - 1] - ini[s] + 1);
              if (total > v) { v = total; c0 = c; b0 = bp; }
            }
          }
          atual[at(j, n)] = v;
          esc[at(j, n)] = c0;
          ba[at(j, n)] = b0;
        }
      }
    }
  }
  // O melhor total com um período longo; em empate, menos dias de férias
  const fimTab = melhor[K][1];
  let nBest = -1;
  for (let n = 0; n <= N; n++) {
    const v = fimTab[at(M, n)];
    if (v !== NADA && (nBest < 0 || v > fimTab[at(M, nBest)])) nBest = n;
  }
  if (nBest < 0) return null;
  // Refazer os períodos, de trás para a frente
  const blocos: [number, number][] = [];
  let k = K, b = 1, j = M, n = nBest;
  while (k > 0) {
    const c = escolha[k][b][at(j, n)];
    if (c === 0) { j--; continue; }
    const s = j - c;
    const bp = bAntes[k][b][at(j, n)];
    blocos.push([s, j - 1]);
    n -= c;
    j = s >= 1 ? s - 1 : 0;
    k--;
    b = bp;
  }
  blocos.reverse();
  const desdeDia = (x: number) => deMs(x * DIA);
  const periodos = blocos.map(([a0, t]) => {
    const a = desdeDia(ini[a0]), fimP = desdeDia(fimB[t]);
    const ferias = uteis.slice(a0, t + 1);
    const total = fimB[t] - ini[a0] + 1;
    return { inicio: a, fim: fimP, dias: total, ferias, feriados: intervalo(a, fimP).flatMap((x) => descanso.get(x) ?? []), rendimento: total / ferias.length };
  });
  return { periodos, descanso: fimTab[at(M, nBest)], ferias: nBest };
}

// --- Mudança da hora -----------------------------------------------------------------------

export interface MudancaHora {
  data: string;           // domingo
  verao: boolean;         // true = começa a hora de verão (adianta)
  utc: string;            // "01:00"
  continente: { de: string; para: string };
  madeira: { de: string; para: string };
  acores: { de: string; para: string };
}

function ultimoDomingo(ano: number, mes: number): string {
  return dataDaRegra({ tipo: "semana", mes, ordem: -1, diaSemana: 0, desvio: 0 }, ano) as string;
}

export function mudancasDaHora(ano: number): MudancaHora[] {
  return [
    { data: ultimoDomingo(ano, 3), verao: true, utc: "01:00", continente: { de: "01:00", para: "02:00" }, madeira: { de: "01:00", para: "02:00" }, acores: { de: "00:00", para: "01:00" } },
    { data: ultimoDomingo(ano, 10), verao: false, utc: "01:00", continente: { de: "02:00", para: "01:00" }, madeira: { de: "02:00", para: "01:00" }, acores: { de: "01:00", para: "00:00" } },
  ];
}

/** As próximas `n` mudanças da hora a partir de um instante (a mudança é à 1h00 UTC desse domingo). */
export function proximasMudancas(agora: Date, n = 4): MudancaHora[] {
  const res: MudancaHora[] = [];
  for (let a = agora.getUTCFullYear(); res.length < n; a++) {
    for (const m of mudancasDaHora(a)) {
      if (Date.parse(`${m.data}T01:00:00Z`) > agora.getTime()) res.push(m);
      if (res.length >= n) break;
    }
  }
  return res;
}
