/**
 * Partidos, coligações e candidatos: a cor e o nome de cada um nos resultados eleitorais.
 *
 * Cada partido tem a sua cor, a mais parecida com a que o próprio partido usa (rosa do PS, laranja
 * do PSD, vermelho-escuro da CDU, vermelho-vivo do BE, azul do CDS, verde do JPP...), sem amarelo; no tema
 * escuro ficam mais claras para se verem no fundo. As mesmas cores estão em eleicoes.css (--p-*) e em
 * parlamento.css (--gp-*). Uma coligação mostra as cores de todos os partidos que a
 * formam; nas contas por partido (mapas, evolução, câmaras ganhas) conta no partido que a lidera, o
 * de maior peso eleitoral entre os que a formam (a coligação "L.PS" de Felgueiras conta no PS, não
 * no Livre). Os grupos de cidadãos eleitores têm uma cor só para todos.
 */

export interface Partido {
  id: string;
  /** Sigla a mostrar. */
  sigla: string;
  nome: string;
  /** Cor no tema claro e no tema escuro. */
  claro: string;
  escuro: string;
}

const P = (id: string, sigla: string, nome: string, claro: string, escuro: string): Partido => ({ id, sigla, nome, claro, escuro });

/** Por ordem de peso eleitoral: a ordem decide quem lidera uma coligação. */
const LISTA: Partido[] = [
  P("ps", "PS", "Partido Socialista", "#d6337f", "#ec6aa6"),
  P("psd", "PSD", "Partido Social Democrata", "#e8731a", "#f2944a"),
  P("cdu", "CDU", "Coligação Democrática Unitária (PCP e PEV)", "#b20000", "#d3262b"),
  P("cds", "CDS-PP", "CDS, Partido Popular", "#1c6fb8", "#5aa5e6"),
  P("be", "BE", "Bloco de Esquerda", "#f2453d", "#ff6b60"),
  P("ch", "CH", "Chega", "#1e2b66", "#8494e4"),
  P("il", "IL", "Iniciativa Liberal", "#19a6cf", "#46c5e3"),
  P("livre", "L", "Livre", "#6aa135", "#96c964"),
  P("pan", "PAN", "Pessoas, Animais, Natureza", "#00667e", "#2f8ea8"),
  P("jpp", "JPP", "Juntos pelo Povo", "#009487", "#17b3a3"),
  P("pev", "PEV", "Partido Ecologista Os Verdes", "#2e8b3a", "#5cc06a"),
  P("prd", "PRD", "Partido Renovador Democrático", "#2c6a37", "#63a56e"),
  P("ppm", "PPM", "Partido Popular Monárquico", "#2b4c9b", "#7d97dc"),
  P("mpt", "MPT", "Partido da Terra", "#6b8e23", "#9dbf55"),
  P("a", "A", "Aliança", "#4a84b0", "#7fb0d6"),
  P("nc", "NC", "Nós, Cidadãos!", "#607d8b", "#94adb8"),
  P("pdr", "PDR", "Partido Democrático Republicano", "#3c6e9f", "#77a3cf"),
  P("rir", "RIR", "Reagir Incluir Reciclar", "#a0662a", "#cf9658"),
  P("adn", "ADN", "Alternativa Democrática Nacional", "#3f3d8f", "#8f8ce0"),
  P("volt", "Volt", "Volt Portugal", "#5b2a86", "#a77bd0"),
  P("ptp", "PTP", "Partido Trabalhista Português", "#b5523b", "#dc8470"),
  P("pctp", "PCTP/MRPP", "Partido Comunista dos Trabalhadores Portugueses", "#6b1414", "#b0686c"),
  P("mas", "MAS", "Movimento Alternativa Socialista", "#8e3b46", "#c9727d"),
  P("pnr", "Ergue-te", "Ergue-te (antigo PNR)", "#4a2c2a", "#a8807c"),
  P("nd", "ND", "Nova Direita", "#3a4a6b", "#8b9bbd"),
  P("pnd", "PND", "Partido da Nova Democracia", "#46638f", "#8aa4cc"),
  P("purp", "PURP", "Partido Unido dos Reformados e Pensionistas", "#7f6a4c", "#b7a07f"),
  P("pous", "POUS", "Partido Operário de Unidade Socialista", "#7a2e2e", "#c06b6b"),
  P("ph", "PH", "Partido Humanista", "#d9822b", "#eba667"),
  P("pda", "PDA", "Partido Democrático do Atlântico", "#2f7a5b", "#66b392"),
  P("mep", "MEP", "Movimento Esperança Portugal", "#5c87b2", "#90b4d8"),
  P("mms", "MMS", "Movimento Mérito e Sociedade", "#6d5a9c", "#a595d0"),
  P("ppv", "PPV/CDC", "Cidadania e Democracia Cristã", "#304e7a", "#7b98c4"),
  P("pls", "PLS", "Partido Liberal Social", "#7b8f3a", "#aabd6c"),
  P("psn", "PSN", "Partido da Solidariedade Nacional", "#6d4c41", "#a8857a"),
  P("udp", "UDP", "União Democrática Popular", "#9c3a1d", "#d06a45"),
  // Partidos que só concorreram nas primeiras décadas (resultados desde 1975)
  P("mdp", "MDP/CDE", "Movimento Democrático Português", "#7d4e8c", "#b58cc4"),
  P("psr", "PSR", "Partido Socialista Revolucionário", "#b03a5b", "#de7896"),
  P("pdc", "PDC", "Partido da Democracia Cristã", "#3d5a80", "#7f9cc4"),
  P("ueds", "UEDS", "União de Esquerda para a Democracia Socialista", "#c2577f", "#e08fb0"),
  P("asdi", "ASDI", "Ação Social Democrata Independente", "#b5763c", "#d9a274"),
  P("fsp", "FSP", "Frente Socialista Popular", "#a8455a", "#d4808f"),
  P("mes", "MES", "Movimento de Esquerda Socialista", "#8e4f74", "#c58bae"),
  P("lci", "LCI", "Liga Comunista Internacionalista", "#8f3d3d", "#c97a7a"),
  P("pcr", "PCR", "Partido Comunista Reconstruído", "#7c2f3a", "#c06a75"),
  P("gdups", "GDUPS", "Grupos Dinamizadores de Unidade Popular", "#a35d3f", "#d18f73"),
  P("pxxi", "Política XXI", "Política XXI", "#9a4f63", "#cc8698"),
  P("fer", "FER", "Frente de Esquerda Revolucionária", "#853a4a", "#c07584"),
];

export const GCE: Partido = P("gce", "GCE", "Grupo de cidadãos eleitores", "#8a6a4f", "#b69375");
const OUTRO = (sigla: string): Partido => {
  let h = 0;
  for (const ch of sigla) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return P(`x-${sigla}`, sigla, sigla, `hsl(${h} 24% 50%)`, `hsl(${h} 24% 50%)`);
};

export const PARTIDOS: Record<string, Partido> = Object.fromEntries([...LISTA, GCE].map((p) => [p.id, p]));
const PESO = new Map(LISTA.map((p, i) => [p.id, i]));

/** Da esquerda para a direita, mais ou menos: a ordem das legendas e dos lugares no hemiciclo. */
export const ESPETRO = ["pctp", "pcr", "lci", "fer", "pous", "mas", "udp", "psr", "gdups", "mes", "fsp", "be", "pxxi", "cdu", "mdp", "pev",
  "livre", "volt", "pan", "ueds", "ps", "asdi", "ptp", "pdr", "jpp", "prd", "mpt", "rir", "psd", "cds", "pdc", "ppm", "pda", "il", "a", "nc",
  "mep", "mms", "pls", "ppv", "pnd", "nd", "adn", "pnr", "psn", "purp", "ch", "ph", "gce"];

export function ordemEspetro(id: string): number {
  const k = ESPETRO.indexOf(id);
  return k >= 0 ? k : ESPETRO.length;
}

// Peças de uma sigla -> partido. As siglas com separadores dentro vêm primeiro.
const COMPOSTAS: [RegExp, string][] = [
  [/PPD\/PSD/g, "psd"], [/CDS-PP(?![A-Z])/g, "cds"], [/PCP-PEV/g, "cdu"], [/PCP\/PEV/g, "cdu"], [/B\.E\./g, "be"],
  [/PCTP\/MRPP/g, "pctp"], [/P\.N\.R\./g, "pnr"], [/P\.H\./g, "ph"], [/R\.I\.R\./g, "rir"], [/PPV\/CDC/g, "ppv"],
  [/L\/TDA/g, "livre"], [/MDP\/CDE/g, "mdp"], [/P XXI/g, "pxxi"],
];
const SIMPLES: Record<string, string> = {
  PS: "ps", PSD: "psd", PPD: "psd", AD: "psd", CDS: "cds", PP: "cds", PCP: "cdu", CDU: "cdu", APU: "cdu", FEPU: "cdu", PEV: "pev",
  BE: "be", CH: "ch", CHEGA: "ch", IL: "il", L: "livre", LIVRE: "livre", PAN: "pan", JPP: "jpp", PRD: "prd", PPM: "ppm",
  MPT: "mpt", A: "a", "ALIANÇA": "a", ALIANCA: "a", NC: "nc", PDR: "pdr", RIR: "rir", ADN: "adn", VP: "volt", VOLT: "volt",
  PTP: "ptp", PCTP: "pctp", MRPP: "pctp", MAS: "mas", PNR: "pnr", E: "pnr", ND: "nd", PND: "pnd", PURP: "purp", POUS: "pous",
  PH: "ph", PDA: "pda", MEP: "mep", MMS: "mms", PPV: "ppv", PLS: "pls", PSN: "psn", UDP: "udp",
  MDP: "mdp", CDE: "mdp", PSR: "psr", PDC: "pdc", UEDS: "ueds", ASDI: "asdi", FSP: "fsp", MES: "mes", LCI: "lci", PCR: "pcr",
  GDUPS: "gdups", FER: "fer",
};

/** Coligações históricas com sigla própria: os partidos que as formavam, o que lidera primeiro. */
const EXPANDIR: Record<string, string[]> = {
  AD: ["psd", "cds", "ppm"], APU: ["cdu", "mdp"], FEPU: ["cdu", "mdp", "fsp"], FRS: ["ps", "asdi", "ueds"],
};

/** Nomes próprios de partidos e coligações que já não concorrem (ou que tinham outro nome). */
const NOMES_PROPRIOS: Record<string, string> = {
  AD: "Aliança Democrática: PSD, CDS e PPM",
  APU: "Aliança Povo Unido: PCP e MDP/CDE",
  FEPU: "Frente Eleitoral Povo Unido: PCP, MDP/CDE e FSP",
  FRS: "Frente Republicana e Socialista: PS, ASDI e UEDS",
  PPD: "Partido Popular Democrático, o atual PSD",
  CDS: "Centro Democrático Social, o atual CDS-PP",
  PCP: "Partido Comunista Português",
  MRPP: "Movimento Reorganizativo do Partido do Proletariado, o atual PCTP/MRPP",
  "PCP-ML": "Partido Comunista de Portugal, marxista-leninista",
  PCPML: "Partido Comunista de Portugal, marxista-leninista",
  OCMLP: "Organização Comunista Marxista-Leninista Portuguesa",
  FEC: "Frente Eleitoral de Comunistas, marxista-leninista",
  AOC: "Aliança Operária e Camponesa",
  PRT: "Partido Revolucionário dos Trabalhadores",
  PUP: "Partido de Unidade Popular",
};

const cachePecas = new Map<string, string[] | null>();

/** Os partidos de uma sigla, pela ordem em que aparecem ("L.PS" -> livre, ps); null se não for de partidos. */
export function pecas(sigla: string): string[] | null {
  if (cachePecas.has(sigla)) return cachePecas.get(sigla)!;
  let s = sigla.trim().toUpperCase();
  const marcas: [number, string][] = [];
  for (const [re, id] of COMPOSTAS) {
    s = s.replace(re, (m, pos: number) => { marcas.push([pos, id]); return " ".repeat(m.length); });
  }
  let ok = true;
  const re = /[^.\-/ ,]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    const varios = EXPANDIR[m[0]];
    const id = SIMPLES[m[0]];
    if (varios) varios.forEach((v, k) => marcas.push([m!.index + k / 10, v]));
    else if (id) marcas.push([m.index, id]);
    else ok = false;
  }
  const out = ok && marcas.length ? [...new Set(marcas.sort((a, b) => a[0] - b[0]).map((x) => x[1]))].filter((x) => PARTIDOS[x]) : null;
  cachePecas.set(sigla, out && out.length ? out : null);
  return cachePecas.get(sigla)!;
}

export interface Identidade {
  /** O partido que conta nas contas por partido (o líder da coligação; "gce"; ou a própria sigla). */
  id: string;
  /** Os partidos (um só, ou os da coligação, o líder primeiro). */
  partidos: Partido[];
  coligacao: boolean;
  gce: boolean;
}

/** Quem é uma candidatura: o partido, a coligação (com o partido que a lidera) ou o grupo de cidadãos. */
export function identidade(sigla: string, tipo?: string): Identidade {
  if (tipo === "gce") return { id: "gce", partidos: [GCE], coligacao: false, gce: true };
  const ps = pecas(sigla);
  if (!ps) {
    const o = OUTRO(sigla);
    return { id: o.id, partidos: [o], coligacao: false, gce: false };
  }
  const lider = [...ps].sort((a, b) => (PESO.get(a) ?? 99) - (PESO.get(b) ?? 99))[0];
  const ordem = [lider, ...ps.filter((x) => x !== lider)];
  // A CDU (PCP e PEV) é uma coligação permanente: conta como um partido, com a cor da CDU
  return { id: lider, partidos: ordem.map((x) => PARTIDOS[x]), coligacao: ordem.length > 1, gce: false };
}

/** O partido de um id (também os que não estão na lista: "x-SIGLA"). */
export function partido(id: string): Partido {
  return PARTIDOS[id] ?? OUTRO(id.replace(/^x-/, ""));
}

export function corVar(id: string): string {
  return PARTIDOS[id] || CORES_EXTRA[id] ? `var(--p-${id})` : partido(id).claro;
}

/** Nomes curtos nas coligações ("Coligação PS e Livre"). */
const CURTO: Record<string, string> = { livre: "Livre", ch: "Chega", a: "Aliança", volt: "Volt" };

/** Nome por extenso de uma candidatura: o do partido, ou "Coligação PSD, CDS-PP e PPM". */
export function nomeCandidatura(sigla: string, tipo?: string): string {
  const idt = identidade(sigla, tipo);
  if (idt.gce) return "Grupo de cidadãos eleitores";
  const proprio = NOMES_PROPRIOS[sigla.trim().toUpperCase()];
  if (proprio) return proprio;
  if (idt.coligacao) {
    // O partido que lidera primeiro, depois os outros pela ordem da sigla
    const ps = idt.partidos.map((x) => CURTO[x.id] ?? x.sigla);
    return `Coligação ${ps.length > 1 ? `${ps.slice(0, -1).join(", ")} e ${ps[ps.length - 1]}` : ps[0]}`;
  }
  const p = idt.partidos[0];
  return p.id.startsWith("x-") ? "" : p.nome;
}

// --- Candidatos às presidenciais -------------------------------------------------------------------

/** Cores dos candidatos que não são de um partido (ou que concorreram com outro do mesmo partido). */
export const CORES_EXTRA: Record<string, [string, string]> = {
  ps2: ["#9e2a63", "#d4669c"], ps3: ["#ee8fb9", "#f5b3d0"],
  ind1: ["#4d7c8a", "#86b3c0"], ind2: ["#7b4fa0", "#b18ad3"], ind3: ["#8c7a5b", "#bfae8e"], ind4: ["#5f6f52", "#98a88a"],
  ind5: ["#6e5a7e", "#a593b4"], ind6: ["#7d6b6b", "#b3a1a1"], ind7: ["#56707a", "#8fa9b3"],
};

/** Candidato -> [cor (partido ou extra), apoio]. O apoio é o partido que propôs ou apoiou a candidatura. */
export const CANDIDATOS: Record<string, [string, string]> = {
  "Ramalho Eanes": ["ind2", "Independente"],
  "Otelo Saraiva de Carvalho": ["ind3", "Independente"],
  "Pinheiro de Azevedo": ["ind4", "Independente"],
  "Octávio Pato": ["cdu", "PCP"],
  "Soares Carneiro": ["psd", "AD: PSD, CDS e PPM"],
  "Galvão Melo": ["ind4", "Independente"],
  "Pires Veloso": ["ind5", "Independente"],
  "António Aires Rodrigues": ["ind6", ""],
  "Freitas do Amaral": ["psd", "PSD e CDS"],
  "Salgado Zenha": ["prd", "PRD e PCP"],
  "Lurdes Pintasilgo": ["ind1", "Independente"],
  "Basílio Horta": ["cds", "CDS"],
  "Carlos Carvalhas": ["cdu", "PCP e PEV"],
  "Carlos Marques": ["udp", "UDP"],
  "Jorge Sampaio": ["ps", "PS"],
  "Ferreira Amaral": ["psd", "PSD e CDS-PP"],
  "Antonio Abreu": ["cdu", "PCP e PEV"],
  "Fernando Rosas": ["be", "BE"],
  "Garcia Pereira": ["pctp", "PCTP/MRPP"],
  "Cavaco Silva": ["psd", "PSD e CDS-PP"],
  "Mário Soares": ["ps", "PS"],
  "Jerónimo Sousa": ["cdu", "PCP e PEV"],
  "Francisco Louçã": ["be", "BE"],
  "Fernando Nobre": ["ind2", "Independente"],
  "Francisco Lopes": ["cdu", "PCP e PEV"],
  "José Coelho": ["pnd", "PND"],
  "Defensor Moura": ["ps3", "Independente"],
  "Marcelo Rebelo de Sousa": ["psd", "PSD e CDS-PP"],
  "Sampaio da Nóvoa": ["ps2", "Independente"],
  "Marisa Matias": ["be", "BE"],
  "Maria de Belém": ["ps", "Independente"],
  "Edgar Silva": ["cdu", "PCP e PEV"],
  "Vitorino Silva": ["rir", ""],
  "Paulo de Morais": ["ind1", "Independente"],
  "Henrique Neto": ["ind3", "Independente"],
  "Jorge Sequeira": ["ind4", ""],
  "Cândido Ferreira": ["ind5", ""],
  "Ana Gomes": ["ps", "PAN e Livre"],
  "André Ventura": ["ch", "Chega"],
  "João Ferreira": ["cdu", "PCP e PEV"],
  "Tiago Mayan Gonçalves": ["il", "IL"],
  "António José Seguro": ["ps", "PS"],
  "João Cotrim de Figueiredo": ["il", "IL"],
  "Henrique Gouveia e Melo": ["ind1", "Independente"],
  "Luís Marques Mendes": ["psd", "PSD e CDS-PP"],
  "Catarina Martins": ["be", "BE"],
  "António Filipe": ["cdu", "PCP e PEV"],
  "Manuel João Vieira": ["ind3", ""],
  "Jorge Pinto": ["livre", "Livre"],
  "André Pestana da Silva": ["ind6", ""],
  "Humberto Correia": ["ind7", ""],
};

/** Manuel Alegre: em 2006 sem partido (dissidente do PS), em 2011 com o apoio do PS e do BE. */
export function candidato(nome: string, eleicao: string): { cor: string; apoio: string } {
  if (nome === "Manuel Alegre") return eleicao.startsWith("2006") ? { cor: "ps2", apoio: "Independente" } : { cor: "ps", apoio: "PS e BE" };
  if (nome === "Vitorino Silva") return { cor: "rir", apoio: eleicao.startsWith("2021") ? "RIR" : "Independente" };
  if (nome === "Cavaco Silva" && eleicao.startsWith("1996")) return { cor: "psd", apoio: "PSD" };
  const c = CANDIDATOS[nome];
  return c ? { cor: c[0], apoio: c[1] } : { cor: "ind6", apoio: "" };
}

/** As variáveis CSS das cores (--p-<id>), para o tema claro e o escuro. */
export function cssCores(): string {
  const todos: [string, string, string][] = [
    ...[...LISTA, GCE].map((p): [string, string, string] => [p.id, p.claro, p.escuro]),
    ...Object.entries(CORES_EXTRA).map(([k, [c, e]]): [string, string, string] => [k, c, e]),
    ["outros", "#8b949c", "#737e89"],
  ];
  const claro = todos.map(([k, c]) => `--p-${k}:${c}`).join(";");
  const escuro = todos.map(([k, , e]) => `--p-${k}:${e}`).join(";");
  return `:root{${claro}}@media (prefers-color-scheme: dark){:root:where(:not([data-theme="light"])){${escuro}}}:root[data-theme="dark"]{${escuro}}`;
}
