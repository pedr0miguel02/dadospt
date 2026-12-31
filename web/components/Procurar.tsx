"use client";

import Link from "@/components/Ligacao";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { abreInteira } from "@/lib/ligacoes";

import { IconeTema } from "./IconeTema";

export interface ItemProcura {
  href: string;
  nome: string;
  /** Tema ou tipo, mostrado por baixo do nome. */
  detalhe: string;
  /** Pictograma (id do tema). */
  icone: string;
  tipo: "indicador" | "tema";
  /** Palavras extra para a procura (pergunta, sinónimos). */
  termos?: string;
}

/** Item da procura já normalizado; `base` dá prioridade às páginas do índice principal. */
type Preparado = { i: ItemProcura; nome: string; resto: string; base: number };
const preparar = (l: ItemProcura[], base: number): Preparado[] =>
  l.map((i) => ({ i, nome: normalizar(i.nome), resto: normalizar(`${i.detalhe} ${i.termos ?? ""}`), base }));

function normalizar(s: string) {
  return s.replaceAll("\u2060", "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Sugestões quando a caixa está vazia; só aparecem as que dão resultados no índice do site. */
const SUGESTOES = ["inflação", "rendas", "desemprego", "salário", "médico de família", "dívida", "exportações"];

const LIGACAO = new Set(["a", "o", "as", "os", "de", "do", "da", "dos", "das", "e", "em", "no", "na", "nos", "nas", "por", "para", "com", "que", "um", "uma", "portugal", "portugues", "portuguesa"]);

function procurar(preparado: Preparado[], q: string): ItemProcura[] {
  const todos = normalizar(q).split(/\s+/).filter(Boolean);
  // «taxa de desemprego em Portugal»: as palavras de ligação não contam, se houver outras
  const uteis = todos.filter((t) => !LIGACAO.has(t)), termos = uteis.length ? uteis : todos;
  if (!termos.length) return [];
  return preparado
    .filter((x) => termos.every((t) => x.nome.includes(t) || x.resto.includes(t)))
    .map((x) => ({ x, pontos: x.base + (x.nome.startsWith(termos[0]) ? 3 : 0) + (termos.every((t) => x.nome.includes(t)) ? 2 : 0) + (x.i.tipo === "indicador" ? 0 : 1) }))
    .sort((a, b) => b.pontos - a.pontos)
    .slice(0, 14)
    .map((r) => r.x.i);
}

/** O índice (/procura.json, ver lib/procura.ts) só é pedido uma vez, quando faz falta. */
let pedidoIndice: Promise<ItemProcura[]> | null = null;
function carregarIndice(): Promise<ItemProcura[]> {
  pedidoIndice ??= fetch("/procura.json")
    .then((r) => (r.ok ? (r.json() as Promise<ItemProcura[]>) : Promise.reject(new Error(String(r.status)))))
    .catch((e) => {
      pedidoIndice = null;
      throw e;
    });
  return pedidoIndice;
}

/**
 * Os outros indicadores (/dados/catalogo.json, ver lib/ine.ts), pedidos quando a caixa abre. O
 * código que os lê só é carregado nessa altura, para não pesar nas páginas.
 */
let pedidoOutros: Promise<Preparado[]> | null = null;
function carregarOutros(): Promise<Preparado[]> {
  pedidoOutros ??= Promise.all([import("@/lib/ine"), import("@/lib/temas")])
    .then(async ([ine, { NOME_TEMA }]) => {
      const c = await ine.carregarCatalogo();
      // Um por nome (as versões ficam juntas na página do indicador); os que pertencem a uma
      // página do site já aparecem por essa página.
      const itens: ItemProcura[] = ine.agruparCatalogo(c).lista
        .filter((g) => !ine.paginaDoGrupo(c, g))
        .map((g) => {
          const i = g.versoes[0];
          const comTema = g.versoes.find((v) => ine.temaSiteDe(c, v));
          const tema = comTema ? ine.temaSiteDe(c, comTema) : null;
          const subs = [...new Set(g.versoes.map((v) => (c.subtemas[v[2]] ?? ["", ""]).join(" ")))].join(" ");
          return {
            href: ine.urlIndicador(i[0]),
            nome: g.nome,
            detalhe: tema ? NOME_TEMA[tema] : "Indicador",
            icone: tema ?? "",
            tipo: "indicador",
            termos: `${subs} ${[...new Set(g.versoes.map((v) => v[8]))].join(" ")} ${g.versoes.map((v) => v[0]).join(" ")}`,
          };
        });
      // Os do Eurostat sem página própria (um por grupo)
      for (const e of c.eurostat ?? []) {
        itens.push({ href: `/indicadores/eurostat?c=${encodeURIComponent(e.c)}`, nome: e.t, detalhe: NOME_TEMA[e.tema] ?? "Indicador", icone: e.tema, tipo: "indicador", termos: `${e.s} ${e.p} ${e.c} eurostat europa` });
      }
      // ... e os do Banco de Portugal
      for (const e of c.bportugal ?? []) {
        itens.push({ href: `/indicadores/bportugal?c=${encodeURIComponent(e.c)}`, nome: e.t, detalhe: NOME_TEMA[e.tema] ?? "Indicador", icone: e.tema, tipo: "indicador", termos: `${e.s} ${e.p} banco de portugal` });
      }
      // ... e os de outras fontes (BCE, Comissão Europeia, SNS, OCDE, Banco Mundial)
      for (const e of c.outras ?? []) {
        itens.push({ href: `/indicadores/fonte?c=${encodeURIComponent(e.c)}`, nome: e.t, detalhe: NOME_TEMA[e.tema] ?? "Indicador", icone: e.tema, tipo: "indicador", termos: `${e.s} ${e.p}` });
      }
      return preparar(itens, 0);
    })
    .catch((e) => {
      pedidoOutros = null;
      throw e;
    });
  return pedidoOutros;
}

/** Procura de indicadores e temas: abre com o botão, com "/" ou com Ctrl+K. */
export function Procurar() {
  const [indice, setIndice] = useState<ItemProcura[] | null>(null);
  const [outros, setOutros] = useState<Preparado[]>([]);
  const [falhou, setFalhou] = useState(false);
  const [aberto, setAberto] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const dialogo = useRef<HTMLDialogElement>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement;
      const escrever = /input|textarea|select/i.test(alvo.tagName) || alvo.isContentEditable;
      if ((e.key === "/" && !escrever) || (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey))) {
        e.preventDefault();
        setAberto(true);
      }
    };
    // A caixa da página inicial (CaixaProcura) abre esta mesma procura.
    const abrir = () => setAberto(true);
    window.addEventListener("keydown", f);
    window.addEventListener("lusometro:procurar", abrir);
    return () => {
      window.removeEventListener("keydown", f);
      window.removeEventListener("lusometro:procurar", abrir);
    };
  }, []);
  const carregar = () => {
    if (indice) return;
    setFalhou(false);
    carregarIndice().then(setIndice, () => setFalhou(true));
  };
  useEffect(() => {
    if (!aberto) return;
    carregar();
    // Sem os outros indicadores, a procura continua a funcionar com as páginas do site.
    if (!outros.length) carregarOutros().then(setOutros, () => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);
  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (aberto && !d.open) { d.showModal(); setQ(""); setSel(0); setTimeout(() => entrada.current?.focus(), 0); }
    if (!aberto && d.open) d.close();
  }, [aberto]);

  // As páginas do site primeiro (+4); os outros indicadores completam a lista.
  const preparado = useMemo(() => preparar(indice ?? [], 4), [indice]);
  const encontrados = useMemo(() => procurar(outros.length ? [...preparado, ...outros] : preparado, q), [q, preparado, outros]);
  // No fim, a mesma procura nas votações do Parlamento Europeu e nas da ONU, que têm a sua
  const resultados = useMemo<ItemProcura[]>(() => (q.trim().length < 3 ? encontrados : [...encontrados, { href: `/parlamento-europeu?votacoes=${encodeURIComponent(q.trim())}#eur-procurar`, nome: `Procurar «${q.trim()}» nas votações do Parlamento Europeu`, detalhe: "Votações", icone: "parlamento-europeu", tipo: "tema" }, { href: `/onu?q=${encodeURIComponent(q.trim())}#votacoes`, nome: `Procurar «${q.trim()}» nas votações da ONU`, detalhe: "Votações", icone: "onu", tipo: "tema" }]), [encontrados, q]);
  const sugestoes = useMemo(() => SUGESTOES.filter((s) => procurar(preparado, s).length > 0).slice(0, 6), [preparado]);

  const ir = (href: string) => { setAberto(false); if (abreInteira(href)) window.location.assign(href); else router.push(href); };
  const aoAcaso = () => {
    const ind = (indice ?? []).filter((i) => i.tipo === "indicador");
    if (ind.length) ir(ind[Math.floor(Math.random() * ind.length)].href);
  };

  return (
    <>
      <button type="button" className="botao-procurar" onClick={() => setAberto(true)} onPointerEnter={carregar} onFocus={carregar} aria-keyshortcuts="/ Control+K" aria-label="Procurar" title="Procurar (/)">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        <span>Procurar</span>
        <kbd aria-hidden="true">/</kbd>
      </button>
      <dialog ref={dialogo} className="procura" aria-label="Procurar" onClose={() => setAberto(false)} onClick={(e) => { if (e.target === dialogo.current) setAberto(false); }}>
        <form method="dialog" className="procura-caixa" onSubmit={(e) => e.preventDefault()}>
          <div className="procura-campo">
            <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
            <label htmlFor="procura-q" className="sr-only">Procurar um indicador, um tema ou um concelho</label>
            <input
              id="procura-q"
              ref={entrada}
              value={q}
              onChange={(e) => { setQ(e.target.value); setSel(0); }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { setSel((s) => Math.min(resultados.length - 1, s + 1)); e.preventDefault(); }
                if (e.key === "ArrowUp") { setSel((s) => Math.max(0, s - 1)); e.preventDefault(); }
                if (e.key === "Enter" && resultados[sel]) ir(resultados[sel].href);
              }}
              placeholder="Indicador, tema ou concelho"
              autoComplete="off"
              spellCheck={false}
              role="combobox"
              aria-expanded={resultados.length > 0}
              aria-controls="procura-lista"
              aria-activedescendant={resultados[sel] ? `procura-${sel}` : undefined}
            />
            <button type="button" className="procura-fechar" aria-label="Fechar a procura" onClick={() => setAberto(false)}>
              <kbd className="procura-esc" aria-hidden="true">Esc</kbd>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
            </button>
          </div>
          {!indice ? (
            <p className="procura-vazio" role="status">{falhou ? "Não foi possível carregar a procura. Verifique a ligação à Internet e tente novamente." : "A carregar…"}</p>
          ) : q.trim() === "" ? (
            <div className="procura-inicio">
              <p>Sugestões</p>
              <ul className="procura-sugestoes">
                {sugestoes.map((s) => (
                  <li key={s}><button type="button" className="chip" onClick={() => { setQ(s); entrada.current?.focus(); }}>{s}</button></li>
                ))}
              </ul>
              <button type="button" className="procura-acaso" onClick={aoAcaso}>Abrir um indicador ao acaso</button>
            </div>
          ) : (
            <ul id="procura-lista" role="listbox" className="procura-lista">
              {!encontrados.length && <li className="procura-vazio">Sem resultados para &ldquo;{q}&rdquo;. Experimente um termo mais geral, como &ldquo;preços&rdquo; ou &ldquo;emprego&rdquo;.</li>}
              {resultados.map((r, i) => (
                <li key={r.href} id={`procura-${i}`} role="option" aria-selected={i === sel} onPointerMove={() => setSel(i)}>
                  <Link href={r.href} onClick={() => setAberto(false)}>
                    <IconeTema tema={r.icone} tamanho={20} />
                    <span className="procura-nome">{r.nome}</span>
                    <span className="procura-detalhe">{r.detalhe}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </form>
      </dialog>
    </>
  );
}

/**
 * Caixa de procura da página inicial: parece um campo de texto e abre a procura do cabeçalho, para quem
 * chega pela primeira vez saber logo que pode escrever o que procura (um indicador, um concelho, um simulador).
 * Fica neste ficheiro, que todas as páginas já descarregam, para não ser mais um pedido em cada visita.
 */
export function CaixaProcura() {
  const abrir = () => window.dispatchEvent(new CustomEvent("lusometro:procurar"));
  return (
    <button type="button" className="caixa-procura" onClick={abrir} aria-haspopup="dialog">
      <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <span className="caixa-procura-texto">Procurar um indicador ou um concelho</span>
      <kbd aria-hidden="true">/</kbd>
    </button>
  );
}
