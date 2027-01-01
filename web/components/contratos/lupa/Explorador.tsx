"use client";

/**
 * A procura de uma entidade pública ou de uma empresa: a ficha com o que contratou (ou ganhou) nos últimos três anos, os sinais de
 * alerta ao lado das semelhantes e, nas câmaras, quem as presidia em cada ano. As fichas vêm em partes (/dados/contratos/…) e só se pede a precisa.
 * O endereço guarda a escolha (?nif=…), para se poder partilhar.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { ComoLer } from "@/components/Info";
import { enderecoAtual, guardarEndereco } from "@/lib/endereco";
import { cemPartes } from "@/lib/desenho";
import { euros, percentagem } from "@/lib/euros";
import { FATIAS, fatiaDe, GRUPOS, type FichaEmpresa, type FichaEntidade } from "@/lib/lupaTipos";

import type { MaisCamara } from "@/lib/mandatosTipos";
import { pedirJson } from "@/lib/pedirJson";
import type { Grupos } from "@/lib/sinaisTipos";
import { CONTACTO } from "@/lib/site";

import { Anos } from "./Anos";
import { CamarasEmpresa } from "./CamarasEmpresa";
import { Concorre } from "./Concorre";
import { Governo } from "./Governo";
import { useMais, type MaisEmpresa } from "./mais";
import { Mandatos } from "./Mandatos";
import { EleicoesDaCamara } from "./partidos/GraficoCamara";
import { RedeFicha } from "./RedeFicha";
import { Sinais } from "./Sinais";

type Linha = [string, string, number];
interface Indice { e: Linha[]; m: Linha[] }
type Aberta = ({ t: "e"; f: FichaEntidade } | { t: "m"; f: FichaEmpresa }) & { k: string; grupos: Grupos };

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const limpar = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function Quadrados({ g }: { g: Record<string, [number, number]> }) {
  const total = Object.values(g).reduce((t, v) => t + v[1], 0);
  const cem = cemPartes(GRUPOS.map((x) => g[x.chave]?.[1] ?? 0));
  return (
    <div className="ex-cem">
      <p>De cada 100 € contratados<ComoLer>Cada quadrado é 1 € em cada 100 € e a cor indica o tipo de procedimento. O número à direita é o de contratos.</ComoLer></p>
      <div className="cc-grelha" aria-hidden="true">{GRUPOS.flatMap((x, i) => Array.from({ length: cem[i] }, (_, k) => <i key={`${x.chave}${k}`} className={`gc-${x.cor}`} />))}</div>
      <ul className="ex-legenda">{GRUPOS.filter((x) => g[x.chave]).map((x) => <li key={x.chave}><span className={`gc-ponto gc-${x.cor}`} />{x.nome}<b>{percentagem((g[x.chave][1] / Math.max(total, 1)) * 100)}</b><small>{n(g[x.chave][0])}</small></li>)}</ul>
    </div>
  );
}

/** O que se junta à ficha de uma empresa: as câmaras que a contrataram e com quem concorre. */
function DaEmpresa({ k, desde, onAbrir }: { k: string; desde: string; onAbrir: (t: "e" | "m", k: string) => void }) {
  const d = useMais<MaisEmpresa>("m", k);
  return <>{d?.cam && <CamarasEmpresa d={d.cam} />}{d?.par && <Concorre lista={d.par} desde={desde} onAbrir={onAbrir} />}</>;
}
/** E à de uma câmara: as empresas de cada mandato. */
function DaCamara({ k, onAbrir }: { k: string; onAbrir: (t: "e" | "m", k: string) => void }) {
  const d = useMais<MaisCamara>("e", k);
  return d && <><Mandatos lista={d.m} desde={2012} onAbrir={onAbrir} />{d.el && <EleicoesDaCamara d={d.el} mandatos={d.m} />}</>;
}

export function Explorador({ desde, ano, ate }: { desde: string; ano: string; ate: string | null }) {
  const id = useId();
  const [indice, setIndice] = useState<Indice | null>(null);
  const [texto, setTexto] = useState("");
  const [aberto, setAberto] = useState(false);
  const [ativa, setAtiva] = useState(0);
  const [ficha, setFicha] = useState<Aberta | null>(null);
  const [erro, setErro] = useState(false);
  const pedido = useRef<Promise<Indice> | null>(null);
  const caixa = useRef<HTMLDivElement>(null), rolarAte = useRef(false);

  const pedirIndice = useCallback(() => {
    pedido.current ??= fetch("/dados/contratos/indice.json").then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then((x: Indice) => { setIndice(x); return x; }).catch((e) => { pedido.current = null; setErro(true); throw e; });
    return pedido.current;
  }, []);
  const abrir = useCallback((t: "e" | "m", k: string, rolar = false) => {
    setErro(false);
    pedirJson<Record<string, unknown>>(`/dados/contratos/${t}-${fatiaDe(k, FATIAS[t])}.json`).then((d) => {
      if (!d[k]) return;
      rolarAte.current = rolar;
      setFicha({ t, k, f: d[k], grupos: d["*"] ?? {} } as Aberta);
      setTexto("");
      setAberto(false);
      const u = enderecoAtual();
      u.searchParams.set("nif", k);
      if (t === "m") u.searchParams.set("empresa", "1"); else u.searchParams.delete("empresa");
      guardarEndereco(u);
    }).catch(() => setErro(true));
  }, []);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const k = p.get("nif");
    if (k) abrir(p.get("empresa") ? "m" : "e", k, true);
  }, [abrir]);
  // Um nome na lista «Onde aparece cada sinal de alerta», mais abaixo na página
  useEffect(() => {
    const ouvir = (ev: Event) => { const { t, k } = (ev as CustomEvent<{ t: "e" | "m"; k: string }>).detail; abrir(t, k, true); };
    window.addEventListener("lupa:abrir", ouvir);
    return () => window.removeEventListener("lupa:abrir", ouvir);
  }, [abrir]);

  // Um nome numa lista mais abaixo abre a ficha, que está no topo da página
  useEffect(() => { if (ficha && rolarAte.current) { rolarAte.current = false; caixa.current?.scrollIntoView({ block: "start" }); } }, [ficha]);

  const achados = useMemo(() => {
    const q = limpar(texto.trim());
    if (!indice || q.length < 2) return [];
    const partes = q.split(/\s+/);
    const serve = (l: Linha) => l[0] === q || partes.every((p) => limpar(l[1]).includes(p));
    return [...indice.e.filter(serve).slice(0, 7).map((l) => ({ t: "e" as const, l })), ...indice.m.filter(serve).slice(0, 7).map((l) => ({ t: "m" as const, l }))];
  }, [texto, indice]);
  const mostrar = aberto && texto.trim().length > 1;
  const f = ficha?.f;
  return (
    <div className="ex">
      <div className="ex-procura" id="lp-ficha" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setAberto(false); }}>
        <label htmlFor={id}>Procurar uma entidade pública ou uma empresa</label>
        <input
          id={id} type="search" role="combobox" aria-expanded={mostrar} aria-controls={`${id}-lista`} aria-autocomplete="list" autoComplete="off"
          aria-activedescendant={mostrar && achados[ativa] ? `${id}-${ativa}` : undefined}
          placeholder="Nome ou NIF" value={texto}
          onFocus={() => { pedirIndice().catch(() => {}); setAberto(true); }}
          onChange={(e) => { setTexto(e.target.value); setAtiva(0); setAberto(true); pedirIndice().catch(() => {}); }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setAberto(false);
            if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setAtiva((k) => Math.max(0, Math.min(achados.length - 1, k + (e.key === "ArrowDown" ? 1 : -1)))); }
            if (e.key === "Enter" && achados[ativa]) { e.preventDefault(); abrir(achados[ativa].t, achados[ativa].l[0]); }
          }}
        />
        {mostrar && (
          <ul id={`${id}-lista`} role="listbox" className="ex-lista">
            {achados.map((a, i) => (
              <li key={`${a.t}${a.l[0]}`} id={`${id}-${i}`} role="option" aria-selected={i === ativa} onPointerEnter={() => setAtiva(i)} onPointerDown={(e) => { e.preventDefault(); abrir(a.t, a.l[0]); }}>
                <span>{a.l[1]}</span><small>{a.t === "e" ? "contrata" : "é contratada"}, {n(a.l[2])} contratos</small>
              </li>
            ))}
            {achados.length === 0 && <li className="ex-nada">{indice ? "Nenhum resultado. A lista inclui apenas as entidades e as empresas com 15 ou mais contratos nos últimos três anos." : erro ? "Não foi possível carregar a lista." : "A carregar…"}</li>}
          </ul>
        )}
      </div>
      {!f && <p className="ex-dica">Por exemplo: {([["501413197", "Universidade do Porto"], ["500051070", "Município de Lisboa"], ["503933813", "Infraestruturas de Portugal"]] as const).map(([k, t], i) => <span key={k}>{i > 0 && ", "}<button type="button" onClick={() => abrir("e", k)}>{t}</button></span>)}.</p>}
      {erro && f === undefined && <p className="ex-dica" role="alert">Não foi possível abrir essa ficha.</p>}
      {ficha && f && (
        <div className="ex-ficha" ref={caixa}>
          <header aria-live="polite">
            <h3>{f.n}</h3>
            <p>{ficha.t === "e" ? "Contratou" : "Ganhou"} <b>{euros(f.t[1])}</b> em <b>{n(f.t[0])}</b> contratos celebrados desde {desde}{ate && <> e publicados até {ate}</>}{ficha.t === "m" && <>, com <b>{n(ficha.f.q)}</b> {ficha.f.q === 1 ? "entidade pública" : "entidades públicas"}</>}. {/^\d{9}$/.test(ficha.k) && <>NIF {ficha.k}.</>}</p>
            {/^\d{9}$/.test(ficha.k) && <p className="ex-ligacoes" data-sem-imagem="">{ficha.t === "e" && ficha.f.h && <a href={ficha.f.h}>Contratos da câmara, um a um</a>}<a href={`/contratos/alteracoes?q=${ficha.k}&periodo=12#al-procurar`}>Alterações aos contratos</a>{ficha.t === "e" && <a href={`/contratos/concursos?q=${ficha.k}`}>Concursos abertos</a>}</p>}
            <p className="ex-anos">{f.a.map((x) => <span key={x[0]}><b>{x[0]}</b>{euros(x[2])}<small>{n(x[1])} contratos</small></span>)}</p>
          </header>
          {ficha.t === "e" && <Sinais key={`s${ficha.k}`} chave={ficha.k} f={ficha.f} grupos={ficha.grupos} desde={desde} ano={ano} />}
          {ficha.t === "e" && ficha.f.gov && <><Governo key={`g${ficha.k}`} dados={ficha.f.gov} /><DaCamara key={`c${ficha.k}`} k={ficha.k} onAbrir={(t, k) => abrir(t, k, true)} /></>}
          {f.hi && <Anos key={`a${ficha.t}${ficha.k}`} anos={f.hi} empresa={ficha.t === "m"} ate={ate} />}
          {ficha.t === "m" && <DaEmpresa key={`d${ficha.k}`} k={ficha.k} desde={desde} onAbrir={(t, k) => abrir(t, k, true)} />}
          <div className="ex-corpo">
            <Quadrados g={f.g} />
            <div className="ex-topo">
              <p>{ficha.t === "e" ? "Empresas com mais valor por ajuste direto e consulta prévia" : "Entidades que mais a contrataram"}<ComoLer>A área de cada círculo é o valor dos contratos. A maior serve de medida às outras.</ComoLer></p>
              <ol>
                {f.e.map(([nome, k, q, v]) => (
                  <li key={nome}>
                    <span className="ex-bola" aria-hidden="true"><i style={{ width: `${Math.max(Math.sqrt(v / Math.max(f.e[0][3], 1)) * 100, 8)}%` }} /></span>
                    <span>{k ? <button type="button" onClick={() => abrir(ficha.t === "e" ? "m" : "e", k, true)}>{nome}</button> : nome}<small>{n(q)} {q === 1 ? "contrato" : "contratos"}, {euros(v)}</small></span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
          <RedeFicha key={`${ficha.t}${ficha.k}`} ficha={ficha} onAbrir={(t, k) => abrir(t, k, true)} />
          <p className="ex-erro" data-sem-imagem=""><b>Encontrou um erro nesta ficha?</b> Escreva para <a href={`mailto:${CONTACTO}?subject=${encodeURIComponent(`Erro na ficha de ${f.n}${/^\d{9}$/.test(ficha.k) ? ` (NIF ${ficha.k})` : ""}`)}`}>{CONTACTO}</a>, com o número do contrato. Os valores são os que as entidades públicas registaram no BASE: quando o erro está no registo, só a entidade o pode corrigir.</p>
        </div>
      )}
    </div>
  );
}
