"use client";

/**
 * O mapa da região com três vistas: o desenho, o satélite de dia e a Terra à noite (luzes das cidades). As
 * imagens (NASA, no mesmo enquadramento do desenho; scripts/extras-paises.py) só se pedem quando se escolhem.
 */
import { useState } from "react";

type Vista = "mapa" | "dia" | "noite";
const VISTAS: { v: Vista; nome: string }[] = [{ v: "mapa", nome: "Mapa" }, { v: "dia", nome: "Satélite" }, { v: "noite", nome: "À noite" }];

export function VistasRegiao({ codigo, nome, children }: { codigo: string; nome: string; children: React.ReactNode }) {
  const [vista, setVista] = useState<Vista>("mapa");
  const [vistas, setVistas] = useState<Set<Vista>>(new Set());
  const escolher = (v: Vista) => {
    setVista(v);
    if (v !== "mapa") setVistas((s) => new Set(s).add(v));
  };
  return (
    <div className="pp-regiao-quadro" data-vista={vista}>
      {/* As duas imagens ficam carregadas depois da primeira vez, para trocar sem esperar */}
      {(["dia", "noite"] as const).filter((v) => vistas.has(v)).map((v) => (
        <img
          key={v}
          className="pp-sat"
          data-camada={v}
          src={`/paises/satelite/${codigo}-${v}.webp`}
          alt={v === "dia" ? `${nome} visto de satélite, de dia` : `${nome} visto de satélite, à noite: as luzes das cidades`}
          width={1200}
          height={900}
          decoding="async"
        />
      ))}
      {children}
      <div className="pp-vistas" role="radiogroup" aria-label="Vista do mapa">
        {VISTAS.map((x) => (
          <button key={x.v} type="button" role="radio" aria-checked={vista === x.v} onClick={() => escolher(x.v)}>{x.nome}</button>
        ))}
      </div>
    </div>
  );
}
