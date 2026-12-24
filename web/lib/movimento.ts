/**
 * O movimento dos gráficos, para o site todo e num só sítio.
 *
 * - Entrada: quando um gráfico chega ao ecrã, desenha-se: as linhas traçam-se, as barras crescem da base, os pontos e os quadrados
 *   aparecem pela ordem da esquerda para a direita (o sentido em que se lê). Acontece uma vez, em menos de 1,4 segundos.
 * - Listas: quando um filtro ou a ordem mudam, cada linha desliza do lugar antigo para o novo, em vez de saltar.
 * - Mudanças de valor (outro ano, outro concelho): são transições em app/movimento.css.
 *
 * Quem pediu menos movimento no aparelho não vê nada disto. Sem JavaScript, ou se isto falhar, os gráficos estão lá desde o início:
 * só se escondem marcas que ainda não apareceram no ecrã. Um elemento com `data-sem-movimento` fica de fora, e as marcas que já têm
 * animação própria também.
 */
import { instalarRevelar } from "./revelar";
import { naVistaLarga } from "./vistaLarga";

const SAIDA = "cubic-bezier(0.16, 1, 0.3, 1)";
const MOLA = "cubic-bezier(0.34, 1.4, 0.5, 1)";
/** Quanto tempo passa entre a primeira e a última marca de um gráfico (ms). */
const ESPALHAR = 620;
/** Acima disto, o gráfico entra inteiro, com uma varredura, em vez de marca a marca. Num ecrã pequeno (e num telemóvel, com menos
 *  força para tantas marcas ao mesmo tempo) o limite é mais baixo. */
const estreito = () => window.innerWidth < 760;
const denso = () => (estreito() ? 90 : 300);
/** Numa lista comprida, só as primeiras marcas se movem: as outras ainda não se veem. */
const maximoHtml = () => (estreito() ? 48 : 140);
const GRAFICO = "svg, canvas";
const FORA = "header, nav, footer, dialog, button svg, a.partilhar, .icone, .partilhar, .info, .sparkline, .segmentado, fieldset, [data-sem-movimento], [data-rolar], [data-pronto]";
const MARCAS = "rect, circle, ellipse, path, polyline, polygon, line, image, use";

type Efeito = { el: Element; quadros: Keyframe[]; duracao: number; atraso: number; curva: string };
const preparados = new WeakMap<Element, Animation[]>();
const vistos = new WeakSet<Element>();
/** Os que têm as marcas escondidas, à espera de chegar ao ecrã. */
const aEspera = new Set<Element>();

const visivel = (r: DOMRect) => r.width > 0.5 || r.height > 0.5;

/** O que faz cada marca de um gráfico em SVG. */
function efeitosSvg(svg: SVGSVGElement): Efeito[] {
  const caixa = svg.getBoundingClientRect();
  if (caixa.width < 90 || caixa.height < 40) return [];
  const todas = Array.from(svg.querySelectorAll(MARCAS)).filter((e) => !e.closest("defs, clipPath, mask, pattern, symbol, marker, [data-sem-movimento]"));
  if (!todas.length) return [];
  if (todas.length > denso()) return [varrer(svg)];
  const m = todas.flatMap((el) => {
    const r = el.getBoundingClientRect();
    if (!visivel(r)) return [];
    const s = getComputedStyle(el);
    if (s.animationName !== "none" || Number(s.opacity) < 0.05 || s.visibility === "hidden") return [];
    const cheio = s.fill !== "none" && s.fill !== "transparent" && !/, 0\)$/.test(s.fill) && Number(s.fillOpacity) > 0.02;
    const traco = s.stroke !== "none" && Number(s.strokeOpacity) > 0.02 && parseFloat(s.strokeWidth) > 0;
    if (!cheio && !traco && el.localName !== "image" && el.localName !== "use") return [];
    return [{ el: el as SVGGraphicsElement, r, s, cheio, traco, tipo: el.localName, livre: s.transform === "none" && !el.hasAttribute("transform") }];
  });
  if (!m.length) return [];
  const rects = m.filter((x) => x.tipo === "rect" && x.cheio);
  // Barras: várias com a mesma base (de pé) ou com o mesmo início (deitadas), e tamanhos diferentes
  const comum = (f: (r: DOMRect) => number) => { const c = new Map<number, number>(); for (const x of rects) { const k = Math.round(f(x.r)); c.set(k, (c.get(k) ?? 0) + 1); } return Math.max(0, ...c.values()); };
  const difere = (f: (r: DOMRect) => number) => new Set(rects.map((x) => Math.round(f(x.r)))).size > Math.min(3, rects.length / 2);
  const dePe = rects.length >= 3 && comum((r) => r.bottom) >= rects.length * 0.6 && difere((r) => r.height);
  const deitadas = !dePe && rects.length >= 3 && comum((r) => r.left) >= rects.length * 0.6 && difere((r) => r.width);
  const lugar = (r: DOMRect) => Math.max(0, Math.min(1, (r.left + r.width / 2 - caixa.left) / caixa.width));
  const lugarY = (r: DOMRect) => Math.max(0, Math.min(1, (r.top + r.height / 2 - caixa.top) / caixa.height));
  const espalhar = Math.min(ESPALHAR, m.length * 26);
  const mapa = m.filter((x) => x.tipo === "path" && x.cheio).length > 14;
  return m.flatMap(({ el, r, s, cheio, traco, tipo, livre }): Efeito[] => {
    const px = lugar(r);
    if (tipo === "line") return [{ el, quadros: [{ opacity: 0 }, {}], duracao: 420, atraso: px * 200, curva: "ease-out" }];
    if (!cheio && traco && (tipo === "path" || tipo === "polyline")) {
      if (s.strokeDasharray !== "none") return [{ el, quadros: [{ opacity: 0 }, {}], duracao: 600, atraso: 420, curva: "ease-out" }];
      let l = 0;
      try { l = (el as unknown as SVGGeometryElement).getTotalLength(); } catch { return []; }
      if (s.vectorEffect === "non-scaling-stroke") l *= Math.abs(el.getScreenCTM()?.a ?? 1);
      if (l < 24) return [];
      return [{ el, quadros: [{ strokeDasharray: `${l + 1} ${l + 1}`, strokeDashoffset: l + 1 }, { strokeDasharray: `${l + 1} ${l + 1}`, strokeDashoffset: 0 }], duracao: r.width > caixa.width * 0.4 ? 1150 : 700, atraso: m.length > 12 ? px * 200 : 0, curva: "cubic-bezier(0.45, 0, 0.15, 1)" }];
    }
    if (tipo === "rect" && dePe && livre) return [{ el, quadros: [{ scale: "1 0", transformBox: "fill-box", transformOrigin: "50% 100%" }, { scale: "1 1", transformBox: "fill-box", transformOrigin: "50% 100%" }], duracao: 620, atraso: px * espalhar, curva: SAIDA }];
    if (tipo === "rect" && deitadas && livre) return [{ el, quadros: [{ scale: "0 1", transformBox: "fill-box", transformOrigin: "0% 50%" }, { scale: "1 1", transformBox: "fill-box", transformOrigin: "0% 50%" }], duracao: 700, atraso: lugarY(r) * espalhar, curva: SAIDA }];
    // Uma área larga abre-se da esquerda para a direita, com a linha
    if ((tipo === "path" || tipo === "polygon") && !mapa && r.width > caixa.width * 0.45) return [{ el, quadros: [{ clipPath: "inset(-4% 104% -4% -4%)" }, { clipPath: "inset(-4% -4% -4% -4%)" }], duracao: 1150, atraso: 0, curva: "cubic-bezier(0.45, 0, 0.15, 1)" }];
    if (livre && tipo !== "path" && tipo !== "polygon" && r.width < caixa.width * 0.4) return [{ el, quadros: [{ opacity: 0, scale: "0.2", transformBox: "fill-box", transformOrigin: "50% 50%" }, { scale: "1", transformBox: "fill-box", transformOrigin: "50% 50%" }], duracao: 460, atraso: px * espalhar, curva: MOLA }];
    return [{ el, quadros: [{ opacity: 0 }, {}], duracao: 420, atraso: (mapa ? lugarY(r) : px) * espalhar, curva: "ease-out" }];
  });
}

/** Um gráfico inteiro, da esquerda para a direita. Com uma máscara e não com um recorte: o navegador dá um elemento todo recortado como
 *  fora do ecrã, e ele nunca chegaria a aparecer. */
const varrer = (el: Element): Efeito => {
  const mascara = { maskImage: "linear-gradient(90deg, #000 46%, transparent 54%)", maskSize: "240% 100%", maskRepeat: "no-repeat" };
  return { el, quadros: [{ ...mascara, maskPosition: "100% 0" }, { ...mascara, maskPosition: "0% 0" }], duracao: 1100, atraso: 0, curva: "cubic-bezier(0.45, 0, 0.15, 1)" };
};

/** As marcas feitas em HTML: barras com largura ou altura em percentagem, círculos e bandeiras numa posição. */
const MARCAS_HTML = "[style]:empty, [style*='left'] > img, [style*='left'] > svg, [style*='%']:not(:empty), [style*='flex-grow']:not(:empty), td > button, td > span, td[class], td[style]";
function efeitosHtml(grupo: Element, marcas: HTMLElement[]): Efeito[] {
  const caixa = grupo.getBoundingClientRect();
  const m = marcas.slice(0, maximoHtml()).flatMap((el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || (r.width < 13 && r.height < 13 && !el.style.left)) return [];
    const s = getComputedStyle(el);
    if (s.animationName !== "none" || Number(s.opacity) < 0.05) return [];
    const img = el.localName === "img" || el.localName === "svg";
    // Com texto dentro, só contam os blocos de cor (um mapa de árvore, as partes de uma barra, as casas de um quadro)
    const cheia = !img && el.childNodes.length > 0;
    if (cheia && (el.querySelector("h2, h3, input, select, svg, ol, ul") || r.height > 520)) return [];
    if (!img && s.backgroundImage === "none" && (s.backgroundColor === "transparent" || /, 0\)$/.test(s.backgroundColor)) && s.borderTopWidth === "0px") return [];
    return [{ el, r, s, img, cheia }];
  });
  const espalhar = Math.min(ESPALHAR, m.length * 30);
  return m.map(({ el, r, s, img, cheia }): Efeito => {
    // A ordem é a da leitura: de cima para baixo nas linhas de uma lista, da esquerda para a direita no resto
    const alto = caixa.height > caixa.width * 0.35;
    const p = alto ? Math.min(1, (r.top - caixa.top) / Math.min(caixa.height, 900)) : (r.left - caixa.left) / Math.max(caixa.width, 1);
    const atraso = Math.max(0, p) * espalhar;
    if (cheia) {
      const estilo = el.getAttribute("style") ?? "";
      const casa = el.localName === "td" || el.parentElement?.localName === "td" || !/(^|[;\s])(width|flex|left|inset)/.test(estilo);
      if (casa) return { el, quadros: [{ opacity: 0, scale: "0.7" }, { scale: "1" }], duracao: 420, atraso: ((r.left - caixa.left) / Math.max(caixa.width, 1)) * 320 + Math.min(1, (r.top - caixa.top) / 700) * 320, curva: SAIDA };
      if (el.style.top) return { el, quadros: [{ opacity: 0, scale: "0.9" }, { scale: "1" }], duracao: 460, atraso, curva: SAIDA };
      return { el, quadros: [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], duracao: 700, atraso, curva: SAIDA };
    }
    const redondo = parseFloat(s.borderTopLeftRadius) >= Math.min(r.width, r.height) * 0.45 && Math.abs(r.width - r.height) < 2;
    if (img || redondo || (Math.max(r.width, r.height) < 30 && Math.abs(r.width - r.height) < 6)) return { el, quadros: [{ opacity: 0, scale: "0.2" }, { scale: "1" }], duracao: 480, atraso, curva: MOLA };
    if (r.width >= r.height) { const o = el.style.right && !el.style.left ? "100% 50%" : "0% 50%"; return { el, quadros: [{ scale: "0 1", transformOrigin: o }, { scale: "1 1", transformOrigin: o }], duracao: 720, atraso, curva: SAIDA }; }
    return { el, quadros: [{ scale: "1 0", transformOrigin: "50% 100%" }, { scale: "1 1", transformOrigin: "50% 100%" }], duracao: 620, atraso, curva: SAIDA };
  });
}

/** Primeiro mede-se tudo e só depois se mexe: alternar as duas coisas obrigava o navegador a refazer as contas da página a cada marca. */
function preparar(alvos: Element[]): void {
  const planos = alvos.filter((a) => !preparados.has(a) && !vistos.has(a)).map((a) => [a, planear(a)] as const);
  for (const [alvo, e] of planos) {
    if (alvo instanceof SVGSVGElement && e.length === 1 && e[0].el === alvo) alvo.setAttribute("data-denso", "");
    preparados.set(alvo, e.map((x) => {
      const a = x.el.animate(x.quadros, { duration: x.duracao, delay: Math.round(x.atraso), easing: x.curva, fill: "backwards" });
      a.pause();
      return a;
    }));
    if (e.length) aEspera.add(alvo);
  }
}

function planear(alvo: Element): Efeito[] {
  let e: Efeito[] = [];
  if (alvo instanceof SVGSVGElement) e = efeitosSvg(alvo);
  else if (alvo instanceof HTMLCanvasElement) e = alvo.getBoundingClientRect().width > 160 ? [varrer(alvo)] : [];
  else e = efeitosHtml(alvo, Array.from(alvo.querySelectorAll<HTMLElement>(MARCAS_HTML)).filter((x) => grupoDe(x) === alvo && !x.closest(FORA)));
  return e;
}

function tocar(alvos: Element[]): void {
  preparar(alvos);
  for (const alvo of alvos) {
    vistos.add(alvo);
    aEspera.delete(alvo);
    for (const a of preparados.get(alvo) ?? []) if (a.playState === "paused") a.play();
  }
}

/** O bloco que faz entrar uma marca de HTML: a lista, a tabela ou a figura onde está. */
const grupoDe = (el: Element) => el.closest("ol, ul, table, dl, figure") ?? el.parentElement?.parentElement ?? el;

// ---------------------------------------------------------------- listas que mudam de ordem

let lugares = new Map<Element, [number, number]>();
let lugaresEm = 0;
/** Antes de um clique ou de uma escolha: onde está cada linha das listas à vista. */
function fotografar(): void {
  const agora = performance.now();
  if (agora - lugaresEm < 60) return;
  lugares = new Map();
  lugaresEm = agora;
  for (const l of document.querySelectorAll("main ol, main ul, main tbody")) {
    if (l.childElementCount < 3 || l.childElementCount > 400) continue;
    const r = l.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) continue;
    for (const c of l.children) { const q = c.getBoundingClientRect(); if (q.top < innerHeight * 2 && q.bottom > -innerHeight) lugares.set(c, [q.left - r.left, q.top - r.top]); }
  }
}
function deslizar(listas: Set<Element>): void {
  if (performance.now() - lugaresEm > 900) return;
  const planos: [Element, Keyframe, number, number][] = [];
  for (const l of listas) {
    const filhos = Array.from(l.children);
    if (!filhos.length || filhos.length > 400 || l.closest("[data-sem-movimento], [data-denso], nav, header") || !filhos.some((c) => lugares.has(c))) continue;
    const base = l.getBoundingClientRect();
    let novas = 0;
    for (const c of filhos) {
      const r = c.getBoundingClientRect();
      const antes = lugares.get(c);
      lugares.delete(c);
      if (r.bottom < -80 || r.top > innerHeight + 80) continue;
      if (!antes) { planos.push([c, { opacity: 0, translate: "0 10px" }, 360, Math.min(novas++, 10) * 24]); continue; }
      const [dx, dy] = [antes[0] - (r.left - base.left), antes[1] - (r.top - base.top)];
      if ((Math.abs(dx) < 2 && Math.abs(dy) < 2) || getComputedStyle(c).position === "absolute") continue;
      const perto = Math.abs(dy) <= 240 && Math.abs(dx) <= 400;
      planos.push([c, { translate: `${perto ? dx : 0}px ${Math.max(-240, Math.min(240, dy))}px`, ...(perto ? {} : { opacity: 0.2 }) }, 520, 0]);
    }
  }
  for (const [c, de, duration, delay] of planos) c.animate([de, {}], { duration, delay, easing: SAIDA, fill: "backwards" });
}

// ---------------------------------------------------------------- arranque

let instalado = false;
export function iniciarMovimento(): void {
  if (instalado || typeof window === "undefined" || !("animate" in Element.prototype) || !window.IntersectionObserver) return;
  // Na página que se abre escondida para tirar a imagem de partilha (lib/vistaLarga.ts) nada se mexe, mas o que só se desenha à vista
  // tem de se poder revelar
  if (naVistaLarga()) { instalado = true; instalarRevelar(); return; }
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  instalado = true;
  instalarRevelar();
  const main = document.getElementById("conteudo");
  if (!main) return;
  const quandoDer = (f: () => void) => (window.requestIdleCallback ? window.requestIdleCallback(f, { timeout: 250 }) : window.setTimeout(f, 30));
  // Perto do ecrã, esconde as marcas; no ecrã, põe-nas a andar
  const perto = new IntersectionObserver((es) => {
    const alvos = es.filter((e) => e.isIntersecting).map((e) => e.target);
    for (const a of alvos) perto.unobserve(a);
    if (alvos.length) quandoDer(() => preparar(alvos.filter((a) => a.isConnected)));
  }, { rootMargin: "500px 0px 700px 0px" });
  const noEcra = new IntersectionObserver((es) => {
    const alvos = es.filter((e) => e.isIntersecting).map((e) => e.target);
    for (const a of alvos) { noEcra.unobserve(a); perto.unobserve(a); }
    if (alvos.length) tocar(alvos);
  }, { rootMargin: "0px 0px -14% 0px", threshold: 0.01 });
  let primeiraCarga = true;
  let deslizador = 0;
  const vigiar = (raiz: ParentNode) => {
    const alvos = new Set<Element>();
    const juntar = (e: Element) => { if (!vistos.has(e) && !e.closest(FORA) && !e.parentElement?.closest("svg")) alvos.add(e); };
    if (raiz instanceof Element && raiz.matches(GRAFICO)) juntar(raiz);
    for (const e of raiz.querySelectorAll(GRAFICO)) juntar(e);
    for (const e of raiz.querySelectorAll(MARCAS_HTML)) if (!e.closest("svg") && !e.closest(FORA)) alvos.add(grupoDe(e));
    const agora: Element[] = [];
    for (const e of alvos) {
      if (vistos.has(e) || preparados.has(e)) continue;
      const r = e.getBoundingClientRect();
      // Na primeira carga, o que já está à vista fica como está: esconder para voltar a mostrar seria um piscar.
      // O mesmo quando um gráfico se refaz enquanto se arrasta uma barra de anos.
      if (r.top < innerHeight && r.bottom > 0 && (primeiraCarga || performance.now() - deslizador < 700)) { vistos.add(e); continue; }
      if (r.top < innerHeight * 0.86 && r.bottom > 0) { agora.push(e); continue; }
      perto.observe(e); noEcra.observe(e);
    }
    if (agora.length) tocar(agora);
  };
  vigiar(main);
  primeiraCarga = false;
  // Rede de segurança: nada que esteja à vista fica escondido, mesmo que o navegador não avise
  window.setInterval(() => {
    for (const e of aEspera) {
      if (!e.isConnected) { aEspera.delete(e); continue; }
      const r = e.getBoundingClientRect();
      if (r.width > 0 && r.top < innerHeight * 0.8 && r.bottom > 60) tocar([e]);
    }
  }, 900);
  // As mudanças juntam-se até ao próximo desenho do ecrã: medir a página a cada uma custava muito num telemóvel
  let listas = new Set<Element>();
  let novos = new Set<Element>();
  let pedido = 0;
  const tratar = () => {
    pedido = 0;
    const [l, n] = [listas, novos];
    listas = new Set(); novos = new Set();
    // Uma marca nova dentro de um gráfico já desenhado não faz o gráfico entrar outra vez
    for (const e of n) if (e.isConnected && (!e.closest("svg") || e.localName === "svg")) vigiar(e);
    if (l.size) deslizar(l);
  };
  const mo = new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.target instanceof Element && /^(ol|ul|tbody)$/.test(m.target.localName)) listas.add(m.target);
      for (const n of m.addedNodes) if (n instanceof Element) novos.add(n);
    }
    if (!pedido && (listas.size || novos.size)) pedido = requestAnimationFrame(tratar);
  });
  mo.observe(main, { childList: true, subtree: true });
  for (const t of ["pointerdown", "keydown", "change"]) window.addEventListener(t, fotografar, { capture: true, passive: true });
  window.addEventListener("input", (e) => { if ((e.target as HTMLInputElement | null)?.type === "range") deslizador = performance.now(); fotografar(); }, { capture: true, passive: true });
  window.addEventListener("beforeprint", () => { for (const a of document.getAnimations()) if (a.playState === "paused") a.finish(); });
}
