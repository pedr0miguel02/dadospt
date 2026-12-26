/** Os alertas alimentares (RASFF): os tipos de data/temas/alertas-alimentares.json, os nomes em português das categorias e dos perigos e as contagens. */
export interface Notificacao { id: number; ref: string; d: string; /** Descrição original da fonte, quase sempre em inglês. */ s: string; cat: number; cl: string; r: string; de: string[]; por: string; /** 1 distribuído em Portugal, 2 com origem em Portugal, 4 notificado por Portugal. */ pt: number; p?: number[] }
export interface DadosAlertas { lido: string; fonte: string; url: string; ue: { meses: string[]; numero: number[] }; notificacoes: Notificacao[] }

export type Grupo = "suplementos" | "frutos" | "vegetais" | "cereais" | "especiarias" | "doces" | "leite" | "carne" | "peixe" | "marisco" | "refeicoes" | "bebidas" | "ovos" | "oleos" | "materiais" | "animais" | "outros";
export const GRUPOS_ALERTA: Record<Grupo, { nome: string; cats: number[] }> = {
  vegetais: { nome: "Fruta e legumes", cats: [18448] }, frutos: { nome: "Frutos secos e sementes", cats: [18427] }, cereais: { nome: "Cereais e pão", cats: [18434] }, carne: { nome: "Carne", cats: [18453, 18430] },
  peixe: { nome: "Peixe", cats: [18445] }, marisco: { nome: "Marisco", cats: [18432, 18433, 18438, 18449] }, leite: { nome: "Leite e queijo", cats: [18454] }, ovos: { nome: "Ovos", cats: [18440] },
  oleos: { nome: "Óleos e gorduras", cats: [18441] }, especiarias: { nome: "Ervas e especiarias", cats: [18450] }, doces: { nome: "Doces, cacau, café e chá", cats: [18437, 18435, 18452, 18451] }, refeicoes: { nome: "Refeições, sopas e molhos", cats: [18456, 18457] },
  bebidas: { nome: "Bebidas", cats: [18426, 18431, 18455, 18459, 18458] }, suplementos: { nome: "Suplementos e dietéticos", cats: [18439] }, materiais: { nome: "Embalagens e utensílios", cats: [18447] }, animais: { nome: "Alimentos para animais", cats: [18436, 18442, 18443, 18444, 18429] },
  outros: { nome: "Outros produtos", cats: [] },
};
const DE_CAT = new Map(Object.entries(GRUPOS_ALERTA).flatMap(([g, x]) => x.cats.map((c) => [c, g as Grupo] as const)));
export const grupoDe = (n: Notificacao): Grupo => DE_CAT.get(n.cat) ?? "outros";

export type Perigo = "microbios" | "pesticidas" | "metais" | "alergenios" | "micotoxinas" | "migracao" | "poluentes" | "aditivos" | "composicao" | "corpos" | "novos" | "toxinas" | "quimicos" | "medicamentos" | "rotulagem" | "conservacao" | "controlos" | "outro" | "nenhum";
export const PERIGOS: Record<Perigo, { nome: string; oque: string; ids: number[] }> = {
  microbios: { nome: "Micro‑organismos perigosos", oque: "Bactérias e vírus que causam doença, como a salmonela e a listéria.", ids: [21801, 21782, 30088, 21804, 29935, 30087, 21785] },
  pesticidas: { nome: "Pesticidas", oque: "Resíduos de produtos usados na agricultura, acima do limite legal ou não autorizados na UE.", ids: [21795] },
  metais: { nome: "Metais", oque: "Chumbo, cádmio, mercúrio, arsénio e outros metais acima do limite legal.", ids: [21783] },
  alergenios: { nome: "Alergénios", oque: "Ingredientes que causam alergia e que não estão indicados no rótulo, como leite, ovo ou amendoim.", ids: [21798] },
  micotoxinas: { nome: "Micotoxinas", oque: "Substâncias tóxicas produzidas por bolores, frequentes em frutos secos e cereais mal conservados.", ids: [21800] },
  toxinas: { nome: "Outras toxinas naturais", oque: "Substâncias tóxicas presentes naturalmente em plantas, peixe ou marisco.", ids: [21802, 26602] },
  migracao: { nome: "Migração da embalagem", oque: "Substâncias que passam da embalagem ou do utensílio para os alimentos.", ids: [21784] },
  poluentes: { nome: "Poluentes ambientais", oque: "Substâncias como dioxinas e compostos perfluorados, vindas do ambiente.", ids: [26845] },
  quimicos: { nome: "Outras substâncias químicas", oque: "Contaminantes industriais ou formados durante a transformação dos alimentos.", ids: [21786, 21790, 30360, 21791] },
  aditivos: { nome: "Aditivos e aromas", oque: "Corantes, conservantes e outros aditivos proibidos, em excesso ou não declarados.", ids: [21792, 21803] },
  composicao: { nome: "Composição", oque: "Ingredientes não autorizados ou em quantidade superior à permitida, frequentes em suplementos.", ids: [21793, 29933] },
  novos: { nome: "Ingredientes não autorizados na UE", oque: "Novos alimentos e organismos geneticamente modificados sem autorização na União Europeia.", ids: [26580, 26581, 30365, 21806] },
  medicamentos: { nome: "Medicamentos veterinários", oque: "Resíduos de medicamentos dados aos animais.", ids: [21796] },
  corpos: { nome: "Corpos estranhos", oque: "Fragmentos de vidro, metal, plástico ou outros objetos.", ids: [21787, 29859] },
  rotulagem: { nome: "Rotulagem", oque: "Informação em falta ou incorreta no rótulo.", ids: [21794, 29861] },
  conservacao: { nome: "Conservação e fabrico", oque: "Falhas na temperatura, na embalagem ou no processo de fabrico.", ids: [29860, 21788, 21807, 30064, 29936, 29857] },
  controlos: { nome: "Documentos e controlos", oque: "Certificados em falta, entrada sem controlo ou suspeita de fraude.", ids: [21789, 21797, 21799, 29862, 29934, 29908, 29845, 29889] },
  outro: { nome: "Outro motivo", oque: "Motivo sem categoria própria na fonte.", ids: [21805, 29874] },
  nenhum: { nome: "Não classificado", oque: "A fonte não atribuiu uma categoria de perigo. O motivo está na descrição original.", ids: [] },
};
const DE_ID = new Map(Object.entries(PERIGOS).flatMap(([p, x]) => x.ids.map((i) => [i, p as Perigo] as const)));
export const perigosDe = (n: Notificacao): Perigo[] => { const l = [...new Set((n.p ?? []).map((i) => DE_ID.get(i) ?? "outro"))]; return l.length ? l : ["nenhum"]; };

export const CLASSES_ALERTA: Record<string, { nome: string; oque: string }> = {
  alerta: { nome: "Alerta", oque: "O produto apresenta um risco grave, está à venda e pode exigir uma ação rápida noutro país." },
  seguimento: { nome: "Informação para acompanhar", oque: "O produto está ou pode estar à venda noutro país, mas o risco não exige ação imediata." },
  atencao: { nome: "Informação", oque: "O produto só está presente no país que notificou, já não está à venda ou não chegou ao mercado." },
  fronteira: { nome: "Recusa na fronteira", oque: "O produto foi recusado à entrada da União Europeia por apresentar um risco." },
};
export const RISCOS_ALERTA: Record<string, string> = { grave: "risco grave", "potencialmente grave": "risco potencialmente grave", potencial: "risco potencial", "nao grave": "risco não grave", nenhum: "sem risco" };
export const PAPEIS_ALERTA = [{ v: 1, nome: "Distribuídos em Portugal", curto: "Em Portugal" }, { v: 2, nome: "De origem portuguesa", curto: "Origem portuguesa" }, { v: 4, nome: "Comunicados por Portugal", curto: "Comunicados" }];
export const num = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\u00a0| /g, "\u202f");
export function contar<T extends string>(l: Notificacao[], chaves: (n: Notificacao) => T[]): [T, number][] { const m = new Map<T, number>(); for (const n of l) for (const k of chaves(n)) m.set(k, (m.get(k) ?? 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); }
export const enderecoAlerta = (id: number) => `https://webgate.ec.europa.eu/rasff-window/screen/notification/${id}`;
