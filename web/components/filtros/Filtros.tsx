"use client";

/**
 * Os filtros das listas do site, todos com o mesmo aspeto: uma procura, listas de escolha, datas e caixas. No telemóvel só a
 * procura fica à vista; os outros abrem com um botão, que diz quantos estão ligados. O que estiver escolhido aparece por baixo e
 * tira-se com um toque.
 */
import { useId, useState } from "react";

import "./filtros.css";

export interface Escolhido { chave: string; texto: string; tirar: () => void }
export interface OpcaoFiltro { valor: string; rotulo: string; quantos?: number; grupo?: string }

export function PainelFiltros({ rotulo, procura, children, escolhidos = [], aoLimpar, conta }: {
  rotulo: string;
  procura?: React.ReactNode;
  children?: React.ReactNode;
  escolhidos?: Escolhido[];
  aoLimpar?: () => void;
  /** Quantos ficam, em frase («123 concursos»). */
  conta?: React.ReactNode;
}) {
  const [aberto, setAberto] = useState(false);
  const id = useId();
  return (
    <div className="fl" role="search" aria-label={rotulo}>
      <div className="fl-topo" data-sem-imagem="">
        {procura}
        {children && (
          <button type="button" className="fl-abrir" aria-expanded={aberto} aria-controls={id} onClick={() => setAberto(!aberto)}>
            <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M2 5h16M5 10h10M8 15h4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            Filtros{escolhidos.length > 0 && <b>{escolhidos.length}</b>}
          </button>
        )}
      </div>
      {children && <div className="fl-campos" id={id} data-aberto={aberto || undefined} data-sem-imagem="">{children}</div>}
      {(conta || escolhidos.length > 0) && (
        <div className="fl-resumo">
          {conta && <p className="fl-conta" aria-live="polite">{conta}</p>}
          {escolhidos.length > 0 && (
            <ul className="fl-escolhidos" data-sem-imagem="">
              {escolhidos.map((e) => <li key={e.chave}><button type="button" onClick={e.tirar} aria-label={`${e.texto}: remover este filtro`}>{e.texto}<svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="m2 2 8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg></button></li>)}
              {aoLimpar && escolhidos.length > 1 && <li><button type="button" className="fl-limpar" onClick={aoLimpar}>Limpar tudo</button></li>}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export function CampoProcura({ rotulo, valor, exemplo, aoMudar }: { rotulo: string; valor: string; exemplo: string; aoMudar: (v: string) => void }) {
  return (
    <label className="fl-procura">
      <span>{rotulo}</span>
      <span className="fl-lupa">
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4.5 4.5" /></svg>
        <input type="search" value={valor} placeholder={exemplo} onChange={(e) => aoMudar(e.target.value)} autoComplete="off" spellCheck={false} />
      </span>
    </label>
  );
}

export function CampoEscolha({ rotulo, valor, opcoes, aoMudar, largo }: { rotulo: string; valor: string; opcoes: OpcaoFiltro[]; aoMudar: (v: string) => void; largo?: boolean }) {
  const grupos = [...new Set(opcoes.map((o) => o.grupo ?? ""))];
  const linha = (o: OpcaoFiltro) => <option key={o.valor} value={o.valor}>{o.rotulo}{o.quantos !== undefined ? ` (${o.quantos.toLocaleString("pt-PT", { useGrouping: "always" })})` : ""}</option>;
  return (
    <label className={`fl-campo${largo ? " fl-largo" : ""}`}>
      <span>{rotulo}</span>
      <span className="fl-seta">
        <select value={valor} onChange={(e) => aoMudar(e.target.value)}>
          {grupos.map((g) => (g ? <optgroup key={g} label={g}>{opcoes.filter((o) => o.grupo === g).map(linha)}</optgroup> : opcoes.filter((o) => !o.grupo).map(linha)))}
        </select>
        <svg viewBox="0 0 12 8" width="12" height="8" aria-hidden="true"><path d="m1.5 1.5 4.5 5 4.5-5" /></svg>
      </span>
    </label>
  );
}

export function CampoData({ rotulo, valor, min, max, aoMudar }: { rotulo: string; valor: string; min?: string; max?: string; aoMudar: (v: string) => void }) {
  return <label className="fl-campo"><span>{rotulo}</span><input type="date" value={valor} min={min} max={max} onChange={(e) => aoMudar(e.target.value)} /></label>;
}

export function CampoCaixa({ rotulo, valor, aoMudar, ajuda }: { rotulo: string; valor: boolean; aoMudar: (v: boolean) => void; ajuda?: string }) {
  return <label className="fl-caixa" title={ajuda}><input type="checkbox" checked={valor} onChange={(e) => aoMudar(e.target.checked)} /><span>{rotulo}</span></label>;
}
