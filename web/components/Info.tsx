"use client";

/**
 * Ícone "i" ao lado do nome de um campo, de um número ou de um título, com a explicação num balão.
 * Substitui os textos de ajuda por baixo dos campos: a explicação fica à mão sem ocupar espaço.
 *
 * Abre ao passar o rato, ao chegar com o teclado (Tab) e ao tocar; fecha com Esc, ao sair, ao
 * tocar fora ou ao tocar outra vez. O texto está ligado ao botão (aria-describedby), por isso um
 * leitor de ecrã lê-o logo ao chegar ao ícone. O balão fica por cima de tudo (posição fixa no ecrã,
 * para nenhuma caixa o cortar): abre por baixo do ícone, encosta-se à margem quando não cabe e, sem
 * espaço por baixo, abre por cima.
 */
import { Children, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/** A parte do balão que diz como se lê o gráfico, antes das notas sobre os dados. */
export function Ler({ children }: { children: React.ReactNode }) {
  return <span className="info-ler"><b>Como se lê</b>{children}</span>;
}

/** O «i» de um gráfico que não tem título próprio: só a explicação de como se lê. */
export function ComoLer({ children }: { children: React.ReactNode }) {
  return <Info rotulo="Como se lê este gráfico"><Ler>{children}</Ler></Info>;
}

export function Info({ children, sobre, rotulo, classe = "" }: {
  children: React.ReactNode;
  /** O que o ícone explica (para o nome do botão: «Informação sobre …»). */
  sobre?: string;
  /** O nome do botão, quando «Informação sobre …» não serve. */
  rotulo?: string;
  classe?: string;
}) {
  const id = useId();
  const caixa = useRef<HTMLSpanElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const balao = useRef<HTMLSpanElement>(null);
  const [aberto, setAberto] = useState(false);
  const [fixo, setFixo] = useState(false);
  // Posição no ecrã (position: fixed), para o balão não ficar cortado por uma caixa com overflow
  const [pos, setPos] = useState<{ top: number; left: number; seta: number; acima: boolean } | null>(null);
  // O balão vai para o fim da página (portal), fora de caixas com overflow ou com transformações
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);

  const fechar = useCallback(() => { setAberto(false); setFixo(false); }, []);

  // Esc e um toque fora fecham
  useEffect(() => {
    if (!aberto) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") fechar(); };
    const fora = (e: PointerEvent) => { if (caixa.current && !caixa.current.contains(e.target as Node)) fechar(); };
    document.addEventListener("keydown", tecla);
    document.addEventListener("pointerdown", fora);
    return () => { document.removeEventListener("keydown", tecla); document.removeEventListener("pointerdown", fora); };
  }, [aberto, fechar]);

  // Por baixo do ícone, dentro do ecrã; sem espaço por baixo, por cima. Acompanha o deslizar da página.
  const colocar = useCallback(() => {
    const b = botao.current?.getBoundingClientRect();
    const el = balao.current;
    if (!b || !el) return;
    const margem = 12;
    const largura = el.offsetWidth;
    const altura = el.offsetHeight;
    const centro = b.left + b.width / 2;
    const left = Math.max(margem, Math.min(window.innerWidth - margem - largura, centro - largura / 2));
    const acima = b.bottom + 9 + altura > window.innerHeight - margem && b.top - 9 - altura > margem;
    setPos({ top: acima ? b.top - 9 - altura : b.bottom + 9, left, seta: centro - left, acima });
  }, []);
  useLayoutEffect(() => {
    if (!aberto) { setPos(null); return; }
    colocar();
    window.addEventListener("scroll", colocar, { passive: true, capture: true });
    window.addEventListener("resize", colocar);
    return () => { window.removeEventListener("scroll", colocar, { capture: true }); window.removeEventListener("resize", colocar); };
  }, [aberto, colocar]);

  return (
    <span
      ref={caixa}
      className={`info ${classe}`.trim()}
      data-aberto={aberto ? "" : undefined}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") setAberto(true); }}
      onPointerLeave={(e) => { if (e.pointerType === "mouse" && !fixo) setAberto(false); }}
    >
      <button
        ref={botao}
        type="button"
        className="info-botao"
        aria-label={rotulo ? rotulo : sobre ? `Informação sobre ${sobre}` : "Mais informação"}
        aria-describedby={id}
        aria-expanded={aberto}
        onFocus={() => setAberto(true)}
        onBlur={() => { if (!fixo) setAberto(false); }}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (fixo) fechar();
          else { setAberto(true); setFixo(true); }
        }}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.3" />
          <circle cx="8" cy="4.9" r="0.95" fill="currentColor" />
          <path d="M8 7.2v4.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
      {montado && createPortal(
        <span
          ref={balao}
          data-notas={Children.count(children) > 1 ? "" : undefined}
          id={id}
          role="tooltip"
          className="info-balao"
          data-acima={pos?.acima ? "" : undefined}
          hidden={!aberto}
          style={pos ? ({ top: pos.top, left: pos.left, "--seta": `${pos.seta}px`, visibility: "visible" } as React.CSSProperties) : { visibility: "hidden" }}
        >
          {children}
        </span>,
        document.body,
      )}
    </span>
  );
}
