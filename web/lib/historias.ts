/**
 * Histórias com dados: páginas que se leem a deslizar, em cenas de cor cheia onde a mesma série se mostra de maneiras diferentes
 * (linhas, barras, cem pessoas, uma lâmpada que se enche, uma casa que cresce). Usam só séries que o site já tem, lidas ao
 * compilar; os números dos textos (máximos, mínimos, últimos valores, contagens) saem dos dados, por isso as histórias
 * atualizam-se sozinhas quando sai um valor novo. Nada é estimado nem calculado além disso.
 */
import { lerSerie, type Ficheiro } from "./dados";
import { numero } from "./formato";
import { periodoCurto, periodoLongo } from "./periodos";
import type { Frequencia } from "./tipos";

export interface PontoH { x: number; v: number; p: string }
export interface SerieH { rotulo: string; cor: number; pontos: PontoH[]; casas: number; sufixo: string; fraca?: boolean }
export interface MarcaH { x: number; rotulo: string; curto?: string }
export interface DestaqueH { serie: number; x: number; v: number; rotulo: string }
/** A cor cheia da cena (as cores de cada uma estão em historias.css). */
export type FundoH = "marinho" | "azul" | "ceu" | "amarelo" | "coral" | "verde";
/** gente: quantos em cada 100 (ou 1000); objeto: uma forma com a área do valor; nivel: uma forma que se enche; meses: um ano em roda; espelho: duas séries, uma para cada lado. */
export type TipoH = "linha" | "barras" | "gente" | "objeto" | "nivel" | "meses" | "espelho";
export type FormaH = "pessoa" | "bebe" | "aliancas" | "carro" | "casa" | "ponto" | "moeda" | "chama" | "lampada" | "barragem";
export interface PassoH {
  titulo: string;
  /** Texto do passo; **assim** fica a negrito. */
  texto: string;
  tipo: TipoH;
  series: SerieH[];
  eixo: string;
  fundo?: FundoH;
  forma?: FormaH;
  /** gente: de quantos se fala (100, por omissão) e quem são. */
  total?: number;
  quem?: string;
  desde?: number;
  zero?: boolean;
  referencia?: { v: number; rotulo: string };
  marcas?: MarcaH[];
  destaques?: DestaqueH[];
}
export interface Historia {
  slug: string;
  /** O desenho da capa (components/historias/Capas.tsx) e a cor da história. */
  capa: string;
  fundo: FundoH;
  titulo: string;
  subtitulo: string;
  resumo: string;
  passos: PassoH[];
  fontes: { nome: string; href: string }[];
  /** Pontos para a imagem de partilha (a série do primeiro passo). */
  miniatura: PontoH[];
}

const NB = " ";

/** Período → posição no eixo (anos com fração). */
function posicao(p: string, f: Frequencia): number {
  const ano = Number(p.slice(0, 4));
  if (f === "mensal") return ano + (Number(p.slice(5, 7)) - 1) / 12;
  if (f === "trimestral") return ano + (Number(p.slice(-1)) - 1) / 4;
  if (f === "semestral") return ano + (Number(p.slice(-1)) - 1) / 2;
  return ano;
}

interface Serie { f: Ficheiro; pontos: (PontoH & { periodo: string })[] }
function serie(id: string, desde?: string): Serie | null {
  const f = lerSerie(id);
  if (!f) return null;
  const pontos = f.observacoes
    .filter((o) => o.valor !== null && (!desde || o.periodo >= desde))
    .map((o) => ({ x: posicao(o.periodo, f.frequencia), v: o.valor as number, p: periodoCurto(o.periodo, f.frequencia), periodo: o.periodo }));
  return pontos.length ? { f, pontos } : null;
}

const maximo = (s: Serie) => s.pontos.reduce((a, b) => (b.v > a.v ? b : a));
const minimo = (s: Serie) => s.pontos.reduce((a, b) => (b.v < a.v ? b : a));
const ultimo = (s: Serie) => s.pontos[s.pontos.length - 1];
const primeiro = (s: Serie) => s.pontos[0];
const quando = (s: Serie, p: { periodo: string }) => periodoLongo(p.periodo, s.f.frequencia);
const sh = (s: Serie, rotulo: string, cor: number, casas: number, sufixo: string, fraca = false): SerieH =>
  ({ rotulo, cor, pontos: s.pontos.map(({ x, v, p }) => ({ x, v, p })), casas, sufixo, fraca });
const destaque = (s: Serie, p: PontoH & { periodo: string }, serieN: number, casas: number, sufixo: string): DestaqueH =>
  ({ serie: serieN, x: p.x, v: p.v, rotulo: `${numero(p.v, casas)}${sufixo}` });
const href = (s: Serie) => (s.f.slug ? `/indicadores/${s.f.slug}` : "/indicadores");
const fonte = (s: Serie) => ({ nome: `${s.f.nome} (${s.f.fonte.entidade})`, href: href(s) });

// Datas que todos conhecem, só para situar os gráficos
const PEDIDO_AJUDA = 2011 + 3 / 12;
const FIM_PROGRAMA = 2014 + 4 / 12;
const PANDEMIA = 2020 + 2 / 12;

function troika(): Historia | null {
  const juro = serie("pt.financas.juro-ot-10a", "2000-01");
  const des = serie("pt.emprego.desemprego.taxa", "2000-01");
  const jov = serie("pt.emprego.desemprego-jovem", "2000-01");
  const div = serie("pt.financas.divida-pib");
  const saldo = serie("pt.financas.saldo-pib");
  if (!juro || !des || !jov || !div || !saldo) return null;
  const marcas = [{ x: PEDIDO_AJUDA, rotulo: "Pedido de ajuda", curto: "Ajuda" }, { x: FIM_PROGRAMA, rotulo: "Fim do programa", curto: "Fim" }];
  const jm = maximo(juro), ju = ultimo(juro), dm = maximo(des), du = ultimo(des), vm = maximo(jov), vu = ultimo(jov);
  const qm = maximo(div), qu = ultimo(div);
  const defices = saldo.pontos.filter((p) => p.v < 0).length;
  const excedentes = saldo.pontos.filter((p) => p.v >= 0);
  const pior = minimo(saldo);
  return {
    slug: "da-troika-ate-hoje", capa: "troika", fundo: "marinho",
    titulo: "Da troika até hoje",
    subtitulo: "A crise da dívida, o programa de assistência financeira e a evolução posterior.",
    resumo: "Os juros, o desemprego, a dívida e as contas públicas desde o pedido de ajuda de 2011.",
    miniatura: sh(juro, "", 1, 2, "").pontos,
    passos: [
      {
        titulo: "Juro da dívida pública",
        texto: `Em ${quando(juro, jm)}, o Estado pagava **${numero(jm.v, 1)}${NB}%** ao ano de juro para se financiar a dez anos. Portugal pediu ajuda externa à União Europeia e ao FMI em abril de 2011. Em ${quando(juro, ju)}, o juro estava em **${numero(ju.v, 1)}${NB}%**.`,
        tipo: "linha", eixo: "% ao ano", zero: true,
        series: [sh(juro, "Juro das obrigações a 10 anos", 1, 2, `${NB}%`)],
        marcas, destaques: [destaque(juro, jm, 0, 1, `${NB}%`)],
      },
      {
        titulo: "Desemprego",
        texto: `O desemprego chegou a **${numero(dm.v, 1)}${NB}%** da população ativa em ${quando(des, dm)}. Em ${quando(des, du)}, estava em **${numero(du.v, 1)}${NB}%**.`,
        tipo: "linha", fundo: "azul", eixo: "% da população ativa", zero: true,
        series: [sh(des, "Taxa de desemprego", 1, 1, `${NB}%`)],
        marcas, destaques: [destaque(des, dm, 0, 1, `${NB}%`)],
      },
      {
        titulo: "Desemprego jovem",
        texto: `Entre os menores de 25 anos, o desemprego chegou a **${numero(vm.v, 1)}${NB}%** em ${quando(jov, vm)}. Em ${quando(jov, vu)}, **${numero(vu.v, 1)}${NB}%**${vu.v > du.v ? `, em comparação com ${numero(du.v, 1)}${NB}% no total da população ativa` : ""}.`,
        tipo: "gente", fundo: "coral", quem: "De cada 100 jovens que trabalham ou procuram trabalho, sem emprego", eixo: "% da população ativa", zero: true,
        series: [sh(jov, "Desemprego jovem (menos de 25 anos)", 1, 1, `${NB}%`)],
        marcas, destaques: [destaque(jov, vm, 0, 1, `${NB}%`)],
      },
      {
        titulo: "Dívida pública",
        texto: `A dívida pública chegou a **${numero(qm.v, 1)}${NB}%** do PIB no ${quando(div, qm)}, o valor mais alto da série. No ${quando(div, qu)}, estava em **${numero(qu.v, 1)}${NB}%**.`,
        tipo: "objeto", fundo: "marinho", forma: "moeda", referencia: { v: 100, rotulo: "Valor do PIB de um ano" }, eixo: "% do PIB", zero: true,
        series: [sh(div, "Dívida pública", 1, 1, `${NB}%`)],
        marcas: [...marcas, { x: PANDEMIA, rotulo: "Pandemia" }], destaques: [destaque(div, qm, 0, 1, `${NB}%`)],
      },
      {
        titulo: "Saldo das contas públicas",
        texto: `De ${primeiro(saldo).periodo} a ${ultimo(saldo).periodo}, as contas públicas tiveram défice em ${defices} anos${excedentes.length ? ` e com excedente em ${excedentes.length} (${excedentes.map((p) => p.periodo).join(", ").replace(/, ([^,]*)$/, " e $1")})` : ""}. O maior défice foi o de ${pior.periodo}: **${numero(pior.v, 1)}${NB}%** do PIB.`,
        tipo: "barras", fundo: "ceu", eixo: "% do PIB", zero: true,
        series: [sh(saldo, "Saldo orçamental", 1, 1, `${NB}%`)],
        destaques: [destaque(saldo, pior, 0, 1, `${NB}%`)],
      },
    ],
    fontes: [fonte(juro), fonte(des), fonte(jov), fonte(div), fonte(saldo)],
  };
}

function envelhecimento(): Historia | null {
  const med = serie("pt.populacao.idade-mediana");
  const vida = serie("pt.populacao.esperanca-vida");
  const fec = serie("pt.populacao.fecundidade");
  const mae = serie("pt.populacao.idade-mae-primeiro-filho");
  const jov = serie("pt.populacao.estrutura-etaria.jovens");
  const ido = serie("pt.populacao.estrutura-etaria.idosos");
  const nat = serie("pt.populacao.saldo-natural");
  const mig = serie("pt.populacao.saldo-migratorio");
  if (!med || !vida || !fec || !mae || !jov || !ido || !nat || !mig) return null;
  const m0 = primeiro(med), mu = ultimo(med), v0 = primeiro(vida), vu = ultimo(vida), f0 = primeiro(fec), fu = ultimo(fec);
  const a0 = primeiro(mae), au = ultimo(mae);
  const ultimoRenova = [...fec.pontos].reverse().find((p) => p.v >= 2.1);
  const jovens = new Map(jov.pontos.map((p) => [p.periodo, p.v]));
  const cruza = ido.pontos.find((p) => jovens.has(p.periodo) && p.v > (jovens.get(p.periodo) as number));
  // O início da série de anos seguidos (até ao último) com mais mortes do que nascimentos
  let inicioNeg: (typeof nat.pontos)[number] | null = null;
  for (let k = nat.pontos.length - 1; k >= 0 && nat.pontos[k].v < 0; k--) inicioNeg = nat.pontos[k];
  const nu = ultimo(nat), gu = ultimo(mig);
  const pessoas = (v: number) => `${numero(Math.abs(v), 0)}${NB}pessoas`;
  return {
    slug: "um-pais-que-envelhece", capa: "idades", fundo: "ceu",
    titulo: "Envelhecimento da população",
    subtitulo: "Maior esperança de vida, menos nascimentos e primeiros filhos mais tarde.",
    resumo: "A idade mediana, a esperança de vida, a fecundidade, os nascimentos e as migrações.",
    miniatura: sh(med, "", 1, 1, "").pontos,
    passos: [
      {
        titulo: "Idade mediana",
        texto: `Em ${m0.periodo}, metade da população tinha menos de **${numero(m0.v, 1)}${NB}anos**. Em ${mu.periodo}, a idade mediana era de **${numero(mu.v, 1)}${NB}anos**.`,
        tipo: "linha", eixo: "anos", series: [sh(med, "Idade mediana", 1, 1, `${NB}anos`)],
        destaques: [destaque(med, m0, 0, 1, ""), destaque(med, mu, 0, 1, `${NB}anos`)],
      },
      {
        titulo: "Esperança de vida",
        texto: `A esperança de vida à nascença era, em ${v0.periodo}, de **${numero(v0.v, 1)}${NB}anos**. Em ${vu.periodo}, foi de **${numero(vu.v, 1)}${NB}anos**.`,
        tipo: "linha", fundo: "azul", eixo: "anos", series: [sh(vida, "Esperança de vida à nascença", 1, 1, `${NB}anos`)],
        destaques: [destaque(vida, v0, 0, 1, ""), destaque(vida, vu, 0, 1, `${NB}anos`)],
      },
      {
        titulo: "Número de filhos por mulher",
        texto: `Em ${f0.periodo}, cada mulher tinha em média **${numero(f0.v, 2)}** filhos. A renovação das gerações exige cerca de 2,1${ultimoRenova ? `, valor atingido pela última vez em ${ultimoRenova.periodo}` : ""}. Em ${fu.periodo}, a média foi de **${numero(fu.v, 2)}**.`,
        tipo: "linha", fundo: "amarelo", eixo: "filhos por mulher", zero: true,
        series: [sh(fec, "Filhos por mulher", 1, 2, "")],
        referencia: { v: 2.1, rotulo: "2,1: renovação das gerações" },
        destaques: [destaque(fec, fu, 0, 2, "")],
      },
      {
        titulo: "Idade da mãe ao primeiro filho",
        texto: `Em ${a0.periodo}, a mãe tinha o primeiro filho, em média, aos **${numero(a0.v, 1)}${NB}anos**. Em ${au.periodo}, aos **${numero(au.v, 1)}**.`,
        tipo: "linha", fundo: "coral", eixo: "anos", series: [sh(mae, "Idade média da mãe ao primeiro filho", 1, 1, `${NB}anos`)],
        destaques: [destaque(mae, a0, 0, 1, ""), destaque(mae, au, 0, 1, `${NB}anos`)],
      },
      {
        titulo: "População idosa e população jovem",
        texto: cruza
          ? `Em ${cruza.periodo}, passou a haver mais pessoas com 65 ou mais anos (**${numero(cruza.v, 1)}${NB}%**) do que com menos de 20 (${numero(jovens.get(cruza.periodo) as number, 1)}${NB}%). Em ${ultimo(ido).periodo}, eram **${numero(ultimo(ido).v, 1)}${NB}%** e ${numero(ultimo(jov).v, 1)}${NB}%.`
          : `Em ${ultimo(ido).periodo}, ${numero(ultimo(ido).v, 1)}${NB}% da população tinha 65 ou mais anos e ${numero(ultimo(jov).v, 1)}${NB}% menos de 20.`,
        tipo: "gente", fundo: "marinho", quem: "Em cada 100 pessoas", eixo: "% da população", zero: true,
        series: [sh(jov, "Menos de 20 anos", 3, 1, `${NB}%`), sh(ido, "65 ou mais anos", 1, 1, `${NB}%`)],
        destaques: cruza ? [destaque(ido, cruza, 1, 1, `${NB}%`)] : [],
      },
      {
        titulo: "Nascimentos e óbitos",
        texto: inicioNeg
          ? `Desde ${inicioNeg.periodo}, o número de óbitos é superior ao de nascimentos em todos os anos. Em ${nu.periodo}, a diferença foi de **${pessoas(nu.v)}**.`
          : `Em ${nu.periodo}, o número de nascimentos superou o de óbitos em ${pessoas(nu.v)}.`,
        tipo: "barras", fundo: "coral", eixo: "pessoas", zero: true,
        series: [sh(nat, "Saldo natural (nascimentos menos óbitos)", 1, 0, "")],
        destaques: [destaque(nat, minimo(nat), 0, 0, "")],
      },
      {
        titulo: "Saldo migratório",
        texto: gu.v > 0
          ? `A imigração tem compensado esta diferença: em ${gu.periodo}, as entradas superaram as saídas em **${pessoas(gu.v)}**.`
          : `Em ${gu.periodo}, as saídas superaram as entradas em ${pessoas(gu.v)}.`,
        tipo: "barras", fundo: "verde", eixo: "pessoas", zero: true,
        series: [sh(mig, "Saldo migratório (entradas menos saídas)", 1, 0, "")],
        destaques: [destaque(mig, gu, 0, 0, "")],
      },
    ],
    fontes: [fonte(med), fonte(vida), fonte(fec), fonte(mae), fonte(jov), fonte(nat), fonte(mig)],
  };
}

function eletricidade(): Historia | null {
  const ren = serie("pt.energia.eletricidade-renovavel");
  const car = serie("pt.energia.eletricidade-fontes.carvao");
  const gas = serie("pt.energia.eletricidade-fontes.gas-natural");
  const agua = serie("pt.energia.eletricidade-fontes.hidrica");
  const vento = serie("pt.energia.eletricidade-fontes.eolica");
  const sol = serie("pt.energia.eletricidade-fontes.solar");
  const pot = serie("pt.energia.potencia-renovavel");
  if (!ren || !car || !gas || !agua || !vento || !sol || !pot) return null;
  const ru = ultimo(ren), rm = maximo(ren), rn = minimo(ren);
  const cm = maximo(car);
  const comCarvao = car.pontos.filter((p) => p.v > 0);
  const ultimoCarvao = comCarvao[comCarvao.length - 1];
  const semCarvaoDesde = ultimoCarvao && ultimoCarvao !== ultimo(car);
  const am = maximo(agua), an = minimo(agua), vu = ultimo(vento), s0 = primeiro(sol), su = ultimo(sol), sm = maximo(sol);
  const p0 = primeiro(pot), pu = ultimo(pot);
  return {
    slug: "a-eletricidade-que-vem-do-vento-e-do-sol", capa: "energia", fundo: "azul",
    titulo: "Eletricidade de fontes renováveis",
    subtitulo: "O fim do carvão, a variação da energia hídrica e o crescimento da energia solar.",
    resumo: "As fontes da eletricidade produzida em Portugal, por mês.",
    miniatura: sh(ren, "", 1, 0, "").pontos,
    passos: [
      {
        titulo: "Percentagem de renováveis",
        texto: `Em ${quando(ren, ru)}, **${numero(ru.v, 0)}${NB}%** da eletricidade produzida em Portugal foi de fontes renováveis. O valor mensal mais alto foi o de ${quando(ren, rm)}, com ${numero(rm.v, 0)}${NB}%; o mais baixo, o de ${quando(ren, rn)}, com ${numero(rn.v, 0)}${NB}%.`,
        tipo: "nivel", forma: "lampada", eixo: "% da eletricidade produzida", zero: true,
        series: [sh(ren, "Eletricidade de fontes renováveis", 1, 0, `${NB}%`)],
        destaques: [destaque(ren, rm, 0, 0, `${NB}%`), destaque(ren, ru, 0, 0, `${NB}%`)],
      },
      {
        titulo: "Fim da produção a carvão",
        texto: `O carvão chegou a representar **${numero(cm.v, 0)}${NB}%** da eletricidade, em ${quando(car, cm)}.${semCarvaoDesde ? ` O último mês com produção a carvão foi ${quando(car, ultimoCarvao)}.` : ""} O gás natural mantém-se: em ${quando(gas, ultimo(gas))}, representou ${numero(ultimo(gas).v, 0)}${NB}%.`,
        tipo: "linha", fundo: "marinho", eixo: "% da eletricidade produzida", zero: true,
        series: [sh(car, "Carvão", 1, 1, `${NB}%`), sh(gas, "Gás natural", 3, 1, `${NB}%`, true)],
        destaques: [destaque(car, cm, 0, 0, `${NB}%`)],
      },
      {
        titulo: "Energia hídrica",
        texto: `A produção das barragens depende da chuva. A eletricidade de origem hídrica representou, no máximo, **${numero(am.v, 0)}${NB}%** do total mensal (${quando(agua, am)}) e, no mínimo, ${numero(an.v, 0)}${NB}% (${quando(agua, an)}).`,
        tipo: "nivel", fundo: "ceu", forma: "barragem", eixo: "% da eletricidade produzida", zero: true,
        series: [sh(agua, "Hídrica", 1, 1, `${NB}%`)],
        destaques: [destaque(agua, am, 0, 0, `${NB}%`), destaque(agua, an, 0, 0, `${NB}%`)],
      },
      {
        titulo: "Energia eólica e solar",
        texto: `Em ${quando(vento, vu)}, a energia eólica representou ${numero(vu.v, 0)}${NB}% da eletricidade. A solar passou de ${numero(s0.v, 1)}${NB}% em ${quando(sol, s0)} para **${numero(su.v, 0)}${NB}%** em ${quando(sol, su)}; o valor mensal mais alto foi o de ${quando(sol, sm)}, com ${numero(sm.v, 0)}${NB}%.`,
        tipo: "linha", fundo: "amarelo", eixo: "% da eletricidade produzida", zero: true,
        series: [sh(vento, "Eólica", 1, 1, `${NB}%`), sh(sol, "Solar", 2, 1, `${NB}%`)],
        destaques: [destaque(sol, sm, 1, 0, `${NB}%`)],
      },
      {
        titulo: "Potência instalada",
        texto: `Em ${p0.periodo}, a potência renovável instalada em Portugal era de ${numero(p0.v, 0)}${NB}MW. Em ${pu.periodo}, **${numero(pu.v, 0)}${NB}MW**.`,
        tipo: "barras", fundo: "verde", eixo: "MW", zero: true,
        series: [sh(pot, "Potência renovável instalada", 1, 0, `${NB}MW`)],
        destaques: [destaque(pot, pu, 0, 0, `${NB}MW`)],
      },
    ],
    fontes: [fonte(ren), fonte(car), fonte(gas), fonte(agua), fonte(vento), fonte(sol), fonte(pot)],
  };
}

function turismo(): Historia | null {
  const dor = serie("pt.economia.turismo");
  const rec = serie("pt.economia.receitas-turismo");
  const nres = serie("pt.economia.turismo-nao-residentes");
  if (!dor || !rec || !nres) return null;
  const dm = maximo(dor), dn = minimo(dor);
  // O último ano com os doze meses
  const anos = new Map<string, typeof dor.pontos>();
  for (const p of dor.pontos) anos.set(p.periodo.slice(0, 4), [...(anos.get(p.periodo.slice(0, 4)) ?? []), p]);
  const completos = [...anos.entries()].filter(([, ps]) => ps.length === 12);
  const [anoC, mesesC] = completos[completos.length - 1];
  const altoC = mesesC.reduce((a, b) => (b.v > a.v ? b : a)), baixoC = mesesC.reduce((a, b) => (b.v < a.v ? b : a));
  const mesNome = (p: { periodo: string }) => periodoLongo(p.periodo, "mensal").split(" de ")[0];
  const ru = ultimo(rec), rn = minimo(rec), nu = ultimo(nres);
  const milhoes = (v: number) => `${numero(v, 1)}${NB}milhões`;
  return {
    slug: "o-pais-que-nos-visita", capa: "turismo", fundo: "amarelo",
    titulo: "Turismo em Portugal",
    subtitulo: "As dormidas, a sazonalidade, o efeito da pandemia e as receitas do turismo.",
    resumo: "O turismo em Portugal, por mês, desde 2006.",
    miniatura: sh(dor, "", 1, 1, "").pontos,
    passos: [
      {
        titulo: "Mês com mais dormidas",
        texto: `Em ${quando(dor, dm)}, registaram-se **${milhoes(dm.v)}** de dormidas nos alojamentos turísticos, o valor mensal mais alto desde ${primeiro(dor).periodo.slice(0, 4)}.`,
        tipo: "linha", eixo: "milhões de dormidas", zero: true,
        series: [sh(dor, "Dormidas em alojamento turístico", 1, 2, `${NB}milhões`)],
        destaques: [destaque(dor, dm, 0, 1, `${NB}milhões`)],
      },
      {
        titulo: "Efeito da pandemia",
        texto: `Em ${quando(dor, dn)}${/^202[01]/.test(dn.periodo) ? ", durante o confinamento da pandemia" : ""}, registaram-se **${numero(dn.v * 1000, 0)}${NB}mil** dormidas, o valor mensal mais baixo da série.`,
        tipo: "linha", fundo: "marinho", eixo: "milhões de dormidas", zero: true, desde: 2017,
        series: [sh(dor, "Dormidas em alojamento turístico", 1, 2, `${NB}milhões`)],
        marcas: [{ x: PANDEMIA, rotulo: "Pandemia" }], destaques: [destaque(dor, dn, 0, 2, `${NB}milhões`)],
      },
      {
        titulo: "Sazonalidade",
        texto: `Em ${anoC}, o mês com mais dormidas foi ${mesNome(altoC)}, com **${milhoes(altoC.v)}** e o mês com menos dormidas foi ${mesNome(baixoC)}, com ${milhoes(baixoC.v)}.`,
        tipo: "meses", fundo: "coral", eixo: "milhões de dormidas", zero: true,
        series: [{ ...sh(dor, "Dormidas em alojamento turístico", 1, 2, `${NB}milhões`), pontos: mesesC.map(({ x, v, p }) => ({ x, v, p })) }],
        destaques: [destaque(dor, altoC, 0, 1, `${NB}milhões`), destaque(dor, baixoC, 0, 1, `${NB}milhões`)],
      },
      {
        titulo: "Receitas do turismo",
        texto: `As receitas do turismo, que correspondem à despesa dos visitantes estrangeiros em Portugal, foram de **${numero(ru.v, 0)}${NB}milhões de euros** em ${quando(rec, ru)}, em valores corrigidos de sazonalidade (sem o efeito dos meses de verão). O valor mais baixo foi o de ${quando(rec, rn)}: ${numero(rn.v, 0)}${NB}milhões.`,
        tipo: "linha", fundo: "azul", eixo: "milhões de euros por mês", zero: true,
        series: [sh(rec, "Receitas do turismo (corrigidas de sazonalidade)", 1, 0, `${NB}milhões de euros`)],
        marcas: [{ x: PANDEMIA, rotulo: "Pandemia" }], destaques: [destaque(rec, ru, 0, 0, `${NB}M€`)],
      },
      {
        titulo: "Hóspedes estrangeiros",
        texto: `Em ${nu.periodo}, **${numero(nu.v, 1)}${NB}%** dos hóspedes dos alojamentos turísticos residiam no estrangeiro.`,
        tipo: "gente", fundo: "ceu", quem: "Residentes no estrangeiro em cada 100 hóspedes", eixo: "% dos hóspedes", zero: true,
        series: [sh(nres, "Hóspedes não residentes", 1, 1, `${NB}%`)],
        destaques: [destaque(nres, nu, 0, 1, `${NB}%`)],
      },
    ],
    fontes: [fonte(dor), fonte(rec), fonte(nres)],
  };
}


/** Pessoas, sem o sinal, a negrito. */
const pessoasH = (v: number) => `**${numero(Math.abs(v), 0)}${NB}pessoas**`;
/** Um número com a unidade, a negrito. */
const n = (v: number, casas: number, u = "") => `**${numero(v, casas)}${u && NB + u}**`;

function casas(): Historia | null {
  const av = serie("pt.habitacao.avaliacao-bancaria"), ph = serie("pt.habitacao.precos.homologa"), pr = serie("pt.habitacao.precos-rendimento"), ju = serie("pt.habitacao.juro-implicito"), pt = serie("pt.habitacao.prestacao"), re = serie("pt.habitacao.rendas.novos-contratos"), fo = serie("pt.habitacao.fogos-concluidos"), jo = serie("pt.habitacao.jovens-casa-dos-pais");
  if (!av || !ph || !pr || !ju || !pt || !re || !fo || !jo) return null;
  const a0 = minimo(av), au = ultimo(av), hm = maximo(ph), hu = ultimo(ph), rm = maximo(pr), ru = ultimo(pr), jm = maximo(ju), jn = minimo(ju), jl = ultimo(ju), pn = minimo(pt), pu = ultimo(pt), r0 = primeiro(re), rl = ultimo(re), fm = maximo(fo), fn = minimo(fo), fu = ultimo(fo), j0 = primeiro(jo), jx = maximo(jo), jz = ultimo(jo);
  const eu = "euros por m²";
  return {
    slug: "o-preco-de-uma-casa", capa: "casas", fundo: "coral",
    titulo: "Preço da habitação",
    subtitulo: "O valor das casas, o custo do crédito, a construção e os jovens que vivem com os pais.",
    resumo: "O preço das casas, as rendas, a prestação do crédito e a construção.",
    miniatura: sh(av, "", 1, 0, "").pontos,
    passos: [
      { titulo: "Valor por metro quadrado", tipo: "objeto", forma: "casa", eixo: eu,
        texto: `Em ${quando(av, a0)}, o valor mediano da avaliação bancária era de ${n(a0.v, 0, "euros")} por metro quadrado. Em ${quando(av, au)}, foi de ${n(au.v, 0, "euros")}. A avaliação é feita pelos bancos nos pedidos de crédito à habitação.`,
        series: [sh(av, "Avaliação bancária da habitação", 1, 0, `${NB}€`)] },
      { titulo: "Variação anual dos preços", tipo: "barras", fundo: "marinho", eixo: "% face ao ano anterior", zero: true,
        texto: `No ${quando(ph, hm)}, as casas estavam ${n(hm.v, 1, "%")} mais caras do que um ano antes, a maior subida desde ${primeiro(ph).periodo.slice(0, 4)}. No ${quando(ph, hu)}, a variação foi de ${n(hu.v, 1, "%")}.`,
        series: [sh(ph, "Variação do preço das casas", 1, 1, `${NB}%`)], destaques: [destaque(ph, hm, 0, 1, `${NB}%`)] },
      { titulo: "Preços e rendimentos", tipo: "linha", fundo: "amarelo", eixo: "índice, 2015 = 100",
        texto: `A OCDE compara o preço das casas com o rendimento das famílias. Com base 100 em 2015, o índice foi de ${n(ru.v, 0)} no ${quando(pr, ru)}${rm.periodo === ru.periodo ? `, o valor mais alto desde ${primeiro(pr).periodo.slice(0, 4)}` : ""}. O preço das casas aumentou mais do que os rendimentos.`,
        series: [sh(pr, "Preço das casas face ao rendimento", 1, 0, "")], referencia: { v: 100, rotulo: "2015" }, destaques: [destaque(pr, ru, 0, 0, "")] },
      { titulo: "Juro do crédito à habitação", tipo: "linha", fundo: "azul", eixo: "% ao ano", zero: true,
        texto: `O juro médio dos créditos à habitação foi de ${n(jm.v, 2, "%")} em ${quando(ju, jm)} e de ${n(jn.v, 2, "%")} em ${quando(ju, jn)}. Em ${quando(ju, jl)}, foi de ${n(jl.v, 2, "%")}.`,
        series: [sh(ju, "Juro médio do crédito à habitação", 1, 2, `${NB}%`)], destaques: [destaque(ju, jm, 0, 2, `${NB}%`), destaque(ju, jn, 0, 2, `${NB}%`)] },
      { titulo: "Prestação mensal", tipo: "linha", fundo: "azul", eixo: "euros por mês", zero: true,
        texto: `A prestação média mais baixa foi de ${n(pn.v, 0, "euros")} por mês, em ${quando(pt, pn)}. Em ${quando(pt, pu)}, foi de ${n(pu.v, 0, "euros")}.`,
        series: [sh(pt, "Prestação média do crédito à habitação", 1, 0, `${NB}€`)], destaques: [destaque(pt, pn, 0, 0, `${NB}€`), destaque(pt, pu, 0, 0, `${NB}€`)] },
      { titulo: "Rendas", tipo: "barras", fundo: "ceu", eixo: "euros por m², por mês", zero: true,
        texto: `Nos novos contratos, a renda mediana passou de ${n(r0.v, 2, "euros")} por metro quadrado, no ${quando(re, r0)}, para ${n(rl.v, 2, "euros")}, no ${quando(re, rl)}.`,
        series: [sh(re, "Renda dos novos contratos", 1, 2, `${NB}€`)], destaques: [destaque(re, rl, 0, 2, `${NB}€`)] },
      { titulo: "Construção de habitação", tipo: "barras", fundo: "marinho", eixo: "casas concluídas por trimestre", zero: true,
        texto: `No ${quando(fo, fm)}, foram concluídas ${n(fm.v, 0, "casas")}, o valor mais alto da série. O mais baixo foi o do ${quando(fo, fn)}: ${n(fn.v, 0)}. No ${quando(fo, fu)}, foram ${n(fu.v, 0)}.`,
        series: [sh(fo, "Casas concluídas", 1, 0, "")], destaques: [destaque(fo, fm, 0, 0, ""), destaque(fo, fu, 0, 0, "")] },
      { titulo: "Jovens a viver com os pais", tipo: "gente", fundo: "coral", eixo: "% dos 25 aos 34 anos", quem: "Pessoas a viver com os pais em cada 100 dos 25 aos 34 anos",
        texto: `Em ${j0.periodo}, ${n(j0.v, 1, "%")} das pessoas dos 25 aos 34 anos viviam em casa dos pais. O valor mais alto foi o de ${jx.periodo}, ${n(jx.v, 1, "%")}; em ${jz.periodo}, ${n(jz.v, 1, "%")}.`,
        series: [sh(jo, "Jovens a viver em casa dos pais", 1, 1, `${NB}%`)] },
    ],
    fontes: [av, ph, pr, ju, pt, re, fo, jo].map(fonte),
  };
}

function migracoes(): Historia | null {
  const em = serie("pt.populacao.emigrantes"), im = serie("pt.populacao.imigrantes"), es = serie("pt.populacao.estrangeiros"), sm = serie("pt.populacao.saldo-migratorio"), rs = serie("pt.economia.remessas"), na = serie("pt.populacao.nacionalidade"), po = serie("pt.populacao.residente");
  if (!em || !im || !es || !sm || !rs || !na || !po) return null;
  const e1 = ultimo(em), i1 = ultimo(im), ix = maximo(im), e0 = primeiro(es), eu = ultimo(es), sn = minimo(sm), sx = maximo(sm), ru = ultimo(rs), rx = maximo(rs), nx = maximo(na), nu = ultimo(na), p0 = primeiro(po), pu = ultimo(po);
  return {
    slug: "quem-parte-e-quem-chega", capa: "migracoes", fundo: "verde",
    titulo: "Emigração e imigração",
    subtitulo: "As saídas e as entradas de residentes, a população estrangeira e a nacionalidade.",
    resumo: "A emigração, a imigração, a nacionalidade e a população.",
    miniatura: sh(im, "", 1, 0, "").pontos,
    passos: [
      { titulo: "Entradas e saídas", tipo: "espelho", eixo: "pessoas por ano",
        texto: `Em ${e1.periodo}, ${n(e1.v, 0, "pessoas")} deixaram Portugal para viver noutro país um ano ou mais, e ${n(i1.v, 0)} passaram a residir em Portugal. O ano com mais entradas foi ${ix.periodo}: ${n(ix.v, 0)}.`,
        series: [sh(em, "Saíram", 2, 0, ""), sh(im, "Entraram", 1, 0, "")] },
      { titulo: "Saldo migratório", tipo: "barras", fundo: "marinho", eixo: "pessoas", zero: true,
        texto: `Em ${sn.periodo}, as saídas superaram as entradas em ${pessoasH(sn.v)}. Em ${sx.periodo}, as entradas superaram as saídas em ${pessoasH(sx.v)}, o saldo mais alto desde ${primeiro(sm).periodo}.`,
        series: [sh(sm, "Saldo migratório", 1, 0, "")], destaques: [destaque(sm, sn, 0, 0, ""), destaque(sm, sx, 0, 0, "")] },
      { titulo: "População estrangeira", tipo: "objeto", forma: "ponto", fundo: "coral", eixo: "mil pessoas",
        texto: `No início de ${e0.periodo}, viviam em Portugal ${n(e0.v, 0, "mil")} pessoas sem nacionalidade portuguesa. No início de ${eu.periodo}, ${n(eu.v, 0, "mil")}.`,
        series: [sh(es, "População estrangeira", 1, 0, `${NB}mil`)] },
      { titulo: "Aquisição da nacionalidade portuguesa", tipo: "barras", fundo: "amarelo", eixo: "mil pessoas por ano", zero: true,
        texto: `Em ${nu.periodo}, ${n(nu.v, 1, "mil")} pessoas estrangeiras adquiriram a nacionalidade portuguesa. O ano com mais aquisições foi ${nx.periodo}, com ${n(nx.v, 1, "mil")}.`,
        series: [sh(na, "Aquisição da nacionalidade", 1, 1, `${NB}mil`)], destaques: [destaque(na, nx, 0, 1, `${NB}mil`)] },
      { titulo: "Remessas dos emigrantes", tipo: "linha", fundo: "azul", eixo: "milhões de euros por mês", zero: true,
        texto: `Os emigrantes portugueses enviaram para Portugal ${n(ru.v, 0, "milhões de euros")} em ${quando(rs, ru)}. O valor mensal mais alto foi o de ${quando(rs, rx)}: ${n(rx.v, 0, "milhões")}.`,
        series: [sh(rs, "Remessas dos emigrantes", 1, 0, `${NB}M€`)], destaques: [destaque(rs, rx, 0, 0, `${NB}M€`)] },
      { titulo: "População residente", tipo: "linha", fundo: "ceu", eixo: "milhões de pessoas",
        texto: `Em ${p0.periodo}, viviam em Portugal ${n(p0.v, 2, "milhões")} de pessoas. No fim de ${pu.periodo}, ${n(pu.v, 2, "milhões")}${maximo(po).periodo === pu.periodo ? ", o número mais alto da série" : ""}.`,
        series: [sh(po, "População residente", 1, 2, `${NB}milhões`)], destaques: [destaque(po, p0, 0, 2, ""), destaque(po, pu, 0, 2, `${NB}milhões`)] },
    ],
    fontes: [em, im, sm, es, na, rs, po].map(fonte),
  };
}

function escola(): Historia | null {
  const an = serie("pt.educacao.analfabetismo"), ab = serie("pt.educacao.abandono-precoce"), se = serie("pt.educacao.secundario-25-64"), su = serie("pt.educacao.superior-25-34"), pe = serie("pt.educacao.escolas-pequenas"), pf = serie("pt.educacao.professores-50-anos");
  if (!an || !ab || !se || !su || !pe || !pf) return null;
  const a0 = primeiro(an), au = ultimo(an), a70 = an.pontos.find((p) => p.periodo === "1970"), b0 = primeiro(ab), bu = ultimo(ab), s0 = primeiro(se), sl = ultimo(se), u0 = primeiro(su), ul = ultimo(su), p0 = primeiro(pe), pl = ultimo(pe), f0 = primeiro(pf), fl = ultimo(pf);
  return {
    slug: "o-pais-que-aprendeu-a-ler", capa: "escola", fundo: "azul",
    titulo: "Alfabetização e escolaridade",
    subtitulo: "De 1878 até hoje: o analfabetismo, o abandono escolar e o acesso ao ensino superior.",
    resumo: "O analfabetismo, o abandono escolar, o secundário e o ensino superior.",
    miniatura: sh(an, "", 1, 1, "").pontos,
    passos: [
      { titulo: "Analfabetismo", tipo: "gente", eixo: "% das pessoas com 10 ou mais anos", quem: "Pessoas que não sabiam ler em cada 100 com 10 ou mais anos",
        texto: `No recenseamento de ${a0.periodo}, ${n(a0.v, 1, "%")} das pessoas com 10 ou mais anos não sabiam ler nem escrever.${a70 ? ` Em 1970, eram ${n(a70.v, 1, "%")}.` : ""} Em ${au.periodo}, ${n(au.v, 1, "%")}.`,
        series: [sh(an, "Taxa de analfabetismo", 1, 1, `${NB}%`)] },
      { titulo: "Abandono escolar", tipo: "linha", fundo: "coral", eixo: "% dos jovens dos 18 aos 24 anos", zero: true,
        texto: `Em ${b0.periodo}, ${n(b0.v, 1, "%")} dos jovens dos 18 aos 24 anos não tinham o secundário nem estavam a estudar. Em ${bu.periodo}, ${n(bu.v, 1, "%")}.`,
        series: [sh(ab, "Abandono escolar precoce", 1, 1, `${NB}%`)], destaques: [destaque(ab, b0, 0, 0, `${NB}%`), destaque(ab, bu, 0, 1, `${NB}%`)] },
      { titulo: "Ensino secundário", tipo: "barras", fundo: "amarelo", eixo: "% dos 25 aos 64 anos", zero: true,
        texto: `Entre os adultos dos 25 aos 64 anos, ${n(s0.v, 1, "%")} tinham pelo menos o secundário em ${s0.periodo}. Em ${sl.periodo}, ${n(sl.v, 1, "%")}.`,
        series: [sh(se, "Adultos com ensino secundário", 1, 1, `${NB}%`)], destaques: [destaque(se, sl, 0, 1, `${NB}%`)] },
      { titulo: "Ensino superior", tipo: "gente", fundo: "marinho", eixo: "% dos 25 aos 34 anos", quem: "Pessoas com curso superior em cada 100 dos 25 aos 34 anos",
        texto: `Dos 25 aos 34 anos, ${n(u0.v, 1, "%")} tinham um curso superior em ${u0.periodo}. Em ${ul.periodo}, ${n(ul.v, 1, "%")}.`,
        series: [sh(su, "Jovens com curso superior", 1, 1, `${NB}%`)] },
      { titulo: "Escolas com menos de 21 alunos", tipo: "barras", fundo: "verde", eixo: "escolas", zero: true,
        texto: `Em ${p0.periodo}, havia no Continente ${n(p0.v, 0)} escolas só do 1.º ciclo com menos de 21 alunos. Em ${pl.periodo}, ${n(pl.v, 0)}.`,
        series: [sh(pe, "Escolas do 1.º ciclo com menos de 21 alunos", 1, 0, "")], destaques: [destaque(pe, p0, 0, 0, ""), destaque(pe, pl, 0, 0, "")] },
      { titulo: "Idade dos professores", tipo: "gente", fundo: "ceu", eixo: "% dos professores", quem: "Professores com 50 ou mais anos em cada 100 do 1.º e do 2.º ciclo",
        texto: `Em ${f0.periodo}, ${n(f0.v, 1, "%")} dos professores do 1.º e do 2.º ciclo tinham 50 ou mais anos. Em ${fl.periodo}, ${n(fl.v, 1, "%")}.`,
        series: [sh(pf, "Professores com 50 ou mais anos", 1, 1, `${NB}%`)] },
    ],
    fontes: [an, ab, se, su, pe, pf].map(fonte),
  };
}

function familias(): Historia | null {
  const ic = serie("pt.populacao.idade-primeiro-casamento"), ca = serie("pt.populacao.casamentos-catolicos"), nu = serie("pt.populacao.nupcialidade"), di = serie("pt.populacao.divorcio", "1970"), fc = serie("pt.populacao.fora-casamento"), pa = serie("pt.populacao.pessoas-por-agregado");
  if (!ic || !ca || !nu || !di || !fc || !pa) return null;
  const n0 = maximo(nu), nl = ultimo(nu), i0 = minimo(ic), il = ultimo(ic), c0 = primeiro(ca), cl = ultimo(ca), dx = maximo(di), dl = ultimo(di), f0 = primeiro(fc), fl = ultimo(fc), p0 = primeiro(pa), pl = ultimo(pa);
  return {
    slug: "as-familias-mudaram", capa: "familias", fundo: "amarelo",
    titulo: "Casamento e família",
    subtitulo: "Menos casamentos, em idades mais avançadas, menos casamentos católicos e agregados mais pequenos.",
    resumo: "O casamento, o divórcio, os nascimentos fora do casamento e o tamanho das famílias.",
    miniatura: sh(nu, "", 1, 1, "").pontos,
    passos: [
      { titulo: "Casamentos", tipo: "barras", eixo: "casamentos por mil habitantes", zero: true,
        texto: `Em ${n0.periodo}, houve ${n(n0.v, 1)} casamentos por cada mil habitantes, o valor mais alto desde ${primeiro(nu).periodo}. Em ${nl.periodo}, ${n(nl.v, 1)}.`,
        series: [sh(nu, "Taxa de nupcialidade", 1, 1, "")], destaques: [destaque(nu, n0, 0, 1, ""), destaque(nu, nl, 0, 1, "")] },
      { titulo: "Idade ao primeiro casamento", tipo: "linha", fundo: "azul", eixo: "anos",
        texto: `Em ${i0.periodo}, as mulheres casavam pela primeira vez, em média, aos ${n(i0.v, 1, "anos")}. Em ${il.periodo}, aos ${n(il.v, 1, "anos")}.`,
        series: [sh(ic, "Idade média das mulheres ao primeiro casamento", 1, 1, `${NB}anos`)], destaques: [destaque(ic, i0, 0, 1, ""), destaque(ic, il, 0, 1, `${NB}anos`)] },
      { titulo: "Casamentos católicos", tipo: "gente", forma: "aliancas", fundo: "marinho", eixo: "% dos casamentos", quem: "Casamentos católicos em cada 100",
        texto: `Em ${c0.periodo}, ${n(c0.v, 1, "%")} dos casamentos foram católicos. Em ${cl.periodo}, ${n(cl.v, 1, "%")}.`,
        series: [sh(ca, "Casamentos católicos", 1, 1, `${NB}%`)] },
      { titulo: "Divórcios", tipo: "linha", fundo: "coral", eixo: "por mil habitantes", zero: true,
        texto: `O ano com mais divórcios foi ${dx.periodo}: ${n(dx.v, 1)} por cada mil habitantes. Em ${dl.periodo}, foram ${n(dl.v, 1)}.`,
        series: [sh(di, "Divórcios", 1, 1, ""), sh(nu, "Casamentos", 3, 1, "", true)], destaques: [destaque(di, dx, 0, 1, "")] },
      { titulo: "Nascimentos fora do casamento", tipo: "gente", forma: "bebe", fundo: "ceu", eixo: "% dos nascimentos", quem: "Filhos de pais não casados entre si em cada 100 nascimentos",
        texto: `Em ${f0.periodo}, ${n(f0.v, 1, "%")} dos bebés nasceram de pais que não eram casados um com o outro. Em ${fl.periodo}, ${n(fl.v, 1, "%")}.`,
        series: [sh(fc, "Nascimentos fora do casamento", 1, 1, `${NB}%`)] },
      { titulo: "Dimensão das famílias", tipo: "barras", fundo: "verde", eixo: "pessoas", zero: true,
        texto: `Em ${p0.periodo}, cada agregado familiar tinha, em média, ${n(p0.v, 1, "pessoas")}. Em ${pl.periodo}, ${n(pl.v, 1)}.`,
        series: [sh(pa, "Pessoas por agregado familiar", 1, 1, "")], destaques: [destaque(pa, p0, 0, 1, ""), destaque(pa, pl, 0, 1, "")] },
    ],
    fontes: [nu, ic, ca, di, fc, pa].map(fonte),
  };
}

function saude(): Historia | null {
  const mi = serie("pt.saude.mortalidade-infantil"), ev = serie("pt.populacao.esperanca-vida-65"), me = serie("pt.saude.medicos-inscritos"), ci = serie("pt.saude.mortalidade-circulatorio"), cc = serie("pt.saude.mortalidade-cancro"), sf = serie("pt.saude.sem-medico-familia"), ec = serie("pt.saude.espera-cirurgia");
  if (!mi || !ev || !me || !ci || !cc || !sf || !ec) return null;
  const m0 = maximo(mi), ml = ultimo(mi), e0 = primeiro(ev), el = ultimo(ev), d0 = primeiro(me), dl = ultimo(me), c0 = primeiro(ci), cl = ultimo(ci), k0 = primeiro(cc), kl = ultimo(cc), fx = maximo(sf), fl = ultimo(sf), w0 = primeiro(ec), wl = ultimo(ec);
  return {
    slug: "sessenta-anos-de-saude", capa: "saude", fundo: "ceu",
    titulo: "Sessenta anos de saúde",
    subtitulo: "A mortalidade infantil, o número de médicos, as causas de morte e as listas de espera.",
    resumo: "Indicadores de saúde em Portugal desde os anos 60.",
    miniatura: sh(mi, "", 1, 1, "").pontos,
    passos: [
      { titulo: "Mortalidade infantil", tipo: "gente", total: 1000, forma: "ponto", fundo: "marinho", eixo: "por mil nados-vivos", quem: "Mortes antes de um ano de idade em cada mil nascimentos",
        texto: `Em ${m0.periodo}, em cada mil nascimentos, ${n(m0.v, 1)} crianças morriam antes de completar um ano. Em ${ml.periodo}, ${n(ml.v, 1)}.`,
        series: [sh(mi, "Mortalidade infantil", 1, 1, "")] },
      { titulo: "Esperança de vida aos 65 anos", tipo: "linha", eixo: "anos",
        texto: `Em ${e0.periodo}, a esperança de vida aos 65 anos era de mais ${n(e0.v, 1, "anos")}. Em ${el.periodo}, foi de mais ${n(el.v, 1, "anos")}.`,
        series: [sh(ev, "Anos de vida esperados aos 65", 1, 1, `${NB}anos`)], destaques: [destaque(ev, e0, 0, 1, ""), destaque(ev, el, 0, 1, `${NB}anos`)] },
      { titulo: "Número de médicos", tipo: "barras", fundo: "azul", eixo: "por 100 mil habitantes", zero: true,
        texto: `Em ${d0.periodo}, estavam inscritos na Ordem ${n(d0.v, 0, "médicos")} por cada 100 mil habitantes. Em ${dl.periodo}, ${n(dl.v, 0)}. O número inclui todos os inscritos, mesmo os que já não exercem.`,
        series: [sh(me, "Médicos inscritos na Ordem", 1, 0, "")], destaques: [destaque(me, d0, 0, 0, ""), destaque(me, dl, 0, 0, "")] },
      { titulo: "Doenças circulatórias e cancro", tipo: "linha", fundo: "coral", eixo: "óbitos por mil habitantes", zero: true,
        texto: `As doenças do aparelho circulatório causavam ${n(c0.v, 1)} mortes por cada mil habitantes em ${c0.periodo}; em ${cl.periodo}, ${n(cl.v, 1)}. A taxa do cancro passou de ${n(k0.v, 1)} para ${n(kl.v, 1)}.`,
        series: [sh(ci, "Aparelho circulatório", 1, 1, ""), sh(cc, "Cancro", 3, 1, "")], destaques: [destaque(ci, c0, 0, 1, ""), destaque(cc, kl, 1, 1, "")] },
      { titulo: "Utentes sem médico de família", tipo: "linha", fundo: "amarelo", eixo: "pessoas", zero: true,
        texto: `Em ${quando(sf, fx)}, ${n(fx.v, 0, "pessoas")} inscritas nos centros de saúde do Continente não tinham médico de família, o número mais alto desde ${primeiro(sf).periodo.slice(0, 4)}. Em ${quando(sf, fl)}, ${n(fl.v, 0)}.`,
        series: [sh(sf, "Utentes sem médico de família", 1, 0, "")], destaques: [destaque(sf, fx, 0, 0, "")] },
      { titulo: "Lista de espera para cirurgia", tipo: "barras", fundo: "verde", eixo: "pessoas", zero: true,
        texto: `Em ${quando(ec, w0)}, havia ${n(w0.v, 0, "pessoas")} em lista de espera para cirurgia nos hospitais do SNS no Continente. Em ${quando(ec, wl)}, ${n(wl.v, 0)}.`,
        series: [sh(ec, "Pessoas em lista de espera para cirurgia", 1, 0, "")], destaques: [destaque(ec, wl, 0, 0, "")] },
    ],
    fontes: [mi, ev, me, ci, cc, sf, ec].map(fonte),
  };
}

function estrada(): Historia | null {
  const au = serie("pt.transportes.autoestradas"), fe = serie("pt.transportes.rede-ferroviaria"), ca = serie("pt.transportes.automoveis"), mo = serie("pt.transportes.mortes-estrada"), id = serie("pt.transportes.idade-carros"), el = serie("pt.transportes.carros-emissoes-nulas");
  if (!au || !fe || !ca || !mo || !id || !el) return null;
  const a0 = primeiro(au), al = ultimo(au), f0 = primeiro(fe), fl = ultimo(fe), c0 = primeiro(ca), cl = ultimo(ca), m0 = primeiro(mo), ml = ultimo(mo), i0 = primeiro(id), il = ultimo(id), e0 = primeiro(el), ez = ultimo(el);
  return {
    slug: "o-pais-do-automovel", capa: "estrada", fundo: "marinho",
    titulo: "Automóveis e transportes",
    subtitulo: "A expansão das autoestradas, a rede ferroviária, o parque automóvel e a sinistralidade.",
    resumo: "As autoestradas, os comboios, os carros e as mortes na estrada.",
    miniatura: sh(au, "", 1, 0, "").pontos,
    passos: [
      { titulo: "Autoestradas e rede ferroviária", tipo: "linha", eixo: "quilómetros", zero: true,
        texto: `Em ${a0.periodo}, havia ${n(a0.v, 0, "km")} de autoestrada e ${n(f0.v, 0, "km")} de linha férrea. Em ${al.periodo}, havia ${n(al.v, 0, "km")} de autoestrada e ${n(fl.v, 0, "km")} de linha férrea.`,
        series: [sh(au, "Autoestradas", 1, 0, `${NB}km`), sh(fe, "Rede ferroviária", 3, 0, `${NB}km`)], destaques: [destaque(au, al, 0, 0, `${NB}km`), destaque(fe, fl, 1, 0, `${NB}km`)] },
      { titulo: "Automóveis por habitante", tipo: "objeto", forma: "carro", fundo: "azul", eixo: "carros por mil habitantes",
        texto: `Em ${c0.periodo}, havia ${n(c0.v, 0, "carros")} por cada mil habitantes. Em ${cl.periodo}, ${n(cl.v, 0)}.`,
        series: [sh(ca, "Automóveis por mil habitantes", 1, 0, "")] },
      { titulo: "Mortes na estrada", tipo: "barras", fundo: "coral", eixo: "mortes por milhão de habitantes", zero: true,
        texto: `Em ${m0.periodo}, morreram na estrada ${n(m0.v, 0, "pessoas")} por cada milhão de habitantes. Em ${ml.periodo}, ${n(ml.v, 0)}.`,
        series: [sh(mo, "Mortes na estrada", 1, 0, "")], destaques: [destaque(mo, m0, 0, 0, ""), destaque(mo, ml, 0, 0, "")] },
      { titulo: "Idade dos automóveis", tipo: "linha", fundo: "ceu", eixo: "anos", zero: true,
        texto: `A idade média dos carros em circulação passou de ${n(i0.v, 1, "anos")}, em ${i0.periodo}, para ${n(il.v, 1, "anos")}, em ${il.periodo}.`,
        series: [sh(id, "Idade média dos carros", 1, 1, `${NB}anos`)], destaques: [destaque(id, i0, 0, 1, ""), destaque(id, il, 0, 1, `${NB}anos`)] },
      { titulo: "Automóveis elétricos", tipo: "gente", forma: "carro", fundo: "verde", eixo: "% dos carros novos", quem: "Automóveis elétricos em cada 100 novos",
        texto: `Em ${e0.periodo}, ${n(e0.v, 1, "%")} dos carros novos eram totalmente elétricos. Em ${ez.periodo}, ${n(ez.v, 1, "%")}.`,
        series: [sh(el, "Carros novos elétricos", 1, 1, `${NB}%`)] },
    ],
    fontes: [au, fe, ca, mo, id, el].map(fonte),
  };
}

function fogos(): Historia | null {
  const ar = serie("pt.ambiente.area-ardida"), oc = serie("pt.ambiente.incendios-rurais"), te = serie("pt.ambiente.temperatura"), bo = serie("pt.seguranca.bombeiros");
  if (!ar || !oc || !te || !bo) return null;
  const ax = maximo(ar), an = minimo(ar), al = ultimo(ar), ox = maximo(oc), ol = ultimo(oc), tx = maximo(te), t0 = primeiro(te), bx = maximo(bo), bn = minimo(bo), bl = ultimo(bo);
  return {
    slug: "os-veroes-que-arderam", capa: "fogos", fundo: "marinho",
    titulo: "Incêndios rurais",
    subtitulo: "A área ardida em cada ano, o número de incêndios, a temperatura e os bombeiros.",
    resumo: "A evolução dos incêndios rurais no Continente.",
    miniatura: sh(ar, "", 1, 0, "").pontos,
    passos: [
      { titulo: "Área ardida", tipo: "objeto", forma: "chama", eixo: "mil hectares",
        texto: `Em ${ax.periodo}, arderam no Continente ${n(ax.v, 0, "mil hectares")}, a maior área desde ${primeiro(ar).periodo}. Em ${an.periodo}, ${n(an.v, 0, "mil")}. Em ${al.periodo}, ${n(al.v, 0, "mil")}.`,
        series: [sh(ar, "Área ardida", 1, 0, `${NB}mil ha`)] },
      { titulo: "Variação entre anos", tipo: "barras", fundo: "coral", eixo: "mil hectares", zero: true,
        texto: `A área ardida varia muito de um ano para o outro. Desde ${primeiro(ar).periodo}, houve ${n(ar.pontos.filter((p) => p.v < 50).length, 0, "anos")} com menos de 50 mil hectares ardidos e ${n(ar.pontos.filter((p) => p.v > 200).length, 0, "anos")} com mais de 200 mil.`,
        series: [sh(ar, "Área ardida", 1, 0, `${NB}mil ha`)], destaques: [destaque(ar, ax, 0, 0, `${NB}mil`), destaque(ar, al, 0, 0, `${NB}mil`)] },
      { titulo: "Número de incêndios", tipo: "linha", fundo: "amarelo", eixo: "mil incêndios por ano", zero: true,
        texto: `Em ${ox.periodo}, houve ${n(ox.v, 1, "mil")} incêndios rurais. Em ${ol.periodo}, ${n(ol.v, 1, "mil")}.`,
        series: [sh(oc, "Incêndios rurais", 1, 1, `${NB}mil`)], destaques: [destaque(oc, ox, 0, 1, `${NB}mil`), destaque(oc, ol, 0, 1, `${NB}mil`)] },
      { titulo: "Temperatura média", tipo: "linha", fundo: "azul", eixo: "°C, média do ano",
        texto: `A temperatura média do ar no Continente foi de ${n(t0.v, 1, "°C")} em ${t0.periodo}. O ano mais quente desde então foi ${tx.periodo}, com ${n(tx.v, 1, "°C")}.`,
        series: [sh(te, "Temperatura média do ar", 1, 1, `${NB}°C`)], destaques: [destaque(te, tx, 0, 1, `${NB}°C`)] },
      { titulo: "Número de bombeiros", tipo: "barras", fundo: "marinho", eixo: "bombeiros", zero: true,
        texto: `Em ${bx.periodo}, havia ${n(bx.v, 0, "bombeiros")}, entre voluntários e profissionais. Em ${bn.periodo}, ${n(bn.v, 0)}, o número mais baixo da série. Em ${bl.periodo}, ${n(bl.v, 0)}.`,
        series: [sh(bo, "Bombeiros", 1, 0, "")], destaques: [destaque(bo, bx, 0, 0, ""), destaque(bo, bn, 0, 0, "")] },
    ],
    fontes: [ar, oc, te, bo].map(fonte),
  };
}

function cultura(): Historia | null {
  const ci = serie("pt.cultura.espetadores-cinema"), te = serie("pt.cultura.espetadores-teatro"), mu = serie("pt.cultura.visitantes-museus"), pb = serie("pt.cultura.preco-bilhetes"), ne = serie("pt.digital.internet-em-casa");
  if (!ci || !te || !mu || !pb || !ne) return null;
  const c0 = primeiro(ci), cx = maximo(ci), cl = ultimo(ci), tn = minimo(te), tx = maximo(te), tl = ultimo(te), m0 = primeiro(mu), mx = maximo(mu), ml = ultimo(mu), n0 = primeiro(ne), nl = ultimo(ne), b0 = primeiro(pb), bl = ultimo(pb);
  return {
    slug: "da-plateia-ao-museu", capa: "cultura", fundo: "coral",
    titulo: "Cinema, teatro e museus",
    subtitulo: "Espetadores de cinema e de teatro e visitantes de museus ao longo das últimas décadas.",
    resumo: "O cinema, o teatro, os museus e a internet em casa.",
    miniatura: sh(ci, "", 1, 1, "").pontos,
    passos: [
      { titulo: "Cinema", tipo: "barras", fundo: "marinho", eixo: "milhões de bilhetes por ano", zero: true,
        texto: `Em ${c0.periodo}, foram vendidos ${n(c0.v, 1, "milhões")} de bilhetes de cinema. O ano com mais bilhetes foi ${cx.periodo}, com ${n(cx.v, 1, "milhões")}. Em ${cl.periodo}, foram ${n(cl.v, 1, "milhões")}.`,
        series: [sh(ci, "Espetadores de cinema", 1, 1, `${NB}milhões`)], destaques: [destaque(ci, cx, 0, 1, `${NB}milhões`), destaque(ci, cl, 0, 1, "")] },
      { titulo: "Teatro", tipo: "linha", eixo: "milhões de espetadores por ano", zero: true,
        texto: `O teatro teve ${n(tn.v, 2, "milhões")} de espetadores em ${tn.periodo}, o número mais baixo desde ${primeiro(te).periodo}, e ${n(tx.v, 2, "milhões")} em ${tx.periodo}, o mais alto. Em ${tl.periodo}, ${n(tl.v, 2, "milhões")}.`,
        series: [sh(te, "Espetadores de teatro", 1, 2, `${NB}milhões`)], destaques: [destaque(te, tn, 0, 2, ""), destaque(te, tx, 0, 2, `${NB}milhões`)] },
      { titulo: "Museus", tipo: "barras", fundo: "amarelo", eixo: "milhões de visitas por ano", zero: true,
        texto: `Em ${m0.periodo}, os museus receberam ${n(m0.v * 1000, 0, "mil")} visitas. Em ${ml.periodo}, ${n(ml.v, 1, "milhões")}${mx.periodo !== ml.periodo ? `; o máximo é o de ${mx.periodo}, ${n(mx.v, 1, "milhões")}` : ""}. O número inclui residentes e turistas.`,
        series: [sh(mu, "Visitantes de museus", 1, 1, `${NB}milhões`)], destaques: [destaque(mu, mx, 0, 1, `${NB}milhões`)] },
      { titulo: "Preço dos bilhetes", tipo: "linha", fundo: "azul", eixo: "euros por bilhete", zero: true,
        texto: `Nos espetáculos ao vivo, o bilhete custou em média ${n(b0.v, 2, "euros")} em ${b0.periodo} e ${n(bl.v, 2, "euros")} em ${bl.periodo}.`,
        series: [sh(pb, "Preço médio dos bilhetes", 1, 2, `${NB}€`)], destaques: [destaque(pb, b0, 0, 2, `${NB}€`), destaque(pb, bl, 0, 2, `${NB}€`)] },
      { titulo: "Internet em casa", tipo: "gente", forma: "casa", fundo: "verde", eixo: "% dos agregados", quem: "Casas com internet em cada 100",
        texto: `Em ${n0.periodo}, ${n(n0.v, 1, "%")} das casas tinham internet. Em ${nl.periodo}, ${n(nl.v, 1, "%")}.`,
        series: [sh(ne, "Casas com internet", 1, 1, `${NB}%`)] },
    ],
    fontes: [ci, te, mu, pb, ne].map(fonte),
  };
}

function ordenados(): Historia | null {
  const sm = serie("pt.emprego.salario-minimo"), sl = serie("pt.rendimentos.salario-liquido"), ip = serie("pt.precos.ipc.homologa"), sr = serie("pt.rendimentos.salario-real"), pb = serie("pt.rendimentos.pobreza"), pp = serie("pt.rendimentos.poupanca");
  if (!sm || !sl || !ip || !sr || !pb || !pp) return null;
  const m0 = primeiro(sm), ml = ultimo(sm), l0 = primeiro(sl), ll = ultimo(sl), ix = maximo(ip), il = ultimo(ip), r0 = primeiro(sr), rl = ultimo(sr), b0 = primeiro(pb), bl = ultimo(pb), px = maximo(pp), pn = minimo(pp), pl = ultimo(pp);
  return {
    slug: "o-que-da-o-ordenado", capa: "ordenados", fundo: "verde",
    titulo: "Salários e custo de vida",
    subtitulo: "O salário mínimo, o salário líquido, a inflação, a pobreza e a poupança.",
    resumo: "A evolução dos salários em comparação com os preços.",
    miniatura: sh(sl, "", 1, 0, "").pontos,
    passos: [
      { titulo: "Salário mínimo", tipo: "barras", eixo: "euros por mês, em 12 meses", zero: true,
        texto: `O salário mínimo, com os 14 pagamentos repartidos por 12 meses, passou de ${n(m0.v, 0, "euros")} em ${m0.periodo.slice(0, 4)} para ${n(ml.v, 0, "euros")} em ${ml.periodo.slice(0, 4)}, antes de descontos.`,
        series: [sh(sm, "Salário mínimo", 1, 0, `${NB}€`)], destaques: [destaque(sm, m0, 0, 0, `${NB}€`), destaque(sm, ml, 0, 0, `${NB}€`)] },
      { titulo: "Salário líquido", tipo: "linha", fundo: "azul", eixo: "euros por mês", zero: true,
        texto: `O salário líquido médio dos trabalhadores por conta de outrem era de ${n(l0.v, 0, "euros")} por mês no ${quando(sl, l0)}. No ${quando(sl, ll)}, foi de ${n(ll.v, 0, "euros")}, depois de impostos e contribuições.`,
        series: [sh(sl, "Salário líquido médio", 1, 0, `${NB}€`)], destaques: [destaque(sl, l0, 0, 0, `${NB}€`), destaque(sl, ll, 0, 0, `${NB}€`)] },
      { titulo: "Inflação", tipo: "barras", fundo: "coral", eixo: "% face ao ano anterior", zero: true,
        texto: `Em ${quando(ip, ix)}, os preços estavam ${n(ix.v, 1, "%")} acima dos de um ano antes, a maior subida desde ${primeiro(ip).periodo.slice(0, 4)}. Em ${quando(ip, il)}, ${n(il.v, 1, "%")}.`,
        series: [sh(ip, "Inflação", 1, 1, `${NB}%`)], destaques: [destaque(ip, ix, 0, 1, `${NB}%`)] },
      { titulo: "Salário real", tipo: "linha", fundo: "marinho", eixo: `euros por ano, a preços de ${rl.periodo}`,
        texto: `A preços de ${rl.periodo}, o salário médio anual de quem trabalha a tempo completo era de ${n(r0.v, 0, "euros")} em ${r0.periodo} e de ${n(rl.v, 0, "euros")} em ${rl.periodo}, antes de descontos.`,
        series: [sh(sr, "Salário real", 1, 0, `${NB}€`)], destaques: [destaque(sr, r0, 0, 0, `${NB}€`), destaque(sr, rl, 0, 0, `${NB}€`)] },
      { titulo: "Risco de pobreza", tipo: "gente", fundo: "ceu", eixo: "% da população", quem: "Pessoas em risco de pobreza em cada 100",
        texto: `Em ${b0.periodo}, ${n(b0.v, 1, "%")} da população estava em risco de pobreza. Em ${bl.periodo}, ${n(bl.v, 1, "%")}.`,
        series: [sh(pb, "Risco de pobreza", 1, 1, `${NB}%`)] },
      { titulo: "Poupança das famílias", tipo: "linha", fundo: "amarelo", eixo: "% do rendimento disponível", zero: true,
        texto: `Em ${px.periodo}, as famílias poupavam ${n(px.v, 1, "%")} do rendimento disponível. Em ${pn.periodo}, ${n(pn.v, 1, "%")}, o valor mais baixo desde ${primeiro(pp).periodo}. Em ${pl.periodo}, ${n(pl.v, 1, "%")}.`,
        series: [sh(pp, "Poupança das famílias", 1, 1, `${NB}%`)], destaques: [destaque(pp, px, 0, 1, `${NB}%`), destaque(pp, pn, 0, 1, `${NB}%`)] },
    ],
    fontes: [sm, sl, ip, sr, pb, pp].map(fonte),
  };
}

let cache: Historia[] | null = null;
/** As histórias, pela ordem do índice. */
export function historias(): Historia[] {
  cache ??= [casas(), escola(), envelhecimento(), migracoes(), ordenados(), eletricidade(), troika(), saude(), familias(), estrada(), turismo(), fogos(), cultura()].filter((h): h is Historia => h !== null);
  return cache;
}

export const historia = (slug: string) => historias().find((h) => h.slug === slug) ?? null;
