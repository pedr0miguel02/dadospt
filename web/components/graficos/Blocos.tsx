"use client";

/**
 * Blocos proporcionais que se abrem: a área de cada bloco é o valor. Carregar num bloco faz os que o compõem crescer a partir dele até
 * encherem o desenho; «Voltar» fecha-os pelo mesmo caminho. O valor aparece junto ao cursor, e o nome no bloco quando lá cabe.
 */
import { useEffect, useMemo, useRef, useState } from "react";

import { dispor, type Retangulo } from "@/lib/blocos";
import { useLargura } from "@/lib/useLargura";

import "./blocos.css";

export interface BlocoAberto {
  id: string;
  nome: string;
  valor: number;
  /** Cor de fundo (variável CSS ou hexadecimal). */
  cor: string;
  /** Letra escura por cima (cores claras). */
  clara?: boolean;
  detalhe?: string;
  /** O que o compõe, do maior para o menor; o resto junta-se sozinho. */
  filhos?: { nome: string; valor: number; detalhe?: string }[];
  nomeResto?: string;
}

const px = (n: number) => Math.round(n * 10) / 10;

export function Blocos({ blocos, formatar, rotulo, alturaLarga = 520, alturaEstreita = 640, aberto: abertoFora, aoAbrir }: {
  blocos: BlocoAberto[]; formatar: (v: number) => string; rotulo: string; alturaLarga?: number; alturaEstreita?: number;
  aberto?: string | null; aoAbrir?: (id: string | null) => void;
}) {
  const [ref, L] = useLargura<HTMLDivElement>(1160);
  const [dentro, setDentro] = useState<string | null>(null);
  const aberto = abertoFora === undefined ? dentro : abertoFora;
  const abrir = (id: string | null) => { setDentro(id); aoAbrir?.(id); };
  const H = L < 620 ? alturaEstreita : alturaLarga;
  const ordenados = useMemo(() => [...blocos].filter((b) => b.valor > 0).sort((a, b) => b.valor - a.valor), [blocos]);
  const rs = useMemo(() => dispor(ordenados.map((b) => b.valor), { x: 0, y: 0, w: L, h: H }), [ordenados, L, H]);
  const k = ordenados.findIndex((b) => b.id === aberto);
  const pai = k >= 0 ? ordenados[k] : null;
  const filhos = useMemo(() => {
    if (!pai) return [];
    const f = [...(pai.filhos ?? [])].filter((x) => x.valor > 0).sort((a, b) => b.valor - a.valor);
    const resto = pai.valor - f.reduce((s, x) => s + x.valor, 0);
    if (resto > pai.valor * 0.002) f.push({ nome: pai.nomeResto ?? "Os restantes", valor: resto });
    return f;
  }, [pai]);
  // Nos blocos grandes vê-se logo o que os compõe
  const TOPO = 30;
  const miolo = useMemo(() => ordenados.map((b, i) => {
    const r = rs[i];
    if (!b.filhos?.length || r.w < 170 || r.h < 120) return null;
    const f = [...b.filhos].filter((x) => x.valor > 0).sort((a, c) => c.valor - a.valor);
    const max = Math.max(5, Math.floor((r.w * r.h) / 5200));
    const mostra = f.slice(0, max);
    const resto = b.valor - mostra.reduce((t, x) => t + x.valor, 0);
    if (resto > b.valor * 0.002) mostra.push({ nome: b.nomeResto ?? "Os restantes", valor: resto });
    return mostra.map((x, j) => ({ ...x, j, r: dispor(mostra.map((q) => q.valor), { x: 0, y: 0, w: r.w - 8, h: r.h - TOPO - 6 })[j] }));
  }), [ordenados, rs]);
  const [cheio, setCheio] = useState(false);
  useEffect(() => {
    if (!pai) { setCheio(false); return; }
    let b = 0;
    const a = requestAnimationFrame(() => { b = requestAnimationFrame(() => setCheio(true)); });
    return () => { cancelAnimationFrame(a); cancelAnimationFrame(b); };
  }, [pai]);
  const origem = k >= 0 ? rs[k] : null;
  const alvoFilhos = useMemo(() => dispor(filhos.map((f) => f.valor), { x: 0, y: 0, w: L, h: H }), [filhos, L, H]);
  const voltar = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (pai) voltar.current?.focus({ preventScroll: true }); }, [pai]);
  const estilo = (r: Retangulo, cor: string) => ({ left: px(r.x), top: px(r.y), width: px(Math.max(r.w - 2, 0)), height: px(Math.max(r.h - 2, 0)), "--blz": cor }) as React.CSSProperties;
  const conteudo = (nome: string, valor: number, r: Retangulo, detalhe?: string) => {
    const letra = r.w > 220 && r.h > 110 ? 17 : r.w > 130 && r.h > 70 ? 14 : 12;
    const linhas = Math.floor((r.h - 14 - letra * 1.35) / (letra * 1.2));
    const maior = Math.max(...nome.split(/[\s-]+/).map((x) => x.length));
    if (r.w < 46 || r.h < 24) return null;
    const cabe = linhas >= 1 && maior * letra * 0.56 < r.w - 16;
    return (
      <span className="blz-texto" style={{ fontSize: letra }}>
        {cabe && <span className="blz-nome" style={{ WebkitLineClamp: Math.min(linhas, 4) }}>{nome}</span>}
        {r.w > formatar(valor).length * letra * 0.55 + 14 && <b>{formatar(valor)}</b>}
        {detalhe && r.h > 150 && r.w > 200 && <small>{detalhe}</small>}
      </span>
    );
  };
  return (
    <div className="blz" ref={ref}>
      <div className="blz-area" style={{ height: H }} role="group" aria-label={rotulo}>
        {ordenados.map((b, i) => (miolo[i] ? (
          <div key={b.id} className={`blz-bloco pai${b.clara ? " clara" : ""}${pai ? " fora" : ""}`} style={estilo(rs[i], b.cor)}>
            <button type="button" className="blz-topo" tabIndex={pai ? -1 : 0} onClick={() => abrir(b.id)} aria-label={`${b.nome}: ${formatar(b.valor)}. Abrir`} data-dica={`${b.nome}: ${formatar(b.valor)}${b.detalhe ? `\n${b.detalhe}` : ""}\nToque para ver o detalhe`}>
              <span>{b.nome}</span>{rs[i].w > b.nome.length * 7.3 + formatar(b.valor).length * 7.6 + 38 && <b>{formatar(b.valor)}</b>}
            </button>
            {miolo[i]!.map((f) => (
              <span key={`${f.nome}-${f.j}`} className="blz-dentro" style={{ left: px(f.r.x + 4), top: px(f.r.y + TOPO), width: px(Math.max(f.r.w - 2, 0)), height: px(Math.max(f.r.h - 2, 0)), "--blz-n": Math.min(f.j, 9) } as React.CSSProperties} data-dica={`${f.nome}: ${formatar(f.valor)}${f.detalhe ? `\n${f.detalhe}` : ""}`} onClick={() => abrir(b.id)}>
                {conteudo(f.nome, f.valor, f.r)}
              </span>
            ))}
          </div>
        ) : (
          <button
            key={b.id} type="button" className={`blz-bloco${b.clara ? " clara" : ""}${pai ? " fora" : ""}`} style={estilo(rs[i], b.cor)} disabled={!!pai || !b.filhos?.length} tabIndex={pai ? -1 : 0}
            data-dica={`${b.nome}: ${formatar(b.valor)}${b.detalhe ? `\n${b.detalhe}` : ""}${b.filhos?.length ? "\nToque para ver o detalhe" : ""}`} onClick={() => abrir(b.id)} aria-label={`${b.nome}: ${formatar(b.valor)}`}
          >
            {conteudo(b.nome, b.valor, rs[i], b.detalhe)}
          </button>
        )))}
        {pai && origem && filhos.map((f, i) => {
          const a = alvoFilhos[i];
          const r = cheio ? a : { x: origem.x + (a.x / L) * origem.w, y: origem.y + (a.y / H) * origem.h, w: (a.w / L) * origem.w, h: (a.h / H) * origem.h };
          return (
            <span key={`${pai.id}-${f.nome}-${i}`} className={`blz-bloco filho${pai.clara ? " clara" : ""}`} style={{ ...estilo(r, pai.cor), "--blz-n": Math.min(i, 9) } as React.CSSProperties} data-dica={`${f.nome}: ${formatar(f.valor)}${f.detalhe ? `\n${f.detalhe}` : ""}`}>
              {cheio && conteudo(f.nome, f.valor, a, f.detalhe)}
            </span>
          );
        })}
      </div>
      {pai && (
        <p className="blz-volta">
          <button type="button" ref={voltar} onClick={() => abrir(null)}><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M8.6 2 3.6 7l5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>Voltar</button>
          <span><b>{pai.nome}</b> {formatar(pai.valor)}{pai.detalhe ? `, ${pai.detalhe}` : ""}</span>
        </p>
      )}
    </div>
  );
}
