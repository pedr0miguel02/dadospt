"use client";

import { useEffect, useId, useRef, useState } from "react";

import { BandeiraPais, temBandeira } from "./BandeiraPais";

interface Opcao { id: string; rotulo: string }

/** Textos da lista: por omissão, para países; outras listas (categorias) passam os seus. */
export interface TextosLista {
  dialogo: string;
  procurar: string;
  cheio: (maximo: number) => string;
  ajuda: (maximo: number) => string;
  vazio: string;
}

const TEXTOS_PAISES: TextosLista = {
  dialogo: "Escolher países para comparar",
  procurar: "Procurar país",
  cheio: (m) => `Máximo de ${m} países em simultâneo. Retire um para acrescentar outro.`,
  ajuda: (m) => `Pode acrescentar até ${m} países em simultâneo.`,
  vazio: "Nenhum país com esse nome.",
};

export const TEXTOS_CATEGORIAS: TextosLista = {
  dialogo: "Escolher categorias para comparar",
  procurar: "Procurar categoria",
  cheio: (m) => `Máximo de ${m} categorias em simultâneo. Retire uma para acrescentar outra.`,
  ajuda: (m) => `Pode acrescentar até ${m} categorias em simultâneo.`,
  vazio: "Nenhuma categoria com esse nome.",
};

/** Tira acentos para procurar "Polonia" e encontrar "Polónia". */
function normalizar(t: string): string {
  return t.replaceAll("\u2060", "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/**
 * Lista dos outros países da UE para juntar ao gráfico. Abre por baixo do botão,
 * com o aspeto das outras listas pendentes do site (o do menu Temas), deixa
 * procurar pelo nome e escolher vários seguidos (até ao máximo).
 */
export function EscolherPaises({ opcoes, escolhidos, cor, maximo, onEscolher, rotulo = "Outros países da UE", textos = TEXTOS_PAISES, ordem }: {
  opcoes: Opcao[];
  /** Manter a ordem das opções (ex.: pelo peso no total), com esta nota; sem ela, por ordem alfabética. */
  ordem?: string;
  escolhidos: Set<string>;
  cor: (id: string) => string | undefined;
  maximo: number;
  onEscolher: (id: string) => void;
  rotulo?: string;
  textos?: TextosLista;
}) {
  const [aberto, setAberto] = useState(false);
  const [procura, setProcura] = useState("");
  const raiz = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const painel = useRef<HTMLDivElement>(null);
  // Se a lista não couber à direita do botão (botão perto da margem), abre para a esquerda.
  // Mesmo fechada, uma lista fora do ecrã fazia a página deslizar para o lado.
  const [aDireita, setADireita] = useState(false);
  useEffect(() => {
    const medir = () => {
      const r = raiz.current?.getBoundingClientRect();
      const w = painel.current?.offsetWidth ?? 0;
      setADireita(!!r && r.left + w > document.documentElement.clientWidth - 16);
    };
    medir();
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, []);
  const id = useId();
  const cheio = [...escolhidos].filter((x) => opcoes.some((o) => o.id === x)).length >= maximo;

  useEffect(() => {
    if (!aberto) return;
    const t = window.setTimeout(() => campo.current?.focus(), 60);
    const fora = (e: PointerEvent) => { if (raiz.current && !raiz.current.contains(e.target as Node)) setAberto(false); };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setAberto(false); raiz.current?.querySelector<HTMLButtonElement>(".lista-botao")?.focus(); }
    };
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", tecla);
    return () => { window.clearTimeout(t); document.removeEventListener("pointerdown", fora); document.removeEventListener("keydown", tecla); };
  }, [aberto]);

  const n = normalizar(procura.trim());
  const filtradas = opcoes.filter((o) => normalizar(o.rotulo).includes(n));
  const lista = ordem ? filtradas : filtradas.sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt"));

  return (
    <div className={`lista-pendente escolher-paises${textos === TEXTOS_PAISES ? "" : " escolher-categorias"}`} data-aberto={aberto || undefined} ref={raiz}>
      <button type="button" className="lista-botao" aria-expanded={aberto} aria-controls={id} onClick={() => setAberto((a) => !a)}>
        <span className="lista-botao-valor">{rotulo}</span>
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M1.5 3.5 5 7l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div className="lista-painel escolher-painel" ref={painel} data-lado={aDireita ? "direita" : undefined} id={id} inert={!aberto} role="dialog" aria-label={textos.dialogo}>
        <input
          ref={campo}
          type="search"
          className="escolher-procura"
          placeholder={textos.procurar}
          value={procura}
          onChange={(e) => setProcura(e.target.value)}
          aria-label={textos.procurar}
        />
        <p className="escolher-ajuda" aria-live="polite">
          {cheio ? textos.cheio(maximo) : textos.ajuda(maximo)}
          {ordem ? ` ${ordem}` : ""}
        </p>
        <ul className="escolher-lista">
          {lista.map((o, i) => {
            const on = escolhidos.has(o.id);
            const c = cor(o.id);
            return (
              <li key={o.id} style={{ "--i": i } as React.CSSProperties}>
                <button type="button" aria-pressed={on} disabled={!on && cheio} onClick={() => onEscolher(o.id)}>
                  <span className="escolher-marca" style={on && c ? { background: c, borderColor: c } : undefined} aria-hidden="true">
                    {on && <svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 5.2 4.2 7.4 8 3" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                  </span>
                  {textos === TEXTOS_PAISES && temBandeira(o.id) && <BandeiraPais pais={o.id} largura={18} />}
                  {o.rotulo}
                </button>
              </li>
            );
          })}
          {lista.length === 0 && <li className="escolher-vazio">{textos.vazio}</li>}
        </ul>
      </div>
    </div>
  );
}
