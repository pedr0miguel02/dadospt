"use client";

import Link from "@/components/Ligacao";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { textoDaResposta, type CategoriaFaq, type Pedaco } from "@/lib/faq";
import { semQuebraNoHifen as t } from "@/lib/texto";

import { IndiceMetodo } from "./IndiceMetodo";

function normal(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ⁠]/g, "").toLowerCase();
}

function Paragrafo({ pedacos }: { pedacos: Pedaco[] }) {
  return (
    <p>
      {pedacos.map((x, i) => {
        if (typeof x === "string") return <span key={i}>{t(x)}</span>;
        if (x.href.startsWith("/")) return <Link key={i} href={x.href}>{t(x.texto)}</Link>;
        return <a key={i} href={x.href}>{x.texto}</a>;
      })}
    </p>
  );
}

/**
 * As FAQs: perguntas em acordeão (details), agrupadas por categoria, com procura no texto
 * das perguntas e das respostas, um botão para abrir ou fechar todas e ligação direta a cada
 * pergunta (#id abre-a). Sem JavaScript, os details funcionam na mesma.
 */
export function Perguntas({ categorias }: { categorias: CategoriaFaq[] }) {
  const [consulta, setConsulta] = useState("");
  const [abertas, setAbertas] = useState<Set<string>>(() => new Set());
  const campo = useRef<HTMLInputElement>(null);

  const textos = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of categorias) for (const p of c.perguntas) m.set(p.id, normal(`${p.pergunta} ${textoDaResposta(p.resposta)}`));
    return m;
  }, [categorias]);

  const filtradas = useMemo(() => {
    const palavras = normal(consulta.trim()).split(/\s+/).filter(Boolean);
    return categorias
      .map((c) => ({ ...c, perguntas: c.perguntas.filter((p) => palavras.every((w) => (textos.get(p.id) ?? "").includes(w))) }))
      .filter((c) => c.perguntas.length > 0);
  }, [categorias, consulta, textos]);

  const total = categorias.reduce((s, c) => s + c.perguntas.length, 0);
  const visiveis = filtradas.reduce((s, c) => s + c.perguntas.length, 0);
  const idsVisiveis = useMemo(() => filtradas.flatMap((c) => c.perguntas.map((p) => p.id)), [filtradas]);
  const todasAbertas = idsVisiveis.length > 0 && idsVisiveis.every((id) => abertas.has(id));

  // Com poucas respostas encontradas, abrem-se logo
  useEffect(() => {
    if (consulta.trim() && idsVisiveis.length <= 4) setAbertas((a) => new Set([...a, ...idsVisiveis]));
  }, [consulta, idsVisiveis]);

  // #pergunta no endereço abre essa pergunta e leva até ela
  const abrirDoEndereco = useCallback(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id || !textos.has(id)) return;
    setConsulta("");
    setAbertas((a) => new Set([...a, id]));
    window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: "start" }), 0);
  }, [textos]);

  useEffect(() => {
    abrirDoEndereco();
    window.addEventListener("hashchange", abrirDoEndereco);
    return () => window.removeEventListener("hashchange", abrirDoEndereco);
  }, [abrirDoEndereco]);

  const alternar = (id: string, aberta: boolean) =>
    setAbertas((a) => {
      if (a.has(id) === aberta) return a;
      const n = new Set(a);
      if (aberta) n.add(id);
      else n.delete(id);
      return n;
    });

  const capitulos = useMemo(() => filtradas.map((c) => ({ id: c.id, rotulo: c.nome })), [filtradas]);
  const contagem = useMemo(() => Object.fromEntries(filtradas.map((c) => [c.id, c.perguntas.length])), [filtradas]);

  const [mexeu, setMexeu] = useState(false);
  useEffect(() => { if (consulta.trim()) setMexeu(true); }, [consulta]);

  return (
    <div className="faq-corpo" data-animar={mexeu ? "" : undefined}>
      <div className="faq-ferramentas">
        <div className="campo-procura">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="m15.5 15.5 5 5" />
          </svg>
          <input
            ref={campo}
            type="search"
            value={consulta}
            onChange={(e) => setConsulta(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") setConsulta(""); }}
            placeholder="Procurar, por exemplo revisões"
            aria-label="Procurar nas perguntas e nas respostas"
            autoComplete="off"
            spellCheck={false}
          />
          {consulta && (
            <button type="button" className="campo-procura-limpar" onClick={() => { setConsulta(""); campo.current?.focus(); }}>
              Limpar
            </button>
          )}
        </div>
        <div className="faq-ferramentas-linha">
          <p className="glossario-conta" aria-live="polite">
            {consulta.trim() ? (visiveis === 1 ? "1 pergunta encontrada" : `${visiveis} perguntas encontradas`) : `${total} perguntas`}
          </p>
          {visiveis > 0 && (
            <button
              type="button"
              className="ligacao-botao"
              onClick={() => setAbertas(todasAbertas ? new Set() : new Set(idsVisiveis))}
            >
              {todasAbertas ? "Fechar todas" : "Abrir todas"}
            </button>
          )}
        </div>
      </div>

      <div className="metodo-grelha faq-grelha">
        {capitulos.length > 0 ? <IndiceMetodo capitulos={capitulos} contagem={contagem} titulo="Categorias" /> : <div />}

        <div className="faq-categorias">
          {filtradas.length === 0 && (
            <div className="glossario-vazio">
              <p><strong>Nenhuma pergunta corresponde a esta procura.</strong></p>
              <p>
                Experimente outra palavra, procure o termo no <Link href="/glossario">glossário</Link> ou escreva para o
                contacto indicado no fim da página.
              </p>
              <button type="button" className="botao-secundario" onClick={() => setConsulta("")}>Ver todas as perguntas</button>
            </div>
          )}
          {filtradas.map((c) => (
            <section key={c.id} id={c.id} className="faq-categoria" aria-labelledby={`titulo-${c.id}`}>
              <h2 id={`titulo-${c.id}`}>{c.nome}</h2>
              <div className="faq-lista">
                {c.perguntas.map((p) => (
                  <details
                    key={p.id}
                    id={p.id}
                    className="faq-item"
                    open={abertas.has(p.id)}
                    onToggle={(e) => alternar(p.id, (e.currentTarget as HTMLDetailsElement).open)}
                  >
                    <summary>
                      <span className="faq-pergunta">{t(p.pergunta)}</span>
                      <span className="faq-sinal" aria-hidden="true" />
                    </summary>
                    <div className="faq-resposta">
                      {p.resposta.map((par, i) => <Paragrafo key={i} pedacos={par} />)}
                    </div>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
