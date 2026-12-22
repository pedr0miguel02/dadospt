/**
 * As imagens para partilhar das páginas do dia a dia: Hoje, a semana, o calendário, o tempo, a água,
 * o ar, os incêndios, os combustíveis e o Diário da República. Só ordenam e contam valores oficiais.
 */
import { emLugar } from "@/lib/lugares";
import "server-only";

import { boletimHaUmAno, dadosAlbufeiras } from "../albufeiras";
import { classesOrdenadas, dadosAguas } from "../aguasBalneares";
import { DIAS_SEMANA, MESES, diaDaSemana, feriadosNacionais, finsDeSemanaProlongados, hojeLisboa, proximasMudancas, somar } from "../calendario";
import type { CartaoPartilha, ItemBarra, ItemLista, ItemNumero, PontoMapa } from "../cartaoPartilha";
import { dadosCombustiveis } from "../combustiveis";
import { lerSerie, paginas, resumo, soEntrouNoSite, type Resumo } from "../dados";
import { dadosDR, grupoDe } from "../diarioRepublica";
import { classesMapa, AZUIS_MAPA } from "../escalaMapa";
import { numero, partesDoValor, valorComUnidade } from "../formato";
import type { PacoteHoje } from "../hoje";
import { CLASSES_TEMPERATURA, classeTemperatura } from "../meteoClasses";
import { dadosObservacoes } from "../meteorologia";
import { compararNomes } from "../ordem";
import { anterior, dataCurta, periodoLongo } from "../periodos";
import { dadosPraias } from "../praias";
import { dadosAr } from "../qualidadeAr";
import { DISTRITOS } from "../territorio";
import type { Frequencia, Ponto } from "../tipos";
import { estadoDe } from "../variacao";
import { itemDeResumo, lista, maiuscula, n0, regiaoDoConcelho } from "./comum";

const PARTES_HORA = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const horaDe = (iso: string) => PARTES_HORA.format(new Date(iso));
const horaCheia = (iso: string) => `${Number(horaDe(iso).slice(0, 2))}h`;
function dataExtensa(d: string, comAno = true): string {
  const [a, m, dia] = d.split("-").map(Number);
  return `${DIAS_SEMANA[diaDaSemana(d)]}, ${dia} de ${MESES[m - 1]}${comAno ? ` de ${a}` : ""}`;
}
function dataSimples(d: string, comAno = true): string {
  const [a, m, dia] = d.split("-").map(Number);
  return `${dia} de ${MESES[m - 1]}${comAno ? ` de ${a}` : ""}`;
}
const curta = (d: string) => { const [, m, dia] = d.split("-").map(Number); return `${dia} ${["jan.", "fev.", "mar.", "abr.", "maio", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."][m - 1]}`; };
const euros = (v: number) => `${numero(v, 3)} €`;

// ---------------------------------------------------------------------------------------------

export function cartaoHoje(p: PacoteHoje): CartaoPartilha {
  const dia = p.dias[p.base];
  const itens: ItemNumero[] = [];
  if (dia.sol) {
    const min = Math.round((Date.parse(dia.sol.poe) - Date.parse(dia.sol.nasce)) / 60000);
    itens.push({ rotulo: "Sol acima do horizonte", valor: `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`, sufixo: "min", detalhe: `Nasce às ${horaDe(dia.sol.nasce)} e põe-se às ${horaDe(dia.sol.poe)}, em Lisboa` });
  }
  if (dia.tempo.length) {
    const q = dia.tempo.reduce((a, b) => (b.max > a.max ? b : a));
    const f = dia.tempo.reduce((a, b) => (b.min < a.min ? b : a));
    itens.push({ rotulo: "Máxima mais alta prevista", valor: n0(q.max), sufixo: "°C", detalhe: `${q.nome}; a mínima mais baixa, ${n0(f.min)} °C, ${emLugar(f.nome)}` });
  }
  itens.push({
    rotulo: "Avisos meteorológicos", valor: String(dia.avisos.length), sufixo: dia.avisos.length === 1 ? "aviso" : "avisos",
    detalhe: dia.avisos.length ? dia.avisos.map((a) => `${a.tipo.toLowerCase()} (${a.nivel})`).join(", ") : "O IPMA não tem avisos para hoje",
  });
  const gasoleo = p.combustiveis?.tipos.find((t) => t.id === "gasoleo");
  if (gasoleo) itens.push({ rotulo: "Gasóleo simples mais barato", valor: numero(gasoleo.min, 3), sufixo: "€/l", detalhe: `${gasoleo.baratos[0].concelho}; o mais caro, ${euros(gasoleo.max)}, entre ${n0(gasoleo.postos)} postos` });
  if (p.albufeiras) itens.push({ rotulo: "Água nas albufeiras", valor: n0(p.albufeiras.percentagem), sufixo: "%", detalhe: `Da capacidade, no boletim de ${dataSimples(p.albufeiras.data, false)}${p.albufeiras.haUmAno !== null ? `; há um ano, ${n0(p.albufeiras.haUmAno)} %` : ""}` });
  if (p.agora) itens.push({ rotulo: `Temperatura medida às ${horaCheia(p.agora.hora)}`, valor: numero(p.agora.quente.valor, 1), sufixo: "°C", detalhe: `A mais alta, em ${p.agora.quente.nome}; a mais baixa, ${numero(p.agora.fria.valor, 1)} °C, em ${p.agora.fria.nome}` });
  const pubs: ItemLista[] = dia.publicadas.slice(0, 8).map((x) => {
    const v = partesDoValor(x.valor, x.unidade, x.casas);
    return { titulo: x.nome, texto: `${v.numero}${v.sufixo ? ` ${v.sufixo}` : ""}, ${x.periodo}${x.tipo === "revisto" ? " (valores revistos)" : ""}. ${x.fonte}` };
  });
  const partes = [{ tipo: "numeros" as const, itens: itens.slice(0, 6), colunas: 3 }];
  return {
    titulo: `Hoje em Portugal: ${dataExtensa(p.base, false)}`,
    subtitulo: dia.publicadas.length
      ? `O dia nos dados oficiais e o que as fontes publicaram: ${dia.publicadas.length} ${dia.publicadas.length === 1 ? "indicador com valores novos" : "indicadores com valores novos"}.`
      : "O dia nos dados oficiais: o Sol, o tempo, os avisos, os preços nos postos e a água nas albufeiras.",
    fonte: "Fontes: IPMA, USNO, DGEG, APA e a fonte de cada indicador",
    endereco: "lusometro.pt/hoje",
    ficheiro: `hoje-${p.base}`,
    visual: pubs.length ? { tipo: "compor", partes: [...partes, { tipo: "lista", itens: pubs, colunas: 2 }] } : partes[0],
  };
}

// ---------------------------------------------------------------------------------------------

export function cartaoSemana(): CartaoPartilha {
  const hoje = hojeLisboa();
  const inicio = somar(hoje, -6);
  const novos: { r: ReturnType<typeof resumo>; estado: string }[] = [];
  for (const p of paginas()) {
    const f = p.ficheiro;
    if (f.frequencia === "diaria" || soEntrouNoSite(f.datas)) continue;
    const ult = f.observacoes.filter((o) => o.valor !== null).at(-1) as { visto_pela_1a_vez?: string | null } | undefined;
    const visto = ult?.visto_pela_1a_vez?.slice(0, 10);
    if (visto && visto >= inicio && visto <= hoje) {
      const r = resumo(p, 6);
      novos.push({ r, estado: estadoDe(r.variacao) });
    }
  }
  novos.sort((a, b) => compararNomes(a.r.nome, b.r.nome));
  const conta = (e: string) => novos.filter((x) => x.estado === e).length;
  const itens: ItemNumero[] = [
    { rotulo: "Valores novos", valor: String(novos.length), detalhe: `De ${dataSimples(inicio, false)} a ${dataSimples(hoje)}` },
    { rotulo: "Melhoraram", valor: String(conta("melhorou")), cor: "#147447", detalhe: "Face ao período anterior" },
    { rotulo: "Pioraram", valor: String(conta("piorou")), cor: "#b3261e", detalhe: "Face ao período anterior" },
  ];
  const destaques: ItemLista[] = novos.slice(0, 10).map(({ r, estado }) => {
    const v = partesDoValor(r.ultimo[1] as number, r.unidade, r.casas);
    return {
      titulo: r.nome,
      etiqueta: estado === "melhorou" ? "Melhorou" : estado === "piorou" ? "Piorou" : undefined,
      cor: estado === "melhorou" ? "#147447" : "#b3261e",
      texto: `${v.numero}${v.sufixo ? ` ${v.sufixo}` : ""}, ${periodoLongo(r.ultimo[0], r.freq)}. ${r.fonte}`,
    };
  });
  return {
    titulo: "Esta semana em números",
    subtitulo: `Os valores novos dos indicadores oficiais sobre Portugal nos últimos sete dias${novos.length > 10 ? "; os primeiros dez, por ordem alfabética" : ""}.`,
    fonte: `Fontes: ${lista(novos.map((x) => x.r.fonte.split(" / ")[0])) || "as fontes de cada indicador"}`,
    endereco: "lusometro.pt/semana",
    ficheiro: `semana-${hoje}`,
    visual: destaques.length ? { tipo: "compor", partes: [{ tipo: "numeros", itens, colunas: 3 }, { tipo: "lista", itens: destaques, colunas: 2 }] } : { tipo: "numeros", itens, colunas: 3 },
  };
}

export function cartaoPublicacoes(): CartaoPartilha {
  const hoje = hojeLisboa();
  const itens: { data: string; nome: string; periodo: string; fonte: string }[] = [];
  for (const { ficheiro: f } of paginas()) {
    if (f.frequencia === "diaria") continue;
    const prox = f.datas.proxima_publicacao_esperada?.slice(0, 10);
    const ult = f.datas.ultimo_periodo;
    if (!prox || !ult || prox < hoje) continue;
    itens.push({ data: prox, nome: f.nome, fonte: f.fonte.entidade, periodo: periodoLongo(anterior(ult, f.frequencia as Frequencia, -1), f.frequencia as Frequencia) });
  }
  itens.sort((a, b) => (a.data !== b.data ? (a.data < b.data ? -1 : 1) : compararNomes(a.nome, b.nome)));
  const prox = itens.slice(0, 12);
  return {
    titulo: "Os próximos indicadores a sair",
    subtitulo: "Quando se espera o próximo valor de cada indicador oficial sobre Portugal (datas indicativas, a confirmar pela fonte).",
    fonte: `Fontes: calendários de ${lista(prox.map((x) => x.fonte.split(" / ")[0]))}`,
    endereco: "lusometro.pt/calendario/publicacoes",
    ficheiro: `calendario-publicacoes-${hoje}`,
    visual: { tipo: "lista", colunas: 2, itens: prox.map((x) => ({ etiqueta: curta(x.data), titulo: x.nome, texto: `Valor esperado: ${x.periodo}. ${x.fonte}`, cor: "#e9ece9" })) },
  };
}

export function cartaoCalendario(): CartaoPartilha {
  const hoje = hojeLisboa();
  const ano = Number(hoje.slice(0, 4));
  const feriados = [...feriadosNacionais(ano), ...feriadosNacionais(ano + 1)].filter((f) => f.data >= hoje).slice(0, 6);
  const continente = { regiao: "continente" as const, comCarnaval: false };
  const prolongados = [...finsDeSemanaProlongados(ano, continente), ...finsDeSemanaProlongados(ano + 1, continente)].filter((f) => f.inicio >= hoje).slice(0, 3);
  const mud = proximasMudancas(new Date(`${hoje}T12:00:00Z`), 1)[0];
  const itens: ItemLista[] = [
    ...feriados.map((f) => ({ etiqueta: curta(f.data), titulo: f.nome, texto: `Feriado nacional, ${DIAS_SEMANA[diaDaSemana(f.data)]}`, cor: "#2443b5" })),
    ...prolongados.map((f) => ({ etiqueta: curta(f.inicio), titulo: `Fim de semana prolongado de ${f.dias} dias`, texto: `De ${dataExtensa(f.inicio, false).replace(/-feira/, "")} a ${dataExtensa(f.fim, false).replace(/-feira/, "")}, no continente`, cor: "#1a9e77" })),
    ...(mud ? [{ etiqueta: curta(mud.data), titulo: mud.verao ? "Os relógios adiantam uma hora" : "Os relógios atrasam uma hora", texto: `No continente, às ${mud.continente.de} passam a ser ${mud.continente.para}`, cor: "#18202b" }] : []),
  ];
  return {
    titulo: "O calendário de Portugal",
    subtitulo: "Os próximos feriados nacionais, os fins de semana prolongados e a próxima mudança da hora.",
    fonte: "Fontes: Código do Trabalho (artigos 234.º e 235.º) e Diretiva 2000/84/CE (hora de verão)",
    endereco: "lusometro.pt/calendario",
    ficheiro: `calendario-${hoje}`,
    visual: { tipo: "lista", colunas: 2, itens },
  };
}

export function cartaoFeriados(ano: number): CartaoPartilha {
  const fs = feriadosNacionais(ano);
  const continente = { regiao: "continente" as const, comCarnaval: false };
  const prolongados = finsDeSemanaProlongados(ano, continente);
  return {
    titulo: `Os feriados nacionais de ${ano}`,
    subtitulo: `Os ${fs.length} feriados obrigatórios em todo o país, com o dia da semana. ${prolongados.length} fins de semana prolongados no continente.`,
    fonte: "Fonte: Código do Trabalho, artigo 234.º",
    endereco: "lusometro.pt/calendario/feriados",
    ficheiro: `feriados-${ano}`,
    visual: { tipo: "lista", colunas: 2, itens: fs.map((f) => ({ etiqueta: curta(f.data), titulo: f.nome, texto: maiuscula(DIAS_SEMANA[diaDaSemana(f.data)]), cor: diaDaSemana(f.data) === 0 || diaDaSemana(f.data) === 6 ? "#e9ece9" : "#2443b5" })) },
  };
}

export function cartaoMudancaHora(): CartaoPartilha {
  const hoje = hojeLisboa();
  const ms = proximasMudancas(new Date(`${hoje}T12:00:00Z`), 4);
  return {
    titulo: "A mudança da hora em Portugal",
    subtitulo: "As próximas datas em que os relógios mudam, no continente, na Madeira e nos Açores.",
    fonte: "Fonte: Diretiva 2000/84/CE e Decreto-Lei n.º 17/96",
    endereco: "lusometro.pt/calendario/mudanca-da-hora",
    ficheiro: `mudanca-da-hora-${hoje}`,
    visual: {
      tipo: "lista", colunas: 2,
      itens: ms.map((m) => ({
        etiqueta: m.verao ? "Adianta" : "Atrasa", cor: m.verao ? "#e8731a" : "#2443b5",
        titulo: maiuscula(dataExtensa(m.data)),
        texto: `Continente e Madeira: às ${m.continente.de} passam a ser ${m.continente.para}. Açores: às ${m.acores.de} passam a ser ${m.acores.para}.`,
      })),
    },
  };
}

// ---------------------------------------------------------------------------------------------

export function cartaoMeteorologia(): CartaoPartilha | null {
  const o = dadosObservacoes();
  const t = o?.valores.temperatura;
  if (!o || !t) return null;
  const ids = Object.keys(t);
  let h = o.horas.length - 1;
  for (; h >= 0; h--) if (ids.filter((id) => typeof t[id]?.[h] === "number").length >= ids.length * 0.6) break;
  if (h < 0) return null;
  const comValor = ids.filter((id) => typeof t[id]?.[h] === "number" && o.estacoes[id]);
  const pontos: PontoMapa[] = comValor.map((id) => ({ lat: o.estacoes[id].lat, lon: o.estacoes[id].lon, regiao: o.estacoes[id].regiao, cor: classeTemperatura(t[id][h]!).cor, r: 6 }));
  const quente = comValor.reduce((a, b) => (t[b][h]! > t[a][h]! ? b : a));
  const fria = comValor.reduce((a, b) => (t[b][h]! < t[a][h]! ? b : a));
  const usadas = new Set(comValor.map((id) => classeTemperatura(t[id][h]!).id));
  const quando = `${horaCheia(o.horas[h])} de ${dataSimples(hojeLisboa(new Date(o.horas[h])), false)}`;
  return {
    titulo: "A temperatura agora em Portugal",
    subtitulo: `Medida às ${quando} em ${comValor.length} estações do IPMA, no continente, nos Açores e na Madeira.`,
    fonte: "Fonte: IPMA, observações das estações meteorológicas",
    endereco: "lusometro.pt/meteorologia",
    ficheiro: `temperatura-${o.horas[h].slice(0, 13).replace("T", "-")}h`,
    visual: {
      tipo: "pontos", pontos,
      legenda: CLASSES_TEMPERATURA.filter((c) => usadas.has(c.id)).reverse().map((c) => ({ cor: c.cor, rotulo: c.rotulo })),
      lado: [
        { rotulo: "A mais alta", valor: numero(t[quente][h]!, 1), sufixo: "°C", detalhe: o.estacoes[quente].nome },
        { rotulo: "A mais baixa", valor: numero(t[fria][h]!, 1), sufixo: "°C", detalhe: o.estacoes[fria].nome },
      ],
    },
  };
}

export function cartaoAlbufeiras(): CartaoPartilha | null {
  const d = dadosAlbufeiras();
  const b = d?.boletins.at(-1);
  if (!d || !b) return null;
  const antes = boletimHaUmAno(d, b);
  const [, m] = b.data.split("-").map(Number);
  const barras: ItemBarra[] = d.bacias
    .filter((x) => b.bacias[x.id] && b.bacias[x.id].atual !== null)
    .map((x) => ({ nome: x.nome, valor: b.bacias[x.id].atual as number, texto: `${numero(b.bacias[x.id].atual as number, 1)} %`, referencia: b.bacias[x.id].media, cor: (b.bacias[x.id].atual as number) >= b.bacias[x.id].media ? "#2b78b8" : "#a6bcee" }))
    .sort((p, q) => q.valor - p.valor);
  const acima = barras.filter((x) => x.valor >= (x.referencia ?? 0)).length;
  return {
    titulo: "A água nas albufeiras de Portugal continental",
    subtitulo: `Boletim de ${dataSimples(b.data)}: ${acima} das ${barras.length} bacias hidrográficas estão acima da média de ${MESES[m - 1]} desde 1990/91.`,
    fonte: "Fonte: Agência Portuguesa do Ambiente, SNIRH, boletim semanal de albufeiras",
    endereco: "lusometro.pt/albufeiras",
    ficheiro: `albufeiras-${b.data}`,
    visual: {
      tipo: "compor",
      partes: [
        {
          tipo: "numeros", colunas: 3, itens: [
            { rotulo: "Volume armazenado", valor: n0(b.percentagem), sufixo: "%", detalhe: "Da capacidade total das albufeiras monitorizadas" },
            ...(antes ? [{ rotulo: "Há um ano", valor: n0(antes.percentagem), sufixo: "%", detalhe: `Boletim de ${dataSimples(antes.data)}` }] : []),
            ...(b.variacao_pct !== null ? [{ rotulo: "Face ao boletim anterior", valor: `${b.variacao_pct >= 0 ? "+" : "−"}${numero(Math.abs(b.variacao_pct), 2)}`, sufixo: "%", detalhe: "Variação do volume armazenado" }] : []),
          ],
        },
        { tipo: "barras", itens: barras, coluna: "% da capacidade de cada bacia", referencia: `Média de ${MESES[m - 1]} desde 1990/91`, minimo: 0, maximo: 100, legenda: [{ cor: "#2b78b8", rotulo: "Acima da média do mês" }, { cor: "#a6bcee", rotulo: "Abaixo da média do mês" }] },
      ],
    },
  };
}

const CORES_AGUAS: Record<string, string> = { excelente: "#0b7a8a", boa: "#4fb3bf", aceitavel: "#b98a5e", ma: "#e2553a", sem: "#a1a9b3", outra: "#6b7684" };

export function cartaoAguasBalneares(nomes: Map<string, string>): CartaoPartilha | null {
  const d = dadosAguas();
  if (!d) return null;
  const classes = classesOrdenadas(d);
  const total = d.pais[d.total] ?? 0;
  const top = Object.entries(d.concelhos).filter(([, v]) => (v[d.total] ?? 0) > 0)
    .sort((a, b) => (b[1][d.total] ?? 0) - (a[1][d.total] ?? 0) || compararNomes(nomes.get(a[0]) ?? "", nomes.get(b[0]) ?? "")).slice(0, 12);
  const exc = classes.find((c) => c.tipo === "excelente");
  return {
    titulo: `A qualidade das águas balneares em Portugal, ${d.ano}`,
    subtitulo: `${n0(d.pais[exc?.c ?? ""] ?? 0)} das ${n0(total)} praias e zonas balneares de rios e albufeiras tiveram qualidade excelente na época de ${d.ano}.`,
    fonte: "Fonte: INE, com dados da Agência Portuguesa do Ambiente",
    endereco: "lusometro.pt/aguas-balneares",
    ficheiro: `aguas-balneares-${d.ano}`,
    visual: {
      tipo: "compor",
      partes: [
        { tipo: "barras", coluna: "Águas balneares, por classe de qualidade", itens: classes.map((c) => ({ nome: c.n, valor: d.pais[c.c] ?? 0, texto: n0(d.pais[c.c] ?? 0), cor: CORES_AGUAS[c.tipo] })) },
        { tipo: "barras", coluna: "Os concelhos com mais águas balneares", itens: top.map(([cod, v]) => ({ nome: nomes.get(cod) ?? cod, valor: v[d.total] ?? 0, texto: n0(v[d.total] ?? 0), detalhe: exc ? `${n0(v[exc.c] ?? 0)} excelentes` : undefined })) },
      ],
    },
  };
}

export function cartaoPraias(): CartaoPartilha | null {
  const d = dadosPraias();
  if (!d) return null;
  const tipos = { costeira: "#2443b5", interior: "#1a9e77", transicao: "#c14e95" } as const;
  const nomes = { costeira: "Costeiras", interior: "Interiores (rios e albufeiras)", transicao: "De transição" } as const;
  const conta = (t: keyof typeof tipos) => d.praias.filter((p) => p.tipo === t).length;
  return {
    titulo: "As praias com Bandeira Azul em Portugal",
    subtitulo: `As ${n0(d.praias.length)} praias costeiras, interiores e de transição galardoadas com a Bandeira Azul no continente.`,
    fonte: "Fonte: Turismo de Portugal, praias com Bandeira Azul (CC BY 4.0)",
    endereco: "lusometro.pt/praias",
    ficheiro: "praias-bandeira-azul",
    visual: {
      tipo: "pontos",
      pontos: d.praias.map((p) => ({ lat: p.lat, lon: p.lon, regiao: regiaoDoConcelho(p.concelho), cor: tipos[p.tipo], r: 5 })),
      legenda: (Object.keys(tipos) as (keyof typeof tipos)[]).filter((t) => conta(t)).map((t) => ({ cor: tipos[t], rotulo: `${nomes[t]}: ${n0(conta(t))}` })),
      lado: [{ rotulo: "Praias com Bandeira Azul", valor: n0(d.praias.length), detalhe: "No continente" }],
    },
  };
}

export function cartaoQualidadeAr(): CartaoPartilha | null {
  const d = dadosAr();
  if (!d) return null;
  // A última hora com medições de NO₂ na maior parte das estações
  const no2 = d.valores.NO2 ?? {};
  const ids = Object.keys(no2).filter((id) => d.estacoes[id]);
  let h = d.horas.length - 1;
  for (; h >= 0; h--) if (ids.filter((id) => typeof no2[id]?.[h] === "number").length >= ids.length * 0.6) break;
  if (h < 0) return null;
  const linhas = ids.filter((id) => typeof no2[id][h] === "number").map((id) => ({ codigo: id, valor: no2[id][h] as number }));
  const { porCodigo, classes } = classesMapa(linhas);
  const regiao = (lat: number, lon: number): "continente" | "acores" | "madeira" => (lon < -20 ? "acores" : lon < -15 ? "madeira" : "continente");
  const maior = linhas.reduce((a, b) => (b.valor > a.valor ? b : a));
  const acima = Object.values(no2).filter((v) => v.some((x) => x !== null && x > 200)).length;
  return {
    titulo: "O dióxido de azoto no ar de Portugal",
    subtitulo: `Média horária das ${horaCheia(d.horas[h])} de ${dataSimples(hojeLisboa(new Date(d.horas[h])), false)} em ${linhas.length} estações. ${acima ? `${acima} ${acima === 1 ? "estação passou" : "estações passaram"}` : "Nenhuma estação passou"} do valor-limite horário (200 µg/m³) nas últimas 24 horas.`,
    fonte: "Fonte: Agência Portuguesa do Ambiente, pela Agência Europeia do Ambiente (dados por validar)",
    endereco: "lusometro.pt/qualidade-do-ar",
    ficheiro: `qualidade-do-ar-${d.horas[h].slice(0, 13).replace("T", "-")}h`,
    visual: {
      tipo: "pontos",
      pontos: linhas.map((l) => ({ lat: d.estacoes[l.codigo].lat, lon: d.estacoes[l.codigo].lon, regiao: regiao(d.estacoes[l.codigo].lat, d.estacoes[l.codigo].lon), cor: AZUIS_MAPA[porCodigo.get(l.codigo) ?? 0], r: 7 })),
      titulo: "NO₂, µg/m³",
      legenda: [...classes].reverse().map((c) => ({ cor: AZUIS_MAPA[c.indice], rotulo: c.rotulo })),
      lado: [{ rotulo: "O valor mais alto", valor: n0(maior.valor), sufixo: "µg/m³", detalhe: d.estacoes[maior.codigo].nome }],
    },
  };
}

export function cartaoIncendios(): CartaoPartilha | null {
  const area = lerSerie("pt.ambiente.area-ardida");
  if (!area) return null;
  const pontos: Ponto[] = area.observacoes.filter((o) => o.valor !== null).map((o) => [o.periodo, o.valor as number, o.provisorio ? 1 : 0]);
  const ult = pontos.at(-1)!;
  const maior = pontos.reduce((a, b) => ((b[1] as number) > (a[1] as number) ? b : a));
  return {
    titulo: "Área ardida em incêndios rurais em Portugal",
    subtitulo: `Milhares de hectares por ano, de ${pontos[0][0]} a ${ult[0]}. O ano com mais área ardida foi ${maior[0]}, com ${numero(maior[1] as number, 1)} mil hectares.`,
    fonte: `Fonte: ${area.fonte.entidade}`,
    notas: ult[2] ? [`O valor de ${ult[0]} é provisório.`] : [],
    endereco: "lusometro.pt/incendios",
    ficheiro: `incendios-area-ardida-${pontos[0][0]}-${ult[0]}`,
    visual: { tipo: "linha", grafico: "barras", unidade: area.unidade, tituloEixo: "Milhares de hectares", series: [{ rotulo: "Portugal", pontos, freq: "anual", cor: "#d8673d" }] },
  };
}

export function cartaoCombustiveis(): CartaoPartilha | null {
  const d = dadosCombustiveis();
  if (!d) return null;
  const limite = new Date(Date.parse(d.atualizado) - 30 * 86_400_000).toISOString().slice(0, 10);
  const recentes = (id: string) => d.postos.filter((p) => p.p[id] && p.p[id][0] > 0 && p.p[id][1].slice(0, 10) >= limite);
  const gasoleo = recentes("gasoleo");
  const gasolina = recentes("gasolina95");
  const minimo = (lista: typeof gasoleo, id: string) => lista.reduce((a, b) => (b.p[id][0] < a.p[id][0] ? b : a));
  const maximo = (lista: typeof gasoleo, id: string) => lista.reduce((a, b) => (b.p[id][0] > a.p[id][0] ? b : a));
  // O gasóleo simples mais barato em cada distrito (o posto com o preço mais baixo)
  const porDistrito = DISTRITOS.map((dist) => {
    const doDistrito = gasoleo.filter((p) => p.c.slice(0, 2) === dist.codigo);
    if (!doDistrito.length) return null;
    const m = minimo(doDistrito, "gasoleo");
    return { nome: dist.nome, valor: m.p.gasoleo[0], texto: euros(m.p.gasoleo[0]), detalhe: m.mun } as ItemBarra;
  }).filter((x): x is ItemBarra => !!x).sort((a, b) => a.valor - b.valor);
  const itens: ItemNumero[] = [];
  if (gasoleo.length) itens.push({ rotulo: "Gasóleo simples mais barato", valor: numero(minimo(gasoleo, "gasoleo").p.gasoleo[0], 3), sufixo: "€/l", detalhe: `${minimo(gasoleo, "gasoleo").mun}; o mais caro, ${euros(maximo(gasoleo, "gasoleo").p.gasoleo[0])}` });
  if (gasolina.length) itens.push({ rotulo: "Gasolina simples 95 mais barata", valor: numero(minimo(gasolina, "gasolina95").p.gasolina95[0], 3), sufixo: "€/l", detalhe: `${minimo(gasolina, "gasolina95").mun}; a mais cara, ${euros(maximo(gasolina, "gasolina95").p.gasolina95[0])}` });
  itens.push({ rotulo: "Postos com preços", valor: n0(new Set([...gasoleo, ...gasolina].map((p) => p.id)).size), detalhe: "Comunicados à DGEG nos últimos 30 dias" });
  const lo = Math.floor(Math.min(...porDistrito.map((x) => x.valor)) * 20) / 20;
  const hi = Math.ceil(Math.max(...porDistrito.map((x) => x.valor)) * 20) / 20;
  return {
    titulo: "O preço dos combustíveis nos postos de Portugal",
    subtitulo: `Os preços que cada posto comunicou à Direção-Geral de Energia e Geologia, a ${dataSimples(hojeLisboa(new Date(d.atualizado)))}.`,
    fonte: "Fonte: Direção-Geral de Energia e Geologia, Preços dos Combustíveis Online",
    endereco: "lusometro.pt/combustiveis",
    ficheiro: `combustiveis-${hojeLisboa(new Date(d.atualizado))}`,
    visual: {
      tipo: "compor",
      partes: [
        { tipo: "numeros", itens, colunas: 3 },
        { tipo: "barras", estilo: "pontos", coluna: "O gasóleo simples mais barato em cada distrito, em € por litro", itens: porDistrito, minimo: lo, maximo: hi },
      ],
    },
  };
}

const CORES_DR: Record<string, string> = { leis: "#c8363a", "decretos-lei": "#2443b5", "resolucoes-cm": "#1a9e77", "resolucoes-ar": "#8c5a2b", portarias: "#6b7684", presidente: "#8a1846", regioes: "#077fa8", outros: "#a1a9b3" };
const PESO_DR = ["leis", "decretos-lei", "resolucoes-cm", "portarias", "resolucoes-ar", "regioes", "outros", "presidente"];

export function cartaoDiario(): CartaoPartilha | null {
  const d = dadosDR();
  if (!d) return null;
  const desde = somar(d.atos[0].data, -6);
  const atos = d.atos.filter((a) => a.data >= desde).map((a) => ({ ...a, grupo: grupoDe(a.tipo) }));
  const escolhidos = [...atos].sort((a, b) => PESO_DR.indexOf(a.grupo) - PESO_DR.indexOf(b.grupo) || (a.data < b.data ? 1 : -1)).slice(0, 8);
  const leis = atos.filter((a) => a.grupo === "leis").length;
  const dl = atos.filter((a) => a.grupo === "decretos-lei").length;
  return {
    titulo: "As leis da semana em Portugal",
    subtitulo: `Na 1.ª série do Diário da República, de ${dataSimples(desde, false)} a ${dataSimples(d.atos[0].data)}: ${atos.length} atos${[leis ? `${leis} ${leis === 1 ? "lei" : "leis"}` : "", dl ? `${dl} ${dl === 1 ? "decreto-lei" : "decretos-leis"}` : ""].filter(Boolean).length ? `, entre eles ${[leis ? `${leis} ${leis === 1 ? "lei" : "leis"}` : "", dl ? `${dl} ${dl === 1 ? "decreto-lei" : "decretos-leis"}` : ""].filter(Boolean).join(" e ")}` : ""}.`,
    fonte: "Fonte: Diário da República, 1.ª série (sumários oficiais)",
    endereco: "lusometro.pt/diario-da-republica",
    ficheiro: `leis-da-semana-${d.atos[0].data}`,
    visual: { tipo: "lista", colunas: 2, itens: escolhidos.map((a) => ({ etiqueta: curta(a.data), cor: CORES_DR[a.grupo] ?? "#a1a9b3", titulo: `${a.tipo}${a.numero ? ` n.º ${a.numero}` : ""}`, texto: a.sumario })) },
  };
}

// --- Temas e lista de indicadores ------------------------------------------------------------

/** Os indicadores que melhor resumem cada tema, por ordem (os que faltarem vêm da página do tema). */
const ESSENCIAIS: Record<string, string[]> = {
  "economia": ["crescimento-do-pib", "inflacao", "pib-per-capita", "nivel-de-vida", "investimento", "confianca-dos-consumidores"],
  "comercio-externo": ["exportacoes", "importacoes", "contas-com-o-exterior", "saldo-comercial-de-bens", "intensidade-exportadora", "investimento-direto-estrangeiro"],
  "turismo": ["turismo", "hospedes-nao-residentes", "receitas-do-turismo", "ocupacao-do-alojamento-turistico", "estada-media-dos-turistas", "peso-do-turismo-na-economia"],
  "emprego-e-rendimentos": ["desemprego", "taxa-de-emprego", "salario-medio", "salario-minimo", "risco-de-pobreza", "desemprego-jovem"],
  "protecao-social": ["pensao-media", "pensionistas", "beneficiarios-do-subsidio-de-desemprego", "beneficiarios-do-rsi", "complemento-solidario-para-idosos", "despesa-com-protecao-social"],
  "financas-publicas": ["divida-publica", "saldo-orcamental", "receita-fiscal", "despesa-publica", "juros-da-divida", "investimento-publico"],
  "habitacao": ["preco-das-casas", "rendas", "transacoes", "taxa-credito-habitacao", "euribor", "licencas-de-construcao"],
  "populacao": ["populacao", "nascimentos", "esperanca-de-vida", "envelhecimento", "populacao-estrangeira", "saldo-natural"],
  "saude": ["utentes-sem-medico-de-familia", "pessoas-a-espera-de-cirurgia", "tempo-de-espera-nas-urgencias", "esperanca-de-vida", "mortalidade-infantil", "despesa-em-saude"],
  "educacao": ["abandono-escolar-precoce", "jovens-com-curso-superior", "alunos-no-ensino-superior", "jovens-nem-nem", "despesa-publica-em-educacao", "alunos-por-professor"],
  "empresas": ["empresas-criadas", "insolvencias", "empresas-ativas", "clima-economico", "volume-de-negocios", "rentabilidade-das-empresas"],
  "banca-e-credito": ["taxa-de-juro-do-bce", "credito-a-habitacao", "depositos", "juro-dos-depositos", "credito-malparado", "lucro-dos-bancos"],
  "mercados-financeiros": ["juro-obrigacoes-10-anos", "euro-dolar", "estr", "stress-mercados-financeiros", "acoes-cotadas", "cambio-efetivo-do-euro"],
  "energia-e-ambiente": ["eletricidade-renovavel", "preco-da-gasolina", "preco-do-gasoleo", "emissoes-de-gases-com-efeito-de-estufa", "area-ardida", "reciclagem"],
  "transportes": ["passageiros-nos-aeroportos", "passageiros-de-comboio", "mortes-na-estrada", "carros-eletricos", "pontos-de-carregamento", "mercadorias-nos-portos"],
  "ciencia-e-digital": ["investigacao-e-desenvolvimento", "utilizadores-de-internet", "internet-em-casa", "competencias-digitais", "inteligencia-artificial-nas-empresas", "investigadores"],
  "justica-e-seguranca": ["crimes-registados", "violencia-domestica", "reclusos", "duracao-dos-processos", "homicidios", "policias"],
};

/** Um tema: os indicadores que melhor o resumem, como números. */
export function cartaoTema(tema: { id: string; nome: string }, itensTema: Resumo[]): CartaoPartilha | null {
  const comValor = itensTema.filter((r) => typeof r.ultimo[1] === "number");
  const porSlug = new Map(comValor.map((r) => [r.slug, r]));
  const escolhidos = (ESSENCIAIS[tema.id] ?? []).map((sl) => porSlug.get(sl)).filter((r): r is Resumo => !!r);
  for (const r of comValor) if (escolhidos.length < 6 && !escolhidos.includes(r)) escolhidos.push(r);
  escolhidos.splice(6);
  if (escolhidos.length < 3) return null;
  const fontes: string[] = [];
  for (const r of escolhidos) for (const f of r.fonte.split(/\s*\/\s*/)) if (!fontes.includes(f)) fontes.push(f);
  return {
    titulo: `${tema.nome}: os números de Portugal`,
    subtitulo: `Os indicadores principais do tema, com o último valor publicado, a variação e a linha dos últimos anos.`,
    fonte: `${fontes.length > 1 ? "Fontes" : "Fonte"}: ${lista(fontes)}`,
    endereco: `lusometro.pt/temas/${tema.id}`,
    ficheiro: `tema-${tema.id}`,
    visual: { tipo: "numeros", colunas: 3, itens: escolhidos.map((r) => itemDeResumo(r)) },
  };
}

/** A lista de indicadores: os últimos que as fontes publicaram. */
export function cartaoIndicadores(todos: Resumo[]): CartaoPartilha | null {
  const recentes = todos.filter((r) => r.atualizado && !r.soEntrou && typeof r.ultimo[1] === "number").sort((a, b) => (b.atualizado ?? "").localeCompare(a.atualizado ?? "") || a.nome.localeCompare(b.nome, "pt")).slice(0, 10);
  if (recentes.length < 4) return null;
  return {
    titulo: "Os últimos números publicados no Lusómetro",
    subtitulo: `Os ${recentes.length} indicadores cujos valores de Portugal mudaram mais recentemente, com o último valor e a data dessa mudança.`,
    fonte: `Fontes: ${lista([...new Set(recentes.flatMap((r) => r.fonte.split(/\s*\/\s*/)))])}`,
    endereco: "lusometro.pt/indicadores",
    ficheiro: "indicadores-ultimos-publicados",
    visual: {
      tipo: "lista",
      colunas: 2,
      itens: recentes.map((r) => ({
        titulo: r.nome,
        etiqueta: dataCurta(r.atualizado!),
        texto: `${valorComUnidade(r.ultimo[1] as number, r.unidade, r.casas)}, ${periodoLongo(r.ultimo[0], r.freq)}`,
      })),
    },
  };
}
