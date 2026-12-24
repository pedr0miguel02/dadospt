"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { Info } from "./Info";

/**
 * Escolha entre poucas opções (ex.: mensal, trimestral, anual). Uma pastilha
 * escura desliza para a opção escolhida.
 */

export interface Opcao { valor: string; rotulo: string; /** O nome num telemóvel, quando o outro não cabe numa linha. */ curto?: string; desligado?: boolean; ajuda?: string }

export function Seletor({ legenda, opcoes, valor, onMudar, info }: {
  legenda: string;
  opcoes: Opcao[];
  valor: string;
  onMudar: (v: string) => void;
  /** Explicação da escolha, no ícone "i" ao lado da legenda. */
  info?: React.ReactNode;
}) {
  // Uma pastilha escura desliza para a opção escolhida.
  const caixa = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [animar, setAnimar] = useState(false);
  useLayoutEffect(() => {
    const medir = () => {
      const el = caixa.current?.querySelector<HTMLElement>('[aria-checked="true"]');
      setPos(el ? { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight } : null);
    };
    medir();
    const ro = new ResizeObserver(medir);
    if (caixa.current) ro.observe(caixa.current);
    return () => ro.disconnect();
  }, [valor, opcoes.length]);
  useEffect(() => {
    if (!pos || animar) return;
    const id = requestAnimationFrame(() => setAnimar(true));
    return () => cancelAnimationFrame(id);
  }, [pos, animar]);
  return (
    <div className="segmentado" role="radiogroup" aria-label={legenda}>
      <span className="segmentado-legenda">{legenda}{info && <Info sobre={legenda.charAt(0).toLowerCase() + legenda.slice(1)}>{info}</Info>}</span>
      <div className="segmentado-opcoes" ref={caixa} data-pastilha={pos ? "" : undefined}>
        <span
          className={`segmentado-pastilha${animar ? " anima" : ""}`}
          aria-hidden="true"
          style={pos ? { transform: `translate(${pos.x}px, ${pos.y}px)`, width: pos.w, height: pos.h } : { opacity: 0 }}
        />
        {opcoes.map((o) => (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={o.valor === valor}
            aria-disabled={o.desligado || undefined}
            title={o.ajuda}
            className="segmento"
            onClick={() => !o.desligado && onMudar(o.valor)}
          >
            {o.curto ? <><span className="seg-longo">{o.rotulo}</span><span className="seg-curto">{o.curto}</span></> : o.rotulo}
          </button>
        ))}
      </div>
    </div>
  );
}

