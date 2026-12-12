"use client";

/**
 * Caixa de escrever com lista: escreve-se parte do nome (sem acentos nem maiúsculas) e a lista
 * mostra só as opções que correspondem; a seta abre a lista toda. Teclado: setas para percorrer,
 * Enter para escolher, Escape para desistir (volta à opção que estava escolhida).
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";

export interface OpcaoProcura { valor: string; rotulo: string; grupo?: string }

const norm = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export function CaixaProcura({ rotulo, opcoes, valor, onMudar, placeholder }: {
  rotulo: string;
  opcoes: OpcaoProcura[];
  valor: string;
  onMudar: (valor: string) => void;
  placeholder?: string;
}) {
  const id = useId();
  const atual = opcoes.find((o) => o.valor === valor);
  const [texto, setTexto] = useState(atual?.rotulo ?? "");
  const [aberto, setAberto] = useState(false);
  const [filtrar, setFiltrar] = useState(false);
  const [ativo, setAtivo] = useState(0);
  const caixa = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const raiz = useRef<HTMLDivElement>(null);

  // A opção escolhida muda de fora (mapa, ligação): o texto acompanha
  useEffect(() => { if (!aberto) setTexto(atual?.rotulo ?? ""); }, [atual?.rotulo, aberto]);

  const visiveis = useMemo(() => {
    const f = filtrar ? norm(texto) : "";
    if (!f) return opcoes;
    const comeca = opcoes.filter((o) => norm(o.rotulo).startsWith(f));
    const contem = opcoes.filter((o) => !norm(o.rotulo).startsWith(f) && (norm(o.rotulo).includes(f) || norm(o.grupo ?? "").startsWith(f)));
    return [...comeca, ...contem];
  }, [opcoes, texto, filtrar]);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => { if (raiz.current && !raiz.current.contains(e.target as Node)) fechar(); };
    document.addEventListener("pointerdown", fora);
    return () => document.removeEventListener("pointerdown", fora);
  });

  // A opção ativa fica sempre à vista
  useEffect(() => {
    if (!aberto) return;
    lista.current?.querySelector<HTMLElement>(`[data-i="${ativo}"]`)?.scrollIntoView({ block: "nearest" });
  }, [ativo, aberto]);

  const abrir = (todas: boolean) => {
    setFiltrar(!todas);
    setAberto(true);
    const i = todas ? Math.max(0, opcoes.findIndex((o) => o.valor === valor)) : 0;
    setAtivo(i);
  };
  const fechar = () => { setAberto(false); setFiltrar(false); setTexto(atual?.rotulo ?? ""); };
  const escolher = (o: OpcaoProcura) => {
    onMudar(o.valor);
    setTexto(o.rotulo);
    setAberto(false);
    setFiltrar(false);
  };

  const teclas = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!aberto) abrir(true);
      else setAtivo((i) => Math.min(visiveis.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setAtivo((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      if (aberto && visiveis[ativo]) { e.preventDefault(); escolher(visiveis[ativo]); }
    } else if (e.key === "Escape") {
      if (aberto) { e.preventDefault(); fechar(); }
    }
  };

  let grupoAnterior: string | undefined;
  return (
    <div className="sim-combo" ref={raiz} data-aberto={aberto || undefined}>
      <div className="sim-combo-caixa">
        <input
          ref={caixa}
          type="text"
          role="combobox"
          aria-label={rotulo}
          aria-expanded={aberto}
          aria-controls={`${id}-lista`}
          aria-autocomplete="list"
          aria-activedescendant={aberto && visiveis[ativo] ? `${id}-${ativo}` : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          value={texto}
          onFocus={(e) => e.currentTarget.select()}
          onClick={() => { if (!aberto) abrir(true); }}
          onChange={(e) => { setTexto(e.target.value); setFiltrar(true); setAberto(true); setAtivo(0); }}
          onKeyDown={teclas}
          onBlur={() => window.setTimeout(() => { if (!raiz.current?.contains(document.activeElement)) fechar(); }, 120)}
        />
        <button
          type="button"
          className="sim-combo-seta"
          tabIndex={-1}
          aria-label={aberto ? `Fechar a lista de ${rotulo.toLowerCase()}` : `Ver a lista de ${rotulo.toLowerCase()}`}
          onClick={() => { if (aberto) fechar(); else { abrir(true); caixa.current?.focus(); } }}
        >
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
            <path d="M1.5 3.5 5 7l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      {aberto && (
        <ul className="sim-combo-lista" id={`${id}-lista`} role="listbox" aria-label={rotulo} ref={lista}>
          {visiveis.length === 0 && <li className="sim-combo-vazio" role="presentation">Nenhum resultado para «{texto}».</li>}
          {visiveis.map((o, i) => {
            const cabeca = !filtrar && o.grupo && o.grupo !== grupoAnterior ? o.grupo : null;
            grupoAnterior = o.grupo;
            return (
              <li key={o.valor} role="presentation">
                {cabeca && <span className="sim-combo-grupo" aria-hidden="true">{cabeca}</span>}
                <div
                  id={`${id}-${i}`}
                  data-i={i}
                  role="option"
                  aria-selected={o.valor === valor}
                  className="sim-combo-opcao"
                  data-ativo={i === ativo || undefined}
                  onPointerDown={(e) => e.preventDefault()}
                  onPointerEnter={() => setAtivo(i)}
                  onClick={() => escolher(o)}
                >
                  <span>{o.rotulo}</span>
                  {filtrar && o.grupo && <span className="sim-combo-detalhe">{o.grupo}</span>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
