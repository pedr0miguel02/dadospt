/** Os cartões para partilhar das listas de espera, das estradas, dos nomes, da comida, do turismo e do lixo. */
import { type DadosJogo, nomeT } from "@/lib/jogo";
import type { DadosCreches } from "@/lib/creches";
import type { MedidaLixo } from "@/components/lixo/Mapa";
import type { CartaoPartilha } from "@/lib/cartaoPartilha";
import { type DadosEspera, mesLongo, nomeULS, num } from "@/lib/espera";
import { type DadosEstradas, GRUPOS } from "@/lib/estradas";
import { type DadosCampo, PRATOS } from "@/lib/campo";
import type { DadosNomes } from "@/lib/nomes";
import type { DadosTurismo } from "@/lib/turismo";

export function cartaoEspera(e: DadosEspera): CartaoPartilha {
  const u = e.mesesHospitais.length - 1, l = e.hospitais.filter((h) => h.t[u]).sort((a, b) => b.t[u]! - a.t[u]!).slice(0, 10);
  return {
    titulo: "Onde há mais gente à espera de cirurgia",
    subtitulo: `Inscritos para cirurgia em ${mesLongo(e.mesesHospitais[u])}, nos dez hospitais do SNS com a lista mais longa.`,
    fonte: "Fonte: Portal da Transparência do SNS",
    endereco: "lusometro.pt/listas-de-espera",
    ficheiro: "listas-de-espera",
    visual: { tipo: "barras", itens: l.map((h) => ({ nome: nomeULS(h), valor: h.t[u]!, texto: num(h.t[u]!) })) },
  };
}

export function cartaoEstradas(d: DadosEstradas): CartaoPartilha {
  const a = d.anos[d.anos.length - 1], nomes = GRUPOS[0].nomes, v = d.dims.cat.v[String(a)].M!;
  return {
    titulo: `${num(d.pais[d.anos.length - 1][2])} pessoas morreram na estrada em ${a}`,
    subtitulo: "Mortos em acidentes de viação em Portugal, no local ou nos 30 dias seguintes, pela maneira como seguiam.",
    fonte: "Fonte: Autoridade Nacional de Segurança Rodoviária",
    endereco: "lusometro.pt/acidentes-na-estrada",
    ficheiro: "acidentes-na-estrada",
    visual: { tipo: "barras", itens: nomes.flatMap((n, i) => (v[i] ? [{ nome: n, valor: v[i]!, texto: num(v[i]!) }] : [])).sort((x, y) => y.valor - x.valor) },
  };
}

export function cartaoNomes(d: DadosNomes): CartaoPartilha {
  const [ano, r] = Object.entries(d.recente).at(-1)!, l = [...r.f, ...r.m].sort((a, b) => b[1] - a[1]).slice(0, 12);
  return {
    titulo: "Os nomes mais dados aos bebés",
    subtitulo: `Bebés registados em Portugal de janeiro a ${r.ate} de ${ano}, pelo primeiro nome próprio.`,
    fonte: "Fonte: Instituto dos Registos e do Notariado",
    endereco: "lusometro.pt/nomes",
    ficheiro: "nomes-dos-bebes",
    visual: { tipo: "barras", itens: l.map(([n, v]) => ({ nome: n, valor: v, texto: num(v) })) },
  };
}

export function cartaoLixo(m: MedidaLixo, nomes: Record<string, string>): CartaoPartilha {
  const u = m.anos.length - 1;
  return {
    titulo: "O lixo que cada concelho faz",
    subtitulo: `Quilos de resíduos urbanos recolhidos por habitante em ${m.anos[u]}. No país foram ${num(m.pais[u] ?? 0)}.`,
    fonte: "Fonte: INE, estatísticas dos resíduos urbanos",
    endereco: "lusometro.pt/lixo",
    ficheiro: "lixo-por-concelho",
    visual: { tipo: "mapa", nivel: "concelho", linhas: Object.entries(m.v).flatMap(([codigo, l]) => (l[u] === null || !nomes[codigo] ? [] : [{ codigo, nome: nomes[codigo], valor: l[u]! }])), unidade: "kg", casas: 0, coluna: "Quilos por habitante" },
  };
}

export function cartaoCreches(d: DadosCreches, nomes: Record<string, string>): CartaoPartilha {
  const u = d.anos.length - 1;
  return {
    titulo: "Há lugar na creche para quantas crianças?",
    subtitulo: `Lugares em creche por cada 100 crianças com menos de 3 anos, em ${d.anos[u]}. No continente são ${num(d.continente.creche[u]![0], 1)}.`,
    fonte: "Fonte: Carta Social (MTSSS)",
    endereco: "lusometro.pt/creches-e-lares",
    ficheiro: "creches-por-concelho",
    visual: { tipo: "mapa", nivel: "concelho", linhas: Object.entries(d.concelhos).flatMap(([codigo, x]) => { const l = x.creche[u]; return l && nomes[codigo] ? [{ codigo, nome: nomes[codigo], valor: l[1] ? l[3] ?? 0 : 0 }] : []; }), unidade: "", casas: 1, coluna: "Lugares por 100 crianças" },
  };
}

export function cartaoJogo(d: DadosJogo): CartaoPartilha {
  const u = d.trimestres.length - 1, l = d.trimestres.map((t, k) => ({ t, v: d.receita.total[k] })).slice(-10);
  return {
    titulo: "O que fica nas casas de jogo online",
    subtitulo: `Receita bruta por trimestre: o que se apostou menos os prémios, em milhões de euros. No ${nomeT(d.trimestres[u])} foram ${num(d.receita.total[u], 1)}.`,
    fonte: "Fonte: SRIJ, Turismo de Portugal",
    endereco: "lusometro.pt/jogo-online",
    ficheiro: "jogo-online-receita",
    visual: { tipo: "barras", itens: l.map((x) => ({ nome: nomeT(x.t), valor: x.v, texto: `${num(x.v, 1)} M€` })) },
  };
}

export function cartaoTurismo(d: DadosTurismo): CartaoPartilha {
  const u = d.anos.length - 1, l = d.paises.map(([c, n], i) => ({ c, n, v: d.nacional[i][u] ?? 0 })).filter((p) => p.c !== "PT" && p.c !== "ZZ").sort((a, b) => b.v - a.v).slice(0, 12);
  return {
    titulo: `De onde vieram os turistas em ${d.anos[u]}`,
    subtitulo: "Noites dormidas em Portugal por residentes em cada país, nos estabelecimentos de alojamento turístico.",
    fonte: "Fonte: INE, inquérito à permanência de hóspedes",
    endereco: "lusometro.pt/turismo",
    ficheiro: "turismo-de-onde-vem",
    visual: { tipo: "barras", itens: l.map((p) => ({ nome: p.n, valor: p.v, texto: `${num(p.v / 1e6, 1)} M` })) },
  };
}

export function cartaoCampo(d: DadosCampo): CartaoPartilha {
  const l = PRATOS.map((p) => ({ n: p.n, v: [...d.mesa[p.k].g].reverse().find((v) => v !== null) ?? 0 })).sort((a, b) => a.v - b.v).slice(0, 12);
  return {
    titulo: "Que parte do que comemos é produzida cá",
    subtitulo: "Produção nacional por cada 100 que se consomem em Portugal, nos doze alimentos com o valor mais baixo.",
    fonte: "Fonte: INE, balanços de aprovisionamento",
    endereco: "lusometro.pt/do-campo-a-mesa",
    ficheiro: "do-campo-a-mesa",
    visual: { tipo: "barras", itens: l.map((p) => ({ nome: p.n, valor: p.v, texto: `${num(p.v, p.v < 10 ? 1 : 0)} %` })) },
  };
}
