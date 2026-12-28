"use client";

/**
 * Uma lista de opções. As curtas usam a lista do navegador; nas compridas (países, concelhos, hospitais) escreve-se
 * na própria caixa, vê-se o que se escreve e a lista vai encolhendo. Substitui um <select> sem mexer na arrumação da
 * página: a caixa é um só elemento e a lista abre por cima de tudo, sem ser cortada pelo cartão onde está.
 *
 * Teclado (padrão «combobox» da WAI-ARIA): escrever abre a lista, setas para percorrer, Enter para escolher,
 * Escape para sair sem mudar nada.
 */
import { Fragment, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";

import { useEscolhaCopiada } from "@/lib/escolhaCopiada";
import { filtrarOpcoes } from "@/lib/filtrarOpcoes.mjs";

export interface OpcaoLista {
  valor: string;
  rotulo: string;
  /** Nome do grupo onde aparece na lista; ao escrevê-lo, aparecem todas as opções do grupo. */
  grupo?: string;
  /** Pequena imagem antes do nome (ex.: a bandeira). */
  icone?: React.ReactNode;
}

/** A partir daqui a lista já não cabe à vista de uma vez e compensa escrever. */
const CURTA = 12;

interface Props {
  opcoes: OpcaoLista[];
  valor: string;
  onEscolher: (valor: string) => void;
  /** O nome da caixa, para quem usa leitor de ecrã (o mesmo que está escrito ao lado dela). */
  rotulo: string;
  /** O que a caixa diz quando não há nada escolhido (ex.: «Escolha um país»). */
  convite?: string;
  /** Para listas compridas cujas opções só chegam depois de a página abrir. */
  longa?: boolean;
  id?: string;
  className?: string;
}

export function ListaEscolha(p: Props) {
  // Uma lista que já foi comprida não volta a ser curta: trocava a caixa a meio da escolha
  const [comprida, setComprida] = useState(p.longa || p.opcoes.length > CURTA);
  if (!comprida && p.opcoes.length > CURTA) setComprida(true);
  return comprida ? <Escrever {...p} /> : <Curta {...p} />;
}

function porGrupos(opcoes: OpcaoLista[]): [string, OpcaoLista[]][] {
  const g = new Map<string, OpcaoLista[]>();
  for (const o of opcoes) {
    const l = g.get(o.grupo ?? "");
    if (l) l.push(o); else g.set(o.grupo ?? "", [o]);
  }
  return [...g];
}

function Curta({ opcoes, valor, onEscolher, rotulo, convite, id, className }: Props) {
  const linha = (o: OpcaoLista) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>;
  return (
    <select id={id} className={className} value={valor} aria-label={rotulo} onChange={(e) => onEscolher(e.target.value)}>
      {convite && <option value="">{convite}</option>}
      {porGrupos(opcoes).map(([g, os]) => (g ? <optgroup key={g} label={g}>{os.map(linha)}</optgroup> : <Fragment key="">{os.map(linha)}</Fragment>))}
    </select>
  );
}

function Escrever({ opcoes, valor, onEscolher, rotulo, convite, id, className }: Props) {
  const proprio = useId();
  const atual = opcoes.find((o) => o.valor === valor);
  const [aberta, setAberta] = useState(false);
  const [escrito, setEscrito] = useState("");
  const [ativa, setAtiva] = useState(0);
  const campo = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  useEscolhaCopiada(campo, onEscolher);

  const visiveis = useMemo(() => porGrupos(filtrarOpcoes(opcoes, escrito)), [opcoes, escrito]);
  const seguidas = useMemo(() => visiveis.flatMap(([, os]) => os), [visiveis]);
  // A largura da caixa é a do nome mais comprido (a medida do navegador conta com letras mais largas do que as do texto)
  const letras = useMemo(() => Math.min(32, Math.max(9, Math.ceil(0.82 * Math.max((convite ?? "").length, ...opcoes.map((o) => o.rotulo.length))))), [opcoes, convite]);

  const abrir = () => {
    setEscrito("");
    // Pela ordem em que a lista se mostra (por grupos), que pode não ser a das opções
    setAtiva(Math.max(0, porGrupos(opcoes).flatMap(([, os]) => os).findIndex((o) => o.valor === valor)));
    setAberta(true);
  };
  const fechar = useCallback(() => { setAberta(false); setEscrito(""); }, []);
  const escolher = (o: OpcaoLista) => {
    fechar();
    onEscolher(o.valor);
    // No telemóvel o teclado sai da frente do que se acabou de escolher
    if (window.matchMedia("(pointer: coarse)").matches) campo.current?.blur();
  };

  // A lista fica encostada à caixa: por baixo, ou por cima quando em baixo não há espaço (conta com o teclado do telemóvel)
  useLayoutEffect(() => {
    if (!aberta) return;
    const c = campo.current, l = lista.current;
    if (!c || !l) return;
    if (l.showPopover && !l.matches(":popover-open")) l.showPopover();
    const colocar = () => {
      const r = c.getBoundingClientRect(), v = window.visualViewport;
      const cima = v?.offsetTop ?? 0, baixo = cima + (v?.height ?? window.innerHeight), largo = document.documentElement.clientWidth;
      const espacoBaixo = baixo - r.bottom - 14, espacoCima = r.top - cima - 14;
      const porCima = espacoBaixo < 210 && espacoCima > espacoBaixo;
      const w = Math.min(Math.max(r.width, 250), largo - 24);
      l.style.width = `${w}px`;
      l.style.maxHeight = `${Math.max(120, Math.min(340, porCima ? espacoCima : espacoBaixo))}px`;
      l.style.left = `${Math.max(12, Math.min(r.left, largo - 12 - w))}px`;
      l.style.top = `${porCima ? r.top - 6 - l.offsetHeight : r.bottom + 6}px`;
      // A caixa saiu do ecrã (a página deslizou): a lista não fica a pairar sozinha
      l.style.visibility = r.bottom < cima || r.top > baixo ? "hidden" : "";
    };
    colocar();
    const v = window.visualViewport;
    const mexeu = (e: Event) => { if (e.target !== l) colocar(); };
    window.addEventListener("scroll", mexeu, { capture: true, passive: true });
    window.addEventListener("resize", colocar);
    v?.addEventListener("resize", colocar);
    v?.addEventListener("scroll", colocar);
    return () => {
      window.removeEventListener("scroll", mexeu, { capture: true });
      window.removeEventListener("resize", colocar);
      v?.removeEventListener("resize", colocar);
      v?.removeEventListener("scroll", colocar);
    };
  }, [aberta, seguidas.length]);

  // A opção ativa está sempre à vista (mexe só na lista, não na página)
  useLayoutEffect(() => {
    const l = lista.current, o = l?.querySelector<HTMLElement>(`[data-i="${ativa}"]`);
    if (!aberta || !l || !o) return;
    const a = o.offsetTop - 34, b = o.offsetTop + o.offsetHeight + 8;
    if (ativa === 0) l.scrollTop = 0;
    else if (a < l.scrollTop) l.scrollTop = a;
    else if (b > l.scrollTop + l.clientHeight) l.scrollTop = b - l.clientHeight;
  }, [ativa, aberta, escrito]);

  // Fecha ao tocar fora dela
  useEffect(() => {
    if (!aberta) return;
    const fora = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!campo.current?.contains(t) && !lista.current?.contains(t)) fechar();
    };
    document.addEventListener("pointerdown", fora);
    return () => document.removeEventListener("pointerdown", fora);
  }, [aberta, fechar]);

  const tecla = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (!aberta) {
      // A primeira letra também conta: a caixa esvazia-se antes de ela entrar
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") { e.preventDefault(); abrir(); }
      else if (e.key === "Backspace" || e.key === "Delete" || (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey)) abrir();
      return;
    }
    const n = seguidas.length;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (n) setAtiva((a) => (a + (e.key === "ArrowDown" ? 1 : n - 1)) % n);
    } else if (e.key === "PageDown" || e.key === "PageUp") {
      e.preventDefault();
      if (n) setAtiva((a) => Math.max(0, Math.min(n - 1, a + (e.key === "PageDown" ? 8 : -8))));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (seguidas[ativa]) escolher(seguidas[ativa]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      fechar();
    } else if (e.key === "Tab") fechar();
  };

  const nomeAtual = atual?.rotulo ?? "";
  let i = -1;
  return (
    <>
      <input
        ref={campo}
        id={id}
        className={`ls-campo${className ? ` ${className}` : ""}`}
        type="text"
        size={letras}
        role="combobox"
        aria-label={rotulo}
        aria-expanded={aberta}
        aria-controls={aberta ? `${proprio}-lista` : undefined}
        aria-autocomplete="list"
        aria-activedescendant={aberta && seguidas[ativa] ? `${proprio}-${ativa}` : undefined}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="done"
        data-valor={valor}
        data-aberta={aberta || undefined}
        value={aberta ? escrito : nomeAtual}
        // Aberta, a caixa esvazia-se para se ver o que se escreve; a escolha atual fica em fundo
        placeholder={nomeAtual || convite || "Escrever para procurar"}
        onClick={(e) => {
          if (!aberta) abrir();
          else if (e.nativeEvent.offsetX > e.currentTarget.clientWidth - 40) fechar(); // a seta também fecha
        }}
        onChange={(e) => {
          const novo = aberta ? e.target.value : e.target.value.replace(nomeAtual, "");
          setEscrito(novo);
          setAtiva(0);
          setAberta(true);
        }}
        onKeyDown={tecla}
      />
      {aberta && (
        // O rato não tira o foco à caixa. O clique não chega ao rótulo que a envolve, que voltava a abri-la.
        <div ref={lista} popover="manual" className="ls-lista" id={`${proprio}-lista`} role="listbox" aria-label={rotulo} onMouseDown={(e) => e.preventDefault()} onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>
          {visiveis.map(([g, os]) => (
            <div key={g} role={g ? "group" : undefined} aria-label={g || undefined}>
              {g && <div className="ls-grupo" aria-hidden="true">{g}</div>}
              {os.map((o) => {
                i += 1;
                const k = i;
                return (
                  <div key={o.valor} id={`${proprio}-${k}`} data-i={k} className="ls-opcao" role="option" aria-selected={o.valor === valor} data-ativa={k === ativa || undefined} onClick={() => escolher(o)} onPointerMove={(e) => { if (e.pointerType === "mouse" && k !== ativa) setAtiva(k); }}>
                    {o.icone}<span>{o.rotulo}</span>
                  </div>
                );
              })}
            </div>
          ))}
          {seguidas.length === 0 && <div className="ls-vazia">Nada encontrado com «{escrito.trim()}».</div>}
        </div>
      )}
      {aberta && <span className="sr-only" role="status">{seguidas.length === 1 ? "1 opção" : `${seguidas.length} opções`}</span>}
    </>
  );
}
