/** Os cartões para partilhar das páginas de educação, saúde e justiça. */
import type { DadosCinema } from "@/lib/cinemaTipos";
import type { DadosEmpregoPublico } from "@/lib/empregoPublico";
import { NOME_TRIMESTRE } from "@/lib/empregoPublicoTipos";
import type { DadosPisa } from "@/lib/pisaTipos";
import { FONTES as FONTES_AR, type DadosPoluentes } from "../poluentesTipos";
import { type DadosCentrais, type DadosMinas, type TipoCentral, TIPOS_CENTRAL } from "@/lib/geologiaTipos";
import type { DadosEnsaios } from "@/lib/medicamentosTipos";
import type { CartaoPartilha } from "@/lib/cartaoPartilha";
import { pontos } from "@/lib/cursos";
import type { DadosCursos } from "@/lib/cursosTipos";
import { type DadosEscolas, NIVEIS_ESCOLA, type NivelEscola } from "@/lib/escolasTipos";
import type { Exames } from "@/lib/examesTipos";
import { type DadosDesporto, soma } from "@/lib/desportoTipos";
import { extenso } from "@/lib/dias";
import { type CrimeNoConcelho, CRIMES } from "@/lib/crimeTipos";
import type { DadosDoacoes } from "@/lib/doacoesTipos";
import { type DadosEmergencia, TIPOLOGIAS } from "@/lib/emergenciaTipos";
import { type DadosInternamentos, MOTIVO, somar } from "@/lib/internamentosTipos";
import type { DadosTribunais } from "@/lib/tribunaisTipos";
import { type LinhaTC, TEMAS_TC } from "@/lib/tribunalContasTipos";
import { ultimoDia } from "@/lib/urgencias";
import { type DadosDiarios, type DadosUrgencias, REGIOES_URG } from "@/lib/urgenciasTipos";

const n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function cartaoCursos(d: DadosCursos): CartaoPartilha {
  const k = d.anos.length - 1, l = pontos(d).filter((p) => p.notas[k] !== null).sort((a, b) => b.notas[k]! - a.notas[k]!).slice(0, 10);
  return {
    titulo: `Cursos com a nota de entrada mais alta em ${d.anos[k]}`,
    subtitulo: "Nota média dos alunos colocados pelo concurso nacional de acesso, de 0 a 20.",
    fonte: "Fonte: DGEEC, InfoCursos",
    endereco: "lusometro.pt/cursos-superiores",
    ficheiro: `cursos-superiores-${d.anos[k]}`,
    visual: { tipo: "barras", itens: l.map((p) => ({ nome: `${p.nome}, ${d.escolas[p.escola][0].replace("Universidade", "Univ.").replace("Instituto Politécnico", "IP")}`, valor: p.notas[k]!, texto: n1(p.notas[k]!) })) },
  };
}

export function cartaoEscolas(d: DadosEscolas): CartaoPartilha {
  const u = (n: NivelEscola) => d.pais[n].cte[d.pais[n].cte.length - 1][1];
  return {
    titulo: "Conclusão no tempo previsto",
    subtitulo: `Alunos que concluíram cada nível de ensino no número de anos previsto, em ${d.anos.sc[d.anos.sc.length - 1]}, em percentagem. Continente.`,
    fonte: "Fonte: DGEEC, InfoEscolas",
    endereco: "lusometro.pt/escolas",
    ficheiro: "escolas-conclusao-no-tempo-esperado",
    visual: { tipo: "barras", itens: NIVEIS_ESCOLA.map((n) => ({ nome: n.nome, valor: u(n.id), texto: `${n1(u(n.id))} %` })) },
  };
}

export function cartaoExames(d: Exames): CartaoPartilha {
  const { ano, provas, nomes } = d.s, l = Object.entries(provas).filter(([, p]) => p.n >= 9000).sort((a, b) => b[1].media - a[1].media);
  return {
    titulo: `Exames nacionais de ${ano}`,
    subtitulo: `Média dos exames do secundário na 1.ª fase, de 0 a 20 valores. Exames com 9000 provas ou mais.`,
    fonte: "Fonte: Júri Nacional de Exames",
    endereco: "lusometro.pt/exames-nacionais",
    ficheiro: `exames-nacionais-${ano}`,
    visual: { tipo: "barras", itens: l.map(([c, p]) => ({ nome: nomes[c], valor: p.media, texto: n1(p.media) })) },
  };
}

export function cartaoInternamentos(d: DadosInternamentos): CartaoPartilha {
  const ano = d.anos[d.anos.length - 1], l = somar(d, ano, "T", null).map((v, i) => ({ nome: MOTIVO[d.capitulos[i][0]].nome, v: v[0] })).sort((a, b) => b.v - a.v).slice(0, 10);
  return {
    titulo: `Motivos de internamento, em ${ano}`,
    subtitulo: "Internamentos nos hospitais do SNS do Continente, pelo motivo principal.",
    fonte: "Fonte: Portal da Transparência do SNS",
    endereco: "lusometro.pt/internamentos",
    ficheiro: `internamentos-${ano}`,
    visual: { tipo: "barras", itens: l.map((x) => ({ nome: x.nome, valor: x.v, texto: x.v.toLocaleString("pt-PT", { useGrouping: "always" }) })) },
  };
}

export function cartaoUrgencias(d: DadosUrgencias, s: DadosDiarios): CartaoPartilha {
  const u = ultimoDia(s), l = REGIOES_URG.map(([id, nome]) => ({ nome, v: s.valores[id].espera[u.k] })).filter((x): x is { nome: string; v: number } => x.v != null).sort((a, b) => b.v - a.v);
  return {
    titulo: "Tempo de espera nas urgências",
    subtitulo: `Tempo médio entre a triagem e o médico, em minutos, a ${extenso(u.iso)}.`,
    fonte: "Fonte: Portal da Transparência do SNS",
    endereco: "lusometro.pt/urgencias",
    ficheiro: `urgencias-${u.iso}`,
    visual: { tipo: "barras", itens: l.map((x) => ({ nome: x.nome, valor: x.v, texto: `${x.v} min` })) },
  };
}

export function cartaoEmergencia(d: DadosEmergencia): CartaoPartilha {
  const n = d.meses.length, l = Object.keys(TIPOLOGIAS).filter((k) => d.tipos[k] && k !== "outros_problemas" && k !== "geral").map((k) => ({ nome: TIPOLOGIAS[k], v: d.tipos[k].slice(n - 12).reduce((a, b) => a + b, 0) })).sort((a, b) => b.v - a.v).slice(0, 10);
  return {
    titulo: "Motivos das chamadas para o INEM",
    subtitulo: "Chamadas encaminhadas para o INEM em doze meses, pelos motivos mais frequentes.",
    fonte: "Fonte: INEM, Portal da Transparência do SNS",
    endereco: "lusometro.pt/emergencia-medica",
    ficheiro: `emergencia-medica-${d.meses[n - 1]}`,
    visual: { tipo: "barras", itens: l.map((x) => ({ nome: x.nome, valor: x.v, texto: x.v.toLocaleString("pt-PT", { useGrouping: "always" }) })) },
  };
}

export function cartaoDoacoes(d: DadosDoacoes): CartaoPartilha {
  const l = d.doacoes.filter((x) => x.para).sort((a, b) => b.valor - a.valor).slice(0, 8);
  return {
    titulo: "Património público doado",
    subtitulo: `Doações de maior valor declaradas de ${Math.min(...d.doacoes.map((x) => x.ano))} a ${Math.max(...d.doacoes.map((x) => x.ano))}, por beneficiário.`,
    fonte: "Fonte: Inspeção-Geral de Finanças",
    endereco: "lusometro.pt/patrimonio-doado",
    ficheiro: "patrimonio-doado",
    visual: { tipo: "barras", itens: l.map((x) => ({ nome: x.para!, valor: x.valor, texto: `${x.valor.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" })} €` })) },
  };
}

export function cartaoTribunal(l: LinhaTC[]): CartaoPartilha {
  const a = l.filter((x) => x[1] === "a"), itens = TEMAS_TC.map((t) => ({ nome: t.nome, valor: a.filter((x) => x[7] === t.id).length })).sort((x, y) => y.valor - x.valor);
  return {
    titulo: "O que o Tribunal de Contas foi ver",
    subtitulo: `As ${a.length.toLocaleString("pt-PT", { useGrouping: "always" })} auditorias publicadas de ${Math.min(...a.map((x) => x[0]))} a ${Math.max(...a.map((x) => x[0]))}, por tema.`,
    fonte: "Fonte: Tribunal de Contas",
    endereco: "lusometro.pt/tribunal-de-contas",
    ficheiro: "tribunal-de-contas",
    visual: { tipo: "barras", itens: itens.map((x) => ({ ...x, texto: String(x.valor) })) },
  };
}

export function cartaoCrime(p: CrimeNoConcelho, anos: number[]): CartaoPartilha {
  const u = anos.length - 1, l = CRIMES.filter((c) => c.grupo === "concretos" && c.id !== "integridade").map((c) => ({ nome: c.nome, v: p.n[c.id][u] ?? 0 })).sort((a, b) => b.v - a.v);
  return {
    titulo: `Crimes registados em ${anos[u]}`,
    subtitulo: `Crimes registados pelas polícias, em sete tipos concretos. Total: ${(p.n.total[u] ?? 0).toLocaleString("pt-PT", { useGrouping: "always" })}.`,
    fonte: "Fonte: INE e DGPJ",
    endereco: "lusometro.pt/crime",
    ficheiro: `crime-${anos[u]}`,
    visual: { tipo: "barras", itens: l.map((x) => ({ nome: x.nome, valor: x.v, texto: x.v.toLocaleString("pt-PT", { useGrouping: "always" }) })) },
  };
}

export function cartaoAgua(total: number[], ano: number): CartaoPartilha {
  const nomes = ["São medidos e faturados", "Perdem-se em fugas e ruturas", "Não são registados pelo contador", "São usados sem cobrança", "São tirados sem autorização"];
  return {
    titulo: "Destino de cada cem litros de água da rede",
    subtitulo: `De cada cem litros que entraram nas redes do continente em ${ano}.`,
    fonte: "Fontes: © ERSAR, www.ersar.pt, e INE",
    endereco: "lusometro.pt/agua-da-torneira",
    ficheiro: `agua-da-torneira-${ano}`,
    visual: { tipo: "barras", itens: total.map((v, i) => ({ nome: nomes[i], valor: v, texto: `${v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 })} litros` })) },
  };
}

export function cartaoEmpregoPublico(d: DadosEmpregoPublico): CartaoPartilha {
  const l = [...d.carreiras].sort((a, b) => b.v.at(-1)! - a.v.at(-1)!).slice(0, 10);
  return {
    titulo: "Emprego público",
    subtitulo: `Total de ${d.total.at(-1)!.toLocaleString("pt-PT", { useGrouping: "always" })} postos de trabalho no fim de ${NOME_TRIMESTRE(d.trimestres.at(-1)!)}. As dez profissões com mais trabalhadores.`,
    fonte: "Fonte: DGAEP, Síntese Estatística do Emprego Público",
    endereco: "lusometro.pt/emprego-publico",
    ficheiro: `emprego-publico-${d.trimestres.at(-1)}`,
    visual: { tipo: "barras", coluna: "Pessoas", itens: l.map((c) => ({ nome: c.nome, valor: c.v.at(-1)!, texto: c.v.at(-1)!.toLocaleString("pt-PT", { useGrouping: "always" }) })) },
  };
}

/** A nota de Portugal a leitura em todas as edições do PISA. */
export function cartaoPisa(d: DadosPisa): CartaoPartilha {
  const v = d.notas.leitura.media.PT;
  return {
    titulo: "O que sabem os alunos de 15 anos a leitura",
    subtitulo: `Nota média de Portugal em cada edição do PISA, de ${d.ciclos[0]} a ${d.ciclos.at(-1)}. Em ${d.ciclos.at(-1)}, a média da OCDE é ${Math.round(d.notas.leitura.media.OCDE.at(-1)!)}.`,
    fonte: "Fonte: OCDE, PISA 2025",
    endereco: "lusometro.pt/pisa",
    ficheiro: "pisa-leitura",
    visual: { tipo: "barras", coluna: "Pontos", itens: d.ciclos.flatMap((a, i) => (v[i] === null ? [] : [{ nome: String(a), valor: v[i]!, texto: String(Math.round(v[i]!)), realce: i === d.ciclos.length - 1 }])) },
  };
}

export function cartaoCinema(d: DadosCinema): CartaoPartilha {
  const L = d.longo, l = L.anos.map((a, i) => ({ a, v: L.espectadores[i] })).filter((x) => x.a % 10 === 0 || x.a === L.anos[L.anos.length - 1]);
  return {
    titulo: "Bilhetes de cinema vendidos em Portugal",
    subtitulo: `Milhões de bilhetes em alguns anos, de ${L.anos[0]} a ${L.anos[L.anos.length - 1]}.`,
    fonte: "Fonte: INE",
    endereco: "lusometro.pt/cinema",
    ficheiro: "cinema",
    visual: { tipo: "barras", itens: l.map((x) => ({ nome: String(x.a), valor: x.v ?? 0, texto: `${((x.v ?? 0) / 1000).toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 })} milhões` })) },
  };
}

export function cartaoCensos(anos: number[], pop: (number | null)[]): CartaoPartilha {
  return {
    titulo: "População em cada censo",
    subtitulo: `Habitantes de Portugal, de ${anos[0]} a ${anos[anos.length - 1]}, em milhões.`,
    fonte: "Fonte: INE, Recenseamentos da População",
    endereco: "lusometro.pt/censos",
    ficheiro: "censos",
    visual: { tipo: "barras", itens: anos.map((a, i) => ({ nome: String(a), valor: pop[i] ?? 0, texto: ((pop[i] ?? 0) / 1e6).toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 }) })).filter((_, i, l) => i % 2 === 1 || i === 0 || i === l.length - 1) },
  };
}

export function cartaoMedicamentos(anos: { ano: string; v: number[] }[]): CartaoPartilha {
  return {
    titulo: "Despesa com medicamentos",
    subtitulo: `SNS e utentes, nas farmácias e nos hospitais do SNS, em milhões de euros. Continente.`,
    fonte: "Fonte: Portal da Transparência do SNS",
    endereco: "lusometro.pt/medicamentos",
    ficheiro: "medicamentos",
    visual: { tipo: "barras", itens: anos.filter((_, i, l) => (l.length - 1 - i) % 2 === 0).map((x) => { const t = x.v.reduce((s, v) => s + v, 0); return { nome: x.ano, valor: t, texto: `${(t / 1e6).toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" })} M€` }; }) },
  };
}

export function cartaoEnsaios(d: DadosEnsaios): CartaoPartilha {
  const l = d.anos.filter((a) => a < d.anos[d.anos.length - 1] || d.trimestre === 4);
  return {
    titulo: "Ensaios clínicos pedidos em Portugal",
    subtitulo: "Pedidos de autorização de ensaios com medicamentos em cada ano.",
    fonte: "Fonte: Infarmed",
    endereco: "lusometro.pt/ensaios-clinicos",
    ficheiro: "ensaios-clinicos",
    visual: { tipo: "barras", itens: l.filter((_, i) => (l.length - 1 - i) % 2 === 0).map((a) => ({ nome: String(a), valor: d.porAno[a].submetidos, texto: String(d.porAno[a].submetidos) })) },
  };
}

export function cartaoMinas(d: DadosMinas): CartaoPartilha {
  const m = new Map<string, number>();
  for (const t of d.titulos) for (const s of t.s) m.set(s, (m.get(s) ?? 0) + 1);
  return {
    titulo: "Minas e prospeção por mineral",
    subtitulo: "Títulos e pedidos de minas que incluem cada mineral. Continente.",
    fonte: "Fonte: DGEG",
    endereco: "lusometro.pt/minas",
    ficheiro: "minas",
    visual: { tipo: "barras", itens: [...m].sort((a, b) => b[1] - a[1]).slice(0, 9).map(([nome, v]) => ({ nome, valor: v, texto: String(v) })) },
  };
}

export function cartaoCentrais(d: DadosCentrais): CartaoPartilha {
  const conta = (t: TipoCentral) => (t === "eolica" ? d.pontos.filter((p) => d.centrais[p[2]].t === t).length : d.centrais.filter((c) => c.t === t).length);
  return {
    titulo: "Mapa das centrais elétricas",
    subtitulo: "Aerogeradores e centrais licenciados no Continente.",
    fonte: "Fonte: DGEG",
    endereco: "lusometro.pt/centrais-eletricas",
    ficheiro: "centrais-eletricas",
    visual: { tipo: "barras", itens: (Object.keys(TIPOS_CENTRAL) as TipoCentral[]).map((t) => ({ nome: TIPOS_CENTRAL[t].nome, valor: conta(t), texto: conta(t).toLocaleString("pt-PT", { useGrouping: "always" }) })) },
  };
}

export function cartaoTribunais(d: DadosTribunais, pendentes: number[]): CartaoPartilha {
  const u = d.anos.length - 1;
  return {
    titulo: "Processos pendentes nos tribunais",
    subtitulo: `Processos pendentes a 31 de dezembro de cada ano, nos tribunais judiciais de 1.ª instância, de ${d.anos[0]} a ${d.anos[u]}.`,
    fonte: "Fonte: INE, com dados da DGPJ",
    endereco: "lusometro.pt/tribunais",
    ficheiro: "tribunais",
    visual: { tipo: "barras", itens: d.anos.map((a, i) => ({ a, i })).filter(({ i }) => (u - i) % 5 === 0).map(({ a, i }) => ({ nome: String(a), valor: pendentes[i], texto: pendentes[i].toLocaleString("pt-PT", { useGrouping: "always" }) })) },
  };
}

export function cartaoDesporto(d: DadosDesporto): CartaoPartilha {
  const u = d.anos.length - 1, l = Object.keys(d.praticantes).filter((m) => m !== "Total" && m !== "Outras").sort((a, b) => soma(d.praticantes[b][u]) - soma(d.praticantes[a][u])).slice(0, 9);
  return {
    titulo: "Modalidades com mais praticantes",
    subtitulo: `Praticantes inscritos nas federações desportivas em ${d.anos[u]}.`,
    fonte: "Fonte: INE, com dados do IPDJ",
    endereco: "lusometro.pt/desporto",
    ficheiro: "desporto-federado",
    visual: { tipo: "barras", itens: l.map((m) => ({ nome: m, valor: soma(d.praticantes[m][u]), texto: soma(d.praticantes[m][u]).toLocaleString("pt-PT", { useGrouping: "always" }) })) },
  };
}

export function cartaoPoluentes(d: DadosPoluentes): CartaoPartilha {
  const u = d.anos.length - 1, l = Object.entries(d.poluentes.PM2_5.fontes).sort((a, b) => b[1][u] - a[1][u]).slice(0, 8), t = d.poluentes.PM2_5.total[u];
  return {
    titulo: "Fontes das partículas finas",
    subtitulo: `Percentagem do total emitido em Portugal em ${d.anos[u]}, por fonte.`,
    fonte: "Fonte: Eurostat, com o inventário nacional de emissões",
    endereco: "lusometro.pt/poluentes",
    ficheiro: "poluentes-do-ar",
    visual: { tipo: "barras", itens: l.map(([f, v]) => ({ nome: FONTES_AR[f][0], valor: v[u], texto: `${((v[u] / t) * 100).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })} %` })) },
  };
}
