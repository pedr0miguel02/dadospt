/**
 * As imagens para partilhar das páginas da Europa e do mundo: a comparação com os Estados-membros,
 * cada país da UE, as regiões europeias, os países de língua portuguesa e as migrações.
 */
import "server-only";

import type { CartaoPartilha, ItemBarra, ItemNumero } from "../cartaoPartilha";
import { indicadoresEuropeus } from "../dados";
import { CIDADES, EDIFICIOS } from "../edificios";
import type { DadosComercioMundo } from "../comercioMundo";
import { milhoes as milhoesDeEuros } from "../comercioMundoTipos";
import { numero } from "../formato";
import type { DadosVoos } from "../voos";
import type { DadosLusofonia } from "../lusofonia";
import { LUSOS, ORDEM } from "../lusofoniaTipos";
import { NOMES_NATO } from "../nato";
import { dadosNato } from "../natoDados";
import { portugalPorAno, votacoesOnu } from "@/lib/onuVotos";
import { dadosOnu, pazPorPais } from "../onuDados";
import { dadosMigracoes, isoDe } from "../migracoes";
import { CPLP, dadosMundo } from "../mundo";
import { fichaPais, indicadoresParaPaises, lugarBom, numerosPais } from "../paises";
import { nomePais } from "../paisesMundo";
import { dadosJovensCasa, emCasaDosPais, idadeDeSaida, REGIMES_JOVENS } from "../jovensCasa";
import { dadosOrcamentoUE } from "../orcamentoUE";
import { milhoes, saldo } from "../orcamentoUETipos";
import { PAISES_UE, type PaisUE } from "../paisesUE";
import { periodoLongo } from "../periodos";
import { dadosRegioes } from "../regioesUE";
import type { Frequencia } from "../tipos";
import { n0 } from "./comum";
import { porExtenso } from "@/lib/euros";
import { escrito, lugar, ordenadas, type Rede } from "@/lib/metros";
import { HORAS_TOTAL, RAMOS } from "@/lib/defesa";

const CINZA_REFERENCIA = "#8d9893";

/** Os Estados-membros num indicador europeu, do mais alto ao mais baixo, com a média da UE no seu lugar. */
export function cartaoEuropa(slug = "pib-per-capita"): CartaoPartilha | null {
  const ind = indicadoresEuropeus().find((i) => i.slug === slug);
  // Só os Estados-membros (a média da UE e a da Zona Euro entram à parte, como referência)
  const membros = new Set(PAISES_UE.map((p) => p.codigo));
  const paises = ind ? ind.paises.filter((p) => membros.has(p.codigo)) : [];
  if (!ind || paises.length < 20) return null;
  const texto = (v: number) => numero(v, ind.casas);
  const itens: ItemBarra[] = [...paises]
    .sort((a, b) => b.valor - a.valor)
    .map((p) => ({ nome: p.nome, valor: p.valor, texto: texto(p.valor), pais: p.codigo, realce: p.codigo === "PT" }));
  if (ind.referencia) {
    const r = ind.referencia;
    const k = itens.findIndex((it) => it.valor < r.valor);
    itens.splice(k < 0 ? itens.length : k, 0, { nome: r.nome, valor: r.valor, texto: texto(r.valor), pais: "EU", cor: CINZA_REFERENCIA });
  }
  const vPT = paises.find((x) => x.codigo === "PT")?.valor;
  const lugar = vPT === undefined ? null : 1 + paises.filter((p) => p.valor > vPT).length;
  const quando = periodoLongo(ind.periodo, ind.freq as Frequencia);
  return {
    titulo: `${ind.nome}: Portugal e os outros países da UE`,
    subtitulo: `${ind.nome} em ${quando}, em ${ind.unidade}, nos ${paises.length} Estados-membros.${lugar ? ` Portugal fica em ${lugar}.º lugar.` : ""}`,
    fonte: `Fonte: ${ind.fonte}`,
    endereco: "lusometro.pt/europa",
    ficheiro: `europa-${slug}-${ind.periodo}`,
    visual: { tipo: "barras", coluna: ind.unidade.charAt(0).toUpperCase() + ind.unidade.slice(1), itens },
  };
}

/** O saldo de cada país com o orçamento da UE, de quem mais recebe a quem mais paga. */
export function cartaoOrcamentoUE(): CartaoPartilha | null {
  const d = dadosOrcamentoUE();
  if (!d) return null;
  const ano = Object.keys(d.anos).at(-1)!;
  const x = d.anos[ano];
  const itens: ItemBarra[] = PAISES_UE.filter((p) => x[p.codigo]).map((p) => ({ p, v: saldo(x[p.codigo], false) })).sort((a, b) => b.v - a.v)
    .map(({ p, v }) => ({ nome: p.nome, valor: v, texto: `${v > 0 ? "+" : "−"}${milhoes(v)}`, pais: p.codigo, realce: p.codigo === "PT", cor: v > 0 ? "#0e9384" : "#f2593d" }));
  return {
    titulo: `Saldo de cada país com o orçamento da União Europeia, em ${ano}`,
    subtitulo: `Fundos recebidos do orçamento da União menos a contribuição de cada país. Portugal recebeu ${porExtenso(milhoes(x.PT.r))} e entregou ${porExtenso(milhoes(x.PT.p))}.`,
    fonte: "Fonte: Comissão Europeia. Sem o NextGenerationEU",
    endereco: "lusometro.pt/europa/orcamento",
    ficheiro: `orcamento-ue-${ano}`,
    visual: { tipo: "barras", coluna: "Saldo", itens, legenda: [{ cor: "#0e9384", rotulo: "Recebe mais do que contribui" }, { cor: "#f2593d", rotulo: "Contribui mais do que recebe" }] },
  };
}

/** Os sete edifícios da União Europeia pela altura. */
export function cartaoEdificios(): CartaoPartilha {
  const itens: ItemBarra[] = [...EDIFICIOS].sort((a, b) => b.altura.m - a.altura.m).map((e) => ({ nome: e.nome, valor: e.altura.m, texto: `${e.altura.m} m`, detalhe: e.casa === e.nome ? CIDADES[e.cidade].nome : `${e.casa}, ${CIDADES[e.cidade].nome}`, cor: "#1764f2" }));
  return {
    titulo: "Sedes das instituições europeias",
    subtitulo: "Sete edifícios principais das instituições europeias, em quatro cidades, pela altura do ponto mais alto.",
    fonte: "Fontes: BCE, Tribunal de Justiça, Eurométropole de Strasbourg e modelos oficiais em 3D de Bruxelas e do Luxemburgo",
    endereco: "lusometro.pt/edificios-da-uniao",
    ficheiro: "edificios-da-uniao",
    visual: { tipo: "barras", coluna: "Altura em metros", itens },
  };
}

/** Portugal na NATO: quanto gasta cada aliado em defesa, no ano mais recente. */
export function cartaoNato(): CartaoPartilha {
  const d = dadosNato(), k = d.anos.length - 1, ordem = Object.keys(d.pib).filter((c) => c.length === 2 && d.pib[c][k] !== null).sort((a, b) => d.pib[b][k]! - d.pib[a][k]! || (a === "PT" ? -1 : b === "PT" ? 1 : 0)), lugar = ordem.indexOf("PT");
  const mostra = [...new Set([...ordem.slice(0, 5), ...ordem.slice(Math.max(5, lugar - 2), lugar + 3), ordem[ordem.length - 1]])];
  const itens: ItemBarra[] = mostra.map((c) => ({ nome: NOMES_NATO[c], valor: d.pib[c][k]!, texto: `${numero(d.pib[c][k]!, 2)} %`, detalhe: `${ordem.indexOf(c) + 1}.º lugar`, pais: c, realce: c === "PT" }));
  return {
    titulo: "Portugal na NATO",
    subtitulo: `Despesa em defesa em percentagem do PIB, em ${d.anos[k]} (estimativa). Portugal é o ${lugar + 1}.º de ${ordem.length} aliados.`,
    fonte: `Fonte: NATO, Defence Expenditure of NATO Countries, ${d.edicao}`,
    endereco: "lusometro.pt/nato",
    ficheiro: "portugal-na-nato",
    visual: { tipo: "barras", coluna: "% do PIB", itens },
  };
}

/** Portugal na ONU: os mandatos no Conselho de Segurança, os votos, os capacetes azuis e a quota (sem o emblema da ONU, de uso reservado). */
export function cartaoOnu(): CartaoPartilha {
  const d = dadosOnu(), paz = pazPorPais(d), fim = paz.meses.length - 1, agora = paz.grupos.reduce((s, g) => s + g.valores[fim], 0), hoje = +d.atualizado.slice(0, 4), q = d.quota.find(([a]) => a === hoje)?.[1] ?? d.quota.at(-1)![1], mandatos = d.conselho.anos.filter((a) => !d.conselho.anos.includes(a - 1)).map((a) => `${a}–${String(a + 1).slice(2)}`);
  const itens: ItemNumero[] = [
    { rotulo: "Membro desde", valor: "1955", detalhe: "Entrou a 14 de dezembro" }, { rotulo: "Mandatos no Conselho de Segurança", valor: String(mandatos.length), detalhe: mandatos.join(", ") },
    { rotulo: "Capacetes azuis portugueses", valor: numero(agora, 0), detalhe: `Em ${periodoLongo(paz.meses[fim], "mensal")}` }, { rotulo: "Parte do orçamento da ONU", valor: numero(q, 3), sufixo: "%", detalhe: `Quota de Portugal em ${hoje}` },
  ];
  return { titulo: "Portugal na ONU", subtitulo: "Quatro dados sobre Portugal nas Nações Unidas.", fonte: "Fonte: Nações Unidas, dados abertos e Secretariado", endereco: "lusometro.pt/onu", ficheiro: "portugal-na-onu", visual: { tipo: "numeros", colunas: 2, itens } };
}

/** Os jovens e a casa: quantos vivem com os pais, a idade a que saem e o regime de ocupação das famílias jovens. */
export function cartaoJovensCasa(): CartaoPartilha | null {
  const d = dadosJovensCasa(), c = emCasaDosPais(), i = idadeDeSaida();
  if (!d || !c || !i) return null;
  const ano = Object.keys(d.situacoes.PT).at(-1)!;
  const [r0, r1] = [REGIMES_JOVENS.find((x) => x.ano === 2010)!, REGIMES_JOVENS.find((x) => x.ano === 2024)!];
  const cores = ["#1764f2", "#0b8fbd", "#f2593d", "#d09a2a"], nomes = ["Dono, com empréstimo", "Dono, sem empréstimo", "Inquilino", "Casa cedida, sem renda"];
  const faixa = (x: typeof r0) => ({ tipo: "fatias" as const, titulo: `Famílias com pessoa de referência até 34 anos, em ${x.ano}`, partes: x.partes.map((v, k) => ({ rotulo: nomes[k], valor: v, texto: `${v} %`, cor: cores[k] })), colunas: 4 });
  return {
    titulo: "Jovens e habitação em Portugal",
    subtitulo: "Jovens que vivem com os pais, idade média de saída de casa e regime de ocupação da habitação.",
    fonte: "Fontes: Eurostat; Banco de Portugal (Boletim Económico, dez. 2026) e INE",
    endereco: "lusometro.pt/habitacao/jovens",
    ficheiro: `jovens-e-a-casa-${ano}`,
    visual: { tipo: "compor", partes: [
      { tipo: "numeros", colunas: 3, itens: [
        { rotulo: "Vivem com os pais", valor: numero(c.pt.at(-1)!, 1), sufixo: "%", detalhe: `Dos 25 aos 34 anos, em ${c.anos.at(-1)}` },
        { rotulo: "Desses, trabalham", valor: numero(d.situacoes.PT[ano][0], 1), sufixo: "%", detalhe: `A tempo inteiro, em ${ano}` },
        { rotulo: "Idade de saída", valor: numero(i.paises.find((p) => p.codigo === "PT")!.valor, 1), sufixo: "anos", detalhe: `Estimativa do Eurostat, em ${i.periodo}` },
      ] },
      faixa(r0), faixa(r1),
    ] },
  };
}

/** A ficha de um Estado-membro: os números principais ao lado dos de Portugal. */
export function cartaoPaisUE(pais: PaisUE): CartaoPartilha | null {
  const ficha = fichaPais(pais.codigo);
  const pt = fichaPais("PT");
  if (!ficha) return null;
  const ePT = pais.codigo === "PT";
  const comPT = (v: string) => (ePT ? undefined : `Portugal: ${v}`);
  const itens: ItemNumero[] = [];
  if (ficha.populacao) itens.push({ rotulo: "População", valor: n0(ficha.populacao), sufixo: "pessoas", detalhe: [ficha.ano_dados ? `Em ${ficha.ano_dados}` : null, pt?.populacao ? comPT(n0(pt.populacao)) : null].filter(Boolean).join("; ") || undefined });
  if (ficha.superficie) itens.push({ rotulo: "Superfície", valor: n0(ficha.superficie), sufixo: "km²", detalhe: pt?.superficie ? comPT(`${n0(pt.superficie)} km²`) : undefined });
  const numeros = numerosPais(pais.codigo);
  const idade = numeros.find((x) => x.chave === "idade_mediana");
  if (idade) itens.push({ rotulo: "Idade mediana", valor: numero(idade.valor, 1), sufixo: "anos", detalhe: [`Em ${idade.ano}`, idade.pt !== null ? comPT(`${numero(idade.pt, 1)} anos`) : null].filter(Boolean).join("; ") });
  if (ficha.deputados_pe) itens.push({ rotulo: "Deputados no Parlamento Europeu", valor: n0(ficha.deputados_pe), detalhe: pt?.deputados_pe ? comPT(n0(pt.deputados_pe)) : undefined });
  if (ficha.adesao) itens.push({ rotulo: "Na União Europeia desde", valor: ficha.adesao.slice(-4), detalhe: ficha.euro ? `No euro desde ${ficha.euro.slice(-4)}` : ficha.moeda ? `Moeda: ${ficha.moeda}` : undefined });
  // Em quantos indicadores o país está melhor do que a média da UE (como na página)
  const k = PAISES_UE.findIndex((p) => p.codigo === pais.codigo);
  const inds = indicadoresParaPaises();
  const comparaveis = inds.filter((i) => i.valores[k] !== null && i.referencia && (i.polaridade === "mais_melhor" || i.polaridade === "menos_melhor"));
  const acima = comparaveis.filter((i) => (i.polaridade === "mais_melhor" ? i.valores[k]! > i.referencia!.valor : i.valores[k]! < i.referencia!.valor));
  const top3 = inds.filter((i) => { const b = lugarBom(i, k); return b !== null && b <= 3; }).length;
  if (comparaveis.length) itens.push({ rotulo: "Melhor do que a média da UE", valor: `${acima.length} de ${comparaveis.length}`, detalhe: `Indicadores comparados no Lusómetro${top3 ? `; nos três melhores da UE em ${top3}` : ""}` });
  if (itens.length < 3) return null;
  return {
    titulo: ePT ? "Portugal na União Europeia" : `${pais.nome} e Portugal`,
    bandeira: pais.codigo,
    subtitulo: ePT
      ? "Indicadores de Portugal entre os 27 Estados-membros, e número de indicadores com um valor melhor do que a média da UE."
      : `Indicadores ${pais.de} comparados com os de Portugal, e número de indicadores em que ${pais.sujeito} ${pais.plural ? "têm" : "tem"} um valor melhor do que a média da UE.`,
    fonte: "Fontes: Eurostat e União Europeia (fichas dos Estados-membros)",
    endereco: `lusometro.pt/europa/${pais.slug}`,
    ficheiro: `europa-${pais.slug}`,
    visual: { tipo: "numeros", itens: itens.slice(0, 6), colunas: 3 },
  };
}

/** Regiões de Portugal entre as regiões da UE, com a mais rica e a mais pobre da UE e a média. */
export function cartaoRegioesUE(chave = "pib"): CartaoPartilha | null {
  const ind = dadosRegioes()?.indicadores.find((i) => i.chave === chave);
  if (!ind) return null;
  const casas = ind.casas;
  const pt = ind.regioes.filter((r) => r.pais === "PT");
  const ordem = [...ind.regioes].sort((a, b) => b.valor - a.valor);
  const topo = ordem[0], fundo = ordem.at(-1)!;
  // As regiões de fora de Portugal com o nome em português: o país quando é uma região só,
  // as regiões ultraperiféricas francesas pelo nome português do território
  const ULTRAPERIFERICAS: Record<string, string> = { FRY1: "GP", FRY2: "MQ", FRY3: "GF", FRY4: "RE", FRY5: "YT" };
  const porPais = new Map<string, number>();
  for (const r of ind.regioes) porPais.set(r.pais, (porPais.get(r.pais) ?? 0) + 1);
  const nomeDe = (r: (typeof ordem)[number]) =>
    r.pais === "PT" ? r.nome
      : ULTRAPERIFERICAS[r.codigo] ? `${nomePais(ULTRAPERIFERICAS[r.codigo])} (${nomePais(isoDe(r.pais))})`
      : porPais.get(r.pais) === 1 ? nomePais(isoDe(r.pais))
      : `${r.nome} (${nomePais(isoDe(r.pais))})`;
  const item = (r: (typeof ordem)[number], realce = false): ItemBarra => ({
    nome: nomeDe(r), valor: r.valor, texto: numero(r.valor, casas), pais: r.pais, realce, detalhe: `${r.lugar}.º`,
  });
  const itens: ItemBarra[] = [item(topo), ...pt.sort((a, b) => b.valor - a.valor).map((r) => item(r, true)), item(fundo)];
  if (ind.ue !== null) {
    const k = itens.findIndex((it, j) => j > 0 && it.valor < ind.ue!);
    itens.splice(k < 0 ? itens.length - 1 : k, 0, { nome: "Média da UE", valor: ind.ue, texto: numero(ind.ue, casas), pais: "EU", cor: CINZA_REFERENCIA });
  }
  return {
    titulo: "Regiões de Portugal entre as regiões da UE",
    subtitulo: `${ind.explicacao} Em ${ind.ano}, com a posição entre as ${ind.regioes.length} regiões, a primeira e a última da UE.`,
    fonte: "Fonte: Eurostat",
    endereco: "lusometro.pt/europa/regioes",
    ficheiro: `regioes-europa-${chave}-${ind.ano}`,
    visual: { tipo: "barras", coluna: ind.unidade.charAt(0).toUpperCase() + ind.unidade.slice(1), itens },
  };
}

/** Países de língua portuguesa em dois indicadores do Banco Mundial. */
export function cartaoMundo(): CartaoPartilha | null {
  const d = dadosMundo();
  if (!d) return null;
  const barras = (id: string, casas: number) => {
    const ind = d.indicadores.find((i) => i.id === id);
    if (!ind) return null;
    const anoPT = ind.ultimos.PT?.[0];
    const itens: ItemBarra[] = CPLP.filter((p) => ind.ultimos[p])
      .map((p) => {
        const [ano, v] = ind.ultimos[p];
        return { nome: nomePais(p), valor: v, texto: numero(v, casas), pais: p, realce: p === "PT", detalhe: ano !== anoPT ? ano : undefined };
      })
      .sort((a, b) => b.valor - a.valor);
    const mundo = ind.ultimos["1W"];
    if (mundo) {
      const k = itens.findIndex((it) => it.valor < mundo[1]);
      itens.splice(k < 0 ? itens.length : k, 0, { nome: "Mundo", valor: mundo[1], texto: numero(mundo[1], casas), cor: CINZA_REFERENCIA, detalhe: mundo[0] !== anoPT ? mundo[0] : undefined });
    }
    return { ind, anoPT, itens };
  };
  const pib = barras("NY.GDP.PCAP.PP.CD", 0);
  const vida = barras("SP.DYN.LE00.IN", 1);
  if (!pib || !vida) return null;
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  return {
    titulo: "Portugal e os países de língua portuguesa",
    subtitulo: `${pib.ind.nome} (${pib.anoPT}) e esperança de vida à nascença (${vida.anoPT}) nos países da CPLP. O ano é indicado quando é diferente.`,
    fonte: `Fonte: ${d.fonte} (${d.licenca})`,
    endereco: "lusometro.pt/mundo",
    ficheiro: "mundo-cplp",
    visual: {
      tipo: "compor",
      partes: [
        { tipo: "barras", coluna: `${pib.ind.nome}, em ${pib.ind.unidade}`, itens: pib.itens },
        { tipo: "barras", coluna: `${cap(vida.ind.nome)}, em ${vida.ind.unidade}`, itens: vida.itens },
      ],
    },
  };
}

/** Os estrangeiros a viver em Portugal pelas nacionalidades com mais residentes. */
export function cartaoMigracoes(): CartaoPartilha | null {
  const d = dadosMigracoes();
  if (!d) return null;
  const p = d.populacao;
  const top: ItemBarra[] = Object.entries(p.paises)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([c, v]) => ({ nome: nomePais(isoDe(c)), valor: v, texto: n0(v), pais: isoDe(c) }));
  const numeros: ItemNumero[] = [
    { rotulo: "Estrangeiros residentes em Portugal", valor: n0(p.estrangeiros), detalhe: `A 1 de janeiro de ${p.ano}${p.total ? `, entre ${n0(p.total)} residentes` : ""}` },
    { rotulo: "Primeiras autorizações de residência", valor: n0(d.primeiras.total), detalhe: `Em ${d.primeiras.ano}` },
    { rotulo: "Aquisições da nacionalidade", valor: n0(d.nacionalidade.total), detalhe: `Nacionalidade portuguesa, em ${d.nacionalidade.ano}` },
  ];
  return {
    titulo: "Estrangeiros residentes em Portugal",
    subtitulo: `Total e doze nacionalidades com mais residentes em Portugal a 1 de janeiro de ${p.ano}.`,
    fonte: `Fonte: ${d.fonte}`,
    endereco: "lusometro.pt/migracoes",
    ficheiro: `migracoes-${p.ano}`,
    visual: { tipo: "compor", partes: [{ tipo: "numeros", colunas: 3, itens: numeros }, { tipo: "barras", coluna: "Residentes estrangeiros, pela nacionalidade", itens: top }] },
  };
}

/** O que mais se exporta, no último ano completo. */
export function cartaoComercioMundo(d: DadosComercioMundo): CartaoPartilha {
  const u = d.anos.length - 1, l = [...d.familias].sort((a, b) => b.exp[u] - a.exp[u]).slice(0, 10);
  return {
    titulo: "O que Portugal mais vende ao mundo",
    subtitulo: `Dez produtos com mais exportações em ${d.anos[u]}, em milhões de euros. O total foi de ${Math.round(d.total.exp[u]).toLocaleString("pt-PT", { useGrouping: "always" })} milhões.`,
    fonte: "Fonte: Eurostat, Comext, com dados do INE",
    endereco: "lusometro.pt/comercio-com-o-mundo",
    ficheiro: `comercio-com-o-mundo-${d.anos[u]}`,
    visual: { tipo: "barras", coluna: "Milhões de euros", itens: l.map((f) => ({ nome: f.nome, valor: f.exp[u], texto: milhoesDeEuros(f.exp[u]) })) },
  };
}

/** População dos nove países de língua portuguesa. */
export function cartaoLusofonia(d: DadosLusofonia): CartaoPartilha {
  const m = d.medidas.find((x) => x.id === "SP.POP.TOTL")!, u = m.anos.length - 1;
  return {
    titulo: "Países de língua portuguesa",
    subtitulo: `População dos nove países em ${m.anos[u]}, em milhões de pessoas. Total: ${Math.round(d.total)} milhões.`,
    fonte: "Fonte: Banco Mundial",
    endereco: "lusometro.pt/lingua-portuguesa",
    ficheiro: `lingua-portuguesa-${m.anos[u]}`,
    visual: { tipo: "barras", coluna: "Milhões", itens: [...ORDEM].sort((a, b) => (m.v[b][u] ?? 0) - (m.v[a][u] ?? 0)).map((c) => ({ nome: LUSOS[c].nome, valor: m.v[c][u] ?? 0, texto: (m.v[c][u] ?? 0).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 }), pais: c, realce: c === "PT" })) },
  };
}

/** Os países com mais passageiros, a chegar e a partir. */
export function cartaoVoos(d: DadosVoos): CartaoPartilha {
  const u = d.anosPaises.length - 1, l = d.paises.filter((p) => p.iso !== "PT").slice(0, 12);
  return {
    titulo: "Passageiros por país de destino",
    subtitulo: `Passageiros entre Portugal e cada país em ${d.anosPaises[u]}, nos dois sentidos, em milhares.`,
    fonte: "Fonte: Eurostat, com dados da ANAC",
    endereco: "lusometro.pt/voos",
    ficheiro: `voos-${d.anosPaises[u]}`,
    visual: { tipo: "barras", coluna: "Milhares de passageiros", itens: l.map((p) => ({ nome: p.nome, valor: p.v[u], texto: Math.round(p.v[u] / 1000).toLocaleString("pt-PT", { useGrouping: "always" }), pais: p.iso })) },
  };
}

/** Os doze meses mais recentes de voos por dia: a imagem da página do espaço aéreo. */
/** Navios: o quilómetro quadrado mais atravessado em cada sítio (EMSA). */
export function cartaoNavios(ano: number, picos: { nome: string; n: number }[]): CartaoPartilha {
  return {
    titulo: "Onde passam mais navios no mar português",
    subtitulo: `Vezes que o quilómetro quadrado mais movimentado de cada sítio foi atravessado em ${ano}, pelo tipo de navio que lá passa mais.`,
    fonte: "Fonte: EMSA, através da EMODnet",
    endereco: "lusometro.pt/navios",
    ficheiro: `navios-${ano}`,
    visual: { tipo: "barras", coluna: `Travessias em ${ano}`, itens: picos.slice(0, 6).map((p) => ({ nome: p.nome, valor: p.n, texto: p.n.toLocaleString("pt-PT", { useGrouping: "always" }) })) },
  };
}
export function cartaoEspacoAereo(d: { inicio: string; fim: string; lisboa: number[]; santaMaria: number[] }): CartaoPartilha {
  const t0 = Date.parse(d.inicio), maior = (v: number[]) => v.reduce((m, x, i) => (x >= v[m] ? i : m), 0), quando = (i: number) => new Date(t0 + i * 86_400_000).toLocaleDateString("pt-PT", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const itens = ([["Região de Lisboa", d.lisboa], ["Região de Santa Maria", d.santaMaria]] as const).map(([nome, v]) => { const i = maior(v); return { nome, valor: v[i], texto: v[i].toLocaleString("pt-PT", { useGrouping: "always" }), quando: quando(i) }; });
  return {
    titulo: "O dia com mais voos no espaço aéreo português",
    subtitulo: `Lisboa: ${itens[0].quando}. Santa Maria: ${itens[1].quando}. Voos num só dia, desde ${d.inicio.slice(0, 4)}.`,
    fonte: "Fonte: EUROCONTROL",
    endereco: "lusometro.pt/espaco-aereo",
    ficheiro: `espaco-aereo-${d.fim.slice(0, 7)}`,
    visual: { tipo: "barras", coluna: "Voos no dia com mais voos", itens: itens.map(({ nome, valor, texto }) => ({ nome, valor, texto })) },
  };
}

/** Os metros da União Europeia: as seis redes mais extensas e as duas portuguesas. */
export function cartaoMetros(redes: Rede[]): CartaoPartilha {
  const ordem = ordenadas(redes, "km"), escolhidas = [...ordem.slice(0, 6), ...ordem.slice(6).filter((r) => r.pais === "PT")];
  return {
    titulo: "Extensão das redes de metro",
    subtitulo: `As seis redes mais extensas da União Europeia, Porto (${lugar(redes, "porto", "km")}.ª) e Lisboa (${lugar(redes, "lisboa", "km")}.ª), em quilómetros.`,
    fonte: "Fonte: empresas de metro",
    endereco: "lusometro.pt/metros-da-europa",
    ficheiro: "metros-da-uniao-europeia",
    visual: { tipo: "barras", coluna: "Quilómetros", itens: escolhidas.map((r) => ({ nome: r.cidade, valor: r.km!, texto: escrito(r, "km") })) },
  };
}

export function cartaoDefesa(): CartaoPartilha {
  const n = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 0 });
  return {
    titulo: "Militares de cada ramo das Forças Armadas",
    subtitulo: `Em 2025. No mesmo ano, a Força Aérea voou ${n(HORAS_TOTAL.realizadas)} horas.`,
    fonte: "Fonte: Exército, Marinha e Força Aérea",
    endereco: "lusometro.pt/defesa",
    ficheiro: "militares-por-ramo",
    visual: { tipo: "barras", coluna: "Militares", itens: (["terra", "mar", "ar"] as const).map((r) => ({ nome: RAMOS[r].nome, valor: RAMOS[r].militares, texto: n(RAMOS[r].militares) })) },
  };
}
