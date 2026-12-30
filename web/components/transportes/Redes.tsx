"use client";

/** O mapa dos transportes: as camadas, a pesquisa, o relógio e a ficha do que se escolhe. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { enderecoAtual, guardarEndereco } from "@/lib/endereco";
import { SERVICOS, chaveMapa, type AeroportoMapa, type Greve, type GreveIndice, type HorarioComboios, type HorarioMetro, type Trafego } from "@/lib/transportesTipos";

import { carregarDetalhe, carregarMapa, diaDe, inteira, pedir, porHora, redeComboios, redeMetro, viagensDoDia, type Caixa, type Dados, type Rede, type Viagem } from "./dadosRedes";
import { Dia, type Modo } from "./Dia";
import { FichaAeroporto, FichaComboio, FichaEstacao, FichaEstrada, FichaLinha, FichaMetroEstacao, FichaMetroLinha, FichaRadar, type InfoPortagens, type PorAbrir } from "./Fichas";
import { MapaRedes, type Camada, type ControloMapa, type Escolha } from "./MapaRedes";
import { Pesquisa, type Achado } from "./Pesquisa";
import { Placa } from "./Placa";
import { agoraEmLisboa, maisDias } from "./tempo";

const CAMADAS: { c: Camada; nome: string; curto?: string; amostra: React.ReactNode }[] = [
  { c: "comboio", nome: "Comboio", amostra: <i data-a="fer" /> },
  { c: "metro", nome: "Metro", amostra: <i data-a="metro" /> },
  { c: "A", nome: "Autoestradas", amostra: <Placa c="A" n="A" /> },
  { c: "portagens", nome: "Portagens", amostra: <i data-a="portagem" /> },
  { c: "radares", nome: "Radares fixos", curto: "Radares", amostra: <i data-a="radar" /> },
  { c: "IP", nome: "Itinerários principais", curto: "Principais", amostra: <Placa c="IP" n="IP" /> },
  { c: "IC", nome: "Itinerários complementares", curto: "Complementares", amostra: <Placa c="IC" n="IC" /> },
  { c: "EN", nome: "Estradas nacionais", curto: "Nacionais", amostra: <Placa c="EN" n="EN" /> },
  { c: "ER", nome: "Estradas regionais", curto: "Regionais", amostra: <Placa c="ER" n="ER" /> },
  { c: "projeto", nome: "Em projeto", amostra: <i data-a="projeto" /> },
  { c: "aeroportos", nome: "Aeroportos", amostra: <i data-a="aviao"><svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0-10c1 0 1.700 1.300 1.700 3v3.300L10 1.800v2.400L1.700 1.700v4.100L4.300 7.900v1.700L0 8.300l-4.300 1.300V7.900l2.600-2.100V1.700L-10 4.200V1.800l8.300-5.500V-7c0-1.700.700-3 1.700-3z" transform="rotate(45)" /></svg></i> },
];
const LIGADAS: Record<Camada, boolean> = { comboio: true, metro: true, A: true, portagens: true, radares: true, IP: true, IC: true, EN: true, ER: true, projeto: false, aeroportos: true };
const MINUTOS_POR_SEGUNDO = 20;
/** Segundos para a hora de Lisboa, em AAAA-MM-DDTHH:MM. */
const emLisboa = (s: number) => new Date(s * 1000).toLocaleString("sv-SE", { timeZone: "Europe/Lisbon" }).slice(0, 16).replace(" ", "T");

export function Redes({ aeroportos, anos, meses, peso, trafego, portagens, porAbrir, greves: guardadas }: { greves: Greve[]; aeroportos: AeroportoMapa[]; anos: number[]; meses: string[]; peso: [number, number][]; trafego: Trafego; portagens: InfoPortagens; porAbrir: PorAbrir }) {
  const [dados, setDados] = useState<Dados | null>(null), [erro, setErro] = useState(false), [detalhe, setDetalhe] = useState(false), [redes, setRedes] = useState<Rede[]>([]), [camadas, setCamadas] = useState(LIGADAS), [escolha, setEscolhaBruta] = useState<Escolha>(null);
  const [hoje, setHoje] = useState<string | null>(null), [dia, setDia] = useState(""), [modo, setModo] = useState<Modo>("vivo"), [minutoUI, setMinutoUI] = useState(0), minuto = useRef(0), [largo, setLargo] = useState(true), [inteiro, setInteiro] = useState(false);
  const mapa = useRef<ControloMapa>(null), seccao = useRef<HTMLDivElement>(null), ficha = useRef<HTMLDivElement>(null), lido = useRef(false), pesos = useMemo(() => new Map(peso), [peso]);

  // Os dados e o relógio
  useEffect(() => {
    const a = agoraEmLisboa();
    setHoje(a.iso); setDia(a.iso); minuto.current = a.minuto; setMinutoUI(a.minuto);
    const mq = window.matchMedia("(min-width: 900px)"), ver = () => setLargo(mq.matches);
    ver(); mq.addEventListener("change", ver);
    let vivo = true;
    carregarMapa().then((d) => {
      if (!vivo) return;
      setDados(d);
      pedir<HorarioComboios>("comboios").then((h) => { if (vivo) setRedes((r) => [redeComboios(d, h), ...r.filter((x) => x.chave !== "comboios")]); }).catch(() => undefined);
    }).catch(() => { if (vivo) setErro(true); });
    return () => { vivo = false; mq.removeEventListener("change", ver); };
  }, []);
  // As greves são lidas duas vezes por dia com os horários do mapa «Em movimento»; se não responderem, ficam as que vieram com a página
  const [greves, setGreves] = useState(guardadas);
  useEffect(() => {
    const c = new AbortController();
    fetch("/fonte/horarios/indice.json", { signal: c.signal }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then((i: { greves: GreveIndice[] }) => {
      setGreves(i.greves.filter((g) => ["CP", "FT", "ML", "MP"].includes(g.e)).map((g) => ({ empresa: g.e, aviso: [emLisboa(g.a), emLisboa(g.b)], sem_horario: g.fora.map(([a, b]): [string, string] => [emLisboa(a), emLisboa(b)]), titulo: g.t, fonte: g.u, inicio: g.ini ? emLisboa(g.ini) : undefined, origem: g.o })));
    }).catch(() => undefined);
    return () => c.abort();
  }, []);
  // Os horários do metro pedem-se depois dos comboios, para o mapa abrir mais depressa
  useEffect(() => {
    if (!dados || redes.length !== 1) return;
    let vivo = true;
    const t = setTimeout(() => pedir<Record<string, HorarioMetro>>("metro-horario").then((h) => { if (vivo) setRedes((r) => [r[0], ...dados.metros.map((m, i) => redeMetro(dados, i, h[m.chave]))]); }).catch(() => undefined), 400);
    return () => { vivo = false; clearTimeout(t); };
  }, [dados, redes.length]);
  useEffect(() => {
    let id = 0, antes = performance.now(), ultimaUI = 0, passou = false;
    const passo = (t: number) => {
      const dt = Math.min(200, t - antes) / 1000; antes = t;
      if (modo === "vivo") { const a = agoraEmLisboa(); minuto.current = a.minuto; if (hoje && a.iso !== hoje) { setHoje(a.iso); setDia(a.iso); } }
      if (modo === "anda") { minuto.current += dt * MINUTOS_POR_SEGUNDO; if (minuto.current >= 1440) { minuto.current = 0; passou = true; } if (passou && minuto.current > 1) { passou = false; setDia((d) => maisDias(d, 1)); } }
      if (t - ultimaUI > (modo === "anda" ? 90 : 1000)) { ultimaUI = t; setMinutoUI(minuto.current); }
      id = modo === "vivo" ? window.setTimeout(() => passo(performance.now()), 500) : requestAnimationFrame(passo);
    };
    if (modo === "parado") return;
    id = requestAnimationFrame(passo);
    return () => { cancelAnimationFrame(id); clearTimeout(id); };
  }, [modo, hoje]);

  const viagens = useMemo<Viagem[]>(() => {
    if (!dia) return [];
    // Nos períodos em que uma greve anula o horário, as viagens dessa empresa não se mostram
    const emp = (v: Viagem) => { const r = redes[v.rede]; return r.chave === "metro-lisboa" ? "ML" : r.chave === "metro-porto" ? "MP" : r.percursos[v.p].tipo === 5 ? "FT" : "CP"; }, zero = Date.parse(`${dia}T00:00:00Z`);
    const fora = greves.flatMap((g) => g.sem_horario.map(([a, b]) => ({ e: g.empresa, a: Date.parse(`${a}:00Z`), b: Date.parse(`${b}:00Z`) }))).filter((g) => g.b > zero && g.a < zero + 108e6);
    return redes.flatMap((r, i) => viagensDoDia(r, i, dia)).filter((v) => !fora.some((g) => { const t = zero + v.t0 * 6e4; return t >= g.a && t < g.b && g.e === emp(v); })).sort((a, b) => a.t0 - b.t0);
  }, [redes, dia, greves]);
  const emGreve = greves.filter((g) => { const de = g.sem_horario[0]?.[0] ?? g.inicio ?? g.aviso[0], ate = g.sem_horario.at(-1)?.[1] ?? g.aviso[1]; return dia && de.slice(0, 10) <= dia && ate > `${dia}T04:00`; });
  const curvas = useMemo(() => {
    const i = redes.findIndex((r) => r.chave === "comboios");
    if (i < 0) return null;
    const de = (g: string) => porHora(viagens.filter((v) => v.rede === i && SERVICOS[["AP", "IC", "IR", "R", "U", "F"][redes[i].percursos[v.p].tipo]].grupo === g));
    return { longo: de("longo"), regional: de("regional"), urbano: de("urbano") };
  }, [redes, viagens]);
  const h = redes.find((r) => r.chave === "comboios")?.horario, kDia = h && dia ? diaDe(h, dia) : 0;

  // --- Escolher -----------------------------------------------------------------------------------------------
  const nomeDe = useCallback((e: Escolha): string | null => {
    if (!e || !dados) return null;
    if (e.tipo === "estrada") return `estrada-${chaveMapa(inteira(dados, e.i).p.n)}`;
    if (e.tipo === "linha") return `linha-${chaveMapa(dados.linhas[e.i].nome)}`;
    if (e.tipo === "estacao") return `estacao-${chaveMapa(dados.ferrovia.estacoes[e.i][0])}`;
    if (e.tipo === "aeroporto") return `aeroporto-${aeroportos[e.i].iata.toLowerCase()}`;
    if (e.tipo === "metroLinha") { const l = dados.linhasMetro[e.k]; return `${dados.metros[l.rede].chave}-linha-${chaveMapa(dados.metros[l.rede].linhas[l.i].id)}`; }
    if (e.tipo === "metroEstacao") return `${dados.metros[e.rede].chave}-${chaveMapa(dados.metros[e.rede].estacoes[e.i][0])}`;
    return null;
  }, [dados, aeroportos]);
  const caixaDe = useCallback((e: Escolha): Caixa | null => {
    if (!e || !dados) return null;
    const em = (x: number, y: number, r: number): Caixa => ({ x0: x - r, y0: y - r, x1: x + r, y1: y + r }), junta = (cs: Caixa[]): Caixa => ({ x0: Math.min(...cs.map((c) => c.x0)), y0: Math.min(...cs.map((c) => c.y0)), x1: Math.max(...cs.map((c) => c.x1)), y1: Math.max(...cs.map((c) => c.y1)) });
    if (e.tipo === "estrada") { const p = e.troco === undefined ? null : dados.portagens.find((x) => x.i === e.troco)?.traco; return p ? junta([p, em((p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, 900)]) : junta([...inteira(dados, e.i).p.m.map((i) => { const b = dados.vias[i].e.b; return { x0: b[0], y0: b[1], x1: b[2], y1: b[3] }; }), ...inteira(dados, e.i).outros]); }
    if (e.tipo === "linha") return dados.linhas[e.i].caixa;
    if (e.tipo === "estacao") { const [, x, y] = dados.ferrovia.estacoes[e.i]; return em(x, y, 900); }
    if (e.tipo === "aeroporto") return em(aeroportos[e.i].x, aeroportos[e.i].y, 2200);
    if (e.tipo === "radar") return em(dados.radares[e.i][0], dados.radares[e.i][1], 500);
    if (e.tipo === "metroLinha") return junta(dados.linhasMetro[e.k].tracos);
    if (e.tipo === "metroEstacao") { const [, x, y] = dados.metros[e.rede].estacoes[e.i]; return em(x, y, 320); }
    const r = redes[e.v.rede];
    return r ? junta(r.percursos[e.v.p].seq.map((s) => em(r.estacoes[s][1], r.estacoes[s][2], 40))) : null;
  }, [dados, redes, aeroportos]);
  const escolher = useCallback((bruta: Escolha, irLa = false) => {
    // Tocar na ER125 abre a EN125: é a mesma estrada
    const e: Escolha = bruta?.tipo === "estrada" && dados ? { ...bruta, i: inteira(dados, bruta.i).p.m[0] } : bruta;
    setEscolhaBruta(e);
    // Ligar a camada do que se escolheu, se estava desligada
    if (e && dados) setCamadas((c) => { const qual: Camada = e.tipo === "estrada" ? dados.vias[e.i].e.c : e.tipo === "aeroporto" ? "aeroportos" : e.tipo === "radar" ? "radares" : e.tipo === "metroLinha" || e.tipo === "metroEstacao" ? "metro" : "comboio"; return c[qual] || e.tipo === "comboio" ? c : { ...c, [qual]: true }; });
    if (e?.tipo === "estrada" && dados && !dados.vias[e.i].geral.length && dados.vias[e.i].geralFalta.length) setCamadas((c) => ({ ...c, projeto: true }));
    const u = enderecoAtual(), n = nomeDe(e);
    if (n) u.searchParams.set("ver", n); else u.searchParams.delete("ver");
    guardarEndereco(u);
    if (e) ficha.current?.scrollTo({ top: 0 });
    const c = caixaDe(e);
    if (c && (irLa || e?.tipo === "estrada" || e?.tipo === "linha" || e?.tipo === "metroLinha" || e?.tipo === "comboio")) requestAnimationFrame(() => mapa.current?.enquadrar(c));
  }, [dados, nomeDe, caixaDe]);
  const tocarNoMapa = useCallback((e: Escolha) => escolher(e), [escolher]);

  // Tudo o que se pode procurar
  const achados = useMemo<Achado[]>(() => {
    if (!dados) return [];
    return [
      ...dados.percursos.map(({ p }) => { const vs = p.m.map((k) => dados.vias[k].e), v = vs[0]; return { nome: v.nome ? `${p.n}, ${v.nome}` : p.n, detalhe: p.de && p.ate && p.de !== p.ate ? `${p.de} – ${p.ate}` : { A: "Autoestrada", IP: "Itinerário principal", IC: "Itinerário complementar", EN: "Estrada nacional", ER: "Estrada regional" }[v.c], chaves: [v.nome ?? "", ...vs.flatMap((x) => [x.n, x.n.replace(/^EN/, "N"), x.n.replace(/^ER/, "R")]), ...(v.km < 60 ? v.t ?? [] : [])], peso: vs.reduce((s, x) => s + x.km, 0) / 10 + (v.c === "A" ? 40 : 0), escolha: { tipo: "estrada", i: p.m[0] } as Escolha, placa: v }; }),
      ...dados.linhas.filter((l) => !/^Concordância/.test(l.nome)).map((l) => ({ nome: l.nome, detalhe: l.passageiros ? "Linha de comboio" : "Linha só de mercadorias", chaves: [l.nome, l.nome.replace(/^(Linha|Ramal) (do|da|de) /, "")], peso: 30, escolha: { tipo: "linha", i: dados.linhas.indexOf(l) } as Escolha })),
      ...dados.ferrovia.estacoes.map(([nome], i) => ({ nome, detalhe: "Estação de comboios", chaves: [nome], peso: (pesos.get(i) ?? 0) / 4, escolha: { tipo: "estacao", i } as Escolha })).filter((x) => pesos.has((x.escolha as { i: number }).i)),
      ...dados.metros.flatMap((m, rede) => m.estacoes.map(([nome], i) => ({ nome, detalhe: `Estação do ${m.nome}`, chaves: [nome], peso: 25, escolha: { tipo: "metroEstacao", rede, i } as Escolha }))),
      ...dados.linhasMetro.map((l, k) => ({ nome: /^linha/i.test(dados.metros[l.rede].linhas[l.i].nome) ? dados.metros[l.rede].linhas[l.i].nome.split(":")[0] : `Linha ${dados.metros[l.rede].linhas[l.i].id}`, detalhe: dados.metros[l.rede].nome, chaves: [`linha ${dados.metros[l.rede].linhas[l.i].id}`, dados.metros[l.rede].linhas[l.i].id, dados.metros[l.rede].nome], peso: 28, escolha: { tipo: "metroLinha", k } as Escolha })),
      ...aeroportos.map((a, i) => ({ nome: a.nome, detalhe: a.aerodromo ? "Aeródromo" : "Aeroporto", chaves: [a.nome, a.iata, a.oficial ?? "", `aeroporto ${a.nome}`], peso: 60, escolha: { tipo: "aeroporto", i } as Escolha })),
    ];
  }, [dados, pesos, aeroportos]);
  // O endereço traz o que estava escolhido; as listas da página também mandam escolher
  useEffect(() => {
    if (!dados || lido.current || !achados.length) return;
    lido.current = true;
    const q = new URLSearchParams(location.search).get("ver"), a = q && achados.find((x) => nomeDe(x.escolha) === q);
    if (a) setTimeout(() => escolher(a.escolha, true), 350);
  }, [dados, achados, nomeDe, escolher]);
  useEffect(() => {
    const ouvir = (ev: Event) => { const q = (ev as CustomEvent<string>).detail, a = achados.find((x) => nomeDe(x.escolha) === q); if (a) { seccao.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); escolher(a.escolha, true); } };
    window.addEventListener("tr-ver", ouvir);
    return () => window.removeEventListener("tr-ver", ouvir);
  }, [achados, nomeDe, escolher]);
  useEffect(() => {
    document.documentElement.classList.toggle("tr-sem-rolar", inteiro);
    if (!inteiro) return;
    const t = (e: KeyboardEvent) => { if (e.key === "Escape") setInteiro(false); };
    window.addEventListener("keydown", t);
    return () => { window.removeEventListener("keydown", t); document.documentElement.classList.remove("tr-sem-rolar"); };
  }, [inteiro]);

  const [altura, setAltura] = useState(520);
  useEffect(() => { const el = seccao.current?.querySelector(".tr-mapa"); if (!el) return; const o = new ResizeObserver(() => setAltura(el.clientHeight)); o.observe(el); return () => o.disconnect(); }, []);
  const pedirDetalhe = useCallback(() => { if (dados) carregarDetalhe(dados).then(() => setDetalhe(true)).catch(() => undefined); }, [dados]);
  const tapado = useMemo(() => (escolha ? (largo ? { direita: 380, baixo: 0 } : { direita: 0, baixo: Math.round(altura * 0.5) }) : { direita: 0, baixo: 0 }), [escolha, largo, altura]);
  const f = dados && escolha, mudaHora = (m: number) => { minuto.current = m; setMinutoUI(m); setModo("parado"); mapa.current?.redesenhar(); };
  const base = dados ? { dados, aoEscolher: (e: Escolha) => escolher(e, true) } : null;

  return (
    <div className={`tr${inteiro ? " tr-inteiro" : ""}`} ref={seccao} id="mapa" data-sem-imagem="">
      <div className="tr-barra">
        <Pesquisa achados={achados} aoEscolher={(e) => escolher(e, true)} />
        <div className="tr-camadas" role="group" aria-label="O que se vê no mapa">{CAMADAS.map(({ c, nome, curto, amostra }) => <button key={c} type="button" aria-pressed={camadas[c]} aria-label={nome} onClick={() => setCamadas((x) => ({ ...x, [c]: !x[c] }))}>{amostra}<span>{curto ?? nome}</span></button>)}</div>
      </div>
      <div className="tr-palco">
        <MapaRedes ref={mapa} dados={dados} detalhe={detalhe} pedirDetalhe={pedirDetalhe} erro={erro} camadas={camadas} aeroportos={aeroportos} peso={pesos} redes={redes} viagens={viagens} minuto={minuto} aAndar={modo === "anda"} escolha={escolha} aoEscolher={tocarNoMapa} tapado={tapado}
          rotulo="Mapa de Portugal com as estradas, as linhas de comboio e de metro e os aeroportos. Use as setas para andar e as teclas mais e menos para aproximar. A pesquisa e as listas por baixo do mapa dão a mesma informação.">
          <button type="button" className="tr-ecra" onClick={() => setInteiro(!inteiro)} aria-pressed={inteiro} aria-label={inteiro ? "Sair do ecrã inteiro" : "Ver o mapa no ecrã inteiro"}><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d={inteiro ? "M6.500 2v4.500H2M9.500 2v4.500H14M14 9.500H9.500V14M2 9.500h4.500V14" : "M2 6.500V2h4.500M9.500 2H14v4.500M14 9.500V14H9.500M6.500 14H2V9.500"} /></svg></button>
          <div className="tr-ir" role="group" aria-label="Ir para">{([["Lisboa", { x0: 16600, y0: 37500, x1: 19800, y1: 41000 }], ["Porto", { x0: 21300, y0: 9800, x1: 24300, y1: 14300 }]] as [string, Caixa][]).map(([n, c]) => <button key={n} type="button" onClick={() => { escolher(null); mapa.current?.enquadrar(c, true, 1); }}>{n}</button>)}</div>
          {f && base && (
            <div className="tr-ficha" ref={ficha} key={`${escolha.tipo}-${"i" in escolha ? escolha.i : "k" in escolha ? escolha.k : `${escolha.v.p}-${escolha.v.t0}`}-${"rede" in escolha ? escolha.rede : ""}`} role="region" aria-label="O que está escolhido">
              <button type="button" className="tr-fechar" onClick={() => escolher(null)} aria-label="Fechar"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8" /></svg></button>
              {escolha.tipo === "estrada" && <FichaEstrada {...base} i={escolha.i} troco={escolha.troco} trafego={trafego} portagens={portagens} />}
              {escolha.tipo === "linha" && <FichaLinha {...base} porAbrir={porAbrir} i={escolha.i} redes={redes} viagens={viagens} />}
              {escolha.tipo === "estacao" && <FichaEstacao {...base} i={escolha.i} redes={redes} viagens={viagens} minuto={minutoUI} />}
              {escolha.tipo === "comboio" && <FichaComboio {...base} v={escolha.v} redes={redes} minuto={minutoUI} />}
              {escolha.tipo === "aeroporto" && <FichaAeroporto a={aeroportos[escolha.i]} anos={anos} meses={meses} />}
              {escolha.tipo === "radar" && <FichaRadar {...base} i={escolha.i} />}
              {escolha.tipo === "metroLinha" && <FichaMetroLinha {...base} dia={dia} k={escolha.k} redes={redes} viagens={viagens} />}
              {escolha.tipo === "metroEstacao" && <FichaMetroEstacao {...base} dia={dia} rede={escolha.rede} i={escolha.i} redes={redes} viagens={viagens} minuto={minutoUI} />}
            </div>
          )}
        </MapaRedes>
      </div>
      {emGreve.length > 0 && <div className="tr-greve">{emGreve.map((g) => <p key={g.titulo}><b>{g.titulo}.</b> {g.sem_horario.length ? "As viagens anuladas não aparecem no mapa e outras podem ser suprimidas." : "Algumas viagens podem ter outra hora ou não se realizar."} <a href={g.fonte} rel="noopener">{g.origem === "tribunal-arbitral" ? "Decisão do Tribunal Arbitral" : "Aviso da empresa"}</a></p>)}</div>}
      <Dia curvas={curvas} minuto={minutoUI} dia={dia || "2026-01-01"} hoje={hoje ?? ""} modo={modo} aAndar={modo === "anda"} ultimo={redes.find((r) => r.chave === "comboios")?.ate ?? "9999-12-31"}
        aoMudar={mudaHora} aoAndar={() => { if (modo === "anda") { setModo("parado"); setMinutoUI(minuto.current); } else setModo("anda"); }}
        aoAgora={() => { const a = agoraEmLisboa(); setDia(a.iso); minuto.current = a.minuto; setMinutoUI(a.minuto); setModo("vivo"); }}
        aoDia={(d) => { setDia((x) => maisDias(x, d)); setModo((m) => (m === "vivo" ? "parado" : m)); }} limites={{ antes: !!h && !!hoje && dia > hoje, depois: !!h && kDia < h.dias - 1 }} />
    </div>
  );
}
