"use client";

/**
 * Escolha de um país numa lista longa: escreve-se o nome (a lista vai encolhendo) ou percorre-se
 * a lista com o rato, o dedo ou as setas. Segue o padrão "combobox" da WAI-ARIA: o campo guarda
 * o foco e a opção ativa anuncia-se com aria-activedescendant.
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { Info } from "./Info";

export interface OpcaoPais {
  valor: string;
  rotulo: string;
  /** Nome do grupo onde aparece na lista (ex.: "Blocos e regiões", "Países"). */
  grupo: string;
  /** Outras palavras que também encontram a opção, sem aparecerem na lista (ex.: "sem impostos"). */
  extra?: string;
}

export interface TextosEscolha {
  placeholder: string;
  abrir: string;
  fechar: string;
  vazio: string;
}

const TEXTOS_PAIS: TextosEscolha = {
  placeholder: "Escreva ou escolha um país",
  abrir: "Abrir a lista de países",
  fechar: "Fechar a lista de países",
  vazio: "Nenhum país com esse nome.",
};

function normalizar(t: string): string {
  return t.replaceAll("\u2060", "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export function EscolherPais({ opcoes, valor, onEscolher, rotulo, textos = TEXTOS_PAIS, classe = "", info }: {
  opcoes: OpcaoPais[];
  valor: string;
  onEscolher: (valor: string) => void;
  /** Texto do rótulo à esquerda (ex.: "País de destino"). */
  rotulo: string;
  /** Textos da caixa, quando a lista não é de países (ex.: concelhos). */
  textos?: TextosEscolha;
  /** Classe extra (ex.: rótulo por cima e caixa a toda a largura). */
  classe?: string;
  /** Explicação, no ícone "i" ao lado do nome. */
  info?: React.ReactNode;
}) {
  const id = useId();
  const atual = opcoes.find((o) => o.valor === valor);
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState(atual?.rotulo ?? "");
  const [procura, setProcura] = useState("");
  const [ativa, setAtiva] = useState(0);
  const raiz = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLUListElement>(null);

  // Quando o país muda de fora (ex.: clique na tabela), o campo mostra o novo nome.
  useEffect(() => {
    if (!aberto) setTexto(atual?.rotulo ?? "");
  }, [atual, aberto]);

  const filtradas = useMemo(() => {
    const n = normalizar(procura);
    if (!n) return opcoes;
    // Cada palavra escrita tem de aparecer (por qualquer ordem: "gasolina impostos"). Primeiro os
    // nomes que começam pelo que se escreveu, depois aqueles em que cada palavra começa uma
    // palavra do nome, por fim os que as contêm a meio (dentro de cada grupo da lista).
    const pedidas = n.split(/\s+/).filter(Boolean);
    const nivel = (o: OpcaoPais) => {
      const r = normalizar(o.extra ? `${o.rotulo} ${o.extra}` : o.rotulo);
      const palavras = r.split(/[\s(),/-]+/);
      const nome = normalizar(o.rotulo);
      if (nome === n) return -1; // o nome exato primeiro ("Porto" antes de "Porto de Mós")
      if (nome.startsWith(n)) return 0;
      if (pedidas.every((q) => palavras.some((p) => p.startsWith(q)))) return 1;
      return pedidas.every((q) => r.includes(q)) ? 2 : 3;
    };
    return opcoes
      .map((o, i) => ({ o, i, v: nivel(o) }))
      .filter((x) => x.v < 3)
      .sort((a, b) => (a.o.grupo === b.o.grupo ? a.v - b.v || a.i - b.i : a.i - b.i))
      .map((x) => x.o);
  }, [opcoes, procura]);
  const grupos = useMemo(() => {
    const g = new Map<string, OpcaoPais[]>();
    for (const o of filtradas) g.set(o.grupo, [...(g.get(o.grupo) ?? []), o]);
    return [...g.entries()];
  }, [filtradas]);

  const abrir = () => {
    if (aberto) return;
    setAberto(true);
    setProcura("");
    setAtiva(Math.max(0, opcoes.findIndex((o) => o.valor === valor)));
  };
  const fechar = (repor = true) => {
    setAberto(false);
    setProcura("");
    if (repor) setTexto(atual?.rotulo ?? "");
  };
  const escolher = (o: OpcaoPais) => {
    onEscolher(o.valor);
    setTexto(o.rotulo);
    setAberto(false);
    setProcura("");
  };

  // Fechar ao clicar fora
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => { if (raiz.current && !raiz.current.contains(e.target as Node)) fechar(); };
    document.addEventListener("pointerdown", fora);
    return () => document.removeEventListener("pointerdown", fora);
  });

  // A opção ativa fica sempre à vista na lista
  useEffect(() => {
    if (!aberto) return;
    lista.current?.querySelector(`[data-indice="${ativa}"]`)?.scrollIntoView({ block: "nearest" });
  }, [ativa, aberto]);

  const tecla = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!aberto) { abrir(); return; }
      const n = filtradas.length;
      if (n) setAtiva((a) => (e.key === "ArrowDown" ? (a + 1) % n : (a - 1 + n) % n));
    } else if (e.key === "Enter") {
      if (aberto && filtradas[ativa]) { e.preventDefault(); escolher(filtradas[ativa]); }
    } else if (e.key === "Escape") {
      if (aberto) { e.preventDefault(); fechar(); }
    } else if (e.key === "Tab" && aberto) {
      fechar();
    } else if (e.key === "Home" && aberto) {
      setAtiva(0);
    } else if (e.key === "End" && aberto) {
      setAtiva(Math.max(0, filtradas.length - 1));
    }
  };

  let indice = -1;
  return (
    <div className={`escolher-pais ${classe}`.trim()} ref={raiz} data-aberto={aberto || undefined}>
      {info ? (
        <span className="rotulo-com-info">
          <label htmlFor={`${id}-campo`} className="por-uls-rotulo">{rotulo}</label>
          <Info sobre={rotulo.toLowerCase()}>{info}</Info>
        </span>
      ) : (
        <label htmlFor={`${id}-campo`} className="por-uls-rotulo">{rotulo}</label>
      )}
      <div className="escolher-pais-caixa">
        <input
          ref={campo}
          id={`${id}-campo`}
          className="por-uls-lista escolher-pais-campo"
          type="text"
          role="combobox"
          aria-expanded={aberto}
          aria-controls={`${id}-lista`}
          aria-autocomplete="list"
          aria-activedescendant={aberto && filtradas[ativa] ? `${id}-o-${ativa}` : undefined}
          autoComplete="off"
          spellCheck={false}
          value={texto}
          placeholder={textos.placeholder}
          onFocus={(e) => e.currentTarget.select()}
          onClick={abrir}
          onChange={(e) => { setTexto(e.target.value); setProcura(e.target.value); setAtiva(0); if (!aberto) setAberto(true); }}
          onKeyDown={tecla}
        />
        <button
          type="button"
          className="escolher-pais-seta"
          tabIndex={-1}
          aria-label={aberto ? textos.fechar : textos.abrir}
          onClick={() => {
            if (aberto) { fechar(); return; }
            abrir();
            // No telemóvel a seta abre só a lista, sem o teclado por cima dela.
            if (!window.matchMedia("(pointer: coarse)").matches) campo.current?.focus();
          }}
        >
          <svg width="12" height="12" viewBox="0 0 10 10" aria-hidden="true">
            <path d="M1.5 3.5 5 7l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {/* O rato não tira o foco ao campo; no toque, a escolha faz-se no clique (o iPhone não o
            envia se o toque for cancelado), e fecha-se ao tocar fora ou com Tab/Esc. */}
        {/* Fechada, a lista fica vazia: as opções só se desenham quando se abre (há listas com centenas). */}
        <ul className="escolher-pais-lista" id={`${id}-lista`} role="listbox" aria-label={rotulo} ref={lista} hidden={!aberto} onMouseDown={(e) => e.preventDefault()}>
          {aberto && grupos.map(([g, os]) => (
            <li key={g} role="presentation">
              <span className="escolher-pais-grupo" id={`${id}-g-${g}`}>{g}</span>
              <ul role="group" aria-labelledby={`${id}-g-${g}`}>
                {os.map((o) => {
                  indice += 1;
                  const i = indice;
                  return (
                    <li
                      key={o.valor}
                      id={`${id}-o-${i}`}
                      data-indice={i}
                      role="option"
                      aria-selected={o.valor === valor}
                      data-ativa={i === ativa || undefined}
                      onClick={() => escolher(o)}
                      onPointerMove={() => setAtiva(i)}
                    >
                      {o.rotulo}
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
          {aberto && filtradas.length === 0 && <li className="escolher-pais-vazio" role="presentation">{textos.vazio}</li>}
        </ul>
      </div>
    </div>
  );
}
