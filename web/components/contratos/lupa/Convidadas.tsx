"use client";

/** As consultas prévias em que a mesma entidade convidou sempre as mesmas empresas e ganhou sempre a mesma, em todo o país. */
import { useState } from "react";

import type { MesmasConvidadas } from "@/lib/sinaisTipos";

import { Grupo } from "./Provas";

export interface CasoConvidadas { entidade: [string, string]; g: MesmasConvidadas }
const PASSO = 6;
const abrir = (k: string) => window.dispatchEvent(new CustomEvent("lupa:abrir", { detail: { t: "e", k } }));

export function Convidadas({ porNumero, porValor }: { porNumero: CasoConvidadas[]; porValor: CasoConvidadas[] }) {
  const [valor, setValor] = useState(false);
  const [ver, setVer] = useState(PASSO);
  const lista = valor ? porValor : porNumero;
  return (
    <div className="prv-pais">
      <div className="es-opcoes es-lado" role="group" aria-label="Ordem"><button type="button" aria-pressed={!valor} onClick={() => { setValor(false); setVer(PASSO); }}>Mais consultas</button><button type="button" aria-pressed={valor} onClick={() => { setValor(true); setVer(PASSO); }}>Maior valor</button></div>
      <div className="prv-lista">{lista.slice(0, ver).map(({ entidade, g }) => <Grupo key={`${entidade[0]}${g.contratos[0]?.[0]}`} g={g} entidade={<button type="button" onClick={() => abrir(entidade[0])}>{entidade[1]}</button>} />)}</div>
      {lista.length > ver && <button type="button" className="es-mais" data-sem-imagem="" onClick={() => setVer(ver + PASSO * 2)}>Ver mais casos</button>}
    </div>
  );
}
