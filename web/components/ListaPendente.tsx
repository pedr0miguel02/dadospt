"use client";

/**
 * Lista pendente com o mesmo aspeto e o mesmo movimento do menu "Temas" do
 * cabeçalho: o botão com a seta que roda, o painel que se desenrola de cima para
 * baixo e as opções que entram em cascata. Serve para escolher uma opção (ordem,
 * indicador...). Fecha ao escolher, ao carregar fora dela ou com Escape.
 *
 * Teclado: Enter, Espaço ou seta para baixo abrem e levam à opção escolhida; as
 * setas, Home e End percorrem as opções; Enter ou Espaço escolhem; Escape e Tab
 * fecham.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

import { IconeTema } from "./IconeTema";

export interface OpcaoLista {
  valor: string;
  rotulo: string;
  /** Opções com o mesmo grupo aparecem juntas, sob o nome do grupo. */
  grupo?: string;
  /** Tema cujo pictograma acompanha o nome do grupo. */
  iconeGrupo?: string;
  /** Linha mais pequena por baixo do nome (ex.: periodicidade e último período). */
  detalhe?: string;
}

export function ListaPendente({ rotulo, opcoes, valor, onMudar, classe = "", mostrarRotulo = true, procurar = false, desativada = false, vazio = "" }: {
  rotulo: string;
  opcoes: OpcaoLista[];
  valor: string;
  onMudar: (valor: string) => void;
  classe?: string;
  /** Mostra o rótulo antes do valor escolhido no botão (ex.: "Ordenar: Por tema"). */
  mostrarRotulo?: boolean;
  /** Com uma caixa para escrever e filtrar as opções (listas compridas: concelhos, freguesias...). */
  procurar?: boolean;
  desativada?: boolean;
  /** Texto do botão quando nenhuma opção está escolhida (listas que só servem para abrir outra página). */
  vazio?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [filtro, setFiltro] = useState("");
  const caixa = useRef<HTMLInputElement>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const id = useId();
  const atual = opcoes.find((o) => o.valor === valor);

  const painel = useRef<HTMLDivElement>(null);
  // O painel abre por baixo do botão; se passar da margem do ecrã, desliza para dentro
  // (também fechado, para não alargar a página no telemóvel)
  useLayoutEffect(() => {
    const ajustar = () => {
      const el = painel.current;
      if (!el) return;
      el.dataset.pronto = ""; // antes disto, o painel fechado nem ocupa lugar (ver .lista-painel)
      el.style.translate = "";
      const r = el.getBoundingClientRect();
      const largura = document.documentElement.clientWidth;
      let d = 0;
      if (r.right > largura - 16) d = largura - 16 - r.right;
      if (r.left + d < 16) d = 16 - r.left;
      if (d) el.style.translate = `${Math.round(d)}px 0`;
    };
    ajustar();
    window.addEventListener("resize", ajustar);
    return () => window.removeEventListener("resize", ajustar);
  }, [aberto, opcoes, filtro, valor]);

  const opcoesDom = () => [...(raiz.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])];
  const focar = (i: number) => {
    const l = opcoesDom();
    l[Math.max(0, Math.min(l.length - 1, i))]?.focus();
  };

  useEffect(() => {
    if (!aberto) return;
    // Leva o foco para a caixa de procura, ou para a opção escolhida, quando o painel acaba de abrir
    const t = window.setTimeout(() => {
      if (caixa.current) { caixa.current.focus(); return; }
      const l = opcoesDom();
      const k = l.findIndex((el) => el.getAttribute("aria-selected") === "true");
      l[k >= 0 ? k : 0]?.focus({ preventScroll: false });
    }, 30);
    const fora = (e: PointerEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) setAberto(false);
    };
    document.addEventListener("pointerdown", fora);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("pointerdown", fora);
    };
  }, [aberto]);

  useEffect(() => { if (!aberto) setFiltro(""); }, [aberto]);

  const escolher = (v: string) => {
    onMudar(v);
    setAberto(false);
    botao.current?.focus();
  };

  const teclasBotao = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setAberto(true);
    } else if (e.key === "Escape" && aberto) {
      e.preventDefault();
      setAberto(false);
    }
  };

  const teclasPainel = (e: React.KeyboardEvent) => {
    const l = opcoesDom();
    const i = l.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") focar(i + 1);
    else if (e.key === "ArrowUp") focar(i - 1);
    else if (e.key === "Home") focar(0);
    else if (e.key === "End") focar(l.length - 1);
    else if (e.key === "Escape") { setAberto(false); botao.current?.focus(); }
    else if (e.key === "Tab") { setAberto(false); return; }
    else return;
    e.preventDefault();
  };

  // Filtrar (sem acentos nem maiúsculas) e agrupar mantendo a ordem de chegada
  const norm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const f = norm(filtro.trim());
  const visiveis = f ? opcoes.filter((o) => norm(`${o.rotulo} ${o.detalhe ?? ""}`).includes(f) || norm(o.grupo ?? "").startsWith(f)) : opcoes;
  const grupos: { nome?: string; icone?: string; itens: OpcaoLista[] }[] = [];
  for (const o of visiveis) {
    const g = grupos.find((x) => x.nome === o.grupo);
    if (g) g.itens.push(o);
    else grupos.push({ nome: o.grupo, icone: o.iconeGrupo, itens: [o] });
  }
  let n = 0;

  return (
    <div className={`lista-pendente ${classe}`} data-aberto={aberto || undefined} ref={raiz}>
      <button
        ref={botao}
        type="button"
        className="lista-botao"
        aria-haspopup="listbox"
        aria-expanded={aberto}
        aria-controls={id}
        aria-label={mostrarRotulo ? undefined : `${rotulo}: ${atual?.rotulo ?? vazio}`}
        disabled={desativada}
        onClick={() => setAberto((a) => !a)}
        onKeyDown={teclasBotao}
      >
        {mostrarRotulo && <span className="lista-botao-rotulo">{rotulo}</span>}
        {mostrarRotulo && " "}
        <span className="lista-botao-valor">{atual?.rotulo ?? vazio}</span>
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M1.5 3.5 5 7l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div ref={painel} className="lista-painel" id={id} role="listbox" aria-label={rotulo} inert={!aberto} onKeyDown={teclasPainel}>
        {procurar && (
          <div className="lista-procurar">
            <input
              ref={caixa}
              type="search"
              value={filtro}
              placeholder="Escreva para procurar"
              aria-label={`Procurar ${rotulo.toLowerCase()}`}
              onChange={(e) => setFiltro(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); e.stopPropagation(); focar(0); }
                else if (e.key === "Enter") { e.preventDefault(); const p = visiveis[0]; if (p) escolher(p.valor); }
                else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setAberto(false); botao.current?.focus(); }
                else if (e.key === "Home" || e.key === "End") e.stopPropagation();
              }}
            />
          </div>
        )}
        {procurar && visiveis.length === 0 && <p className="lista-vazia">Nenhuma opção com «{filtro}».</p>}
        {grupos.map((g, gi) => (
          <div key={g.nome ?? gi} className="lista-grupo" role={g.nome ? "group" : undefined} aria-label={g.nome}>
            {g.nome && (
              <p className="lista-grupo-nome" aria-hidden="true">
                {g.icone && <IconeTema tema={g.icone} tamanho={18} />}
                {g.nome}
              </p>
            )}
            <ul>
              {g.itens.map((o) => (
                <li key={o.valor} style={{ "--i": Math.min(n++, 24) } as React.CSSProperties}>
                  <div
                    role="option"
                    tabIndex={-1}
                    aria-selected={o.valor === valor}
                    className="lista-opcao"
                    onClick={() => escolher(o.valor)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        escolher(o.valor);
                      }
                    }}
                  >
                    {o.detalhe ? (
                      <span className="lista-opcao-texto">
                        <span className="lista-opcao-nome">{o.rotulo}</span>
                        <span className="lista-opcao-detalhe">{o.detalhe}</span>
                      </span>
                    ) : (
                      <span className="lista-opcao-nome">{o.rotulo}</span>
                    )}
                    {o.valor === valor && (
                      <svg className="lista-opcao-certo" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                        <path d="M3 7.4 5.8 10 11 4.2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
