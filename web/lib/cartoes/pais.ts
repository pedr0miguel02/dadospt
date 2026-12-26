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
import { contar, type DadosAlertas, PERIGOS, perigosDe } from "@/lib/alertasTipos";
import { type DadosEmpresas, porAno } from "@/lib/empresas";
import { comprasPorLevantamento, type DadosPagamentos } from "@/lib/pagamentos";

export function cartaoEspera(e: DadosEspera): CartaoPartilha {
  const u = e.mesesHospitais.length - 1, l = e.hospitais.filter((h) => h.t[u]).sort((a, b) => b.t[u]! - a.t[u]!).slice(0, 10);
  return {
    titulo: "Hospitais com mais inscritos para cirurgia",
    subtitulo: `Inscritos para cirurgia em ${mesLongo(e.mesesHospitais[u])}, nos dez hospitais do SNS com mais inscritos.`,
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
    subtitulo: "Mortos em acidentes de viação em Portugal, no local ou nos 30 dias seguintes, por tipo de utente da estrada.",
    fonte: "Fonte: Autoridade Nacional de Segurança Rodoviária",
    endereco: "lusometro.pt/acidentes-na-estrada",
    ficheiro: "acidentes-na-estrada",
    visual: { tipo: "barras", itens: nomes.flatMap((n, i) => (v[i] ? [{ nome: n, valor: v[i]!, texto: num(v[i]!) }] : [])).sort((x, y) => y.valor - x.valor) },
  };
}

export function cartaoNomes(d: DadosNomes): CartaoPartilha {
  const [ano, r] = Object.entries(d.recente).at(-1)!, l = [...r.f, ...r.m].sort((a, b) => b[1] - a[1]).slice(0, 12);
  return {
    titulo: "Nomes mais dados aos bebés",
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
    titulo: "Lugares em creche por cada 100 crianças",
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
    titulo: "Perdas dos jogadores no jogo online",
    subtitulo: `Valor apostado menos os prémios pagos, por trimestre, em milhões de euros. No ${nomeT(d.trimestres[u])} foram ${num(d.receita.total[u], 1)}.`,
    fonte: "Fonte: SRIJ, Turismo de Portugal",
    endereco: "lusometro.pt/jogo-online",
    ficheiro: "jogo-online-perdas",
    visual: { tipo: "barras", itens: l.map((x) => ({ nome: nomeT(x.t), valor: x.v, texto: `${num(x.v, 1)} M€` })) },
  };
}

export function cartaoEmpresas(d: DadosEmpresas): CartaoPartilha {
  const c = porAno(d.registos.meses, d.registos.constituidas).slice(-10), u = c.at(-1)!;
  return {
    titulo: "Empresas constituídas em Portugal em cada ano",
    subtitulo: `Sociedades e outras pessoas coletivas registadas em cada ano. Em ${u.ano} foram ${num(u.v)}.`,
    fonte: "Fonte: INE, com dados da DGPJ",
    endereco: "lusometro.pt/empresas",
    ficheiro: "empresas-constituidas",
    visual: { tipo: "barras", itens: c.map((x) => ({ nome: String(x.ano), valor: x.v, texto: num(x.v) })) },
  };
}

export function cartaoAlertas(d: DadosAlertas): CartaoPartilha {
  const fim = d.lido.slice(0, 10), ini = `${+fim.slice(0, 4) - 1}${fim.slice(4)}`, l = d.notificacoes.filter((n) => n.d > ini && n.pt & 1), p = contar(l, perigosDe).filter(([k]) => k !== "nenhum" && k !== "outro").slice(0, 10);
  return {
    titulo: "Motivos dos alertas alimentares em Portugal",
    subtitulo: `Notificações da rede europeia de alerta sobre produtos distribuídos em Portugal, nos últimos doze meses. Total: ${num(l.length)}.`,
    fonte: "Fonte: Comissão Europeia, RASFF Window",
    endereco: "lusometro.pt/alertas-alimentares",
    ficheiro: "alertas-alimentares",
    visual: { tipo: "barras", itens: p.map(([k, n]) => ({ nome: PERIGOS[k].nome, valor: n, texto: num(n) })) },
  };
}

export function cartaoPagamentos(d: DadosPagamentos): CartaoPartilha {
  const t = comprasPorLevantamento(d), l = t.filter((x, i) => (t.length - 1 - i) % 3 === 0);
  return {
    titulo: "Compras com cartão por cada levantamento",
    subtitulo: `Número de compras com cartão por cada levantamento em numerário, em Portugal. Em ${t.at(-1)!.ano} foram ${num(t.at(-1)!.n, 1)}.`,
    fonte: "Fonte: Banco de Portugal, BPstat",
    endereco: "lusometro.pt/meios-de-pagamento",
    ficheiro: "meios-de-pagamento",
    visual: { tipo: "barras", itens: l.map((x) => ({ nome: String(x.ano), valor: x.n, texto: num(x.n, 1) })) },
  };
}

export function cartaoTurismo(d: DadosTurismo): CartaoPartilha {
  const u = d.anos.length - 1, l = d.paises.map(([c, n], i) => ({ c, n, v: d.nacional[i][u] ?? 0 })).filter((p) => p.c !== "PT" && p.c !== "ZZ").sort((a, b) => b.v - a.v).slice(0, 12);
  return {
    titulo: `Dormidas de turistas por país de residência em ${d.anos[u]}`,
    subtitulo: "Dormidas em Portugal de residentes em cada país, nos estabelecimentos de alojamento turístico.",
    fonte: "Fonte: INE, inquérito à permanência de hóspedes",
    endereco: "lusometro.pt/turismo",
    ficheiro: "turismo-de-onde-vem",
    visual: { tipo: "barras", itens: l.map((p) => ({ nome: p.n, valor: p.v, texto: `${num(p.v / 1e6, 1)} M` })) },
  };
}

export function cartaoCampo(d: DadosCampo): CartaoPartilha {
  const l = PRATOS.map((p) => ({ n: p.n, v: [...d.mesa[p.k].g].reverse().find((v) => v !== null) ?? 0 })).sort((a, b) => a.v - b.v).slice(0, 12);
  return {
    titulo: "Grau de autossuficiência alimentar de Portugal",
    subtitulo: "Produção nacional em percentagem do consumo, nos doze alimentos com o valor mais baixo.",
    fonte: "Fonte: INE, balanços de aprovisionamento",
    endereco: "lusometro.pt/do-campo-a-mesa",
    ficheiro: "do-campo-a-mesa",
    visual: { tipo: "barras", itens: l.map((p) => ({ nome: p.n, valor: p.v, texto: `${num(p.v, p.v < 10 ? 1 : 0)} %` })) },
  };
}
