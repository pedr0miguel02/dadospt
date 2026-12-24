"use client";

/**
 * Escolha de um período numa lista longa: setas para o anterior e o seguinte e, no meio, uma
 * caixa que abre a lista (a mais recente primeiro, agrupada por ano nos dados mensais,
 * trimestrais e semestrais). Segue o padrão "combobox só de escolha" da WAI-ARIA: a caixa guarda
 * o foco e a opção ativa anuncia-se com aria-activedescendant. Escrever um ano salta para ele.
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";

export interface OpcaoPeriodo {
  valor: string;
  /** Nome completo (na caixa e para os leitores de ecrã), ex.: "set. 2026". */
  rotulo: string;
  /** Ano, quando a lista se agrupa por ano. */
  grupo?: string;
  /** Nome dentro do grupo, ex.: "setembro". */
  curto?: string;
}

const normalizar = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function SeletorPeriodo({ legenda, opcoes, valor, onMudar }: {
  legenda: string;
  /** Do mais antigo para o mais recente. */
  opcoes: OpcaoPeriodo[];
  valor: string;
  onMudar: (v: string) => void;
}) {
  const id = useId();
  const i = opcoes.findIndex((o) => o.valor === valor);
  const anterior = i > 0 ? opcoes[i - 1] : null;
  const seguinte = i >= 0 && i < opcoes.length - 1 ? opcoes[i + 1] : null;
  const atual = i >= 0 ? opcoes[i] : null;

  const lista = useMemo(() => [...opcoes].reverse(), [opcoes]);
  const grupos = useMemo(() => {
    const g: { nome: string | null; itens: { o: OpcaoPeriodo; k: number }[] }[] = [];
    lista.forEach((o, k) => {
      const nome = o.grupo ?? null;
      if (!g.length || g[g.length - 1].nome !== nome) g.push({ nome, itens: [] });
      g[g.length - 1].itens.push({ o, k });
    });
    return g;
  }, [lista]);

  const [aberto, setAberto] = useState(false);
  const [ativa, setAtiva] = useState(0);
  const raiz = useRef<HTMLDivElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const ul = useRef<HTMLUListElement>(null);
  const escrito = useRef({ texto: "", ate: 0 });
  const centrar = useRef(false);

  const indiceAtual = Math.max(0, lista.findIndex((o) => o.valor === valor));
  const abrir = (k = indiceAtual) => {
    setAtiva(k);
    centrar.current = true;
    setAberto(true);
  };
  const fechar = () => setAberto(false);
  const escolher = (k: number) => {
    const o = lista[k];
    if (o && o.valor !== valor) onMudar(o.valor);
    setAberto(false);
    caixa.current?.focus();
  };

  // Fechar ao tocar ou clicar fora
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => { if (raiz.current && !raiz.current.contains(e.target as Node)) setAberto(false); };
    document.addEventListener("pointerdown", fora);
    return () => document.removeEventListener("pointerdown", fora);
  }, [aberto]);

  // A opção ativa fica à vista dentro da lista (sem mexer na página); ao abrir, a escolhida fica ao meio
  useEffect(() => {
    if (!aberto || !ul.current) return;
    const el = ul.current.querySelector<HTMLElement>(`[data-indice="${ativa}"]`);
    if (!el) return;
    const caixaLista = ul.current;
    if (centrar.current) {
      caixaLista.scrollTop = el.offsetTop - caixaLista.clientHeight / 2 + el.offsetHeight / 2;
      centrar.current = false;
    } else if (el.offsetTop < caixaLista.scrollTop) {
      caixaLista.scrollTop = el.offsetTop - 6;
    } else if (el.offsetTop + el.offsetHeight > caixaLista.scrollTop + caixaLista.clientHeight) {
      caixaLista.scrollTop = el.offsetTop + el.offsetHeight - caixaLista.clientHeight + 6;
    }
  }, [ativa, aberto]);

  const procurar = (letra: string) => {
    const agora = Date.now();
    const e = escrito.current;
    e.texto = (agora < e.ate ? e.texto : "") + normalizar(letra);
    e.ate = agora + 700;
    const k = lista.findIndex((o) => normalizar(o.rotulo).startsWith(e.texto));
    const k2 = k >= 0 ? k : lista.findIndex((o) => normalizar(o.rotulo).includes(e.texto));
    if (k2 < 0) return;
    if (aberto) setAtiva(k2);
    else abrir(k2);
  };

  const tecla = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const n = lista.length;
    if (!aberto) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); abrir(); }
      else if (e.key === "Home") { e.preventDefault(); abrir(0); }
      else if (e.key === "End") { e.preventDefault(); abrir(n - 1); }
      else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) procurar(e.key);
      return;
    }
    switch (e.key) {
      case "ArrowDown": e.preventDefault(); setAtiva((a) => Math.min(n - 1, a + 1)); break;
      case "ArrowUp": e.preventDefault(); setAtiva((a) => Math.max(0, a - 1)); break;
      case "PageDown": e.preventDefault(); setAtiva((a) => Math.min(n - 1, a + 10)); break;
      case "PageUp": e.preventDefault(); setAtiva((a) => Math.max(0, a - 10)); break;
      case "Home": e.preventDefault(); setAtiva(0); break;
      case "End": e.preventDefault(); setAtiva(n - 1); break;
      case "Enter": case " ": e.preventDefault(); escolher(ativa); break;
      case "Escape": e.preventDefault(); fechar(); break;
      case "Tab": fechar(); break;
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) procurar(e.key);
    }
  };

  return (
    <div className="seletor-periodo" ref={raiz} data-aberto={aberto || undefined}>
      <span className="seletor-periodo-legenda" id={`${id}-legenda`}>{legenda}</span>
      <div className="seletor-periodo-grupo">
        <button
          type="button"
          className="seletor-periodo-seta"
          onClick={() => anterior && onMudar(anterior.valor)}
          disabled={!anterior}
          aria-label={anterior ? `Anterior: ${anterior.rotulo}` : "Não há período anterior"}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.5 5.5 8l4.5 4.5" /></svg>
        </button>
        <div className="seletor-periodo-escolha">
          <div
            ref={caixa}
            className="seletor-periodo-caixa"
            role="combobox"
            tabIndex={0}
            aria-labelledby={`${id}-legenda ${id}-valor`}
            aria-haspopup="listbox"
            aria-expanded={aberto}
            aria-controls={`${id}-lista`}
            aria-activedescendant={aberto ? `${id}-o-${ativa}` : undefined}
            onClick={() => (aberto ? fechar() : abrir())}
            onKeyDown={tecla}
          >
            <span id={`${id}-valor`}>{atual?.rotulo ?? ""}</span>
            <svg viewBox="0 0 10 10" aria-hidden="true">
              <path d="M1.5 3.5 5 7l3.5-3.5" />
            </svg>
          </div>
          {/* O rato não tira o foco à caixa; a escolha faz-se no clique. */}
          <ul
            className="seletor-periodo-lista"
            id={`${id}-lista`}
            role="listbox"
            aria-labelledby={`${id}-legenda`}
            ref={ul}
            hidden={!aberto}
            onMouseDown={(e) => e.preventDefault()}
          >
            {grupos.map((g, gi) =>
              g.nome === null ? (
                g.itens.map(({ o, k }) => (
                  <Opcao key={o.valor} id={`${id}-o-${k}`} k={k} texto={o.rotulo} rotulo={o.rotulo}
                    escolhida={o.valor === valor} ativa={k === ativa} onEscolher={escolher} onAtivar={setAtiva} />
                ))
              ) : (
                <li key={`g-${g.nome}-${gi}`} role="presentation">
                  <span className="seletor-periodo-ano" id={`${id}-g-${gi}`} aria-hidden="true">{g.nome}</span>
                  <ul role="group" aria-labelledby={`${id}-g-${gi}`}>
                    {g.itens.map(({ o, k }) => (
                      <Opcao key={o.valor} id={`${id}-o-${k}`} k={k} texto={o.curto ?? o.rotulo} rotulo={o.rotulo}
                        escolhida={o.valor === valor} ativa={k === ativa} onEscolher={escolher} onAtivar={setAtiva} />
                    ))}
                  </ul>
                </li>
              ),
            )}
          </ul>
        </div>
        <button
          type="button"
          className="seletor-periodo-seta"
          onClick={() => seguinte && onMudar(seguinte.valor)}
          disabled={!seguinte}
          aria-label={seguinte ? `Seguinte: ${seguinte.rotulo}` : "Não há período seguinte"}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5 10.5 8 6 12.5" /></svg>
        </button>
      </div>
    </div>
  );
}

function Opcao({ id, k, texto, rotulo, escolhida, ativa, onEscolher, onAtivar }: {
  id: string; k: number; texto: string; rotulo: string; escolhida: boolean; ativa: boolean;
  onEscolher: (k: number) => void; onAtivar: (k: number) => void;
}) {
  return (
    <li
      id={id}
      role="option"
      data-indice={k}
      aria-selected={escolhida}
      aria-label={texto === rotulo ? undefined : rotulo}
      data-ativa={ativa || undefined}
      onClick={() => onEscolher(k)}
      onPointerMove={() => { if (!ativa) onAtivar(k); }}
    >
      {texto}
    </li>
  );
}
