/**
 * Histórias com dados: páginas que se leem a deslizar, com um gráfico que muda a cada passo. Usam só séries que o site
 * já tem, lidas ao compilar; os números dos textos (máximos, mínimos, últimos valores, contagens) saem dos dados, por
 * isso as histórias atualizam-se sozinhas quando sai um valor novo. Nada é estimado nem calculado além disso.
 */
import { lerSerie, type Ficheiro } from "./dados";
import { numero } from "./formato";
import { periodoCurto, periodoLongo } from "./periodos";
import type { Frequencia } from "./tipos";

export interface PontoH { x: number; v: number; p: string }
export interface SerieH { rotulo: string; cor: number; pontos: PontoH[]; casas: number; sufixo: string; fraca?: boolean }
export interface MarcaH { x: number; rotulo: string; curto?: string }
export interface DestaqueH { serie: number; x: number; v: number; rotulo: string }
export interface PassoH {
  titulo: string;
  /** Texto do passo; **assim** fica a negrito. */
  texto: string;
  tipo: "linha" | "barras";
  series: SerieH[];
  eixo: string;
  desde?: number;
  zero?: boolean;
  referencia?: { v: number; rotulo: string };
  marcas?: MarcaH[];
  destaques?: DestaqueH[];
}
export interface Historia {
  slug: string;
  titulo: string;
  subtitulo: string;
  resumo: string;
  passos: PassoH[];
  fontes: { nome: string; href: string }[];
  /** Pontos para a miniatura do índice (a série do primeiro passo). */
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
    slug: "da-troika-ate-hoje",
    titulo: "Da troika até hoje",
    subtitulo: "A crise da dívida, o resgate e o caminho de volta, em cinco gráficos.",
    resumo: "Os juros, o desemprego, a dívida e as contas públicas desde o pedido de ajuda de 2011.",
    miniatura: sh(juro, "", 1, 2, "").pontos,
    passos: [
      {
        titulo: "O preço de pedir emprestado",
        texto: `Em ${quando(juro, jm)}, o Estado pagava **${numero(jm.v, 1)}${NB}%** ao ano para pedir dinheiro emprestado a dez anos. Em abril de 2011, Portugal tinha pedido ajuda externa à União Europeia e ao FMI. Em ${quando(juro, ju)}, o juro estava em **${numero(ju.v, 1)}${NB}%**.`,
        tipo: "linha", eixo: "% ao ano", zero: true,
        series: [sh(juro, "Juro das obrigações a 10 anos", 1, 2, `${NB}%`)],
        marcas, destaques: [destaque(juro, jm, 0, 1, `${NB}%`)],
      },
      {
        titulo: "O desemprego disparou",
        texto: `O desemprego chegou a **${numero(dm.v, 1)}${NB}%** da população ativa em ${quando(des, dm)}. Em ${quando(des, du)}, estava em **${numero(du.v, 1)}${NB}%**.`,
        tipo: "linha", eixo: "% da população ativa", zero: true,
        series: [sh(des, "Taxa de desemprego", 1, 1, `${NB}%`)],
        marcas, destaques: [destaque(des, dm, 0, 1, `${NB}%`)],
      },
      {
        titulo: "Os mais novos foram os mais atingidos",
        texto: `Entre quem tem menos de 25 anos, o desemprego chegou a **${numero(vm.v, 1)}${NB}%** em ${quando(jov, vm)}. Em ${quando(jov, vu)}, **${numero(vu.v, 1)}${NB}%**${vu.v > du.v ? `, contra ${numero(du.v, 1)}${NB}% em todas as idades` : ""}.`,
        tipo: "linha", eixo: "% da população ativa", zero: true,
        series: [sh(jov, "Desemprego jovem (menos de 25 anos)", 2, 1, `${NB}%`), sh(des, "Desemprego de todas as idades", 1, 1, `${NB}%`, true)],
        marcas, destaques: [destaque(jov, vm, 0, 1, `${NB}%`)],
      },
      {
        titulo: "A dívida",
        texto: `A dívida pública chegou a **${numero(qm.v, 1)}${NB}%** do PIB no ${quando(div, qm)}, o valor mais alto da série. No ${quando(div, qu)}, estava em **${numero(qu.v, 1)}${NB}%**.`,
        tipo: "linha", eixo: "% do PIB", zero: true,
        series: [sh(div, "Dívida pública", 3, 1, `${NB}%`)],
        marcas: [...marcas, { x: PANDEMIA, rotulo: "Pandemia" }], destaques: [destaque(div, qm, 0, 1, `${NB}%`)],
      },
      {
        titulo: "As contas do Estado",
        texto: `De ${primeiro(saldo).periodo} a ${ultimo(saldo).periodo}, as contas públicas fecharam com défice em ${defices} anos${excedentes.length ? ` e com excedente em ${excedentes.length} (${excedentes.map((p) => p.periodo).join(", ").replace(/, ([^,]*)$/, " e $1")})` : ""}. O maior défice foi o de ${pior.periodo}: **${numero(pior.v, 1)}${NB}%** do PIB.`,
        tipo: "barras", eixo: "% do PIB", zero: true,
        series: [sh(saldo, "Saldo orçamental", 4, 1, `${NB}%`)],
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
    slug: "um-pais-que-envelhece",
    titulo: "Um país que envelhece",
    subtitulo: "Vivemos mais, temos menos filhos e mais tarde. O que isso faz a um país, em sete gráficos.",
    resumo: "A idade mediana, a esperança de vida, os filhos, os nascimentos e quem chega de fora.",
    miniatura: sh(med, "", 1, 1, "").pontos,
    passos: [
      {
        titulo: "A idade que divide o país ao meio",
        texto: `Em ${m0.periodo}, metade dos portugueses tinha menos de **${numero(m0.v, 1)}${NB}anos**. Em ${mu.periodo}, a idade que divide o país ao meio era **${numero(mu.v, 1)}${NB}anos**.`,
        tipo: "linha", eixo: "anos", series: [sh(med, "Idade mediana", 1, 1, `${NB}anos`)],
        destaques: [destaque(med, m0, 0, 1, ""), destaque(med, mu, 0, 1, `${NB}anos`)],
      },
      {
        titulo: "Vive-se muito mais",
        texto: `Uma criança nascida em ${v0.periodo} podia esperar viver **${numero(v0.v, 1)}${NB}anos**. Em ${vu.periodo}, **${numero(vu.v, 1)}${NB}anos**.`,
        tipo: "linha", eixo: "anos", series: [sh(vida, "Esperança de vida à nascença", 2, 1, `${NB}anos`)],
        destaques: [destaque(vida, v0, 0, 1, ""), destaque(vida, vu, 0, 1, `${NB}anos`)],
      },
      {
        titulo: "Menos filhos",
        texto: `Em ${f0.periodo}, cada mulher tinha em média **${numero(f0.v, 2)}** filhos. Para as gerações se renovarem são precisos cerca de 2,1${ultimoRenova ? `, e o último ano em que se chegou lá foi ${ultimoRenova.periodo}` : ""}. Em ${fu.periodo}: **${numero(fu.v, 2)}**.`,
        tipo: "linha", eixo: "filhos por mulher", zero: true,
        series: [sh(fec, "Filhos por mulher", 3, 2, "")],
        referencia: { v: 2.1, rotulo: "2,1: o nível que renova as gerações" },
        destaques: [destaque(fec, fu, 0, 2, "")],
      },
      {
        titulo: "E mais tarde",
        texto: `Em ${a0.periodo}, a mãe tinha o primeiro filho, em média, aos **${numero(a0.v, 1)}${NB}anos**. Em ${au.periodo}, aos **${numero(au.v, 1)}**.`,
        tipo: "linha", eixo: "anos", series: [sh(mae, "Idade média da mãe ao primeiro filho", 3, 1, `${NB}anos`)],
        destaques: [destaque(mae, a0, 0, 1, ""), destaque(mae, au, 0, 1, `${NB}anos`)],
      },
      {
        titulo: "Mais velhos do que novos",
        texto: cruza
          ? `Em ${cruza.periodo}, passou a haver mais pessoas com 65 ou mais anos (**${numero(cruza.v, 1)}${NB}%**) do que com menos de 20 (${numero(jovens.get(cruza.periodo) as number, 1)}${NB}%). Em ${ultimo(ido).periodo}, eram **${numero(ultimo(ido).v, 1)}${NB}%** e ${numero(ultimo(jov).v, 1)}${NB}%.`
          : `Em ${ultimo(ido).periodo}, ${numero(ultimo(ido).v, 1)}${NB}% da população tinha 65 ou mais anos e ${numero(ultimo(jov).v, 1)}${NB}% menos de 20.`,
        tipo: "linha", eixo: "% da população", zero: true,
        series: [sh(jov, "Menos de 20 anos", 2, 1, `${NB}%`), sh(ido, "65 ou mais anos", 4, 1, `${NB}%`)],
        destaques: cruza ? [destaque(ido, cruza, 1, 1, `${NB}%`)] : [],
      },
      {
        titulo: "Morrem mais do que nascem",
        texto: inicioNeg
          ? `Desde ${inicioNeg.periodo}, todos os anos morrem mais pessoas do que nascem. Em ${nu.periodo}, a diferença foi de **${pessoas(nu.v)}**.`
          : `Em ${nu.periodo}, nasceram mais ${pessoas(nu.v)} do que morreram.`,
        tipo: "barras", eixo: "pessoas", zero: true,
        series: [sh(nat, "Saldo natural (nascimentos menos óbitos)", 4, 0, "")],
        destaques: [destaque(nat, minimo(nat), 0, 0, "")],
      },
      {
        titulo: "Quem chega",
        texto: gu.v > 0
          ? `O que tem compensado é quem vem viver para cá: em ${gu.periodo}, entraram mais **${pessoas(gu.v)}** do que as que saíram.`
          : `Em ${gu.periodo}, saíram mais ${pessoas(gu.v)} do que as que entraram.`,
        tipo: "barras", eixo: "pessoas", zero: true,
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
    slug: "a-eletricidade-que-vem-do-vento-e-do-sol",
    titulo: "A eletricidade que vem do vento e do sol",
    subtitulo: "O fim do carvão, a chuva que manda nas barragens e o sol que não para de crescer.",
    resumo: "De onde vem a eletricidade produzida em Portugal, mês a mês.",
    miniatura: sh(ren, "", 1, 0, "").pontos,
    passos: [
      {
        titulo: "Quase tudo renovável",
        texto: `Em ${quando(ren, ru)}, **${numero(ru.v, 0)}${NB}%** da eletricidade produzida em Portugal veio de fontes renováveis. O mês mais alto foi ${quando(ren, rm)}, com ${numero(rm.v, 0)}${NB}%; o mais baixo, ${quando(ren, rn)}, com ${numero(rn.v, 0)}${NB}%.`,
        tipo: "linha", eixo: "% da eletricidade produzida", zero: true,
        series: [sh(ren, "Eletricidade de fontes renováveis", 1, 0, `${NB}%`)],
        destaques: [destaque(ren, rm, 0, 0, `${NB}%`), destaque(ren, ru, 0, 0, `${NB}%`)],
      },
      {
        titulo: "O fim do carvão",
        texto: `O carvão chegou a dar **${numero(cm.v, 0)}${NB}%** da eletricidade, em ${quando(car, cm)}.${semCarvaoDesde ? ` O último mês com carvão foi ${quando(car, ultimoCarvao)}; desde então, nenhum.` : ""} O gás natural ficou: em ${quando(gas, ultimo(gas))}, ${numero(ultimo(gas).v, 0)}${NB}%.`,
        tipo: "linha", eixo: "% da eletricidade produzida", zero: true,
        series: [sh(car, "Carvão", 5, 1, `${NB}%`), sh(gas, "Gás natural", 6, 1, `${NB}%`, true)],
        destaques: [destaque(car, cm, 0, 0, `${NB}%`)],
      },
      {
        titulo: "A água depende da chuva",
        texto: `As barragens dão muito num inverno chuvoso e pouco num ano seco: a eletricidade de origem hídrica já foi **${numero(am.v, 0)}${NB}%** do total num mês (${quando(agua, am)}) e só ${numero(an.v, 0)}${NB}% noutro (${quando(agua, an)}).`,
        tipo: "linha", eixo: "% da eletricidade produzida", zero: true,
        series: [sh(agua, "Hídrica", 2, 1, `${NB}%`)],
        destaques: [destaque(agua, am, 0, 0, `${NB}%`), destaque(agua, an, 0, 0, `${NB}%`)],
      },
      {
        titulo: "O vento e o sol",
        texto: `Em ${quando(vento, vu)}, o vento deu ${numero(vu.v, 0)}${NB}% da eletricidade. O sol, que em ${quando(sol, s0)} dava ${numero(s0.v, 1)}${NB}%, deu **${numero(su.v, 0)}${NB}%** em ${quando(sol, su)}; o mês mais solar foi ${quando(sol, sm)}, com ${numero(sm.v, 0)}${NB}%.`,
        tipo: "linha", eixo: "% da eletricidade produzida", zero: true,
        series: [sh(vento, "Eólica", 1, 1, `${NB}%`), sh(sol, "Solar", 7, 1, `${NB}%`)],
        destaques: [destaque(sol, sm, 1, 0, `${NB}%`)],
      },
      {
        titulo: "As centrais por trás",
        texto: `Em ${p0.periodo}, a potência renovável instalada em Portugal era de ${numero(p0.v, 0)}${NB}MW. Em ${pu.periodo}, **${numero(pu.v, 0)}${NB}MW**.`,
        tipo: "barras", eixo: "MW", zero: true,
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
    slug: "o-pais-que-nos-visita",
    titulo: "O país que nos visita",
    subtitulo: "As dormidas, os meses de verão, a paragem da pandemia e o que os visitantes gastam.",
    resumo: "O turismo em Portugal, mês a mês, desde 2006.",
    miniatura: sh(dor, "", 1, 1, "").pontos,
    passos: [
      {
        titulo: "O mês com mais dormidas",
        texto: `Em ${quando(dor, dm)}, houve **${milhoes(dm.v)}** de dormidas nos alojamentos turísticos, o mês com mais dormidas desde ${primeiro(dor).periodo.slice(0, 4)}.`,
        tipo: "linha", eixo: "milhões de dormidas", zero: true,
        series: [sh(dor, "Dormidas em alojamento turístico", 1, 2, `${NB}milhões`)],
        destaques: [destaque(dor, dm, 0, 1, `${NB}milhões`)],
      },
      {
        titulo: "O mês em que tudo parou",
        texto: `Em ${quando(dor, dn)}${/^202[01]/.test(dn.periodo) ? ", com o país fechado pela pandemia" : ""}, houve só **${numero(dn.v * 1000, 0)}${NB}mil** dormidas, o mês com menos de toda a série.`,
        tipo: "linha", eixo: "milhões de dormidas", zero: true, desde: 2017,
        series: [sh(dor, "Dormidas em alojamento turístico", 1, 2, `${NB}milhões`)],
        marcas: [{ x: PANDEMIA, rotulo: "Pandemia" }], destaques: [destaque(dor, dn, 0, 2, `${NB}milhões`)],
      },
      {
        titulo: "O verão manda",
        texto: `Em ${anoC}, o mês com mais dormidas foi ${mesNome(altoC)}, com **${milhoes(altoC.v)}**; o com menos, ${mesNome(baixoC)}, com ${milhoes(baixoC.v)}.`,
        tipo: "barras", eixo: "milhões de dormidas", zero: true,
        series: [{ ...sh(dor, "Dormidas em alojamento turístico", 1, 2, `${NB}milhões`), pontos: mesesC.map(({ x, v, p }) => ({ x, v, p })) }],
        destaques: [destaque(dor, altoC, 0, 1, `${NB}milhões`), destaque(dor, baixoC, 0, 1, `${NB}milhões`)],
      },
      {
        titulo: "O que os visitantes gastam",
        texto: `As receitas do turismo, o que os visitantes de fora gastam em Portugal, foram **${numero(ru.v, 0)}${NB}milhões de euros** em ${quando(rec, ru)}, em valores corrigidos de sazonalidade (sem o peso dos meses de verão). No pior mês, ${quando(rec, rn)}, ${numero(rn.v, 0)}${NB}milhões.`,
        tipo: "linha", eixo: "milhões de euros por mês", zero: true,
        series: [sh(rec, "Receitas do turismo (corrigidas de sazonalidade)", 2, 0, `${NB}milhões de euros`)],
        marcas: [{ x: PANDEMIA, rotulo: "Pandemia" }], destaques: [destaque(rec, ru, 0, 0, `${NB}M€`)],
      },
      {
        titulo: "De fora",
        texto: `Em ${nu.periodo}, **${numero(nu.v, 1)}${NB}%** dos hóspedes dos alojamentos turísticos vinham do estrangeiro.`,
        tipo: "barras", eixo: "% dos hóspedes", zero: true,
        series: [sh(nres, "Hóspedes não residentes", 2, 1, `${NB}%`)],
        destaques: [destaque(nres, nu, 0, 1, `${NB}%`)],
      },
    ],
    fontes: [fonte(dor), fonte(rec), fonte(nres)],
  };
}

let cache: Historia[] | null = null;
/** As histórias, pela ordem do índice (alfabética). */
export function historias(): Historia[] {
  if (!cache) {
    cache = [troika(), eletricidade(), turismo(), envelhecimento()]
      .filter((h): h is Historia => h !== null)
      .sort((a, b) => a.titulo.localeCompare(b.titulo, "pt"));
  }
  return cache;
}

export const historia = (slug: string) => historias().find((h) => h.slug === slug) ?? null;
