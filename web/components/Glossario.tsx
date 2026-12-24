"use client";

import Link from "@/components/Ligacao";
import { useEffect, useMemo, useRef, useState } from "react";

import { AREAS_GLOSSARIO, type AreaGlossario, type Diagrama } from "@/lib/glossario";
import { semQuebraNoHifen as t } from "@/lib/texto";

import { DiagramaTermo } from "./DiagramaTermo";
import { Letra } from "./Letra";

export interface TermoPronto {
  id: string;
  termo: string;
  area: AreaGlossario;
  texto: string;
  tambem: string[];
  ver: { id: string; termo: string }[];
  indicadores: { slug: string; nome: string }[];
  diagrama: Diagrama | null;
}

const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const NOME_AREA = Object.fromEntries(AREAS_GLOSSARIO.map((a) => [a.id, a.nome])) as Record<AreaGlossario, string>;

/** Sem acentos, em minúsculas e sem o juntor dos hífenes, para procurar "credito" e achar "Crédito". */
function normal(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ⁠]/g, "").toLowerCase();
}

function letraDe(termo: string): string {
  return normal(termo).charAt(0).toUpperCase();
}

/**
 * O glossário: procura por texto, filtro por área, índice de letras e, em cada termo, os
 * termos relacionados e os indicadores onde se aplica. Tudo está no HTML desde o início
 * (a procura só esconde termos), para funcionar sem JavaScript e nos motores de busca.
 */
export function Glossario({ termos }: { termos: TermoPronto[] }) {
  const [consulta, setConsulta] = useState("");
  const [area, setArea] = useState<AreaGlossario | null>(null);
  const campo = useRef<HTMLInputElement>(null);

  const indice = useMemo(
    () => new Map(termos.map((x) => [x.id, normal([x.termo, ...x.tambem].join(" ")) + " \u0000 " + normal(x.texto)])),
    [termos],
  );

  const visiveis = useMemo(() => {
    const q = normal(consulta.trim());
    const palavras = q.split(/\s+/).filter(Boolean);
    return termos.filter((x) => {
      if (area && x.area !== area) return false;
      if (!palavras.length) return true;
      const texto = indice.get(x.id) ?? "";
      return palavras.every((p) => texto.includes(p));
    });
  }, [termos, consulta, area, indice]);

  // Termos agrupados pela primeira letra, por ordem alfabética
  const grupos = useMemo(() => {
    const m = new Map<string, TermoPronto[]>();
    for (const x of [...visiveis].sort((a, b) => a.termo.localeCompare(b.termo, "pt"))) {
      const l = letraDe(x.termo);
      if (!m.has(l)) m.set(l, []);
      m.get(l)!.push(x);
    }
    return [...m.entries()];
  }, [visiveis]);

  const letrasComTermos = new Set(grupos.map(([l]) => l)), quantos = new Map(grupos.map(([l, x]) => [l, x.length]));
  const contaArea = useMemo(() => {
    const c: Record<string, number> = {};
    for (const x of termos) c[x.area] = (c[x.area] ?? 0) + 1;
    return c;
  }, [termos]);

  // Ao abrir a página com #termo, o termo pedido fica realçado (CSS :target); se estiver
  // escondido por um filtro, limpa-se o filtro primeiro.
  const irPara = (id: string) => (e: React.MouseEvent) => {
    const el = document.getElementById(id);
    if (el) return;
    e.preventDefault();
    setConsulta("");
    setArea(null);
    window.setTimeout(() => { window.location.hash = id; }, 0);
  };

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape" && document.activeElement === campo.current) setConsulta("");
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, []);

  const total = visiveis.length;
  const filtrado = consulta.trim() !== "" || area !== null;
  // Depois da primeira procura ou filtro, os termos que aparecem entram com uma pequena animação
  const [mexeu, setMexeu] = useState(false);
  useEffect(() => { if (filtrado) setMexeu(true); }, [filtrado]);

  return (
    <div className="glossario-corpo" data-animar={mexeu ? "" : undefined}>
      <div className="glossario-ferramentas">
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
            placeholder="Procurar, por exemplo Euribor"
            aria-label="Procurar no glossário"
            autoComplete="off"
            spellCheck={false}
          />
          {consulta && (
            <button type="button" className="campo-procura-limpar" onClick={() => { setConsulta(""); campo.current?.focus(); }}>
              Limpar
            </button>
          )}
        </div>
        <div className="filtro-areas" role="group" aria-label="Mostrar termos de uma área">
          <button type="button" aria-pressed={area === null} onClick={() => setArea(null)}>
            Todas <span>{termos.length}</span>
          </button>
          {AREAS_GLOSSARIO.map((a) => (
            <button key={a.id} type="button" aria-pressed={area === a.id} onClick={() => setArea(area === a.id ? null : a.id)}>
              {a.nome} <span>{contaArea[a.id] ?? 0}</span>
            </button>
          ))}
        </div>
        <p className="glossario-conta" aria-live="polite">
          {filtrado ? (total === 1 ? "1 termo encontrado" : `${total} termos encontrados`) : `${total} termos`}
        </p>
      </div>

      <ul className="friso" aria-label="Letras do glossário">
        {LETRAS.map((l, n) => (
          <li key={l} style={{ "--n": n } as React.CSSProperties}>
            {letrasComTermos.has(l) ? <a href={`#letra-${l.toLowerCase()}`} aria-label={l} data-dica={`${l}\n${quantos.get(l)} ${quantos.get(l) === 1 ? "termo" : "termos"}`}><Letra l={l} /></a> : <div className="vazia"><Letra l={l} /></div>}
          </li>
        ))}
      </ul>

      <div className="glossario-grelha">
        <nav className="glossario-letras" aria-label="Ir para uma letra">
          <ol>
            {LETRAS.map((l) => (
              <li key={l}>
                {letrasComTermos.has(l) ? <a href={`#letra-${l.toLowerCase()}`}>{l}</a> : <span aria-hidden="true">{l}</span>}
              </li>
            ))}
          </ol>
        </nav>

        <div className="glossario-lista">
          {grupos.length === 0 && (
            <div className="glossario-vazio">
              <p><strong>Nenhum termo corresponde a esta procura.</strong></p>
              <p>
                Experimente outra palavra, escolha outra área ou veja as <Link href="/faq">FAQs</Link>, onde estão as dúvidas
                mais comuns sobre os números.
              </p>
              <button type="button" className="botao-secundario" onClick={() => { setConsulta(""); setArea(null); }}>
                Ver todos os termos
              </button>
            </div>
          )}
          {grupos.map(([letra, lista]) => (
            <section key={letra} id={`letra-${letra.toLowerCase()}`} className="glossario-grupo" aria-labelledby={`titulo-letra-${letra.toLowerCase()}`}>
              <h2 id={`titulo-letra-${letra.toLowerCase()}`} className="glossario-letra"><Letra l={letra} viva /><span className="sr-only">{letra}</span></h2>
              <div className="glossario-termos">
                {lista.map((x) => (
                  <article key={x.id} id={x.id} className={`termo${x.diagrama ? " termo-com-diagrama" : ""}`}>
                    <div className="termo-texto">
                      <p className="termo-area">{NOME_AREA[x.area]}</p>
                      <h3>{t(x.termo)}</h3>
                      <p>{t(x.texto)}</p>
                      {x.ver.length > 0 && (
                        <p className="termo-ver">
                          Ver também:{" "}
                          {x.ver.map((v, i) => (
                            <span key={v.id}>
                              {i > 0 && ", "}
                              <a href={`#${v.id}`} onClick={irPara(v.id)}>{t(v.termo)}</a>
                            </span>
                          ))}
                        </p>
                      )}
                    </div>
                    {(x.diagrama || x.indicadores.length > 0) && (
                    <div className="termo-lado">
                      {x.diagrama && <DiagramaTermo tipo={x.diagrama} />}
                      {x.indicadores.length > 0 && (
                        <ul className="termo-indicadores" aria-label={`Indicadores relacionados com ${x.termo}`}>
                          {x.indicadores.map((i) => (
                            <li key={i.slug}><Link href={`/indicadores/${i.slug}`}>{i.nome}</Link></li>
                          ))}
                        </ul>
                      )}
                    </div>
                    )}
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
