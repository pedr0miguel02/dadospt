"use client";

/**
 * A página dos transportes: Lisboa ou Porto; os números das redes; o caminho entre dois pontos; o mapa; e as listas
 * (as linhas de metro, as linhas com mais paragens, as mais compridas, as paragens com mais linhas e os municípios).
 * Sem horários: só as linhas, as paragens e o caminho (que linha apanhar, onde mudar e onde sair).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { numero } from "@/lib/formato";
import { corInsignia, tintaInsignia, type LinhaCarris, type Regiao, type ResumoRegiao } from "@/lib/transportesTipos";

import { carregarNomes, carregarPercursos, carregarRegiao, deGraus, lugares, nomeDoPonto, procurarLugares, type DadosRegiao, type Lugar } from "./dadosRegiao";
import { MapaTransportes, type ControloMapa, type Escolha, type QualPonto } from "./MapaTransportes";
import { criarGrafo, planear, type Grafo, type Opcao, type Ponto } from "./planeador";
import { TituloSeccao } from "@/components/TituloSeccao";

type PontoComNome = Ponto & { nome: string };

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const dataCurta = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(`${iso}T12:00:00Z`);
  return `${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`;
};

function Insignia({ id, cor }: { id: string; cor: string }) {
  return <b className="tr-insignia" style={{ background: corInsignia(cor), color: tintaInsignia(cor) }}>{id}</b>;
}

/** Um campo de partida ou de chegada, com sugestões (lugares, paragens, estações) e a escolha no mapa. */
function Campo({ qual, valor, aoMudar, aoEscolher, sugerir, escolhendo, aoEscolherNoMapa, aoFoco, extra }: {
  qual: QualPonto;
  valor: string;
  aoMudar: (t: string) => void;
  aoEscolher: (l: Lugar) => void;
  sugerir: (t: string) => Lugar[];
  escolhendo: boolean;
  aoEscolherNoMapa: () => void;
  aoFoco: () => void;
  extra?: React.ReactNode;
}) {
  const [aberta, setAberta] = useState(false);
  const [ativa, setAtiva] = useState(0);
  const lista = useMemo(() => (aberta ? sugerir(valor) : []), [aberta, valor, sugerir]);
  const id = `tr-sug-${qual}`;
  const escolher = (l: Lugar) => { aoEscolher(l); setAberta(false); };
  return (
    <div className="tr-campo">
      <span className={`tr-campo-marca tr-marca-${qual}`} aria-hidden="true" />
      <div className="tr-campo-entrada">
        <input
          type="text"
          role="combobox"
          aria-label={qual === "origem" ? "Partida" : "Chegada"}
          aria-expanded={lista.length > 0}
          aria-controls={id}
          aria-autocomplete="list"
          aria-activedescendant={lista.length ? `${id}-${ativa}` : undefined}
          placeholder={qual === "origem" ? "Partida: lugar, paragem ou estação" : "Chegada: lugar, paragem ou estação"}
          value={valor}
          autoComplete="off"
          spellCheck={false}
          onFocus={() => { aoFoco(); setAberta(true); }}
          onBlur={() => setTimeout(() => setAberta(false), 150)}
          onChange={(e) => { aoMudar(e.target.value); setAberta(true); setAtiva(0); }}
          onKeyDown={(e) => {
            if (!lista.length) return;
            if (e.key === "ArrowDown") { setAtiva((a) => (a + 1) % lista.length); e.preventDefault(); }
            else if (e.key === "ArrowUp") { setAtiva((a) => (a - 1 + lista.length) % lista.length); e.preventDefault(); }
            else if (e.key === "Enter") { escolher(lista[Math.min(ativa, lista.length - 1)]); e.preventDefault(); }
            else if (e.key === "Escape") setAberta(false);
          }}
        />
        {lista.length > 0 && (
          <ul id={id} role="listbox" className="tr-sugestoes" aria-label="Sugestões">
            {lista.map((l, k) => (
              <li key={l.chave} id={`${id}-${k}`} role="option" aria-selected={k === ativa} onMouseDown={(e) => { e.preventDefault(); escolher(l); }}>
                <b>{l.nome}</b><small>{l.detalhe}</small>
              </li>
            ))}
          </ul>
        )}
      </div>
      {extra}
      <button type="button" className="tr-no-mapa" aria-pressed={escolhendo} onClick={aoEscolherNoMapa} title="Escolher no mapa">
        <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M8 15s5-4.6 5-8.5A5 5 0 0 0 3 6.5C3 10.4 8 15 8 15Z" fill="none" stroke="currentColor" strokeWidth="1.5" /><circle cx="8" cy="6.5" r="1.8" fill="currentColor" /></svg>
        <span>No mapa</span>
      </button>
    </div>
  );
}

export function Transportes({ resumos }: { resumos: Record<Regiao, ResumoRegiao> }) {
  const [regiao, setRegiao] = useState<Regiao>("lisboa");
  const [dados, setDados] = useState<DadosRegiao | null>(null);
  const [erro, setErro] = useState(false);
  const cacheDados = useRef(new Map<Regiao, DadosRegiao>());
  const cacheGrafo = useRef(new Map<Regiao, Grafo>());
  const [grafo, setGrafo] = useState<Grafo | null>(null);
  const [escolha, setEscolha] = useState<Escolha>(null);
  const [versaoNomes, setVersaoNomes] = useState(0);
  const [origem, setOrigem] = useState<PontoComNome | null>(null);
  const [destino, setDestino] = useState<PontoComNome | null>(null);
  const [textoO, setTextoO] = useState("");
  const [textoD, setTextoD] = useState("");
  const [aEscolher, setAEscolher] = useState<QualPonto | null>(null);
  const [opcoes, setOpcoes] = useState<Opcao[] | null>(null);
  const [opcao, setOpcao] = useState(0);
  const [aCalcular, setACalcular] = useState(false);
  const [aviso, setAviso] = useState("");
  const [ecraInteiro, setEcraInteiro] = useState(false);
  const controlo = useRef<ControloMapa>(null);
  const seccaoMapa = useRef<HTMLElement>(null);
  const reduzido = useRef(false);
  const resumo = resumos[regiao];

  useEffect(() => {
    reduzido.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (location.hash === "#porto") setRegiao("porto");
  }, []);

  // --- Os dados da região ------------------------------------------------------------------------
  useEffect(() => {
    let vivo = true;
    setErro(false);
    const ja = cacheDados.current.get(regiao);
    if (ja) { setDados(ja); setGrafo(cacheGrafo.current.get(regiao) ?? null); return; }
    setDados(null); setGrafo(null);
    carregarRegiao(regiao)
      .then((d) => { if (!vivo) return; cacheDados.current.set(regiao, d); setDados(d); })
      .catch(() => { if (vivo) setErro(true); });
    return () => { vivo = false; };
  }, [regiao]);

  const mudarRegiao = (r: Regiao) => {
    if (r === regiao) return;
    setRegiao(r);
    history.replaceState(null, "", r === "porto" ? "#porto" : location.pathname + location.search);
    setEscolha(null); setOrigem(null); setDestino(null); setTextoO(""); setTextoD(""); setOpcoes(null); setAEscolher(null); setAviso("");
  };

  const pedirNomes = useCallback(() => {
    if (!dados) return;
    const faltam = dados.redes.filter((r) => !r.nomes);
    if (!faltam.length) return;
    Promise.all(faltam.map(carregarNomes)).then(() => setVersaoNomes((v) => v + 1)).catch(() => {});
  }, [dados]);

  const todosLugares = useMemo(() => (dados ? lugares(dados) : []), [dados, versaoNomes]); // eslint-disable-line react-hooks/exhaustive-deps
  const sugerir = useCallback((t: string) => procurarLugares(todosLugares, t), [todosLugares]);

  // --- O caminho ----------------------------------------------------------------------------------
  const prepararGrafo = useCallback(async (d: DadosRegiao): Promise<Grafo> => {
    const ja = cacheGrafo.current.get(d.regiao);
    if (ja) return ja;
    await Promise.all(d.redes.map((r) => Promise.all([carregarPercursos(r), carregarNomes(r)])));
    const g = criarGrafo(d.redes.map((r) => ({ X: r.X, Y: r.Y, percursos: r.percursos ?? [] })));
    cacheGrafo.current.set(d.regiao, g);
    setVersaoNomes((v) => v + 1);
    return g;
  }, []);

  useEffect(() => {
    if (!dados || !origem || !destino) { setOpcoes(null); return; }
    let vivo = true;
    setACalcular(true);
    prepararGrafo(dados)
      .then((g) => {
        if (!vivo) return;
        setGrafo(g);
        const r = planear(g, origem, destino);
        setOpcoes(r); setOpcao(0); setACalcular(false);
        if (r[0]) enquadrarOpcao(r[0], g);
      })
      .catch(() => { if (vivo) { setACalcular(false); setAviso("Não foi possível calcular o caminho. Tente outra vez."); } });
    return () => { vivo = false; };
  }, [dados, origem, destino, prepararGrafo]); // eslint-disable-line react-hooks/exhaustive-deps

  const enquadrarOpcao = (o: Opcao, g: Grafo) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const juntar = (x: number, y: number) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
    for (const t of o.trocos) {
      if (t.tipo === "pe") { juntar(t.de.x, t.de.y); juntar(t.para.x, t.para.y); }
      else for (let j = t.embarque; j <= t.saida; j++) { const s = g.pSeq[t.percurso][j]; juntar(g.X[s], g.Y[s]); }
    }
    if (isFinite(x0)) controlo.current?.enquadrar(x0 - 20, y0 - 20, x1 + 20, y1 + 20);
  };

  const definir = (qual: QualPonto, p: PontoComNome) => {
    setAviso("");
    if (qual === "origem") { setOrigem(p); setTextoO(p.nome); } else { setDestino(p); setTextoD(p.nome); }
    setEscolha(null);
  };
  const aoPontoNoMapa = (qual: QualPonto, p: Ponto) => {
    if (!dados) return;
    setAEscolher(null);
    pedirNomes();
    definir(qual, { ...p, nome: nomeDoPonto(dados, p.x, p.y) });
  };
  const minhaLocalizacao = () => {
    if (!dados || !navigator.geolocation) { setAviso("Este navegador não indica a localização."); return; }
    setAviso("A procurar a sua localização…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = deGraus(dados, pos.coords.longitude, pos.coords.latitude);
        if (!p) { setAviso(`A sua localização fica fora da área deste mapa (${resumo.nome}).`); return; }
        setAviso("");
        definir("origem", { ...p, nome: "A minha localização" });
      },
      () => setAviso("Não foi possível saber a sua localização (o navegador não a deu)."),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  };
  const trocar = () => {
    setOrigem(destino); setDestino(origem); setTextoO(textoD); setTextoD(textoO);
  };
  const limparCaminho = () => {
    setOrigem(null); setDestino(null); setTextoO(""); setTextoD(""); setOpcoes(null); setAEscolher(null); setAviso("");
  };

  // --- Ecrã inteiro (no iPhone, o mapa ocupa a janela) ----------------------------------------------
  const mudarEcraInteiro = useCallback((v: boolean) => {
    const el = seccaoMapa.current;
    setEcraInteiro(v);
    if (v) {
      document.documentElement.classList.add("tr-sem-rolar");
      if (el?.requestFullscreen && !/iPhone|iPod/.test(navigator.userAgent)) el.requestFullscreen().catch(() => {});
    } else {
      document.documentElement.classList.remove("tr-sem-rolar");
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }
  }, []);
  useEffect(() => {
    const sair = () => { if (!document.fullscreenElement) { setEcraInteiro(false); document.documentElement.classList.remove("tr-sem-rolar"); } };
    document.addEventListener("fullscreenchange", sair);
    return () => { document.removeEventListener("fullscreenchange", sair); document.documentElement.classList.remove("tr-sem-rolar"); };
  }, []);

  // --- Escolher linhas e paragens a partir das listas ----------------------------------------------------
  const verMapa = () => seccaoMapa.current?.scrollIntoView({ behavior: reduzido.current ? "auto" : "smooth", block: "start" });
  const escolherLinha = useCallback((rede: number, id: string, rolar = false) => {
    setEscolha({ tipo: "linha", rede, id });
    setOpcoes(null); setOrigem(null); setDestino(null); setTextoO(""); setTextoD("");
    const d = dados?.redes[rede]?.porId.get(id);
    if (d) controlo.current?.enquadrar(d.x0, d.y0, d.x1, d.y1);
    if (rolar) verMapa();
  }, [dados]);
  const escolherParagem = (rede: number, i: number) => {
    const r = dados?.redes[rede];
    if (!r) return;
    setEscolha({ tipo: "paragem", rede, i });
    const x = r.X[i], y = r.Y[i], k = 40;
    controlo.current?.enquadrar(x - k, y - k, x + k, y + k);
    verMapa();
  };
  const escolherMunicipio = (nome: string) => {
    const r = dados?.redes[0];
    if (!r?.onde) return;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < r.n; i++) if (r.onde(i) === nome) { x0 = Math.min(x0, r.X[i]); x1 = Math.max(x1, r.X[i]); y0 = Math.min(y0, r.Y[i]); y1 = Math.max(y1, r.Y[i]); }
    if (!isFinite(x0)) return;
    setEscolha(null);
    controlo.current?.enquadrar(x0, y0, x1, y1);
    verMapa();
  };

  useEffect(() => {
    if (escolha?.tipo === "paragem") pedirNomes();
  }, [escolha, pedirNomes]);

  const autocarros = resumo.redes.find((r) => r.modo === "autocarro");
  const metro = resumo.redes.find((r) => r.modo === "metro");
  const nomeParagem = (rede: number, i: number) => dados?.redes[rede]?.nomes?.[i] || (dados?.redes[rede]?.nomes ? "Paragem sem nome" : "…");
  const linhaDe = (rede: number, id: string): LinhaCarris | undefined => dados?.redes[rede]?.linhas.get(id);

  // O cartão da escolha (dentro do mapa)
  let cartao: React.ReactNode = null;
  if (escolha?.tipo === "linha" && dados) {
    const r = dados.redes[escolha.rede], l = r?.linhas.get(escolha.id);
    if (r && l) {
      const municipios = r.onde ? [...new Set((r.paragensDaLinha.get(l[0]) ?? []).map((i) => r.onde!(i)).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-PT")) : [];
      cartao = (
        <div className="tr-cartao" role="dialog" aria-label={`Linha ${l[0]}`}>
          <button type="button" className="tr-cartao-fechar" onClick={() => setEscolha(null)} aria-label="Fechar">×</button>
          <p className="tr-cartao-linha"><Insignia id={l[0]} cor={l[2]} /><span>{l[1]}<small>{r.nome}</small></span></p>
          <dl className="tr-cartao-numeros">
            <div><dt>Extensão</dt><dd>{numero(l[3], 1)}{" "}km</dd></div>
            <div><dt>{r.modo === "metro" ? "Estações" : "Paragens"}</dt><dd>{numero(l[5], 0)}</dd></div>
            {municipios.length > 0 && <div><dt>Municípios</dt><dd>{numero(municipios.length, 0)}</dd></div>}
          </dl>
          {municipios.length > 0 && <p className="tr-cartao-meta">{municipios.join(", ")}</p>}
        </div>
      );
    }
  } else if (escolha?.tipo === "lugar" && dados) {
    const c = dados.conhecidos[escolha.i];
    if (c) {
      const p = { x: c.x, y: c.y };
      cartao = (
        <div className="tr-cartao" role="dialog" aria-label={c.nome}>
          <button type="button" className="tr-cartao-fechar" onClick={() => setEscolha(null)} aria-label="Fechar">×</button>
          <p className="tr-cartao-paragem">{c.nome}</p>
          <p className="tr-cartao-meta">{c.tipo}</p>
          <div className="tr-cartao-acoes">
            <button type="button" onClick={() => definir("origem", { ...p, nome: c.nome })}>Partir daqui</button>
            <button type="button" onClick={() => definir("destino", { ...p, nome: c.nome })}>Chegar aqui</button>
          </div>
        </div>
      );
    }
  } else if (escolha?.tipo === "paragem" && dados) {
    const r = dados.redes[escolha.rede];
    if (r) {
      const ids = r.linhasDaParagem[escolha.i] ?? [];
      const p = { x: r.X[escolha.i], y: r.Y[escolha.i] };
      const nome = nomeParagem(escolha.rede, escolha.i);
      cartao = (
        <div className="tr-cartao" role="dialog" aria-label={r.modo === "metro" ? "Estação escolhida" : "Paragem escolhida"}>
          <button type="button" className="tr-cartao-fechar" onClick={() => setEscolha(null)} aria-label="Fechar">×</button>
          <p className="tr-cartao-paragem">{nome}</p>
          <p className="tr-cartao-meta">
            {r.modo === "metro" ? `Estação do ${r.nome}` : r.nome}
            {r.onde?.(escolha.i) ? `, ${r.onde(escolha.i)}` : ""}
            {" · "}
            {ids.length === 1 ? "1 linha" : `${numero(ids.length, 0)} linhas`}
          </p>
          {ids.length > 0 && (
            <ul className="tr-cartao-linhas">
              {ids.map((id) => {
                const l = r.linhas.get(id);
                return <li key={id}><button type="button" onClick={() => escolherLinha(escolha.rede, id)} title={l?.[1]}><Insignia id={id} cor={l?.[2] ?? "#6b7684"} /></button></li>;
              })}
            </ul>
          )}
          <div className="tr-cartao-acoes">
            <button type="button" onClick={() => definir("origem", { ...p, nome })}>Partir daqui</button>
            <button type="button" onClick={() => definir("destino", { ...p, nome })}>Chegar aqui</button>
          </div>
        </div>
      );
    }
  }

  // Os passos de uma opção
  const passos = (o: Opcao) => {
    if (!grafo || !dados) return null;
    const itens: React.ReactNode[] = [];
    const linhas = o.trocos.filter((t) => t.tipo === "linha");
    o.trocos.forEach((t, k) => {
      if (t.tipo === "pe") {
        const primeiro = k === 0, ultimo = k === o.trocos.length - 1;
        const para = primeiro && t.paraParagem >= 0 ? nomeParagem(grafo.rede[t.paraParagem], grafo.local[t.paraParagem]) : ultimo ? (destino?.nome ?? "o destino") : t.paraParagem >= 0 ? nomeParagem(grafo.rede[t.paraParagem], grafo.local[t.paraParagem]) : "";
        const texto = ultimo ? (o.trocos.length === 1 ? `A pé até ${destino?.nome ?? "ao destino"}` : "A pé até ao destino") : primeiro ? `A pé até ${para}` : `A pé até ${para}, para mudar de linha`;
        itens.push(
          <li key={k} className="tr-passo tr-passo-pe">
            <span className="tr-passo-icone" aria-hidden="true"><svg viewBox="0 0 16 16" width="14" height="14"><circle cx="8.5" cy="2.6" r="1.6" fill="currentColor" /><path d="M8 5.2 6.2 9l2.3 1.6L7.6 15M7.5 5.5l2.4 2.6 2.1.6M6.4 8.5 4.2 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
            <span className="tr-passo-texto">{texto}<small>{t.metros >= 40 ? `${numero(t.minutos, 0)} min, cerca de ${numero(Math.round(t.metros / 10) * 10, 0)} m` : "Ao lado"}</small></span>
          </li>,
        );
        return;
      }
      const r = dados.redes[t.rede], l = linhaDe(t.rede, t.linha), seq = grafo.pSeq[t.percurso];
      const nome = (j: number) => nomeParagem(grafo.rede[seq[j]], grafo.local[seq[j]]);
      const sentido = nome(seq.length - 1);
      const anterior = o.trocos[k - 1];
      const mudaAqui = linhas.indexOf(t) > 0 && (anterior?.tipo !== "pe");
      itens.push(
        <li key={k} className="tr-passo tr-passo-linha" style={{ "--cor": corInsignia(l?.[2] ?? "#6b7684") } as React.CSSProperties}>
          <span className="tr-passo-icone" aria-hidden="true" />
          <span className="tr-passo-texto">
            <span className="tr-passo-cabeca">
              <Insignia id={t.linha} cor={l?.[2] ?? "#6b7684"} />
              <span>{mudaAqui ? "Mudar para o " : ""}{`${r.nome}, sentido ${sentido}`}</span>
            </span>
            <span className="tr-passo-paragens"><b>{nome(t.embarque)}</b>{" → "}<b>{nome(t.saida)}</b></span>
            <small>{t.paragens === 1 ? (r.modo === "metro" ? "1 estação" : "1 paragem") : `${numero(t.paragens, 0)} ${r.modo === "metro" ? "estações" : "paragens"}`}, cerca de {numero(Math.max(1, t.minutos), 0)} min</small>
          </span>
        </li>,
      );
    });
    return <ol className="tr-passos">{itens}</ol>;
  };

  const caducados = resumo.redes.filter((r) => r.caducado);
  const mapaRotulo = `Mapa dos transportes de ${resumo.nome}: ${resumo.redes.map((r) => `${r.nome}, ${numero(r.linhas, 0)} linhas e ${numero(r.paragens, 0)} ${r.modo === "metro" ? "estações" : "paragens"}`).join("; ")}. Setas para mover, mais e menos para aproximar, zero para ver tudo, Escape para limpar.`;

  return (
    <div className="tr">
      <div className="tr-regioes" role="group" aria-label="Região">
        {(["lisboa", "porto"] as Regiao[]).map((r) => (
          <button key={r} type="button" aria-pressed={regiao === r} onClick={() => mudarRegiao(r)}>{resumos[r].nome}</button>
        ))}
      </div>

      <section className="tr-agora" aria-label={`As redes de ${resumo.nome} em números`}>
        <dl className="tr-contas">
          {autocarros && <div><dt>Linhas de autocarro<small>{autocarros.nome}</small></dt><dd>{numero(autocarros.linhas, 0)}</dd></div>}
          {autocarros && <div><dt>Paragens de autocarro<small>{autocarros.nome}</small></dt><dd>{numero(autocarros.paragens, 0)}</dd></div>}
          {metro && <div><dt>Linhas de metro<small>{metro.nome}</small></dt><dd>{numero(metro.linhas, 0)}</dd></div>}
          {metro && <div><dt>Estações de metro<small>{metro.nome}</small></dt><dd>{numero(metro.paragens, 0)}</dd></div>}
        </dl>
      </section>

      <section ref={seccaoMapa} className={`tr-mapa-seccao${ecraInteiro ? " tr-ecra-inteiro" : ""}`} aria-labelledby="tr-mapa-t">
        <div className="tr-planear">
          <TituloSeccao id="tr-mapa-t">Como ir de um sítio a outro</TituloSeccao>
          <div className="tr-campos">
            <Campo
              qual="origem" valor={textoO}
              aoMudar={(t) => { setTextoO(t); if (origem) setOrigem(null); }}
              aoEscolher={(l) => definir("origem", { x: l.x, y: l.y, nome: l.nome })}
              sugerir={sugerir}
              escolhendo={aEscolher === "origem"}
              aoEscolherNoMapa={() => setAEscolher(aEscolher === "origem" ? null : "origem")}
              aoFoco={pedirNomes}
              extra={<button type="button" className="tr-aqui" onClick={minhaLocalizacao} title="Partir de onde estou" aria-label="Partir de onde estou"><svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><circle cx="8" cy="8" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.5" /><circle cx="8" cy="8" r="1.6" fill="currentColor" /><path d="M8 1v2.4M8 12.6V15M1 8h2.4M12.6 8H15" stroke="currentColor" strokeWidth="1.5" /></svg></button>}
            />
            <Campo
              qual="destino" valor={textoD}
              aoMudar={(t) => { setTextoD(t); if (destino) setDestino(null); }}
              aoEscolher={(l) => definir("destino", { x: l.x, y: l.y, nome: l.nome })}
              sugerir={sugerir}
              escolhendo={aEscolher === "destino"}
              aoEscolherNoMapa={() => setAEscolher(aEscolher === "destino" ? null : "destino")}
              aoFoco={pedirNomes}
            />
            {(origem || destino || textoO || textoD) && <div className="tr-campos-acoes">
              <button type="button" onClick={trocar} disabled={!origem && !destino}>
                <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M5 2v11M2 10l3 3 3-3M11 14V3M8 6l3-3 3 3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                Trocar
              </button>
              <button type="button" onClick={limparCaminho}>Limpar</button>
            </div>}
          </div>
          <p className="tr-planear-ajuda" aria-live="polite" data-importante={aviso || aEscolher || aCalcular ? "" : undefined}>
            {aviso || (aEscolher
              ? `Toque no mapa para escolher ${aEscolher === "origem" ? "a partida" : "a chegada"}.`
              : !origem || !destino
                ? "Escreva o nome de um lugar, de uma paragem ou de uma estação, ou escolha os pontos no mapa (também com um toque longo)."
                : aCalcular ? "A calcular…" : "")}
          </p>
        </div>

        <MapaTransportes
          ref={controlo}
          dados={dados}
          erro={erro}
          escolha={escolha}
          aoEscolher={setEscolha}
          grafo={opcoes ? grafo : null}
          opcao={opcoes?.[opcao] ?? null}
          origem={origem}
          destino={destino}
          aEscolher={aEscolher}
          aoPonto={aoPontoNoMapa}
          pedirNomes={pedirNomes}
          rotulo={mapaRotulo}
          emEcraInteiro={ecraInteiro}
          mudarEcraInteiro={mudarEcraInteiro}
        >
          {cartao}
        </MapaTransportes>

        {opcoes && (
          <div className="tr-opcoes" aria-live="polite">
            {opcoes.length === 0 ? (
              <p className="tr-nota">
                Não se encontrou um caminho com estas redes (até duas mudanças e um quilómetro a pé em cada ponta). Experimente
                um ponto de partida ou de chegada mais perto de uma paragem.
              </p>
            ) : (
              <>
                <ol className="tr-opcoes-lista">
                  {opcoes.map((o, k) => {
                    const linhas = o.trocos.filter((t) => t.tipo === "linha");
                    const paragens = o.trocos.reduce((s, t) => s + (t.tipo === "linha" ? t.paragens : 0), 0);
                    const aPe = Math.round(o.trocos.reduce((s, t) => s + (t.tipo === "pe" ? t.metros : 0), 0) / 10) * 10;
                    const resumoOpcao = linhas.length === 0 ? "A pé" : o.mudancas === 0 ? "Direto" : o.mudancas === 1 ? "1 mudança" : `${o.mudancas} mudanças`;
                    return (
                      <li key={o.chave}>
                        <button type="button" className="tr-opcao" aria-pressed={k === opcao} onClick={() => { setOpcao(k); if (grafo) enquadrarOpcao(o, grafo); }}>
                          <span className="tr-opcao-min"><b>{numero(o.minutos, 0)}</b> min</span>
                          <span className="tr-opcao-linhas">
                            {linhas.length === 0
                              ? <span className="tr-opcao-pe">Só a pé</span>
                              : linhas.map((t, j) => (t.tipo === "linha" ? <Insignia key={j} id={t.linha} cor={linhaDe(t.rede, t.linha)?.[2] ?? "#6b7684"} /> : null))}
                          </span>
                          <span className="tr-opcao-meta">
                            {linhas.length > 0 ? `${resumoOpcao} · ${numero(paragens, 0)} ${linhas.every((t) => t.tipo === "linha" && dados?.redes[t.rede]?.modo === "metro") ? (paragens === 1 ? "estação" : "estações") : paragens === 1 ? "paragem" : "paragens"}` : ""}
                            {aPe >= 40 ? `${linhas.length > 0 ? " · " : ""}${numero(aPe, 0)} m a pé` : ""}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
                {opcoes[opcao] && passos(opcoes[opcao])}
                <p className="tr-nota">
                  Os tempos são aproximados e não contam a espera: os da viagem vêm dos planos publicados pelos operadores (num dia
                  útil, a meio do dia) e os a pé da distância em linha reta, mais um quarto para as ruas, a 4,7 km/h. É uma
                  indicação: antes de viajar, confirme no operador.
                  {caducados.map((r) => ` As linhas, as paragens e os tempos da ${r.nome} são os do último plano que publicou (até ${dataCurta(r.validoAte)}).`).join("")}
                  {regiao === "lisboa"
                    ? " Só entram a Carris Metropolitana e o Metro de Lisboa: ficam de fora a Carris (os autocarros e os elétricos da cidade de Lisboa), os comboios, os barcos e outras empresas."
                    : " Só entram a STCP e o Metro do Porto: ficam de fora os comboios e outras empresas de autocarros."}
                </p>
              </>
            )}
          </div>
        )}
        <p className="tr-mapa-nota">
          Cada ponto cinzento é uma paragem de autocarro, cada círculo branco uma estação de metro e cada quadrado roxo um lugar
          conhecido (estádios, museus, hospitais, estações de comboio…); cada traço é uma linha, com a cor do operador. Arraste
          com um dedo, aproxime com dois ou com dois toques; toque num lugar, numa paragem ou numa linha para a ver.
        </p>
      </section>

      <div className="tr-grelha">
        {resumo.metro.length > 0 && metro && (
          <section aria-labelledby="tr-metro-t">
            <TituloSeccao id="tr-metro-t">As linhas do {metro.nome}</TituloSeccao>
            <p className="tr-sub">Os terminais, a extensão e as estações de cada linha.</p>
            <ol className="tr-linhas tr-metro">
              {resumo.metro.map((l) => (
                <li key={l[0]}>
                  <button type="button" onClick={() => escolherLinha(1, l[0], true)} aria-pressed={escolha?.tipo === "linha" && escolha.rede === 1 && escolha.id === l[0]}>
                    <Insignia id={l[0]} cor={l[2]} />
                    <span className="tr-linha-nome">{l[1].replace(/^Linha [^:]+: /, "")}<small>{numero(l[3], 1)} km</small></span>
                    <span className="tr-linha-n">{numero(l[5], 0)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        )}

        {autocarros && (
          <section aria-labelledby="tr-mais-paragens-t">
            <TituloSeccao id="tr-mais-paragens-t">As linhas com mais paragens</TituloSeccao>
            <p className="tr-sub">{autocarros.nome}: paragens de cada linha, nos dois sentidos.</p>
            <ol className="tr-linhas">
              {resumo.maisParagens.map((l) => (
                <li key={l[0]}>
                  <button type="button" onClick={() => escolherLinha(0, l[0], true)} aria-pressed={escolha?.tipo === "linha" && escolha.rede === 0 && escolha.id === l[0]}>
                    <Insignia id={l[0]} cor={l[2]} />
                    <span className="tr-linha-nome">{l[1]}</span>
                    <span className="tr-linha-n">{numero(l[5], 0)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        )}

        {autocarros && (
          <section aria-labelledby="tr-compridas-t">
            <TituloSeccao id="tr-compridas-t">As linhas mais compridas</TituloSeccao>
            <p className="tr-sub">{autocarros.nome}: extensão do percurso mais longo, em quilómetros.</p>
            <ol className="tr-linhas">
              {resumo.maisCompridas.map((l) => (
                <li key={l[0]}>
                  <button type="button" onClick={() => escolherLinha(0, l[0], true)} aria-pressed={escolha?.tipo === "linha" && escolha.rede === 0 && escolha.id === l[0]}>
                    <Insignia id={l[0]} cor={l[2]} />
                    <span className="tr-linha-nome">{l[1]}</span>
                    <span className="tr-linha-n">{numero(l[3], 1)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        )}

        {autocarros && (
          <section aria-labelledby="tr-paragens-t">
            <TituloSeccao id="tr-paragens-t">As paragens com mais linhas</TituloSeccao>
            <p className="tr-sub">{autocarros.nome}: quantas linhas param em cada uma.</p>
            <ol className="tr-linhas tr-paragens">
              {resumo.paragensMaisLinhas.map((p) => (
                <li key={p.i}>
                  <button type="button" onClick={() => escolherParagem(0, p.i)} aria-pressed={escolha?.tipo === "paragem" && escolha.rede === 0 && escolha.i === p.i}>
                    <span className="tr-paragem-nome"><b>{p.nome}</b>{p.onde && <small>{p.onde}</small>}</span>
                    <span className="tr-linha-n">{numero(p.linhas, 0)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        )}

        {resumo.porMunicipio.length > 0 && (
          <section aria-labelledby="tr-mun-t">
            <TituloSeccao id="tr-mun-t">Por município</TituloSeccao>
            <p className="tr-sub">{autocarros?.nome}: paragens e linhas que lá param. Toque num município para o ver no mapa.</p>
            <ol className="tr-municipios">
              <li className="tr-mun-cabeca" aria-hidden="true"><span /><span>Paragens</span><span>Linhas</span></li>
              {resumo.porMunicipio.map((m) => (
                <li key={m.i} style={{ "--p": `${(m.paragens / resumo.porMunicipio[0].paragens) * 100}%` } as React.CSSProperties}>
                  <button type="button" onClick={() => escolherMunicipio(m.nome)}>
                    <span className="tr-mun-nome">{m.nome}</span>
                    <span className="tr-mun-barra"><i aria-hidden="true" /><b>{numero(m.paragens, 0)}</b></span>
                    <span className="tr-mun-n">{numero(m.linhas, 0)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </div>
  );
}
