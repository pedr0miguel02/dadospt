"use client";

import { useEffect, useRef, useState } from "react";

const FITA = [" ", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

// Depois da primeira página, os números chegam já no sítio (podem vir a voar
// de outra página); só a primeira carga tem a entrada a rolar.
let hidratado = false;

/**
 * Um número que rola como um conta-quilómetros: entra a rolar quando aparece
 * no ecrã e volta a rolar quando o valor muda (por exemplo, ao passar de
 * trimestral para anual). O texto real fica sempre disponível para leitores
 * de ecrã; sem JavaScript, mostra-se logo o valor (ver layout). Com `sempre`, rola também nas páginas
 * abertas a partir de outra (as frases das análises, que ficam a meio da página).
 */
export function Rolo({ texto, atraso = 0, className, sempre = false }: { texto: string; atraso?: number; className?: string; sempre?: boolean }) {
  const [rolou, setRolou] = useState(() => hidratado && !sempre);
  const [primeira, setPrimeira] = useState(() => !hidratado || sempre);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    hidratado = true;
    if (!el || rolou) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setRolou(true);
      setPrimeira(false);
      return;
    }
    const io = new IntersectionObserver(
      (e) => {
        if (!e[0].isIntersecting) return;
        io.disconnect();
        requestAnimationFrame(() => requestAnimationFrame(() => setRolou(true)));
        window.setTimeout(() => setPrimeira(false), atraso + 1600);
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
    // Só na montagem: depois disso, mudanças de valor rolam pela transição CSS.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const chars = [...texto];
  const n = chars.length;
  return (
    <span ref={ref} className={`rolo${className ? ` ${className}` : ""}`} data-rolar={rolou ? undefined : ""}>
      <span className="sr-only">{texto}</span>
      <span aria-hidden="true">
        {chars.map((ch, i) => {
          const chave = `p${n - 1 - i}`;
          const atrasoCar = primeira ? atraso + i * 55 : i * 22;
          if (ch >= "0" && ch <= "9") {
            return (
              <span key={chave} className="rolo-d">
                <span className="rolo-medida">{ch}</span>
                <span className="rolo-janela">
                  <span className="rolo-fita" style={{ "--d": Number(ch), transitionDelay: `${atrasoCar}ms` } as React.CSSProperties}>
                    {FITA.map((f, k) => <span key={k}>{f}</span>)}
                  </span>
                </span>
              </span>
            );
          }
          return (
            <span key={chave} className="rolo-c" style={{ transitionDelay: `${atrasoCar}ms` }}>{ch !== " " ? ch : /\p{L}/u.test(`${chars[i - 1] ?? ""}${chars[i + 1] ?? ""}`) ? "\u00a0" : "\u202f"}</span>
          );
        })}
      </span>
    </span>
  );
}
