/**
 * Números e unidades em português de Portugal: vírgula decimal, espaço nos
 * milhares, espaço antes de %, sinal de menos verdadeiro. Corre no servidor e no browser.
 */
import type { TipoValor } from "./tipos";

const MENOS = "−";
const ESPACO = " ";

/** Casas decimais por omissão, quando o catálogo não as fixa. */
export function casasPadrao(unidade: string, tipo: TipoValor, casasCatalogo?: number | null): number {
  if (casasCatalogo !== undefined && casasCatalogo !== null) return casasCatalogo;
  if (unidade === "euros por m²") return 2;
  if (unidade === "euros por mês") return 2;
  if (unidade === "euros") return 0;
  if (unidade === "pessoas" || /^(casas|empresas|fogos|insolvências|nascimentos|óbitos)$/.test(unidade)) return 0;
  if (unidade.startsWith("milhões de pessoas")) return 2;
  if (unidade.startsWith("idosos")) return 1;
  if (tipo === "indice") return 1;
  return 1;
}

/**
 * O valor arredondado tal como aparece escrito. `toFixed` arredonda o número guardado em binário (0,2375 passa a 0,237), e a página
 * escreve 0,238: para ordenar, comparar ou dizer que dois valores são iguais, usa-se sempre esta função.
 */
export function arredondar(valor: number, casas = 0): number {
  const v = Number(`${Math.round(Number(`${Math.abs(valor)}e${casas}`))}e-${casas}`);
  return Number.isNaN(v) ? Number(valor.toFixed(casas)) : valor < 0 && v !== 0 ? -v : v;
}

export function numero(valor: number, casas = 1): string {
  const texto = new Intl.NumberFormat("pt-PT", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
    useGrouping: "always",
  })
    .format(Math.abs(valor))
    .replace(/ |\s/g, ESPACO);
  return (arredondar(valor, casas) < 0 ? MENOS : "") + texto;
}

/** Número com sinal explícito (+1,2 / −0,4), para variações. */
export function numeroComSinal(valor: number, casas = 1): string {
  const n = numero(valor, casas);
  return arredondar(valor, casas) > 0 ? `+${n}` : n;
}

interface Partes {
  numero: string;
  sufixo: string;
}

/**
 * Valor pronto a mostrar, em duas partes (número grande e unidade).
 * Escolhe a ordem de grandeza mais legível: 11 424 031 pessoas → "11,42 milhões".
 */
/**
 * O número e o sufixo de um valor. Com `referencia`, a escala (milhões, mil milhões) é a que serve a
 * esse outro valor: para dois números lado a lado ficarem na mesma escala.
 */
export function partesDoValor(valor: number, unidade: string, casas: number, referencia?: number): Partes {
  const u = unidade;
  const r = Math.abs(referencia ?? valor);
  if (u === "%") return { numero: numero(valor, casas), sufixo: "%" };
  if (u.startsWith("% ")) return { numero: numero(valor, casas), sufixo: u };
  if (u === "euros") {
    // Valores muito grandes (nos indicadores do INE em euros): em milhões ou mil milhões, para se lerem
    if (r >= 1e9) return { numero: numero(valor / 1e9, 2), sufixo: "mil milhões de €" };
    if (r >= 1e7) return { numero: numero(valor / 1e6, 1), sufixo: "milhões de €" };
    return { numero: numero(valor, casas), sufixo: "€" };
  }
  if (u === "euros por mês") return { numero: numero(valor, Number.isInteger(valor) ? 0 : casas), sufixo: "€ por mês" };
  if (u === "euros por m²") return { numero: numero(valor, casas), sufixo: "€/m²" };
  if (u.startsWith("euros por ")) return { numero: numero(valor, casas), sufixo: `€ por ${u.slice(10)}` };
  if (u === "milhões de euros") {
    if (r >= 1000) return { numero: numero(valor / 1000, 2), sufixo: "mil milhões de €" };
    return { numero: numero(valor, casas), sufixo: "milhões de €" };
  }
  if (u === "mil milhões de euros") return { numero: numero(valor, casas), sufixo: "mil milhões de €" };
  if (u === "milhões de pessoas") return { numero: numero(valor, casas), sufixo: "milhões de pessoas" };
  if (u.startsWith("milhões de ")) return { numero: numero(valor, casas), sufixo: u };
  if (u === "pessoas" || u === "nascimentos" || u === "óbitos") {
    if (r >= 1_000_000) return { numero: numero(valor / 1_000_000, 2), sufixo: `milhões de ${u}` };
    return { numero: numero(valor, Number.isInteger(valor) ? 0 : casas), sufixo: u };
  }
  // Índices: a base ao lado do número ("182,0 (2015 = 100)"), para se saber a que se compara
  if (u.startsWith("índice")) {
    const base = /\((.+)\)/.exec(u)?.[1];
    return { numero: numero(valor, casas), sufixo: base ? `(${base.replace(/ = /g, "\u00a0=\u00a0")})` : "" };
  }
  if (u.startsWith("saldo")) return { numero: numero(valor, casas), sufixo: "pontos" };
  // «30,655 milhares de euros» lê-se «30 655 €»; «1 697 319,6 milhares de euros», «1,70 mil milhões de €»
  if (u === "milhares de euros") {
    if (r >= 1e6) return { numero: numero(valor / 1e6, 2), sufixo: "mil milhões de €" };
    if (r >= 1e4) return { numero: numero(valor / 1e3, 1), sufixo: "milhões de €" };
    return { numero: numero(valor * 1000, Math.max(0, casas - 3)), sufixo: "€" };
  }
  // «13,1 milhares» lê-se «13,1 mil»; «5 431 milhares», «5,43 milhões»
  if (u === "milhares" || u.startsWith("milhares de ")) {
    const de = u.slice(12);
    if (r >= 1e6) return { numero: numero(valor / 1e6, 2), sufixo: de ? `mil milhões de ${de}` : "mil milhões" };
    if (r >= 1e3) return { numero: numero(valor / 1e3, 2), sufixo: de ? `milhões de ${de}` : "milhões" };
    return { numero: numero(valor, casas), sufixo: de ? `mil ${de}` : "mil" };
  }
  // Contagens e quantidades muito grandes (kWh, m³, toneladas, número): em milhões ou mil milhões
  if (!/^(milhares|milhões|mil milhões)\b/.test(u) && !u.includes("%") && !u.includes("‰")) {
    if (r >= 1e9) return { numero: numero(valor / 1e9, 2), sufixo: u ? `mil milhões de ${u}` : "mil milhões" };
    if (r >= 1e7) return { numero: numero(valor / 1e6, 1), sufixo: u ? `milhões de ${u}` : "milhões" };
  }
  // O INE escreve «Ano» e «Dia» no singular
  return { numero: numero(valor, casas), sufixo: u === "Ano" || u === "Anos" ? "anos" : u === "Dia" ? "dias" : u };
}

export function valorComUnidade(valor: number, unidade: string, casas: number): string {
  // No texto corrido, os índices ficam só com o número e as escalas de pontos só com "pontos"
  // (a base e a escala estão ditas na explicação; evita "(32,4 pontos (0 a 100))").
  if (unidade.startsWith("índice")) return numero(valor, casas);
  if (unidade.startsWith("pontos (")) return `${numero(valor, casas)} pontos`;
  const p = partesDoValor(valor, unidade, casas);
  if (!p.sufixo) return p.numero;
  if (p.sufixo === "%") return `${p.numero}${ESPACO}%`;
  return `${p.numero} ${p.sufixo}`;
}

/** Rótulo curto para o eixo vertical (sem unidades longas). */
export function rotuloEixo(valor: number, unidade: string, passo: number): string {
  const casas = passo >= 1 || passo === 0 ? 0 : passo >= 0.1 ? 1 : 2;
  const absMax = Math.abs(valor);
  // Decide pela escala do eixo (o passo), e não valor a valor, para não misturar "−5000" com "−10 mil".
  const emMilhares = absMax >= 10_000 || passo >= 1000;
  if (valor === 0 && passo >= 1000) return "0";
  if ((unidade === "pessoas" || unidade === "nascimentos" || unidade === "óbitos") && emMilhares) {
    return `${numero(valor / 1000, passo / 1000 >= 1 ? 0 : 1)} mil`;
  }
  if (unidade === "milhões de euros" && emMilhares) return `${numero(valor / 1000, passo / 1000 >= 1 ? 0 : 1)} mM€`;
  // Milhares na fonte: o eixo na mesma escala do valor em destaque («5,0 mM€», «67 M€», «28 000 €», «4 580 mil»)
  if (unidade === "milhares de euros") {
    if (passo >= 1e5) return `${numero(valor / 1e6, passo >= 1e6 ? 0 : passo % 1e5 ? 2 : 1)} mM€`;
    if (absMax >= 1e4 || passo >= 1000) return `${numero(valor / 1e3, passo >= 1e3 ? 0 : 1)} M€`;
    return `${numero(valor * 1000, 0)} €`;
  }
  if (unidade === "milhares" || unidade.startsWith("milhares de ")) {
    if (valor === 0) return "0";
    return passo >= 1e5 ? `${numero(valor / 1e6, passo >= 1e6 ? 0 : passo % 1e5 ? 2 : 1)} mil M` : `${numero(valor, casas)} mil`;
  }
  const n = numero(valor, casas);
  if (unidade === "%" || unidade.startsWith("% ")) return `${n}${ESPACO}%`;
  // Unidade monetária no eixo, como no "%": "35 000 € PPC", "1 000 €".
  if (unidade.startsWith("€ PPC")) return `${n} € PPC`;
  if (unidade === "euros" || unidade.startsWith("euros por ") || unidade.startsWith("€ por ")) return `${n} €`;
  return n;
}

/**
 * A unidade por extenso, como título do eixo dos valores (imagens partilhadas e gráficos):
 * "Percentagem da população com 16 ou mais anos", "Milhares de pessoas", "Euros por mês".
 */
export function unidadeExtensa(unidade: string): string {
  const u = unidade.trim();
  const especiais: Record<string, string> = {
    "%": "Percentagem", "°C": "Graus Celsius", mm: "Milímetros", km: "Quilómetros", "µg/m³": "Microgramas por metro cúbico",
    "t CO₂ eq. por habitante": "Toneladas de CO₂ equivalente por habitante", "saldo (pontos)": "Saldo, em pontos",
    "habitantes por km²": "Habitantes por quilómetro quadrado", "euros por m²": "Euros por metro quadrado", GWh: "Gigawatts-hora",
    "mil tep": "Milhares de toneladas equivalentes de petróleo", "milhões de m³": "Milhões de metros cúbicos",
  };
  if (especiais[u]) return especiais[u];
  if (u.startsWith("% ")) return `Percentagem ${u.slice(2)}`;
  if (u.startsWith("pontos (")) return u.replace(/^pontos \((.+)\)$/, "Pontos, de $1");
  if (u.startsWith("mil ") && !u.startsWith("mil milhões")) return `Milhares de ${u.slice(4)}`;
  return u.charAt(0).toUpperCase() + u.slice(1);
}

/** Unidade curta para tabelas e legendas. */
export function unidadeCurta(unidade: string): string {
  if (unidade === "milhões de euros") return "milhões de €";
  if (unidade === "mil milhões de euros") return "mil milhões de €";
  if (unidade === "euros por m²") return "€/m²";
  if (unidade === "euros") return "€";
  if (unidade.startsWith("euros por ")) return `€ por ${unidade.slice(10)}`;
  if (unidade.startsWith("pontos (")) return "pontos";
  // Sem parênteses dentro de parênteses ("Tabela de valores (índice, 2015 = 100)")
  if (unidade.startsWith("saldo (")) return "saldo, em pontos";
  if (unidade.startsWith("índice (")) return unidade.replace(/^índice \((.+)\)$/, "índice, $1");
  return unidade;
}

/**
 * Como se diz a diferença entre dois valores de uma taxa: "p.p." (pontos percentuais) nas
 * percentagens, "pontos" nos saldos e nas escalas de pontos (confiança, 0 a 10).
 */
export function palavraPontos(unidade: string | undefined): string {
  return unidade && (unidade.startsWith("saldo") || unidade.startsWith("pontos") || unidade.includes("‰")) ? "pontos" : "p.p.";
}

/** Para fluxos (somas), acrescenta o período: "81,1 mil milhões de €" → "… no trimestre". */
export function sufixoFluxo(sufixo: string, agregacao: string | null | undefined, freq: string): string {
  if (agregacao !== "soma") return sufixo;
  const quando = freq === "mensal" ? "no mês" : freq === "trimestral" ? "no trimestre" : freq === "semestral" ? "no semestre"
    : freq === "semanal" ? "na semana" : freq === "diaria" ? "no dia" : "no ano";
  // Unidades que já dizem o período ("carros no mês"): não se repete
  if (sufixo.endsWith(` ${quando}`) || /\b(no|na) (mês|trimestre|semestre|ano|semana|dia)$/.test(sufixo)) return sufixo;
  return `${sufixo} ${quando}`.trim();
}

/**
 * O nome já diz a unidade? ("Nascimentos por mil habitantes" com a unidade "por mil
 * habitantes", "Casas licenciadas por mil habitantes" com "fogos por mil habitantes").
 * Nesse caso, junto ao número basta o número.
 */
export function nomeIncluiUnidade(nome: string, unidade: string): boolean {
  const n = nome.toLowerCase();
  const u = unidade.toLowerCase();
  if (n.includes(u)) return true;
  const palavras = u.split(" ");
  return palavras.length > 2 && n.includes(palavras.slice(1).join(" "));
}

/**
 * Texto corrido com números ("232 000 €", "3 %"): espaços inquebráveis dentro dos números e
 * antes de "€" e "%", para que uma linha nunca acabe a meio de um valor.
 */
export function textoComNumeros(t: string): string {
  return t.replace(/(\d) (?=\d{3}(?!\d))/g, "$1 ").replace(/(\d) (€|%)/g, "$1 $2");
}
