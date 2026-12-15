/**
 * A imagem de um simulador: lê, no momento em que se pede, o que está escrito no formulário e o
 * resultado que o simulador mostra (a mesma marcação em todos: .sim-campos, .sim-resultado), para a
 * imagem dizer exatamente o que a pessoa está a ver. Só corre no navegador.
 */
import type { CartaoPartilha, Visual } from "./cartaoPartilha";

export interface DadosSimulador {
  /** O título da imagem (o nome do simulador). */
  titulo: string;
  /** "lusometro.pt/simuladores/irs" */
  endereco: string;
  ficheiro: string;
}

/**
 * O desenho próprio de um simulador: cada simulador regista, com useImagemSimulador
 * (components/simuladores/PartilharResultado.tsx), uma função que faz o desenho do resultado com os
 * números que tem à mão (o calendário dos dias para o Estado, a barra do salário, o hemiciclo...).
 * Sem ela, a imagem faz-se com o texto do resultado. Os dados escolhidos vêm sempre do formulário.
 */
export interface ImagemSimulador {
  visual: Visual;
  /** A frase a negro por baixo do subtítulo (por omissão, nenhuma: o desenho já diz o resultado). */
  destaque?: string | null;
  /** Sem a lista dos dados escolhidos (quando o desenho já os mostra, como os gastos do cabaz). */
  semDados?: boolean;
}
let proprio: (() => ImagemSimulador | null) | null = null;
export function registarImagemSimulador(f: (() => ImagemSimulador | null) | null) {
  proprio = f;
}

const txt = (e: Element | null | undefined) => (e?.textContent ?? "").replace(/\s+/g, " ").trim();

/**
 * O texto de um nome ou de um valor com as partes separadas: num nome, um elemento com classe
 * (um detalhe, uma categoria) entra depois de uma vírgula; num valor, depois de um espaço.
 */
function textoDe(e: Element | null | undefined, tipo: "nome" | "valor"): string {
  if (!e) return "";
  let out = "";
  for (const n of e.childNodes) {
    if (n.nodeType === Node.TEXT_NODE) { out += n.textContent ?? ""; continue; }
    if (!(n instanceof Element)) continue;
    const t = txt(n);
    if (!t) continue;
    const parte = n.classList.length > 0 && !n.classList.contains("numero") && !n.classList.contains("unidade");
    if (tipo === "valor") out += ` ${t}`;
    else out += parte && out.trim() ? `, ${t}` : t;
  }
  return out.replace(/\s+/g, " ").replace(/\s+([,.;:)])/g, "$1").replace(/\(\s+/g, "(").trim();
}

/** Uma nota curta: as frases inteiras que cabem em cerca de 200 carateres. */
function notaCurta(t: string): string {
  if (t.length <= 200) return t;
  const frases = t.split(/(?<=[.!?])\s+/);
  let res = "";
  for (const f of frases) { if ((res + " " + f).trim().length > 200) break; res = (res + " " + f).trim(); }
  return res;
}
const visivel = (e: Element) => (e as HTMLElement).offsetParent !== null;

/** Os campos do formulário, pela ordem da página: [nome, valor escolhido]. */
function campos(raiz: ParentNode): { rotulo: string; valor: string }[] {
  const res: { rotulo: string; valor: string }[] = [];
  const caixas = [...raiz.querySelectorAll(".sim-campos")].filter((c) => !c.closest(".sim-resultado"));
  for (const caixa of caixas) {
    for (const e of caixa.querySelectorAll(".segmentado[role=radiogroup], .sim-campo")) {
      if (!visivel(e)) continue;
      if (e.classList.contains("sim-campo") && e.querySelector(".segmentado")) continue;
      if (e.classList.contains("segmentado")) {
        const rotulo = e.getAttribute("aria-label") || txt(e.querySelector(".segmentado-legenda"));
        const valor = txt(e.querySelector("[role=radio][aria-checked=true]"));
        if (rotulo && valor) res.push({ rotulo, valor });
        continue;
      }
      const rotulo = txt(e.querySelector(".sim-rotulo, label, legend"));
      let valor = "";
      const lista = e.querySelector(".lista-botao-valor");
      const entrada = e.querySelector<HTMLInputElement>("input[type=text], input[type=number], input:not([type])");
      const caixaSim = e.querySelector<HTMLInputElement>("input[type=checkbox]");
      const escolha = e.querySelector<HTMLSelectElement>("select");
      if (lista) valor = txt(lista);
      else if (entrada) valor = entrada.value.trim() ? `${entrada.value.trim()}${txt(e.querySelector(".sim-valor-unidade")) ? ` ${txt(e.querySelector(".sim-valor-unidade"))}` : ""}` : "";
      else if (escolha) valor = escolha.selectedOptions[0]?.textContent?.trim() ?? "";
      else if (caixaSim) valor = caixaSim.checked ? "Sim" : "Não";
      if (rotulo && valor) res.push({ rotulo, valor });
    }
  }
  return res;
}

/** As linhas do resultado: as contas (.sim-conta-linha) ou, sem elas, a primeira tabela ou lista de definições. */
function linhasDoResultado(res: Element): { rotulo: string; valor: string }[] {
  const contas = [...res.querySelectorAll(".sim-conta-linha")].filter(visivel);
  if (contas.length) {
    return contas.map((l) => {
      const filhos = [...l.children];
      return { rotulo: textoDe(filhos[0], "nome"), valor: textoDe(filhos.at(-1), "valor") };
    }).filter((l) => l.rotulo && l.valor && l.rotulo !== l.valor);
  }
  const tabela = res.querySelector("table");
  if (tabela) {
    const cabecas = [...tabela.querySelectorAll("thead th")].map(txt);
    const linhas: { rotulo: string; valor: string }[] = [];
    for (const tr of tabela.querySelectorAll("tbody tr")) {
      const tds = [...tr.querySelectorAll("td")];
      const th = tr.querySelector("th");
      if (!th || !tds.length) continue;
      const valores = tds.map((td, i) => ({ v: txt(td), h: cabecas[i + 1] ?? "" })).filter((x) => x.v);
      if (!valores.length) continue;
      const valor = valores.length === 1 ? valores[0].v : valores.map((x) => (x.h ? `${x.h} ${x.v}` : x.v)).join("; ");
      linhas.push({ rotulo: textoDe(th, "nome") || txt(th), valor });
    }
    return linhas;
  }
  return [...res.querySelectorAll("dl > div")].map((d) => ({ rotulo: txt(d.querySelector("dt")), valor: txt(d.querySelector("dd")) })).filter((l) => l.rotulo && l.valor);
}

/** Separa "1 166,83 €" em número e unidade. */
function partir(texto: string): { valor: string; sufixo?: string } {
  const m = /^([−+-]?[\d\s  .,]*\d)\s*(.*)$/.exec(texto);
  return m ? { valor: m[1].trim(), sufixo: m[2].trim() || undefined } : { valor: texto };
}

export function cartaoDoSimulador(d: DadosSimulador): CartaoPartilha {
  const raiz = document.querySelector("main") ?? document.body;
  const res = raiz.querySelector(".sim-resultado");
  let destaque: { rotulo: string; valor: string; sufixo?: string } | undefined;
  let nota = "";
  let linhas: { rotulo: string; valor: string }[] = [];
  if (res) {
    const grande = res.querySelector(".sim-grande, .dia-data");
    const frase = textoDe(res.querySelector(".sim-frase, .sim-rotulo"), "nome");
    const liquido = res.querySelector(".sim-liquido");
    if (grande && visivel(grande)) {
      const numero = txt(grande.querySelector(".numero"));
      destaque = numero
        ? { rotulo: frase || "Resultado", valor: numero, sufixo: txt(grande.querySelector(".unidade")) || undefined }
        : { rotulo: frase || "Resultado", ...partir(txt(grande)) };
      nota = txt(res.querySelector(".sim-grande-nota")) || txt(res.querySelector(".sim-resumo"));
    } else if (liquido) {
      const primeiro = liquido.querySelector("dl > div");
      destaque = { rotulo: `${txt(liquido.querySelector(".sim-liquido-titulo"))}, ${txt(primeiro?.querySelector("dt")).toLowerCase()}`, ...partir(txt(primeiro?.querySelector("dd"))) };
      nota = txt(liquido.querySelector(".sim-liquido-nota"));
    } else {
      // Sem um número principal (ex.: o método de Hondt): a frase que resume o resultado
      nota = txt([...res.querySelectorAll(".sim-frase, .hd-maioria, p")].find((e) => !e.closest(".partilhar")));
    }
    linhas = linhasDoResultado(res).slice(0, 12);
    // Sem nada para mostrar (o formulário ainda por preencher): a frase que o simulador mostra
    if (!destaque && !linhas.length) nota = txt(res.querySelector(".sim-frase")) || nota;
  }
  const dados = campos(raiz).slice(0, 14);
  const fonte = txt(raiz.querySelector(".sim-fonte"));
  const meu = proprio?.() ?? null;
  const partes: Visual[] = meu ? [meu.visual] : [{ tipo: "resultado", destaque, linhas }];
  if (dados.length && !meu?.semDados) partes.push({ tipo: "etiquetas", titulo: "Com estes dados", itens: dados });
  return {
    titulo: d.titulo,
    subtitulo: "O resultado do simulador do Lusómetro com os dados escolhidos, que ficam por baixo.",
    destaque: meu ? (meu.destaque ?? null) : nota ? notaCurta(nota.charAt(0).toUpperCase() + nota.slice(1)) : null,
    fonte: fonte ? (/^Fontes?\b/.test(fonte) ? fonte : `Fonte: ${fonte}`) : "Cálculo do simulador do Lusómetro com os dados escolhidos",
    endereco: d.endereco,
    ficheiro: d.ficheiro,
    visual: { tipo: "compor", partes },
  };
}
