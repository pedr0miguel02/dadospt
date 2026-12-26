"use client";

/**
 * A navegação de cima. No computador, uma entrada por área, com um painel onde as páginas estão arrumadas em colunas; num ecrã
 * mais estreito, um botão «Menu» que abre as mesmas áreas a toda a altura. As áreas vêm de lib/areas.ts.
 */
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";

import { IconeTema } from "@/components/IconeTema";
import Link from "@/components/Ligacao";
import { lugarDe, type Area, type ItemMenu } from "@/lib/areasTipos";

import "./navegacao.css";

const total = (n: number) => String(n);

function Entrada({ item, atual, aoIr, curto }: { item: ItemMenu; atual: boolean; aoIr: () => void; curto?: boolean }) {
  return (
    <Link href={item.href} aria-current={atual ? "page" : undefined} onClick={aoIr} className="mnv-item">
      <IconeTema tema={item.icone} tamanho={34} />
      <span className="mnv-item-nome">{item.nome}{item.total ? <small>{total(item.total)}</small> : null}</span>
      {!curto && <span className="mnv-item-resumo">{item.resumo}</span>}
    </Link>
  );
}

function PainelArea({ area, caminho, fechar }: { area: Area; caminho: string; fechar: () => void }) {
  const curto = area.id === "indicadores";
  return (
    <div className="mnv-colunas" data-n={area.grupos.length} data-curto={curto || undefined}>
      {area.grupos.map((g, i) => (
        <section key={g.titulo} style={{ "--i": i } as React.CSSProperties}>
          <h2>{g.titulo}</h2>
          <ul>{g.itens.map((t) => <li key={t.href}><Entrada item={t} atual={caminho === t.href} aoIr={fechar} curto={curto} /></li>)}</ul>
        </section>
      ))}
    </div>
  );
}

export function MenuAreas({ areas }: { areas: Area[] }) {
  const caminho = usePathname() ?? "";
  const [aberta, setAberta] = useState<string | null>(null);
  const raiz = useRef<HTMLElement>(null);
  const id = useId();
  const lugar = lugarDe(areas, caminho);
  const atual = lugar?.area.id ?? (caminho.startsWith("/indicadores") ? "indicadores" : caminho.startsWith("/eleicoes") ? "politica" : null);
  const fechar = useCallback(() => setAberta(null), []);

  useEffect(fechar, [caminho, fechar]);
  useEffect(() => {
    if (!aberta) return;
    const fora = (e: PointerEvent) => { if (!raiz.current?.contains(e.target as Node)) fechar(); };
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      raiz.current?.querySelector<HTMLElement>(`[data-area="${aberta}"]`)?.focus();
      fechar();
    };
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("pointerdown", fora); document.removeEventListener("keydown", tecla); };
  }, [aberta, fechar]);

  return (
    <nav aria-label="Principal" className="mnv" ref={raiz}>
      <Link href="/hoje" className="mnv-botao" aria-current={caminho === "/hoje" ? "page" : undefined}>Hoje</Link>
      {areas.map((a) => (
        <div key={a.id} className="mnv-area" data-aberta={aberta === a.id || undefined}>
          <button type="button" className="mnv-botao" data-area={a.id} aria-expanded={aberta === a.id} aria-controls={`${id}-${a.id}`} aria-current={atual === a.id ? "true" : undefined}
            onClick={() => setAberta((x) => (x === a.id ? null : a.id))}>
            {a.nome}
            <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 3.5 5 7l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <div className="mnv-painel" id={`${id}-${a.id}`} inert={aberta !== a.id}>
            <PainelArea area={a} caminho={caminho} fechar={fechar} />
          </div>
        </div>
      ))}
    </nav>
  );
}

export function MenuMovel({ areas }: { areas: Area[] }) {
  const caminho = usePathname() ?? "";
  const [aberto, setAberto] = useState(false);
  const lugar = lugarDe(areas, caminho);
  const [area, setArea] = useState<string | null>(null);
  const painel = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const id = useId();
  const fechar = useCallback(() => setAberto(false), []);

  useEffect(fechar, [caminho, fechar]);
  useEffect(() => {
    if (!aberto) return;
    setArea(lugar?.area.id ?? null);
    const antes = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") { fechar(); botao.current?.focus(); }
      if (e.key !== "Tab" || !painel.current) return;
      const f = [botao.current!, ...painel.current.querySelectorAll<HTMLElement>("a[href], button")].filter((x) => x.offsetParent !== null);
      const i = f.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    };
    const largo = window.matchMedia("(min-width: 1270px)");
    largo.addEventListener("change", fechar);
    document.addEventListener("keydown", tecla);
    return () => { document.documentElement.style.overflow = antes; document.removeEventListener("keydown", tecla); largo.removeEventListener("change", fechar); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);

  return (
    <>
      <button ref={botao} type="button" className="mnv-abrir" aria-expanded={aberto} aria-controls={id} onClick={() => setAberto((a) => !a)}>
        <span className="mnv-tracos" aria-hidden="true"><i /><i /></span>
        <span className="mnv-abrir-texto">{aberto ? "Fechar" : "Menu"}</span>
      </button>
      <div className="mnv-folha" id={id} ref={painel} data-aberta={aberto || undefined} inert={!aberto}>
        <nav aria-label="Menu do site">
          <Link href="/hoje" className="mnv-hoje" onClick={fechar} aria-current={caminho === "/hoje" ? "page" : undefined}>
            <IconeTema tema="hoje" tamanho={40} />
            <span>Hoje<small>O dia em Portugal: meteorologia, legislação e indicadores</small></span>
          </Link>
          {areas.map((a) => (
            <section key={a.id} data-aberta={area === a.id || undefined}>
              <h2>
                <button type="button" aria-expanded={area === a.id} aria-controls={`${id}-${a.id}`} onClick={() => setArea((x) => (x === a.id ? null : a.id))}>
                  <IconeTema tema={a.icone} tamanho={40} />
                  <span>{a.nome}</span>
                  <svg width="14" height="14" viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 3.5 5 7l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
              </h2>
              <div className="mnv-dobra" id={`${id}-${a.id}`} inert={area !== a.id}>
                <div>
                  {a.grupos.map((g) => (
                    <div key={g.titulo} className="mnv-grupo">
                      <h3>{g.titulo}</h3>
                      <ul>{g.itens.map((t) => <li key={t.href}><Link href={t.href} onClick={fechar} aria-current={caminho === t.href ? "page" : undefined}><IconeTema tema={t.icone} tamanho={28} />{t.nome}</Link></li>)}</ul>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          ))}
        </nav>
      </div>
    </>
  );
}

/** A barra da área: onde se está e as outras páginas do mesmo grupo, à mão. */
export function BarraArea({ areas }: { areas: Area[] }) {
  const caminho = usePathname() ?? "";
  const lista = useRef<HTMLUListElement>(null);
  const lugar = lugarDe(areas, caminho);
  useEffect(() => {
    const el = lista.current?.querySelector<HTMLElement>("[aria-current]");
    if (el && lista.current) lista.current.scrollLeft = el.offsetLeft - lista.current.clientWidth / 2 + el.offsetWidth / 2;
  }, [caminho]);
  if (!lugar || caminho === "/" || lugar.area.id === "tempo" && lugar.grupo.titulo === "Meteorologia") return null;
  const { area, grupo, item } = lugar;
  // Grupos pequenos da mesma área juntam-se, para a barra ter sempre companhia
  const itens = grupo.itens.length > 2 ? grupo.itens : area.grupos.flatMap((g) => g.itens);
  return (
    <nav className="mnv-barra" aria-label={`${area.nome}: ${grupo.titulo}`}>
      <div>
        <p>{area.href && area.href !== caminho ? <Link href={area.href}>{area.nome}</Link> : area.nome}</p>
        <ul ref={lista}>
          {itens.map((t) => <li key={t.href}><Link href={t.href} aria-current={t.href === item.href ? (caminho === t.href ? "page" : "true") : undefined}><IconeTema tema={t.icone} tamanho={22} />{t.nome}</Link></li>)}
        </ul>
      </div>
    </nav>
  );
}
