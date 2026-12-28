/**
 * No telemóvel, as secções estão arrumadas umas por baixo das outras e a imagem de partilha ficava uma tira alta e
 * estreita. Para a imagem sair como no computador, a mesma página abre-se num iframe escondido com 1280 píxeis de
 * largura (a arrumação de computador), com as mesmas escolhas da secção (os botões, as listas e as caixas que a
 * pessoa mudou), e a fotografia tira-se lá (lib/capturaDom.ts aceita elementos de outro documento).
 *
 * Se alguma coisa falhar ou demorar, a imagem tira-se da página à vista, como antes.
 */

import { EVENTO_ESCOLHER } from "./escolhaCopiada";
import { assentar } from "./revelar";

/** O nome do iframe: a página aberta lá dentro não conta visitas nem se recarrega (Estatisticas, AtualizarVersao). */
export const NOME_VISTA_LARGA = "lusometro-partilha";
export const LARGURA_VISTA_LARGA = 1280;
/** Abaixo desta largura de ecrã, a imagem tira-se da página aberta à largura de computador. */
export const ECRA_ESTREITO = 1000;

export const naVistaLarga = () => typeof window !== "undefined" && window.name === NOME_VISTA_LARGA;

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));
const quadros = (w: Window, n = 2) => new Promise<void>((ok) => {
  const um = (k: number) => (k ? w.requestAnimationFrame(() => um(k - 1)) : ok());
  um(n);
});

async function ate<T>(fn: () => T | null | undefined, limite: number, passo = 100): Promise<T> {
  const fim = Date.now() + limite;
  for (;;) {
    const v = fn();
    if (v) return v;
    if (Date.now() > fim) throw new Error("A vista ampliada não ficou disponível a tempo.");
    await esperar(passo);
  }
}

const CONTROLOS = "button, [role=radio], [role=tab], [role=switch], input, select, details";

const ligado = (e: Element) => e.getAttribute("aria-checked") === "true" || e.getAttribute("aria-pressed") === "true" || e.getAttribute("aria-selected") === "true";

/**
 * A identidade de um controlo, igual na página à vista e na larga mesmo que a arrumação mude (há secções com mais
 * ou menos botões consoante a largura): o grupo a que pertence (o rótulo do grupo de botões), o texto ou o rótulo
 * do próprio controlo e, entre os iguais, a ordem.
 */
function chaves(raiz: Element): Map<string, Element> {
  const m = new Map<string, Element>();
  const vistos = new Map<string, number>();
  for (const e of Array.from(raiz.querySelectorAll(CONTROLOS))) {
    const grupo = e.closest("[role=radiogroup], [role=tablist], [role=group], fieldset")?.getAttribute("aria-label") ?? "";
    const nome = (e.getAttribute("aria-label") ?? e.getAttribute("name") ?? e.textContent ?? "").replace(/\s+/g, " ").trim();
    const base = `${e.localName}|${e.getAttribute("role") ?? ""}|${grupo}|${nome}`;
    const n = vistos.get(base) ?? 0;
    vistos.set(base, n + 1);
    m.set(`${base}|${n}`, e);
  }
  return m;
}

/** Passa as escolhas da secção à vista (botões carregados, listas, caixas) para a mesma secção da página larga. */
async function copiarEscolhas(de: Element, para: Element, w: Window): Promise<void> {
  const W = w as unknown as typeof window;
  for (const [chave, a] of chaves(de)) {
    // A página larga muda a cada escolha: procura-se de novo
    const b = chaves(para).get(chave);
    if (!b) continue;
    let mudou = false;
    if (a.localName === "input") {
      const ia = a as HTMLInputElement, ib = b as HTMLInputElement;
      if (ia.type === "checkbox" || ia.type === "radio") {
        if (ia.checked !== ib.checked) { ib.click(); mudou = true; }
      } else if (ia.dataset.valor !== undefined) {
        // Caixas onde se escreve para escolher: passa-se a escolha, não o texto
        if (ia.dataset.valor !== ib.dataset.valor) { ib.dispatchEvent(new W.CustomEvent(EVENTO_ESCOLHER, { detail: ia.dataset.valor })); mudou = true; }
      } else if (ia.value !== ib.value && ia.type !== "file" && ia.type !== "password") {
        Object.getOwnPropertyDescriptor(W.HTMLInputElement.prototype, "value")?.set?.call(ib, ia.value);
        ib.dispatchEvent(new W.Event("input", { bubbles: true }));
        ib.dispatchEvent(new W.Event("change", { bubbles: true }));
        mudou = true;
      }
    } else if (a.localName === "select") {
      const sa = a as HTMLSelectElement, sb = b as HTMLSelectElement;
      if (sa.value !== sb.value) {
        Object.getOwnPropertyDescriptor(W.HTMLSelectElement.prototype, "value")?.set?.call(sb, sa.value);
        sb.dispatchEvent(new W.Event("change", { bubbles: true }));
        mudou = true;
      }
    } else if (a.localName === "details") {
      (b as HTMLDetailsElement).open = (a as HTMLDetailsElement).open;
    } else if (ligado(a) && !ligado(b)) {
      (b as HTMLElement).click();
      mudou = true;
    }
    if (mudou) { await quadros(w); await esperar(80); }
  }
}

export interface VistaLarga {
  /** O título correspondente na página larga. */
  titulo: HTMLHeadingElement;
  fechar: () => void;
}

/**
 * Abre a página à largura de computador e devolve o título da mesma secção, já com as escolhas copiadas e com
 * tudo desenhado. `titulo`: o título (h2) da secção na página à vista.
 */
export async function abrirVistaLarga(titulo: HTMLHeadingElement, contentor: (h: HTMLHeadingElement) => Element): Promise<VistaLarga> {
  const todos = Array.from(document.querySelectorAll<HTMLHeadingElement>(".titulo-partilhavel"));
  const indice = todos.indexOf(titulo);
  const quadro = document.createElement("iframe");
  quadro.name = NOME_VISTA_LARGA;
  quadro.setAttribute("aria-hidden", "true");
  quadro.tabIndex = -1;
  // À frente da página (para os desenhos que só se carregam à vista se carregarem), mas invisível e sem toques
  quadro.style.cssText = `position:fixed;left:0;top:0;width:${LARGURA_VISTA_LARGA}px;height:${Math.max(600, window.innerHeight)}px;border:0;opacity:0;pointer-events:none;z-index:2147483646`;
  const fechar = () => quadro.remove();
  try {
    const carregou = new Promise<void>((ok) => quadro.addEventListener("load", () => ok(), { once: true }));
    quadro.src = `${location.pathname}${location.search}`;
    document.body.appendChild(quadro);
    await Promise.race([carregou, esperar(15000).then(() => { throw new Error("Não foi possível abrir a vista ampliada."); })]);
    const w = quadro.contentWindow!;
    const doc = quadro.contentDocument!;
    // A página arrancou quando o título tem a marca «data-partilha» (posta por components/TituloSeccao.tsx depois
    // de a página carregar no navegador; o botão já vem no HTML, antes disso)
    const h = await ate(() => {
      const lista = Array.from(doc.querySelectorAll<HTMLHeadingElement>(".titulo-partilhavel"));
      const pelo = titulo.id ? doc.getElementById(titulo.id) as HTMLHeadingElement | null : null;
      const c = pelo ?? lista[indice];
      return c && c.hasAttribute("data-partilha") ? c : null;
    }, 10000);
    const secLarga = contentor(h);
    const secEcra = contentor(titulo);
    // À vista dentro do iframe, para o que só se desenha à vista se desenhar; as imagens, já
    w.scrollTo(0, Math.max(0, secLarga.getBoundingClientRect().top + w.scrollY - 40));
    for (const img of Array.from(secLarga.querySelectorAll("img"))) img.loading = "eager";
    await copiarEscolhas(secEcra, secLarga, w);
    // O que só se desenha (ou só anima até ao fim) ao entrar no ecrã, já desenhado (lib/revelar.ts, da página do iframe)
    const revelar = (w as unknown as { lusometroRevelar?: (raiz: Element) => Promise<() => void> }).lusometroRevelar;
    if (revelar) await revelar(secLarga).catch(() => null);
    await doc.fonts?.ready;
    await quadros(w, 3);
    await esperar(700);
    await Promise.race([
      Promise.all(Array.from(secLarga.querySelectorAll("img")).map((img) => (img.complete ? null : new Promise((ok) => { img.addEventListener("load", ok, { once: true }); img.addEventListener("error", ok, { once: true }); })))),
      esperar(4000),
    ]);
    assentar(secLarga);
    await quadros(w, 2);
    return { titulo: h, fechar };
  } catch (e) {
    fechar();
    throw e;
  }
}
