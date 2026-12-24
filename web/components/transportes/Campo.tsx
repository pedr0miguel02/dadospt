"use client";

import { useId, useMemo, useState } from "react";

import type { Lugar } from "./dadosRegiao";
import type { QualPonto } from "./MapaTransportes";

/** Um campo de partida ou de chegada, com sugestões (lugares, paragens, estações) e a escolha no mapa. */
export function Campo({ qual, valor, aoMudar, aoEscolher, sugerir, escolhendo, aoEscolherNoMapa, aoFoco, extra, dica }: {
  qual: QualPonto;
  valor: string;
  aoMudar: (t: string) => void;
  aoEscolher: (l: Lugar) => void;
  sugerir: (t: string) => Lugar[];
  escolhendo?: boolean;
  /** Sem ela, não há o botão de escolher no mapa */
  aoEscolherNoMapa?: () => void;
  aoFoco: () => void;
  extra?: React.ReactNode;
  dica?: string;
}) {
  const [aberta, setAberta] = useState(false);
  const [ativa, setAtiva] = useState(0);
  const lista = useMemo(() => (aberta ? sugerir(valor) : []), [aberta, valor, sugerir]);
  const id = useId();
  const escolher = (l: Lugar) => { aoEscolher(l); setAberta(false); };
  return (
    <div className="tr-campo">
      <span className={`tr-campo-marca tr-marca-${qual}`} aria-hidden="true" />
      <div className="tr-campo-entrada">
        <input
          type="text"
          role="combobox"
          aria-label={qual === "origem" ? "Partida" : "Chegada"}
          aria-expanded={lista.length > 0}
          aria-controls={id}
          aria-autocomplete="list"
          aria-activedescendant={lista.length ? `${id}-${ativa}` : undefined}
          placeholder={dica ?? (qual === "origem" ? "Partida: lugar, paragem ou estação" : "Chegada: lugar, paragem ou estação")}
          value={valor}
          autoComplete="off"
          spellCheck={false}
          onFocus={() => { aoFoco(); setAberta(true); }}
          onBlur={() => setTimeout(() => setAberta(false), 150)}
          onChange={(e) => { aoMudar(e.target.value); setAberta(true); setAtiva(0); }}
          onKeyDown={(e) => {
            if (!lista.length) return;
            if (e.key === "ArrowDown") { setAtiva((a) => (a + 1) % lista.length); e.preventDefault(); }
            else if (e.key === "ArrowUp") { setAtiva((a) => (a - 1 + lista.length) % lista.length); e.preventDefault(); }
            else if (e.key === "Enter") { escolher(lista[Math.min(ativa, lista.length - 1)]); e.preventDefault(); }
            else if (e.key === "Escape") setAberta(false);
          }}
        />
        {lista.length > 0 && (
          <ul id={id} role="listbox" className="tr-sugestoes" aria-label="Sugestões">
            {lista.map((l, k) => (
              <li key={l.chave} id={`${id}-${k}`} role="option" aria-selected={k === ativa} onMouseDown={(e) => { e.preventDefault(); escolher(l); }}>
                <b>{l.nome}</b><small>{l.detalhe}</small>
              </li>
            ))}
          </ul>
        )}
      </div>
      {extra}
      {aoEscolherNoMapa && <button type="button" className="tr-no-mapa" aria-pressed={escolhendo} onClick={aoEscolherNoMapa} title="Escolher no mapa">
        <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M8 15s5-4.6 5-8.5A5 5 0 0 0 3 6.5C3 10.4 8 15 8 15Z" fill="none" stroke="currentColor" strokeWidth="1.5" /><circle cx="8" cy="6.5" r="1.8" fill="currentColor" /></svg>
        <span>No mapa</span>
      </button>}
    </div>
  );
}
