"use client";

/** O mapa das embarcações em direto e, ao lado, a lista ou o cartão da que foi escolhida. O desenho do mapa está em motor.js. */
import { useEffect, useMemo, useRef, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { TituloSeccao } from "@/components/TituloSeccao";
import { chave } from "@/lib/nomes";
import { nomePais } from "@/lib/paisesMundo";

import { Foto } from "./Foto";
import { anda, estadoDe, Frota, GRUPOS, nomeDe, ORDEM, rumoDe, tipoDe, type Grupo, type Linha, type Navio } from "./frota";
import type { Vista, Vivo } from "./motor";
import { demorada, escalaDe, horaDe, PORTOS, quando, type Portos } from "./escalas";

const NB = "\u00a0", PEDE = 30_000;
const VISTAS: [Vista, string, (n: Navio) => boolean][] = [["lisboa", "Lisboa", (n) => n.lat > 38.2 && n.lat < 39.1 && n.lon > -12], ["madeira", "Madeira", (n) => n.lat < 34], ["continente", "Continente", (n) => n.lon > -12], ["acores", "Açores", (n) => n.lon < -20]];
const Traco = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
const Ponto = ({ g }: { g: Grupo }) => <i className="nau-cor" data-g={g} aria-hidden="true" />;
const nos = (v: number) => `${v.toLocaleString("pt-PT", { maximumFractionDigits: 1 })}${NB}nós`, kmh = (v: number) => `${Math.round(v * 1.852)}${NB}km/h`;
const juntos = (v: string[]) => v.join(", ").replace(/, ([^,]*)$/, " e $1");
const idade = (s: number) => (s < 90 ? `${s}${NB}segundo${s === 1 ? "" : "s"}` : `${Math.round(s / 60)}${NB}minutos`);

function Cartao({ n, agora, portos, fechar, seguir }: { n: Navio; agora: number; portos: Portos | null; fechar: () => void; seguir: () => void }) {
  const s = Math.max(0, Math.round((agora - n.t0) / 1000)), x = escalaDe(n, portos), hora = horaDe(Date.now()), parado = !anda(n), longa = x?.aqui && demorada(x.e, hora), nome = nomeDe(n);
  const linhas: [string, React.ReactNode][] = [
    [parado ? "Estado" : "Velocidade", parado ? estadoDe(n) : <>{kmh(n.nos!)} <small>{nos(n.nos!)}</small></>],
    ...(!parado && n.rumo !== null ? [["Rumo", <>{rumoDe(n.rumo)} <small>{Math.round(n.rumo)}°</small></>] as [string, React.ReactNode]] : []),
    ...(n.comprimento ? [["Comprimento", `${n.comprimento}${NB}m`] as [string, React.ReactNode]] : []),
    ...(n.bandeira ? [["Bandeira", <span key="b" className="nau-pais"><BandeiraPais pais={n.bandeira} largura={22} />{nomePais(n.bandeira)}</span>] as [string, React.ReactNode]] : []),
    n.imo ? ["Número IMO", n.imo] : ["Número MMSI", n.id],
  ];
  return (
    <div className="nau-cartao">
      <button type="button" className="nau-fecha" onClick={fechar} aria-label="Voltar à lista"><Traco d="M6 6l12 12M18 6L6 18" /></button>
      {n.imo && <Foto key={n.imo} imo={n.imo} nome={nome} />}
      <h3>{nome}</h3>
      <p className="nau-tipo"><Ponto g={n.grupo} />{x?.e.tipo ?? tipoDe(n.tipo)}</p>
      {x && !longa && <div className="nau-escala">
        {(x.e.de || x.e.para) && <div className="nau-pontas">
          <div><small>De</small><b>{x.e.de ?? "Por indicar"}</b></div>
          <div className="nau-meio" aria-hidden="true"><i /></div>
          <div><small>{x.aqui ? "Segue para" : "Para"}</small><b>{x.aqui ? (x.e.para ?? "Por indicar") : PORTOS[x.porto].nome}</b></div>
        </div>}
        <p>{x.aqui ? <>{x.e.chegou ? "Entrou" : "Chegada"} {PORTOS[x.porto].em} {quando(x.e.chegou ?? x.e.chega!, hora)}. {x.e.parte && x.e.parte > hora ? <>Saída prevista {quando(x.e.parte, hora)}.</> : null}</> : <>Chegada prevista {quando(x.e.chega!, hora)}.{x.e.para ? <> Segue depois para {x.e.para}.</> : null}</>} {x.e.sitio}.</p>
        <p className="nau-origem">Escala registada pelos {x.porto === "lisboa" ? "serviços do Porto de Lisboa" : "Portos da Madeira"}</p>
      </div>}
      {longa && <p className="nau-aviso">No Porto de Lisboa desde {new Date(`${x!.e.chegou!.slice(0, 10)}T12:00Z`).toLocaleDateString("pt-PT", { month: "long", year: "numeric", timeZone: "UTC" })}{x!.e.motivo ? `. Motivo registado: ${x!.e.motivo.toLowerCase()}` : ""}.</p>}
      {!x && n.destino && <p className="nau-aviso">Destino indicado pela tripulação: <b>{Array.isArray(n.destino) ? `${n.destino[0]} (${nomePais(n.destino[1])})` : `«${n.destino}»`}</b></p>}
      <dl>{linhas.map(([t, v]) => <div key={t}><dt>{t}</dt><dd>{v}</dd></div>)}</dl>
      <p className="nau-pulso" data-velha={s > 360 || undefined}><i aria-hidden="true" />Posição recebida há {idade(s)}</p>
      <button type="button" className="nau-segue" onClick={seguir}>Centrar no mapa</button>
    </div>
  );
}

export function Mapa({ frota, portos, eleito, setEleito, contar, motor }: { frota: Frota; portos: Portos | null; eleito: string | null; setEleito: (id: string | null) => void; contar: () => void; motor: React.RefObject<Vivo | null> }) {
  const caixa = useRef<HTMLDivElement>(null), palco = useRef<HTMLElement>(null);
  const [fase, setFase] = useState<"espera" | "direto" | "falha" | "semMapa">("espera"), [vez, setVez] = useState(0), [recetores, setRecetores] = useState<string[]>([]), [vista, setVista] = useState<Vista | null>("lisboa"), [q, setQ] = useState(""), [vazio, setVazio] = useState(false), [cheio, setCheio] = useState(false), [, bater] = useState(0);
  const recebido = useRef(0);
  useEffect(() => {
    let morto = false, relogio = 0, falhas = 0;
    const pedir = async () => {
      clearTimeout(relogio);
      if (morto || document.hidden) return;
      try {
        const r = await fetch("/fonte/navios.json", { signal: AbortSignal.timeout(20_000) });
        if (!r.ok) throw new Error(String(r.status));
        const d = (await r.json()) as { falha?: boolean; v: Linha[]; r: string[] };
        if (d.falha) throw new Error("sem posições");
        if (morto) return;
        frota.receber(d.v, Number(r.headers.get("age")) || 0, performance.now());
        falhas = 0; recebido.current = Date.now(); setRecetores(d.r); setFase((f) => (f === "semMapa" ? f : "direto")); setVez((v) => v + 1); contar();
      } catch { if (!morto && (++falhas > 2 || !recebido.current)) setFase((f) => (f === "semMapa" ? f : "falha")); }
      if (!morto) relogio = window.setTimeout(pedir, PEDE);
    };
    let ligar: (() => void) | null = null;
    // O mapa só se pede quando a secção está perto do ecrã
    const olha = new IntersectionObserver((e) => {
      if (!e.some((x) => x.isIntersecting)) return;
      olha.disconnect(); pedir();
      import("./motor.js").then((m) => m.abrirVivo(caixa.current!, frota, { eleito: setEleito, vista: setVista, vazio: setVazio })).then((m) => { if (morto) m.fechar(); else { motor.current = m; ligar = () => m.fechar(); caixa.current?.setAttribute("data-pronto", ""); } }).catch(() => { if (!morto) setFase("semMapa"); });
    }, { rootMargin: "300px" });
    if (caixa.current) olha.observe(caixa.current);
    const visivel = () => { if (!document.hidden && recebido.current) pedir(); }, ecra = () => { const c = document.fullscreenElement === palco.current; setCheio(c); motor.current?.largar(c); };
    document.addEventListener("visibilitychange", visivel); document.addEventListener("fullscreenchange", ecra);
    const segundo = window.setInterval(() => { if (!document.hidden) bater((v) => v + 1); }, 1_000);
    return () => { morto = true; olha.disconnect(); clearTimeout(relogio); clearInterval(segundo); document.removeEventListener("visibilitychange", visivel); document.removeEventListener("fullscreenchange", ecra); ligar?.(); motor.current = null; };
  }, [frota, setEleito, contar, motor]);
  useEffect(() => {
    motor.current?.eleger(eleito);
    if (!eleito) return;
    const c = new AbortController();
    fetch(`/fonte/navio/rasto-${eleito}.json`, { signal: c.signal }).then((r) => (r.ok ? r.json() : {})).then((d: { c?: [number, number][] }) => motor.current?.rasto(d.c ?? null)).catch(() => {});
    return () => c.abort();
  }, [eleito, motor]);

  const lista = useMemo(() => [...frota.navios.values()].sort((a, b) => Number(anda(b)) - Number(anda(a)) || (b.comprimento ?? 0) - (a.comprimento ?? 0)), [frota, vez]); // eslint-disable-line react-hooks/exhaustive-deps
  const vistos = useMemo(() => { const p = chave(q); return p ? lista.filter((n) => chave([n.nome, n.imo ?? "", n.id, tipoDe(n.tipo), GRUPOS[n.grupo].nome, n.bandeira ? nomePais(n.bandeira) : "", Array.isArray(n.destino) ? n.destino[0] : (n.destino ?? "")].join(" ")).includes(p)) : lista; }, [lista, q]);
  const conta = useMemo(() => new Map(ORDEM.map((g) => [g, lista.filter((n) => n.grupo === g).length])), [lista]);
  const n = eleito ? frota.navios.get(eleito) ?? null : null, navegam = lista.filter(anda).length, agora = typeof performance === "undefined" ? 0 : performance.now();
  const botoes = VISTAS.map(([v, nome, f]) => [v, nome, lista.filter(f).length] as const).filter(([v, , c]) => v !== "acores" || c > 0);
  return (
    <section className="nau-direto" ref={palco} data-cheio={cheio || undefined} aria-labelledby="nau-direto">
      <TituloSeccao id="nau-direto" fonte="Fonte: Open Waters AIS, com as posições emitidas pelas embarcações. Não é uma fonte oficial" ler={<>Cada símbolo é uma embarcação, virada para onde aponta a proa. A cor diz o tipo. O símbolo com uma seta clara está a navegar; o liso está parado e o círculo é o de uma embarcação que não emite a direção da proa. De perto, os navios maiores aparecem com o comprimento e a largura verdadeiros. A linha atrás da embarcação escolhida mostra por onde passou nas últimas doze horas.</>}>Em direto</TituloSeccao>
      <div className="nau-corpo">
        <div className="nau-palco">
          <div ref={caixa} className="nau-mapa" role="region" aria-label={`Mapa com ${lista.length} embarcações no mar português. As setas do teclado deslocam o mapa e as teclas mais e menos aproximam e afastam. A lista ao lado tem as mesmas embarcações.`} />
          <div className="nau-vistas" role="group" aria-label="Zona do mapa" data-sem-imagem="">{botoes.map(([v, nome, c]) => <button key={v} type="button" aria-pressed={vista === v} onClick={() => motor.current?.ver(v)}>{nome}{lista.length ? <small>{c}</small> : null}</button>)}</div>
          <div className="nau-regua" role="group" aria-label="Comandos do mapa" data-sem-imagem="">
            <button type="button" onClick={() => motor.current?.aproximar(1)} aria-label="Aproximar"><Traco d="M12 5v14M5 12h14" /></button>
            <button type="button" onClick={() => motor.current?.aproximar(-1)} aria-label="Afastar"><Traco d="M5 12h14" /></button>
            <button type="button" className="nau-b-cheio" onClick={() => (cheio ? document.exitFullscreen() : palco.current?.requestFullscreen?.())} aria-label={cheio ? "Sair do ecrã inteiro" : "Ver em ecrã inteiro"}><Traco d={cheio ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"} /></button>
          </div>
          {fase !== "direto" ? <p className="nau-recado" role="status">{fase === "espera" ? "A receber as posições…" : fase === "semMapa" ? "O mapa não abriu neste navegador. A lista ao lado continua a atualizar-se." : "As posições não estão disponíveis neste momento. O mapa volta a tentar de 30 em 30 segundos."}</p>
            : vazio ? <p className="nau-recado" role="status">Nenhuma posição recebida nesta parte do mar.{recetores.length ? <> Neste momento só há recetores em {juntos(recetores)}.</> : null}</p> : null}
          <a className="nau-credito" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenMapTiles © OpenStreetMap</a>
        </div>
        <div className="nau-lado" data-cartao={n ? "" : undefined}>
          {n ? <Cartao n={n} agora={agora} portos={portos} fechar={() => setEleito(null)} seguir={() => { motor.current?.eleger(n.id, true); if (innerWidth < 960) palco.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }} /> : <>
            <p className="nau-conta"><b>{fase === "espera" ? "–" : lista.length}</b> embarcações com posição recebida{navegam ? <>, <span>{navegam} a navegar</span></> : null}</p>
            <ul className="nau-grupos" aria-label="Embarcações por tipo">{ORDEM.map((g) => <li key={g}><Ponto g={g} />{GRUPOS[g].nome}<b>{conta.get(g)}</b></li>)}</ul>
            <div className="nau-lista">
              <input type="search" value={q} onChange={(x) => setQ(x.target.value)} placeholder="Nome, tipo, bandeira ou destino" aria-label="Procurar uma embarcação" data-sem-imagem="" />
              {vistos.length ? <ul>{vistos.map((x) => (
                <li key={x.id}><button type="button" onClick={() => { setEleito(x.id); motor.current?.eleger(x.id, true); }}>
                  <Ponto g={x.grupo} /><span><b>{nomeDe(x)}</b><small>{tipoDe(x.tipo)}{x.comprimento ? `, ${x.comprimento}${NB}m` : ""}</small></span><em data-anda={anda(x) || undefined}>{anda(x) ? kmh(x.nos!) : estadoDe(x)}</em>
                </button></li>))}</ul> : <p>{fase === "direto" ? (q ? "Nenhuma embarcação corresponde à procura." : "Nenhuma embarcação com posição recebida neste momento.") : ""}</p>}
            </div>
          </>}
          <p className="nau-hora">{recebido.current ? <>Atualizado às {new Date(recebido.current).toLocaleTimeString("pt-PT")}{recetores.length ? <>. {recetores.length} recetor{recetores.length === 1 ? "" : "es"} em Portugal: {juntos(recetores)}</> : null}</> : null}</p>
        </div>
      </div>
    </section>
  );
}
