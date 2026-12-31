/**
 * A fotografia de um bocado da página (uma secção) para as imagens de partilha, sem bibliotecas: copia os elementos
 * com o estilo que o navegador calculou para dentro de um SVG (foreignObject), com as letras e as imagens embutidas,
 * e desenha esse SVG num canvas. Só corre no navegador, quando se pede a imagem.
 *
 * As imagens de partilha são sempre claras: se a página estiver escura, o tema claro aplica-se só durante a cópia
 * dos estilos, que é síncrona (o ecrã não chega a mudar).
 *
 * O elemento pode estar noutro documento da mesma origem (a página aberta à largura de computador num iframe
 * escondido, no telemóvel: components/TituloSeccao.tsx): os estilos e os endereços vêm sempre do documento dele.
 */

type Estilos = Map<string, string>;

const NS_XHTML = "http://www.w3.org/1999/xhtml";
const NS_SVG = "http://www.w3.org/2000/svg";

/** Propriedades que não se copiam: animações (no SVG voltariam ao início), interação e o desenho dos caminhos (já está no atributo). */
const IGNORAR = /^(animation|transition|will-change|cursor|pointer-events|user-select|-webkit-user-select|touch-action|-webkit-tap-highlight-color|caret-color|d$|view-transition|scroll-|overscroll)/;

/** Elementos de SVG que não se desenham sozinhos mas que outros usam. */
const DEFINICOES = /^(defs|lineargradient|radialgradient|stop|clippath|mask|pattern|symbol|marker|filter|fe[a-z]+)$/i;

let sandbox: HTMLIFrameElement | null = null;
const defeitos = new Map<string, Estilos>();

function lerEstilos(cs: CSSStyleDeclaration): Estilos {
  const m: Estilos = new Map();
  for (let i = 0; i < cs.length; i++) {
    const p = cs[i];
    if (!IGNORAR.test(p)) m.set(p, cs.getPropertyValue(p));
  }
  return m;
}

/** O estilo de um elemento sem nenhuma folha de estilos (num iframe vazio), para só copiar o que muda. */
function estiloPorDefeito(el: Element): Estilos {
  const chave = `${el.namespaceURI}|${el.localName}`;
  const ja = defeitos.get(chave);
  if (ja) return ja;
  if (!sandbox) {
    sandbox = document.createElement("iframe");
    sandbox.setAttribute("aria-hidden", "true");
    sandbox.tabIndex = -1;
    sandbox.style.cssText = "position:fixed;left:-10000px;top:0;width:10px;height:10px;border:0;visibility:hidden";
    document.body.appendChild(sandbox);
  }
  const doc = sandbox.contentDocument!;
  if (!doc.body) doc.write("<!doctype html><html><body></body></html>");
  let novo: Element;
  if (el.namespaceURI === NS_SVG && el.localName !== "svg") {
    const svg = doc.createElementNS(NS_SVG, "svg");
    novo = doc.createElementNS(NS_SVG, el.localName);
    svg.appendChild(novo);
    doc.body.appendChild(svg);
  } else {
    novo = el.namespaceURI === NS_SVG ? doc.createElementNS(NS_SVG, "svg") : doc.createElement(el.localName);
    doc.body.appendChild(novo);
  }
  const m = lerEstilos(sandbox.contentWindow!.getComputedStyle(novo));
  ((novo.parentNode === doc.body ? novo : novo.parentNode) as Element).remove();
  defeitos.set(chave, m);
  return m;
}

function paraDataUrl(blob: Blob): Promise<string> {
  return new Promise((ok, falha) => {
    const r = new FileReader();
    r.onload = () => ok(r.result as string);
    r.onerror = () => falha(r.error);
    r.readAsDataURL(blob);
  });
}

const cacheUrls = new Map<string, Promise<string | null>>();
function embutir(url: string): Promise<string | null> {
  if (url.startsWith("data:")) return Promise.resolve(url);
  let p = cacheUrls.get(url);
  if (!p) {
    p = fetch(url).then((r) => (r.ok ? r.blob() : Promise.reject())).then(paraDataUrl).catch(() => null);
    cacheUrls.set(url, p);
  }
  return p;
}

/** Um ficheiro com vários desenhos, lido uma vez. */
const ficheirosDesenhos = new Map<string, Promise<Document | null>>();
function desenhos(url: string): Promise<Document | null> {
  let p = ficheirosDesenhos.get(url);
  if (!p) {
    p = fetch(url).then((r) => (r.ok ? r.text() : Promise.reject())).then((t) => new DOMParser().parseFromString(t, "image/svg+xml")).catch(() => null);
    ficheirosDesenhos.set(url, p);
  }
  return p;
}

/** As letras do site (só as de alfabeto latino), embutidas para o SVG as usar. */
let letrasCss: Promise<string> | null = null;
function letrasEmbutidas(): Promise<string> {
  if (letrasCss) return letrasCss;
  letrasCss = (async () => {
    const regras: CSSFontFaceRule[] = [];
    for (const folha of Array.from(document.styleSheets)) {
      let lista: CSSRuleList;
      try { lista = folha.cssRules; } catch { continue; }
      const ver = (rs: CSSRuleList) => {
        for (const r of Array.from(rs)) {
          if (r instanceof CSSFontFaceRule) regras.push(r);
          else if ("cssRules" in r && (r as CSSGroupingRule).cssRules) ver((r as CSSGroupingRule).cssRules);
        }
      };
      ver(lista);
    }
    // Só os bocados das letras com o alfabeto latino (o «A» e o «ã»); o Chrome escreve os intervalos sem zeros (U+0-FF)
    const cobre = (u: string, cp: number) => u.split(",").some((parte) => {
      const m = /U\+([0-9A-F?]+)(?:-([0-9A-F]+))?/i.exec(parte.trim());
      if (!m) return false;
      const a = parseInt(m[1].replace(/\?/g, "0"), 16), b = m[2] ? parseInt(m[2], 16) : parseInt(m[1].replace(/\?/g, "F"), 16);
      return cp >= a && cp <= b;
    });
    const latinas = regras.filter((r) => {
      const u = r.style.getPropertyValue("unicode-range");
      return !u || cobre(u, 0x41) || cobre(u, 0xe3) || cobre(u, 0x2013);
    });
    const partes = await Promise.all(latinas.map(async (r) => {
      const src = r.style.getPropertyValue("src");
      const m = /url\(["']?([^"')]+)["']?\)\s*format\(["']?woff2/i.exec(src) ?? /url\(["']?([^"')]+)["']?\)/.exec(src);
      if (!m) return "";
      const absoluto = new URL(m[1], (r.parentStyleSheet?.href) ?? location.href).href;
      const dados = await embutir(absoluto);
      if (!dados) return "";
      return r.cssText.replace(/src:[^;]+;/, `src: url("${dados}") format("woff2");`);
    }));
    return partes.join("\n");
  })();
  return letrasCss;
}

interface Opcoes {
  /** Elementos que não entram na imagem (o título, que vai na moldura, e os botões). */
  excluir?: (el: Element) => boolean;
  /** Largura máxima do canvas, em píxeis. */
  larguraMaxima?: number;
  /** Escala pedida (píxeis do canvas por píxel CSS). */
  escala: number;
}

/** Safari (e todos os navegadores do iPhone, que usam o motor dele). */
const SAFARI = typeof navigator !== "undefined" && navigator.vendor === "Apple Computer, Inc.";

/** Separa uma lista de sombras pelas vírgulas de fora dos parêntesis (as cores rgba têm vírgulas). */
function sombras(valor: string): string[] {
  const lista: string[] = [];
  let nivel = 0, atual = "";
  for (const c of valor) {
    if (c === "(") nivel++;
    if (c === ")") nivel--;
    if (c === "," && nivel === 0) { lista.push(atual.trim()); atual = ""; } else atual += c;
  }
  if (atual.trim()) lista.push(atual.trim());
  return lista;
}

/**
 * No Safari, as sombras de fora («box-shadow» sem «inset»), ampliadas pelo transform, saem como uma mancha cinzenta
 * ao lado do elemento. As de dentro saem bem e ficam; as de fora passam a filtro «drop-shadow», que o Safari
 * desenha bem. O filtro segue o contorno do que se vê, por isso só se usa em elementos com fundo (nos outros
 * sombrearia as letras) e não tem espalhamento: um espalhamento negativo encolhe o desfoque na mesma medida.
 * Devolve as regras a pôr no lugar de «box-shadow» e «filter».
 */
function sombrasParaSafari(caixa: string, filtro: string, fundo: string): string[] {
  const dentro: string[] = [], fora: string[] = [];
  for (const s of sombras(caixa)) {
    if (/\binset\b/.test(s)) { dentro.push(s); continue; }
    const medidas = s.match(/-?[\d.]+px/g);
    if (!medidas || medidas.length < 3) continue;
    const [x, y, desfoque, espalhamento = 0] = medidas.map(parseFloat);
    const cor = s.replace(/-?[\d.]+px/g, "").trim() || "rgba(0, 0, 0, 0.3)";
    fora.push(`drop-shadow(${cor} ${x}px ${y}px ${Math.max(0, desfoque + Math.min(0, espalhamento))}px)`);
  }
  const transparente = /^(transparent|rgba\([^)]*,\s*0\))$/.test(fundo.trim());
  const regras = [`box-shadow:${dentro.length ? dentro.join(", ") : "none"}`];
  const filtros = [filtro && filtro !== "none" ? filtro : "", transparente ? "" : fora.join(" ")].filter(Boolean);
  if (filtros.length) regras.push(`filter:${filtros.join(" ")}`);
  return regras;
}

/**
 * O texto com as mesmas quebras de linha do ecrã. As caixas copiadas têm a largura que o texto ocupava no ecrã; na
 * imagem, ampliadas, as letras podem ficar uma fração de píxel mais largas (no Windows, sobretudo), e a última palavra
 * passava para uma linha nova por cima do que está por baixo. Onde no ecrã não há quebra, o espaço passa a espaço
 * inseparável e, depois de um hífen ou de uma barra, junta-se um sinal invisível que impede a quebra.
 */
function comAsMesmasLinhas(no: Text): string {
  const t = no.data, r = no.ownerDocument.createRange();
  const caixas = (de: number, ate: number) => { r.setStart(no, de); r.setEnd(no, ate); return Array.from(r.getClientRects()); };
  const mesmaLinha = (a?: DOMRect, b?: DOMRect) => Boolean(a && b && Math.abs(a.top - b.top) < Math.max(a.height, b.height) / 2);
  const todas = caixas(0, t.length);
  if (!todas.length) return t;
  const umaSo = todas.every((c) => mesmaLinha(todas[0], c));
  return t.replace(/[ \t\r\n]+|[-–—/](?=[^ \t\r\n])/g, (m, i: number) => {
    const fim = i + m.length, espaco = /^[ \t\r\n]/.test(m);
    // No princípio e no fim do texto, um espaço sem largura é o que o navegador já tinha tirado
    const presa = espaco && (i === 0 || fim === t.length)
      ? caixas(i, fim).some((c) => c.width > 0.3)
      : umaSo || mesmaLinha(caixas(i - (espaco ? 1 : 0), espaco ? i : fim).at(-1), caixas(fim, fim + 1)[0]);
    if (espaco) return presa ? "\u00a0" : m;
    return presa ? `${m}\u2060` : m;
  });
}

/** Copia o elemento e devolve o canvas com o desenho, à escala pedida. */
export async function capturar(alvo: HTMLElement, o: Opcoes): Promise<{ canvas: HTMLCanvasElement; largura: number; altura: number }> {
  const doc = alvo.ownerDocument;
  const win = doc.defaultView ?? window;
  const getComputedStyle = (el: Element, pseudo?: string) => win.getComputedStyle(el, pseudo);
  const location = win.location;
  const raiz = doc.documentElement;
  const temaAntes = raiz.getAttribute("data-theme");
  const semTransicoes = doc.createElement("style");
  // Sem transições; e com tudo desenhado: o que tem «content-visibility: auto» (os grupos do painel de indicadores)
  // fica por desenhar enquanto está fora do ecrã, e sairia vazio na imagem
  semTransicoes.textContent = "*,*::before,*::after{transition:none!important}*{content-visibility:visible!important}";
  const pseudo: string[] = [];
  const imagens: { el: Element; atributo: string; url: string }[] = [];
  const urlsCss: { el: HTMLElement | SVGElement; prop: string; valor: string }[] = [];
  let contador = 0;
  let largura = 0, altura = 0;
  // url("https://…/esta-pagina#id") → url("#id"): referências a desenhos dentro da própria secção
  const ESTA_PAGINA = new RegExp(`url\\(["']?${location.href.split("#")[0].replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}#`, "g");
  let copia: Element;

  // --- 1. Cópia síncrona, com o tema claro (o ecrã não muda durante uma tarefa síncrona) ---------------------------
  doc.head.appendChild(semTransicoes);
  if (temaAntes !== "light") raiz.setAttribute("data-theme", "light");
  // Para o CSS de uma secção se arrumar de outra maneira na imagem: [data-captura] .classe { … }
  raiz.setAttribute("data-captura", "");
  // As telas com cores do tema ou com alguma coisa a mexer redesenham-se logo, já paradas (quem ouvir «captura»)
  alvo.querySelectorAll("canvas").forEach((c) => c.dispatchEvent(new Event("captura")));
  try {
    const caixa = alvo.getBoundingClientRect();
    let extra = 0;

    /** O estilo a pôr no elemento copiado: o que difere do normal ou do elemento pai (propriedades herdadas). */
    const estiloCopiado = (el: Element, cs: CSSStyleDeclaration, paiEstilo: Estilos | null, meu = lerEstilos(cs), novo?: Element): string[] => {
      const base = estiloPorDefeito(el);
      const css: string[] = [];
      for (const [p, v0] of meu) {
        if (v0 === base.get(p) && (!paiEstilo || v0 === paiEstilo.get(p))) continue;
        const v = v0.includes("url(") ? v0.replace(ESTA_PAGINA, 'url("#') : v0;
        if (/url\(\s*(?!["']?#)/.test(v)) {
          if (novo) urlsCss.push({ el: novo as HTMLElement, prop: p, valor: v });
          continue;
        }
        css.push(`${p}:${v}`);
      }
      const caixa = meu.get("box-shadow");
      if (SAFARI && caixa && caixa !== "none") {
        return [...css.filter((c) => !/^(box-shadow|filter):/.test(c)),
          ...sombrasParaSafari(caixa, meu.get("filter") ?? "none", meu.get("background-color") ?? "transparent")];
      }
      return css;
    };

    const copiar = (no: Node, paiEstilo: Estilos | null): Node | null => {
      if (no.nodeType === Node.TEXT_NODE) {
        const pai = no.parentElement, novo = no.cloneNode(false) as Text;
        if (pai && pai.namespaceURI === NS_XHTML && getComputedStyle(pai).whiteSpace === "normal") novo.data = comAsMesmasLinhas(no as Text);
        return novo;
      }
      if (no.nodeType !== Node.ELEMENT_NODE) return null;
      const el = no as Element;
      const nome = el.localName;
      if (["script", "noscript", "template", "iframe", "style", "link", "dialog"].includes(nome)) return null;
      const cs = getComputedStyle(el);
      // O que fica de fora (o título, os botões) fica invisível mas no mesmo lugar e do mesmo tamanho: tirá-lo
      // mudaria a arrumação das grelhas, que vêm com as medidas do ecrã
      if (el !== alvo && o.excluir?.(el)) {
        if (cs.display === "none") return null;
        const r = el.getBoundingClientRect();
        const vazio = el.namespaceURI === NS_SVG ? document.createElementNS(NS_SVG, "g") : document.createElementNS(NS_XHTML, "span");
        if (el.namespaceURI === NS_SVG) return vazio;
        const css = [...estiloCopiado(el, cs, paiEstilo)].filter((c) => !/^(display|visibility|width|height|box-sizing):/.test(c));
        css.push(`display:${/^inline$|^contents$/.test(cs.display) ? "inline-block" : cs.display === "inline-flex" || cs.display === "inline-grid" ? "inline-block" : "block"}`,
          "visibility:hidden", `width:${r.width}px`, `height:${r.height}px`, "box-sizing:border-box");
        vazio.setAttribute("style", css.join(";"));
        return vazio;
      }
      // Escondidos ficam de fora; as definições dos SVG (gradientes, recortes, símbolos) ficam sempre
      if (cs.display === "none" && !(el.namespaceURI === NS_SVG && (DEFINICOES.test(nome) || el.closest("defs")))) return null;

      let novo: Element;
      if (nome === "canvas") {
        novo = document.createElementNS(NS_XHTML, "img");
        try { novo.setAttribute("src", (el as HTMLCanvasElement).toDataURL()); } catch { /* canvas de outra origem */ }
      } else {
        novo = el.cloneNode(false) as Element;
      }
      novo.removeAttribute("id"); // ids repetidos não fazem mal, mas os do resto da página podiam colidir
      if (el.id && el.closest("svg")) novo.setAttribute("id", el.id); // dentro de um SVG, os ids servem (gradientes, recortes)
      for (const a of ["class", "tabindex", "aria-describedby", "aria-labelledby", "aria-controls", "title", "loading", "srcset", "sizes"]) novo.removeAttribute(a);
      for (const a of Array.from(novo.attributes)) if (a.name.startsWith("on") || a.name.startsWith("data-")) novo.removeAttribute(a.name);

      const meu = lerEstilos(cs);
      const css = estiloCopiado(el, cs, paiEstilo, meu, novo);
      // Caixas com barra de deslocamento: na imagem, mostram tudo
      const he = el as HTMLElement;
      // (com data-imagem-vista, só a parte que está à vista: uma fila muito comprida ficava ilegível)
      let recuo = 0;
      if (el.hasAttribute("data-imagem-vista") && he.scrollWidth > he.clientWidth + 1) {
        const a = alvo.getBoundingClientRect();
        const dentro = he.firstElementChild ? parseFloat(getComputedStyle(he.firstElementChild).paddingLeft) || 0 : 0;
        recuo = he.scrollLeft + Math.max(0, Math.min(dentro, a.left - he.getBoundingClientRect().left));
        css.push("overflow:hidden", `width:${Math.min(a.width, he.clientWidth)}px`, "max-width:none", "margin-left:0", "margin-right:0", "-webkit-mask-image:linear-gradient(90deg,#000 93%,transparent)", "mask-image:linear-gradient(90deg,#000 93%,transparent)");
      } else if (he.scrollWidth > he.clientWidth + 1 && /auto|scroll/.test(cs.overflowX)) {
        css.push("overflow:visible", `width:${he.scrollWidth}px`, "max-width:none");
        extra = Math.max(extra, he.scrollWidth - he.clientWidth);
      } else if (he.scrollHeight > he.clientHeight + 1 && /auto|scroll/.test(cs.overflowY) && el !== alvo) {
        css.push("overflow:visible", `height:${he.scrollHeight}px`, "max-height:none");
      }
      if (el === alvo) {
        css.push("margin:0", "position:relative", "left:0", "top:0", "transform:none");
        // Traços só de alguns lados da secção separam-na das outras na página (em cima, ou entre colunas): na imagem
        // ficam de fora (com eles, os espaços vazios à volta não se cortavam). Uma caixa com os quatro lados fica.
        const lados = ["top", "right", "bottom", "left"] as const;
        const comTraco = lados.filter((l) => parseFloat(cs.getPropertyValue(`border-${l}-width`)) > 0);
        if (comTraco.length && comTraco.length < 4) comTraco.forEach((l) => css.push(`border-${l}-color:transparent`));
      }
      // Uma fila que no ecrã cabe numa linha não pode partir-se na imagem por uma fração de píxel
      if (/flex$/.test(cs.display) && cs.flexWrap === "wrap" && !cs.flexDirection.startsWith("column") && el.childElementCount > 1) {
        const f = Array.from(el.children).map((x) => x.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
        // (duas linhas seguidas podem tocar-se por uma fração de píxel, no Windows: só é a mesma linha quando os elementos
        // ficam mesmo lado a lado, com quase metade da altura em comum)
        const emComum = Math.min(...f.map((r) => r.bottom)) - Math.max(...f.map((r) => r.top));
        if (f.length > 1 && emComum > 0.4 * Math.min(...f.map((r) => r.height))) css.push("flex-wrap:nowrap");
      }
      novo.setAttribute("style", css.join(";"));

      // ::before e ::after
      for (const qual of ["::before", "::after"] as const) {
        const ps = getComputedStyle(el, qual);
        const conteudo = ps.getPropertyValue("content");
        if (!conteudo || conteudo === "none" || conteudo === "normal") continue;
        const classe = `cap${++contador}`;
        novo.setAttribute("class", `${novo.getAttribute("class") ?? ""} ${classe}`.trim());
        const pm = lerEstilos(ps);
        const baseSpan = estiloPorDefeito(document.createElement("span"));
        let regras = [...pm].filter(([p, v]) => v !== baseSpan.get(p) || v !== meu.get(p) || p === "content").map(([p, v]) => `${p}:${v}`);
        const sombraPs = pm.get("box-shadow");
        if (SAFARI && sombraPs && sombraPs !== "none") {
          regras = [...regras.filter((c) => !/^(box-shadow|filter):/.test(c)),
            ...sombrasParaSafari(sombraPs, pm.get("filter") ?? "none", pm.get("background-color") ?? "transparent")];
        }
        pseudo.push(`.${classe}${qual}{${regras.join(";")}}`);
      }

      // Valores dos campos e imagens
      // (pelo nome, não por instanceof: o elemento pode ser de outro documento)
      if (nome === "input") {
        const inp = el as HTMLInputElement;
        if (inp.type === "checkbox" || inp.type === "radio") { if (inp.checked) novo.setAttribute("checked", ""); else novo.removeAttribute("checked"); }
        else novo.setAttribute("value", inp.value);
      }
      if (nome === "option" && (el as HTMLOptionElement).selected) novo.setAttribute("selected", "");
      const im = el as HTMLImageElement;
      if (nome === "img" && (im.currentSrc || im.src)) imagens.push({ el: novo, atributo: "src", url: im.currentSrc || im.src });
      if (nome === "image" && el.namespaceURI === NS_SVG) {
        const href = el.getAttribute("href") ?? el.getAttribute("xlink:href");
        if (href) imagens.push({ el: novo, atributo: "href", url: new URL(href, location.href).href });
      }

      for (const filho of Array.from(el.childNodes)) {
        const c = copiar(filho, meu);
        if (c) novo.appendChild(c);
      }
      if (recuo && novo.firstElementChild) novo.firstElementChild.setAttribute("style", `${novo.firstElementChild.getAttribute("style") ?? ""};margin-left:${-recuo}px`);
      return novo;
    };

    copia = copiar(alvo, null) as Element;
    // Uma pequena folga à direita: uma linha que ocupa a largura toda pode ficar um pouco mais comprida na imagem e perdia
    // o fim. É transparente e, se ficar vazia, corta-se (lib/imagemSeccao.ts).
    largura = Math.ceil(caixa.width + extra) + 10;
    altura = Math.ceil(Math.max(caixa.height, alvo.scrollHeight));

    // <use> que aponta para um desenho fora da secção: leva-se uma cópia
    for (const u of Array.from(copia.querySelectorAll("use"))) {
      const ref = (u.getAttribute("href") ?? u.getAttribute("xlink:href") ?? "").replace(/^.*#/, "");
      if (!ref || copia.querySelector(`[id="${CSS.escape(ref)}"]`)) continue;
      const original = doc.getElementById(ref);
      if (!original) continue;
      const defs = document.createElementNS(NS_SVG, "svg");
      defs.setAttribute("style", "position:absolute;width:0;height:0;overflow:hidden");
      defs.appendChild(original.cloneNode(true));
      copia.appendChild(defs);
    }
  } finally {
    // Volta o tema, com um cálculo de estilo antes de as transições voltarem (para nada se animar)
    raiz.removeAttribute("data-captura");
    if (temaAntes === null) raiz.removeAttribute("data-theme");
    else raiz.setAttribute("data-theme", temaAntes);
    void raiz.offsetHeight;
    semTransicoes.remove();
  }

  // --- 2. Imagens e letras embutidas -------------------------------------------------------------------------------
  await Promise.all([
    ...imagens.map(async (i) => { const d = await embutir(i.url); if (d) i.el.setAttribute(i.atributo, d); else i.el.removeAttribute(i.atributo); }),
    ...urlsCss.map(async (u) => {
      let v = u.valor;
      for (const m of v.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
        const d = await embutir(new URL(m[1], location.href).href);
        v = v.replace(m[0], d ? `url("${d}")` : "none");
      }
      u.el.setAttribute("style", `${u.el.getAttribute("style") ?? ""};${u.prop}:${v}`);
    }),
  ]);
  // Os ícones do site estão num ficheiro à parte (components/IconeTema.tsx): na imagem vai uma cópia do desenho
  await Promise.all(Array.from(copia.querySelectorAll('use[href*=".svg#"]')).map(async (u) => {
    const [ficheiro, nome] = u.getAttribute("href")!.split("#"), desenho = (await desenhos(ficheiro))?.getElementById(nome);
    if (!desenho) { u.remove(); return; }
    const g = document.createElementNS(NS_SVG, "svg");
    g.setAttribute("viewBox", desenho.getAttribute("viewBox") ?? "0 0 100 100");
    for (const n of Array.from(desenho.childNodes)) g.appendChild(document.importNode(n, true));
    u.replaceWith(g);
  }));
  const letras = await letrasEmbutidas();

  // --- 3. SVG e canvas ---------------------------------------------------------------------------------------------
  let escala = o.escala;
  if (o.larguraMaxima) escala = Math.min(escala, o.larguraMaxima / largura);
  escala = Math.min(escala, Math.sqrt(16e6 / (largura * altura))); // até 16 milhões de píxeis (o limite do iPhone)
  const W = Math.round(largura * escala), H = Math.round(altura * escala);
  // A escala vai num transform CSS dentro do foreignObject, e não no viewBox do SVG: o Safari (iPhone incluído)
  // ignora o viewBox no foreignObject com estas cópias, desenha-as ao tamanho natural num canto e perde as
  // imagens (as bandeiras); com o transform desenha tudo, nos dois navegadores. (O «zoom» também amplia, mas no
  // Safari muda a medida das letras e parte rótulos em duas linhas.)
  const embrulho = document.createElementNS(NS_XHTML, "div");
  embrulho.setAttribute("style", `width:${largura}px;height:${altura}px;overflow:visible;transform:scale(${escala});transform-origin:0 0`);
  const estilo = document.createElementNS(NS_XHTML, "style");
  estilo.textContent = `${letras}\n${pseudo.join("\n")}`;
  embrulho.appendChild(estilo);
  embrulho.appendChild(copia!);
  const xhtml = new XMLSerializer().serializeToString(embrulho);

  const svg = `<svg xmlns="${NS_SVG}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><foreignObject x="0" y="0" width="${W}" height="${H}">${xhtml}</foreignObject></svg>`;

  const img = new Image();
  img.width = W;
  img.height = H;
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Este navegador não consegue desenhar a imagem.");
  // O Safari só desenha as imagens de dentro do SVG (bandeiras, símbolos) e às vezes as letras embutidas depois de
  // o SVG já ter sido desenhado uma vez: desenha-se, espera-se e volta-se a desenhar (nos outros navegadores, a
  // segunda vez dá o mesmo).
  for (let vez = 0; vez < 3; vez++) {
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(img, 0, 0, W, H);
    if (vez < 2) await new Promise((r) => setTimeout(r, 120));
  }
  return { canvas, largura, altura };
}
