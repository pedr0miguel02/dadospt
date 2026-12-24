/**
 * Partes da página que só se desenham (ou só animam até ao valor final) quando entram no ecrã: contadores,
 * gráficos que crescem, blocos que aparecem. Na imagem de partilha de uma secção, as que ainda não passaram pelo
 * ecrã sairiam vazias (a zero). Para as revelar sem mexer na página, os IntersectionObserver da página ficam
 * registados aqui (instalarRevelar, no arranque) e, antes da fotografia, os que vigiam elementos da secção recebem
 * «está à vista» (revelarDentro). Depois, os mesmos elementos voltam a receber o estado verdadeiro, para o que só
 * anima à vista (uma onda, um globo) parar outra vez.
 */

interface Registo {
  cb: IntersectionObserverCallback;
  io: IntersectionObserver;
  alvos: Set<Element>;
}

const registos = new Set<Registo>();
let Nativo: typeof IntersectionObserver | null = null;

/** Duração das animações de entrada mais longas (contadores dos infográficos: 1,4 s), com folga. */
const ESPERA_ANIMACOES = 1600;

const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function instalarRevelar(): void {
  if (typeof window === "undefined" || Nativo || !window.IntersectionObserver) return;
  Nativo = window.IntersectionObserver;
  const Base = Nativo;
  class Vigiado extends Base {
    private readonly registo: Registo;
    constructor(cb: IntersectionObserverCallback, opcoes?: IntersectionObserverInit) {
      super(cb, opcoes);
      this.registo = { cb, io: this, alvos: new Set() };
      registos.add(this.registo);
    }
    observe(alvo: Element): void {
      this.registo.alvos.add(alvo);
      registos.add(this.registo);
      super.observe(alvo);
    }
    unobserve(alvo: Element): void {
      this.registo.alvos.delete(alvo);
      super.unobserve(alvo);
    }
    disconnect(): void {
      this.registo.alvos.clear();
      registos.delete(this.registo);
      super.disconnect();
    }
  }
  window.IntersectionObserver = Vigiado;
  // Para a página aberta num iframe (lib/vistaLarga.ts), que tem a sua própria cópia deste módulo
  (window as unknown as { lusometroRevelar?: typeof revelarDentro }).lusometroRevelar = revelarDentro;
}

/** Leva ao fim as animações de entrada dentro de `raiz` (as que se repetem para sempre ficam): na fotografia, nada pode estar a meio. */
export function assentar(raiz: Element): void {
  const doc = raiz.ownerDocument;
  for (const a of doc.getAnimations()) {
    const alvo = (a.effect as KeyframeEffect | null)?.target;
    if (!alvo || !raiz.contains(alvo) || a.timeline !== doc.timeline || a.effect!.getComputedTiming().endTime === Infinity) continue;
    try { a.finish(); } catch { /* fica como está */ }
  }
}

/**
 * Dá como «à vista» os elementos vigiados dentro de `raiz` (ligações de fora: são as do Next, para descarregar
 * páginas) e espera pelas animações. Devolve a função que repõe o estado verdadeiro.
 */
export async function revelarDentro(raiz: Element): Promise<() => void> {
  const tocados: Registo[] = [];
  for (const reg of Array.from(registos)) {
    const dentro = Array.from(reg.alvos).filter((t) => t !== raiz && raiz.contains(t) && t.localName !== "a");
    if (!dentro.length) continue;
    const agora = performance.now();
    const entradas = dentro.map((t) => {
      const r = t.getBoundingClientRect();
      return { target: t, isIntersecting: true, intersectionRatio: 1, boundingClientRect: r, intersectionRect: r, rootBounds: null, time: agora } as unknown as IntersectionObserverEntry;
    });
    tocados.push(reg);
    try {
      reg.cb(entradas, reg.io);
    } catch {
      // um componente com erro não impede a imagem
    }
  }
  if (tocados.length) await esperar(ESPERA_ANIMACOES);
  return () => {
    const Base = Nativo;
    if (!Base) return;
    for (const reg of tocados) {
      const alvos = Array.from(reg.alvos).filter((t) => raiz.contains(t));
      if (!alvos.length || !registos.has(reg)) continue;
      // Um observador novo dá logo o estado de cada elemento; passa-se ao do componente e desliga-se
      const tmp = new Base((es) => {
        tmp.disconnect();
        if (registos.has(reg)) reg.cb(es, reg.io);
      });
      alvos.forEach((t) => tmp.observe(t));
    }
  };
}
