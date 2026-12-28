"use client";

/**
 * A procura de uma entidade pública ou de uma empresa: a ficha com o que contratou (ou ganhou) nos últimos três anos e, nas
 * entidades, os sinais ao lado do valor de todo o país. As fichas vêm em partes (/dados/contratos/…) e só se pede a precisa.
 * O endereço guarda a escolha (?nif=…), para se poder partilhar.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { enderecoAtual, guardarEndereco } from "@/lib/endereco";
import { cemPartes } from "@/lib/desenho";
import { euros, percentagem } from "@/lib/euros";
import { FATIAS, fatiaDe, GRUPOS, type FichaEmpresa, type FichaEntidade } from "@/lib/lupaTipos";

import { RedeFicha } from "./RedeFicha";

type Linha = [string, string, number];
interface Indice { e: Linha[]; m: Linha[] }
export interface Referencia { perto: number; um: number; mais: number; dias: number }
type Aberta = { t: "e"; k: string; f: FichaEntidade } | { t: "m"; k: string; f: FichaEmpresa };

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const limpar = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Uma régua de 0 % até ao maior dos dois valores: o ponto é a entidade, o traço é o país. */
function Regua({ nome, valor, pais, texto, nota }: { nome: string; valor: number; pais: number | null; texto: string; nota: string }) {
  // Uma contagem não se compara com o país: mostra-se um ponto por caso
  if (pais === null) return (
    <li className={valor > 0 ? "acima" : undefined}>
      <span className="ex-sinal-nome">{nome}</span>
      <b>{texto}</b>
      {valor > 0 && <span className="lp-pontos-lista ex-casos" aria-hidden="true">{Array.from({ length: Math.min(valor, 120) }, (_, i) => <i key={i} />)}</span>}
      <small>{nota}</small>
    </li>
  );
  const max = Math.max(valor, pais, 0.001) * 1.12;
  return (
    <li className={valor > pais * 1.25 ? "acima" : undefined}>
      <span className="ex-sinal-nome">{nome}</span>
      <b>{texto}</b>
      <span className="ex-regua" aria-hidden="true"><i className="ex-pais" style={{ left: `${(pais / max) * 100}%` }} /><i className="ex-ponto" style={{ left: `${(valor / max) * 100}%` }} /></span>
      <small>{nota}</small>
    </li>
  );
}

function Quadrados({ g }: { g: Record<string, [number, number]> }) {
  const total = Object.values(g).reduce((t, v) => t + v[1], 0);
  const cem = cemPartes(GRUPOS.map((x) => g[x.chave]?.[1] ?? 0));
  return (
    <div className="ex-cem">
      <p>De cada 100 € contratados</p>
      <div className="cc-grelha" aria-hidden="true">{GRUPOS.flatMap((x, i) => Array.from({ length: cem[i] }, (_, k) => <i key={`${x.chave}${k}`} className={`gc-${x.cor}`} />))}</div>
      <ul className="ex-legenda">{GRUPOS.filter((x) => g[x.chave]).map((x) => <li key={x.chave}><span className={`gc-ponto gc-${x.cor}`} />{x.nome}<b>{percentagem((g[x.chave][1] / Math.max(total, 1)) * 100)}</b><small>{n(g[x.chave][0])}</small></li>)}</ul>
    </div>
  );
}

export function Explorador({ referencia, desde }: { referencia: Referencia; desde: string }) {
  const id = useId();
  const [indice, setIndice] = useState<Indice | null>(null);
  const [texto, setTexto] = useState("");
  const [aberto, setAberto] = useState(false);
  const [ativa, setAtiva] = useState(0);
  const [ficha, setFicha] = useState<Aberta | null>(null);
  const [erro, setErro] = useState(false);
  const pedido = useRef<Promise<Indice> | null>(null);
  const raiz = useRef<HTMLDivElement>(null);

  const pedirIndice = useCallback(() => {
    pedido.current ??= fetch("/dados/contratos/indice.json").then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then((x: Indice) => { setIndice(x); return x; }).catch((e) => { pedido.current = null; setErro(true); throw e; });
    return pedido.current;
  }, []);
  const abrir = useCallback((t: "e" | "m", k: string, rolar = false) => {
    setErro(false);
    fetch(`/dados/contratos/${t}-${fatiaDe(k, FATIAS[t])}.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then((d) => {
      if (!d[k]) return;
      setFicha({ t, k, f: d[k] } as Aberta);
      setTexto("");
      setAberto(false);
      const u = enderecoAtual();
      u.searchParams.set("nif", k);
      if (t === "m") u.searchParams.set("empresa", "1"); else u.searchParams.delete("empresa");
      guardarEndereco(u);
      if (rolar) raiz.current?.scrollIntoView({ block: "start" });
    }).catch(() => setErro(true));
  }, []);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const k = p.get("nif");
    if (k) abrir(p.get("empresa") ? "m" : "e", k, true);
  }, [abrir]);
  // «Abrir a ficha» num ponto da rede do país
  useEffect(() => {
    const ouvir = (ev: Event) => { const { t, k } = (ev as CustomEvent<{ t: "e" | "m"; k: string }>).detail; abrir(t, k, true); };
    window.addEventListener("lupa:abrir", ouvir);
    return () => window.removeEventListener("lupa:abrir", ouvir);
  }, [abrir]);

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
    <div className="ex" ref={raiz}>
      <div className="ex-procura" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setAberto(false); }}>
        <label htmlFor={id}>Procurar uma entidade pública ou uma empresa</label>
        <input
          id={id} type="search" role="combobox" aria-expanded={mostrar} aria-controls={`${id}-lista`} aria-autocomplete="list" autoComplete="off"
          aria-activedescendant={mostrar && achados[ativa] ? `${id}-${ativa}` : undefined}
          placeholder="Nome ou NIF: câmara, hospital, universidade, empresa" value={texto}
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
        <div className="ex-ficha" aria-live="polite">
          <header>
            <h3>{f.n}</h3>
            <p>{ficha.t === "e" ? "Contratou" : "Ganhou"} <b>{euros(f.t[1])}</b> em <b>{n(f.t[0])}</b> contratos desde {desde}{ficha.t === "m" && <>, com <b>{n(ficha.f.q)}</b> {ficha.f.q === 1 ? "entidade pública" : "entidades públicas"}</>}. {/^\d{9}$/.test(ficha.k) && <>NIF {ficha.k}.</>}</p>
            {/^\d{9}$/.test(ficha.k) && <p className="ex-ligacoes" data-sem-imagem=""><a href={`/contratos/alteracoes?q=${ficha.k}&periodo=12#al-procurar`}>Alterações aos contratos</a>{ficha.t === "e" && <a href={`/contratos/concursos?q=${ficha.k}`}>Concursos abertos</a>}</p>}
            <p className="ex-anos">{f.a.map((x) => <span key={x[0]}><b>{x[0]}</b>{euros(x[2])}<small>{n(x[1])} contratos</small></span>)}</p>
          </header>
          <div className="ex-corpo">
            <Quadrados g={f.g} />
            {ficha.t === "e" && (
              <ul className="ex-sinais" aria-label="Indicadores, comparados com os do país">
                {ficha.f.l[1] >= 10 && <Regua nome="Valor próximo do limite legal" valor={(ficha.f.l[0] / ficha.f.l[1]) * 100} pais={referencia.perto} texto={percentagem((ficha.f.l[0] / ficha.f.l[1]) * 100)} nota={`dos ${n(ficha.f.l[1])} ajustes diretos pelo valor ficaram nos últimos 5 % antes do limite; no país, ${percentagem(referencia.perto)}`} />}
                {ficha.f.c[1] >= 5 && <Regua nome="Concursos com um só concorrente" valor={(ficha.f.c[0] / ficha.f.c[1]) * 100} pais={referencia.um} texto={percentagem((ficha.f.c[0] / ficha.f.c[1]) * 100)} nota={`${n(ficha.f.c[0])} de ${n(ficha.f.c[1])} concursos; no país, ${percentagem(referencia.um)}`} />}
                {ficha.f.l[1] >= 10 && <Regua nome="Limite da empresa já atingido" valor={ficha.f.r} pais={null} texto={n(ficha.f.r)} nota="contratos deste ano, escolhidos pelo valor, com empresas que já tinham somado o limite" />}
                <Regua nome="Compras seguidas em 30 dias" valor={ficha.f.s} pais={null} texto={n(ficha.f.s)} nota="casos em que os ajustes diretos do mesmo tipo à mesma empresa somam o limite" />
                {ficha.f.f[1] >= 10 && <Regua nome="Custo final superior ao contratado" valor={(ficha.f.f[0] / ficha.f.f[1]) * 100} pais={referencia.mais} texto={percentagem((ficha.f.f[0] / ficha.f.f[1]) * 100)} nota={`${n(ficha.f.f[0])} dos ${n(ficha.f.f[1])} contratos fechados; no país, ${percentagem(referencia.mais)}`} />}
                {ficha.f.d !== null && <Regua nome="Dias até publicar no BASE" valor={ficha.f.d} pais={referencia.dias} texto={`${n(Math.round(ficha.f.d))}`} nota={`valor mediano; no país, ${n(Math.round(referencia.dias))}`} />}
              </ul>
            )}
            <div className="ex-topo">
              <p>{ficha.t === "e" ? "Empresas com mais valor por ajuste direto e consulta prévia" : "Entidades que mais a contrataram"}</p>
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
        </div>
      )}
    </div>
  );
}
