"use client";

/**
 * As partes dos infográficos que precisam de JavaScript: os números que contam até ao valor quando
 * entram no ecrã e as 100 pessoas, que mudam de cor quando se escolhe outro ano. Sem JavaScript,
 * ou com "reduzir movimento", aparece logo o valor final.
 */
import { useEffect, useRef, useState } from "react";

import { Seletor } from "@/components/Seletor";
import { numero } from "@/lib/formato";

/** Conta de `de` até `valor` (com as casas decimais pedidas) quando o número entra no ecrã. */
export function Contador({ valor, casas = 0, de = 0, duracao = 1400, sinal = false }: { valor: number; casas?: number; de?: number; duracao?: number; sinal?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [atual, setAtual] = useState(valor);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setAtual(de);
    let quadro = 0;
    const io = new IntersectionObserver((e) => {
      if (!e[0].isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const passo = (t: number) => {
        const x = Math.min(1, (t - t0) / duracao);
        const suave = 1 - Math.pow(1 - x, 4);
        setAtual(de + (valor - de) * suave);
        if (x < 1) quadro = requestAnimationFrame(passo);
      };
      quadro = requestAnimationFrame(passo);
    }, { threshold: 0.5 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(quadro); };
  }, [valor, de, duracao]);
  const texto = numero(atual, casas);
  return (
    <span ref={ref} className="contador">
      <span className="sr-only">{`${sinal && valor > 0 ? "+" : ""}${numero(valor, casas)}`}</span>
      <span aria-hidden="true">{sinal && valor > 0 ? "+" : ""}{texto}</span>
    </span>
  );
}

const GRUPOS = ["Menos de 15 anos", "15 a 64 anos", "65 ou mais anos"];

function Pessoa() {
  return (
    <svg viewBox="0 0 20 32" aria-hidden="true" focusable="false">
      <circle cx="10" cy="6" r="5" />
      <path d="M2 30v-9.5a8 8 0 0 1 16 0V30z" />
    </svg>
  );
}

/** 100 pessoas, coloridas pelo grupo de idade, num dos anos da série. */
export function CemPessoas({ anos }: { anos: { ano: string; cem: [number, number, number] }[] }) {
  const escolhas = [anos[0], anos[Math.floor((anos.length - 1) / 2)], anos[anos.length - 1]].filter((x, i, l) => l.findIndex((y) => y.ano === x.ano) === i);
  const [ano, setAno] = useState(escolhas[escolhas.length - 1].ano);
  const atual = anos.find((a) => a.ano === ano) ?? anos[anos.length - 1];
  const grupoDe = (k: number) => (k < atual.cem[0] ? 0 : k < atual.cem[0] + atual.cem[1] ? 1 : 2);
  return (
    <div className="cem">
      <Seletor legenda="Ano" opcoes={escolhas.map((a) => ({ valor: a.ano, rotulo: a.ano }))} valor={ano} onMudar={setAno} />
      <div className="cem-grelha" role="img" aria-label={`Em ${atual.ano}, em cada 100 residentes: ${atual.cem[0]} com menos de 15 anos, ${atual.cem[1]} dos 15 aos 64 e ${atual.cem[2]} com 65 ou mais.`}>
        {Array.from({ length: 100 }, (_, k) => (
          <span key={k} className="cem-pessoa" data-grupo={grupoDe(k)} style={{ "--i": k } as React.CSSProperties}><Pessoa /></span>
        ))}
      </div>
      <ul className="cem-legenda">
        {GRUPOS.map((g, i) => (
          <li key={g} data-grupo={i}>
            <i aria-hidden="true" />
            <b>{atual.cem[i]}</b>
            <span>{g}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
