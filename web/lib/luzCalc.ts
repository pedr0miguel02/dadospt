/**
 * A conta da luz, como o simulador da ERSE a faz: potência e energia de um ano, mais os impostos (ERSE, manual do simulador, junho de 2026,
 * «Pressupostos considerados»). testes/luz.test.mjs compara o resultado com 378 resultados do próprio simulador.
 *
 * - Preços sem IVA, com a tarifa de acesso às redes já dentro.
 * - IVA: 6 % na parte fixa das redes até 3,45 kVA; 6 % na energia dos primeiros 200 kWh de cada 30 dias (300 numa família de cinco ou mais, Lei n.º 19/2022),
 *   até 6,9 kVA; 23 % no resto; 6 % na contribuição para o audiovisual (Decreto‑Lei n.º 60/2019, Lei n.º 38/2024).
 * - Imposto especial de consumo: 0,001 € por kWh (Portaria n.º 320‑D/2011). Contribuição para o audiovisual: 2,85 € por mês (Lei n.º 30/2003).
 * - A taxa da DGEG (uns cêntimos por mês) não entra, como no simulador.
 */
export const IEC = 0.001, CAV = 2.85, CAV_SOCIAL = 1, IVA = 0.23, IVA_BAIXO = 0.06, DIAS = 365;

export interface Quadro { regulada: { fixo: number[]; baixa: number[]; alta: number[] }; acesso: { fixo: number[]; energia: number[] }; social: { fixo: number[]; energia: number[] } }
export interface TabelaOferta { /** €/dia em cada potência (sem IVA). */ f: (number | null)[]; /** [índice da potência a partir da qual vale, €/kWh de cada período]. */ e: number[][] }
export interface Oferta {
  c: string; id: string; n: string; p: Record<string, TabelaOferta>; ini?: string; fim?: string; dur?: number;
  /** Serviços obrigatórios, €/ano com IVA. */ servicos?: number;
  /** Descontos de todos os clientes e só dos novos: [€/ano com IVA, % da potência, % da energia, €/kWh]. */ todos?: number[]; novos?: number[];
  max?: number; min?: number; fid?: boolean; ren?: boolean; res?: boolean; idx?: boolean; pag?: string; fat?: string; txt?: string; cond?: string; srv?: string; link?: string;
}
export type Contagem = 1 | 2 | 3;
export interface Perfil {
  /** Índice em POTENCIAS. */ pot: number; contagem: Contagem;
  /** kWh por ano em cada período: [tudo], [fora de vazio, vazio] ou [ponta, cheias, vazio]. */ kwh: number[];
  numerosa?: boolean; social?: boolean;
}
export interface Conta {
  /** As três partes, com o IVA de cada uma à parte; e o total do 1.º ano e dos seguintes. */
  redes: number; energia: number; impostos: number; servicos: number; descontos: number; total: number; depois: number;
  iva: number; iec: number; cav: number; fixo: number; variavel: number;
}

/** Os preços de uma oferta para uma potência: [€/dia, [€/kWh de cada período]], ou null se não existir. */
export function precos(o: Oferta, pot: number, contagem: Contagem): [number, number[]] | null {
  const t = o.p[contagem], f = t?.f[pot];
  if (f === null || f === undefined) return null;
  let e = t.e[0];
  for (const x of t.e) if (x[0] <= pot) e = x;
  return [f, e.slice(1)];
}

/** A conta de um ano com estes preços. */
export function conta(fixoDia: number, energia: number[], p: Perfil, q: Quadro, o: Pick<Oferta, "servicos" | "todos" | "novos"> = {}): Conta {
  const soma = p.kwh.reduce((a, b) => a + b, 0), social = !!p.social && p.pot <= 5;
  const acE = p.contagem === 1 ? [q.acesso.energia[0]] : p.contagem === 2 ? q.acesso.energia.slice(1, 3) : q.acesso.energia.slice(3, 6);
  const dE = p.contagem === 1 ? [q.social.energia[0]] : p.contagem === 2 ? q.social.energia.slice(1, 3) : q.social.energia.slice(3, 6);
  const vezes = (l: number[]) => l.reduce((a, x, k) => a + x * (p.kwh[k] ?? 0), 0);
  // Os descontos em percentagem fazem-se sobre o preço normal, mesmo com tarifa social
  const fixo0 = fixoDia * DIAS, var0 = vezes(energia);
  const fixo = fixo0 - (social ? q.social.fixo[p.pot] * DIAS : 0), variavel = var0 - (social ? vezes(dE) : 0);
  const redeFixa = (q.acesso.fixo[p.pot] - (social ? q.social.fixo[p.pot] : 0)) * DIAS, redeVar = vezes(acE) - (social ? vezes(dE) : 0);
  const baixa = p.pot <= 5 && soma > 0 ? Math.min(1, (((p.numerosa ? 300 : 200) * DIAS) / 30) / soma) : 0, taxa = IVA_BAIXO * baixa + IVA * (1 - baixa);
  const iec = social ? 0 : IEC * soma, cav = (social ? CAV_SOCIAL : CAV) * 12;
  const iva = redeFixa * (p.pot <= 2 ? IVA_BAIXO : IVA) + (fixo - redeFixa) * IVA + variavel * taxa + iec * IVA + cav * IVA_BAIXO;
  // [€/ano com IVA, % da potência, % da energia, €/kWh]; este último, o simulador desconta-o também no imposto especial
  const desconto = (d?: number[]) => (d ? d[0] + d[1] * fixo0 * (1 + IVA) + d[2] * var0 * (1 + taxa) + d[3] * soma * (2 + taxa) : 0);
  const todos = desconto(o.todos), novos = desconto(o.novos), servicos = o.servicos ?? 0;
  const base = fixo + variavel + iva + iec + cav + servicos - todos;
  return { redes: redeFixa + redeVar, energia: fixo + variavel - redeFixa - redeVar, impostos: iva + iec + cav, servicos, descontos: todos + novos, total: base - novos, depois: base, iva, iec, cav, fixo, variavel };
}

export interface Filtros { condicoes: boolean; indexadas: boolean; fidelizacao: boolean; servicos: boolean; novos: boolean; renovavel: boolean; uma: boolean }
export const FILTROS: Filtros = { condicoes: false, indexadas: true, fidelizacao: true, servicos: false, novos: true, renovavel: false, uma: true };
export interface Linha { o: Oferta; conta: Conta; valor: number }

/** As ofertas que servem ao perfil, da mais barata para a mais cara (o preço do 1.º ano, ou o dos seguintes sem os descontos de novo cliente). */
export function ordenar(ofertas: Oferta[], p: Perfil, q: Quadro, f: Filtros): Linha[] {
  const soma = p.kwh.reduce((a, b) => a + b, 0), l: Linha[] = [];
  for (const o of ofertas) {
    if ((o.res && !f.condicoes) || (o.idx && !f.indexadas) || (o.fid && !f.fidelizacao) || (o.servicos && !f.servicos) || (f.renovavel && !o.ren && o.c !== "TUR")) continue;
    if ((o.max && soma > o.max) || (o.min && soma < o.min)) continue;
    const pr = precos(o, p.pot, p.contagem);
    if (!pr) continue;
    const c = conta(pr[0], pr[1], p, q, o);
    l.push({ o, conta: c, valor: f.novos ? c.total : c.depois });
  }
  l.sort((a, b) => a.valor - b.valor || a.o.n.localeCompare(b.o.n, "pt"));
  if (!f.uma) return l;
  const ja = new Set<string>();
  return l.filter((x) => !ja.has(x.o.c) && ja.add(x.o.c));
}

/** Reparte o consumo de um ano pelos períodos da contagem, com a percentagem do vazio e a da ponta. */
export function repartir(ano: number, contagem: Contagem, vazio: number, ponta: number): number[] {
  if (contagem === 1) return [ano];
  const v = (ano * vazio) / 100;
  if (contagem === 2) return [ano - v, v];
  const pt = (ano * Math.min(ponta, 100 - vazio)) / 100;
  return [pt, ano - v - pt, v];
}
