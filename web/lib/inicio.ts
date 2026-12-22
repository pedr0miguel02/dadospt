/** O que a página inicial mostra de cada área: o mapa vivo dos concelhos, o tempo, o Parlamento, a Europa e um exemplo de conta. */
import { dadosAlbufeiras } from "./albufeiras";
import "server-only";

import type { MedidaMapa } from "@/components/inicio/MapaVivo";

import { indicadoresEuropeus, lerMapa, paginaPorSlug, paginas as paginasTodas, resumo } from "./dados";
import { pacoteHoje } from "./hoje";
import { dadosParlamento } from "./parlamento";
import { periodoLongo } from "./periodos";
import { EXTRAS, REGRAS, calcularMes, type Pessoa } from "./salarioCalc";
import { concelhos } from "./territorio";

/** Os indicadores do mapa da abertura: a página, o ficheiro e o nome do botão. */
const MAPAS: [string, string, string][] = [
  ["preco-por-metro-quadrado", "pt.habitacao.vendas-m2", "Preço das casas"],
  ["envelhecimento", "pt.populacao.envelhecimento", "Envelhecimento"],
  ["saldo-migratorio", "pt.populacao.saldo-migratorio", "Quem chega e quem parte"],
  ["ganho-medio-mensal", "pt.rendimentos.ganho-medio", "Salários"],
  ["medicos-inscritos", "pt.saude.medicos", "Médicos"],
  ["turismo", "pt.economia.turismo", "Turismo"],
  ["agua-da-torneira-segura", "pt.ambiente.agua-segura", "Água da torneira"],
];

export async function mapaVivo(): Promise<{ medidas: MedidaMapa[]; codigos: string[]; slugs: string[] }> {
  const cs = await concelhos();
  const medidas = MAPAS.flatMap(([slug, id, curto]): MedidaMapa[] => {
    const m = lerMapa(id);
    if (!m) return [];
    const p = [...m.periodos].reverse().find((x) => Object.keys(m.valores[x] ?? {}).length > 200);
    if (!p) return [];
    // A página do indicador com este mapa; sem página com esse nome, a que tem o mesmo ficheiro
    const pagina = paginaPorSlug(slug) ?? paginaPorSlug(paginaDoMapa(id) ?? "");
    if (!pagina) return [];
    return [{ slug: pagina.slug, nome: m.nome ?? pagina.ficheiro.nome, curto, unidade: m.unidade, casas: m.casas, periodo: periodoLongo(p, m.frequencia), valores: cs.map((c) => m.valores[p][c.codigo] ?? null) }];
  });
  return { medidas, codigos: cs.map((c) => c.codigo), slugs: cs.map((c) => c.slug) };
}
function paginaDoMapa(id: string): string | null {
  return paginasTodas().find((p) => p.ficheiro.id === id)?.slug ?? null;
}

export async function areasInicio() {
  const h = await pacoteHoje();
  const dia = h.dias[h.base];
  const parlamento = dadosParlamento();
  // Portugal entre os 27 em seis indicadores de temas diferentes: a posição de cada país, do pior para o melhor
  const pedidos = ["pib-per-capita", "desemprego", "risco-de-pobreza", "esperanca-de-vida", "abandono-escolar-precoce", "eletricidade-renovavel", "divida-publica", "taxa-de-poupanca", "salario-minimo", "mortalidade-infantil"];
  const todos = indicadoresEuropeus();
  const europa = pedidos.flatMap((slug) => {
    const i = todos.find((x) => x.slug === slug);
    if (!i) return [];
    const paises = i.paises.filter((p) => !/^(EU|EA)/.test(p.codigo));
    const vs = paises.map((p) => p.valor), min = Math.min(...vs), max = Math.max(...vs);
    const menos = i.polaridade === "menos_melhor";
    const pt = paises.find((p) => p.codigo === "PT");
    if (!pt) return [];
    const lugar = paises.filter((p) => (menos ? p.valor < pt.valor : p.valor > pt.valor)).length + 1;
    return [{ slug, nome: i.nome, lugar, de: paises.length, unidade: i.unidade, casas: i.casas, pontos: paises.map((p) => ({ c: p.codigo, n: p.nome, v: p.valor, x: Math.round((menos ? (max - p.valor) / (max - min) : (p.valor - min) / (max - min)) * 1000) / 10 })) }];
  });
  // Uma conta feita com as regras em vigor: o líquido do salário médio publicado pelo INE
  const sal = paginaPorSlug("salario-medio");
  const ult = sal ? resumo(sal, 4).ultimo[1] : null;
  const anoRegras = Object.keys(REGRAS).sort().at(-1)!;
  const bruto = Math.round(ult ?? 1500);
  const pessoa: Pessoa = { ...EXTRAS, ano: anoRegras, bruto, situacao: "nao-casado", dependentes: 0, alimentacao: 0, formaAlimentacao: "cartao", dias: 0, duodecimos: "nao" } as Pessoa;
  const mes = calcularMes(pessoa, null);
  // A água em cada bacia hidrográfica, de norte para sul, no último boletim
  const agua = dadosAlbufeiras(), boletim = agua?.boletins.at(-1);
  const bacias = agua && boletim ? agua.bacias.flatMap((b) => { const v = boletim.bacias[b.id]; return v && v.atual !== null ? [{ nome: b.nome, atual: v.atual, media: v.media }] : []; }) : [];
  return { dia, agora: h.agora, combustiveis: h.combustiveis, albufeiras: h.albufeiras, bacias, parlamento, europa, conta: { bruto, mes, ano: anoRegras } };
}
