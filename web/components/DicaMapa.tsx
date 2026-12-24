"use client";

/**
 * Nome do país debaixo do ponteiro (ou do dedo, ao tocar), para o mapa da Europa. Lê o
 * atributo data-nome do desenho; nos países sem nome (fora da UE) não mostra nada.
 */
import { useRef, useState } from "react";

export function DicaMapa({ children }: { children: React.ReactNode }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [dica, setDica] = useState<{ nome: string; x: number; y: number; lado: string } | null>(null);

  const mostrar = (e: React.PointerEvent) => {
    const el = caixa.current;
    const nome = (e.target as Element).closest?.("[data-nome]")?.getAttribute("data-nome");
    if (!el || !nome) { setDica(null); return; }
    const r = el.getBoundingClientRect();
    const x = e.clientX - r.left;
    const lado = x < r.width * 0.2 ? " inicio" : x > r.width * 0.8 ? " fim" : "";
    setDica({ nome, x, y: e.clientY - r.top, lado });
  };

  return (
    <div
      ref={caixa}
      className="me-caixa"
      onPointerMove={mostrar}
      onPointerDown={mostrar}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") setDica(null); }}
    >
      {children}
      {dica && (
        <span
          className={`me-dica${dica.lado}`}
          style={{ left: dica.x, top: dica.y }}
          aria-hidden="true"
        >
          {dica.nome}
        </span>
      )}
    </div>
  );
}
