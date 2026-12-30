"use client";

/** O radar do espaço aéreo: o mapa e o corte de perfil (radar.ts) e, ao lado, a lista dos aviões ou o cartão do que foi escolhido. */
import { useEffect, useMemo, useRef, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { TituloSeccao } from "@/components/TituloSeccao";
import { nomePais } from "@/lib/paisesMundo";
import { chave } from "@/lib/nomes";
import { normalizar } from "@/lib/rotaVoo.mjs";

import { faltaDe, faseDe, feitoDe, modeloDe, NO, nomeDe, PE, rumoDe, type Aviao } from "./frota";
import { Foto } from "./Foto";
import { corDe, FAIXAS, Radar as Motor, type Estado, type Lugar, type NomeVista } from "./radar";

const NB = "\u00a0", mil = (v: number) => Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" });
const metros = (a: Aviao) => (a.alt === null ? "–" : `${mil(Math.round((a.alt * PE) / 10) * 10)}${NB}m`), kmh = (a: Aviao) => (a.nos === null ? "–" : `${mil(a.nos * NO)}${NB}km/h`);
const VISTAS: [NomeVista, string][] = [["tudo", "Tudo"], ["continente", "Continente"], ["madeira", "Madeira"], ["acores", "Açores"]];
const FAIXA = ["até 3000 m", "6000 m", "9000 m", "acima"];
const Seta = ({ g, cor }: { g: number; cor: string }) => <svg viewBox="-12 -12 24 24" aria-hidden="true" className="ea-seta"><path transform={`rotate(${Math.round(g)})`} fill={cor} d="M0-10C.9-10 1.3-8.700 1.300-7.200V-3L9.600 3.300V5.100L1.300 2.500 1 7 3.700 9V10.300L0 9.400-3.700 10.300V9L-1 7-1.300 2.500-9.600 5.100V3.300L-1.300-3V-7.200C-1.300-8.700-.9-10 0-10Z" /></svg>;
const Traco = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;

function Cartao({ a, agora, fechar, seguir }: { a: Aviao; agora: number; fechar: () => void; seguir: () => void }) {
  const fase = faseDe(a), sobe = Math.abs(Math.round(((a.sobe ?? 0) * PE) / 60)), modelo = modeloDe(a), s = Math.max(0, Math.round((agora - a.t0) / 1000));
  const linhas: [string, React.ReactNode][] = [
    ["Altitude", a.alt === null ? "Não emitida" : <>{metros(a)} <small>{mil(Math.round(a.alt / 100) * 100)}{NB}pés</small></>],
    ["Velocidade no solo", a.nos === null ? "Não emitida" : kmh(a)],
    ["Rumo", a.rumo0 === null ? "Não emitido" : <>{rumoDe(a.rumo0)} <small>{Math.round(a.rumo0) % 360}°</small></>],
    ...(fase ? [["Movimento", <>{fase}{fase !== "em voo nivelado" && sobe ? <small> {sobe}{NB}metros por segundo</small> : null}</>] as [string, React.ReactNode]] : []),
    ...(!a.reservado && a.matricula ? [["Matrícula", a.matricula] as [string, React.ReactNode]] : []),
    ...(a.pais && !a.reservado ? [["País de registo", <span key="p" className="ea-pais"><BandeiraPais pais={a.pais} largura={22} />{nomePais(a.pais)}</span>] as [string, React.ReactNode]] : []),
  ];
  return (
    <div className="ea-cartao">
      <button type="button" className="ea-fecha" onClick={fechar} aria-label="Voltar à lista"><Traco d="M6 6l12 12M18 6L6 18" /></button>
      {!a.reservado && <Foto key={a.id} hex={a.id} matricula={a.matricula} desenho={<Seta g={0} cor="#5b86c9" />} />}
      <h3>{nomeDe(a)}</h3>
      <p>{[a.companhia, modelo].filter(Boolean).join(" · ") || (a.reservado ? "O dono deste avião pediu para não ser identificado nos sites que mostram a posição dos aviões." : "Companhia e modelo não identificados")}</p>
      {!a.rota && !a.reservado && normalizar(a.voo) && <p className="ea-semrota">Partida e chegada por confirmar.</p>}
      {a.rota && <div className="ea-rota">
        <div className="ea-pontas">{[a.rota.de, a.rota.para].map((p, i) => <div key={i}><b>{p[2]}</b><span><BandeiraPais pais={p[1]} largura={18} />{p[0]}</span></div>)}</div>
        <div className="ea-linha" style={{ "--f": feitoDe(a) } as React.CSSProperties} aria-hidden="true"><i /><Seta g={90} cor="#fff" /></div>
        <p>Rota habitual deste voo. {(faltaDe(a) ?? 0) < 12 ? "Está a chegar." : <>Faltam {mil(Math.round(faltaDe(a)! / 10) * 10)}{NB}km em linha reta.</>}</p>
      </div>}
      <dl>{linhas.map(([t, v]) => <div key={t}><dt>{t}</dt><dd>{v}</dd></div>)}</dl>
      <p className="ea-pulso" data-perdido={s < 40 ? undefined : ""}><i aria-hidden="true" />{s < 40 ? <>Em direto. O mapa recebe a posição do avião de 15 em 15 segundos. A atual tem {s}{NB}segundo{s === 1 ? "" : "s"}.</> : <>O avião deixou de ser captado há {s}{NB}segundos. O mapa mostra onde deve estar.</>}</p>
      <button type="button" className="ea-segue" onClick={seguir}>Seguir no mapa</button>
    </div>
  );
}

export function Radar({ lugares }: { lugares: Lugar[] }) {
  const tela = useRef<HTMLCanvasElement>(null), corte = useRef<HTMLCanvasElement>(null), caixa = useRef<HTMLElement>(null), motor = useRef<Motor | null>(null);
  const [e, setE] = useState<Estado>({ fase: "espera", lista: [], hora: 0 }), [eleito, setEleito] = useState<string | null>(null), [vista, setVista] = useState<NomeVista | null>("tudo"), [q, setQ] = useState(""), [cheio, setCheio] = useState(false);
  useEffect(() => {
    if (!tela.current || !corte.current) return;
    const m = new Motor(tela.current, corte.current, lugares, { estado: setE, eleito: setEleito, vista: setVista });
    motor.current = m;
    if (matchMedia("(max-width: 640px)").matches) m.ver("continente");
    m.abrir().catch(() => setE({ fase: "falha", lista: [], hora: 0 }));
    return () => m.fechar();
  }, [lugares]);
  useEffect(() => { const f = () => setCheio(document.fullscreenElement === caixa.current); document.addEventListener("fullscreenchange", f); return () => document.removeEventListener("fullscreenchange", f); }, []);

  const lisboa = e.lista.filter((a) => a.regiao === "lisboa").length, maria = e.lista.length - lisboa, a = eleito ? e.lista.find((x) => x.id === eleito) ?? null : null;
  const vistos = useMemo(() => {
    const p = chave(q);
    return p ? e.lista.filter((x) => chave([nomeDe(x), x.matricula, x.companhia ?? "", modeloDe(x) ?? "", x.pais ? nomePais(x.pais) : "", ...(x.rota ? [x.rota.de, x.rota.para].flatMap((p) => [p[0], p[2], nomePais(p[1])]) : [])].join(" ")).includes(p)) : e.lista;
  }, [e.lista, q]);
  const agora = typeof performance === "undefined" ? 0 : performance.now(), hora = e.hora && new Date(Date.now() - (agora - e.hora)).toLocaleTimeString("pt-PT");

  return (
    <section className="ea-radar" ref={caixa} data-cheio={cheio || undefined} data-fundo="marinho" aria-labelledby="ea-radar">
      <TituloSeccao id="ea-radar" fonte="Fonte: adsb.fi e adsb.lol, com as posições emitidas pelos aviões. Não é uma fonte oficial" ler={<>Cada símbolo é um avião no ar, virado para onde voa. A cor diz a altitude. Em baixo está o mesmo espaço visto de lado, de sul para norte: cada avião fica por baixo do lugar que tem no mapa, à altitude a que voa, sobre o relevo de Portugal. As linhas tracejadas são os limites das duas regiões de informação de voo. Ao escolher um avião, a linha contínua é o caminho mais curto desde a partida e os pontos são o que falta até à chegada.<br />Os aviões não emitem de onde vêm nem para onde vão. A partida e a chegada são as das viagens anteriores com o mesmo número de voo e só aparecem quando combinam com a posição e o rumo do avião. Num voo desviado, ou com a rota mudada há pouco, podem não ser as desse dia.</>}>Aviões no ar agora</TituloSeccao>
      <div className="ea-corpo">
        <div className="ea-palco">
          <div className="ea-mapa">
          <canvas ref={tela} className="ea-tela" tabIndex={0} role="img" aria-label={`Mapa com ${e.lista.length} aviões no espaço aéreo português. As setas do teclado deslocam o mapa e as teclas mais e menos aproximam e afastam.`} />
          <div className="ea-vistas" role="group" aria-label="Zona do mapa" data-sem-imagem="">{VISTAS.map(([id, nome]) => <button key={id} type="button" aria-pressed={vista === id} onClick={() => motor.current?.ver(id)}>{nome}</button>)}</div>
          <div className="ea-regua" role="group" aria-label="Comandos do mapa" data-sem-imagem="">
            <button type="button" onClick={() => motor.current?.aproximar(1.8)} aria-label="Aproximar"><Traco d="M12 5v14M5 12h14" /></button>
            <button type="button" onClick={() => motor.current?.aproximar(1 / 1.8)} aria-label="Afastar"><Traco d="M5 12h14" /></button>
            <button type="button" className="ea-b-cheio" onClick={() => (cheio ? document.exitFullscreen() : caixa.current?.requestFullscreen?.())} aria-label={cheio ? "Sair do ecrã inteiro" : "Ver em ecrã inteiro"}><Traco d={cheio ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"} /></button>
          </div>
          {e.fase !== "direto" && <p className="ea-recado" role="status">{e.fase === "espera" ? "A receber as posições dos aviões…" : "As posições não estão disponíveis neste momento. O mapa volta a tentar de 15 em 15 segundos."}</p>}
          </div>
          <div className="ea-perfil"><canvas ref={corte} aria-hidden="true" /></div>
          <ul className="ea-legenda" aria-label="Altitude">{FAIXAS.map((f, i) => <li key={f.cor}><i style={{ background: f.cor }} />{FAIXA[i].replace(/(\d)(\d{3}) m/, `$1${NB}$2${NB}m`)}</li>)}</ul>
        </div>
        <div className="ea-lado" data-cartao={a ? "" : undefined}>
          <p className="ea-conta"><b>{e.hora ? e.lista.length : "–"}</b> {e.lista.length === 1 ? "avião com posição recebida" : "aviões com posição recebida"}</p>
          <dl className="ea-regioes"><div><dt>Região de Lisboa</dt><dd>{e.hora ? lisboa : "–"}</dd></div><div><dt>Região de Santa Maria</dt><dd>{e.hora ? maria : "–"}</dd></div></dl>
          {a ? <Cartao a={a} agora={agora} fechar={() => motor.current?.eleger(null)} seguir={() => motor.current?.eleger(a.id, true)} /> : (
            <div className="ea-lista">
              <input type="search" value={q} onChange={(x) => setQ(x.target.value)} placeholder="Voo, companhia, cidade ou país" aria-label="Procurar um avião" data-sem-imagem="" />
              {vistos.length ? <ul>{vistos.map((x) => (
                <li key={x.id}><button type="button" onClick={() => motor.current?.eleger(x.id, true)}>
                  <Seta g={x.rumo} cor={corDe(x.alt)} /><span><b>{nomeDe(x)}</b><small>{x.rota ? `${x.rota.de[0].split(",")[0]} – ${x.rota.para[0].split(",")[0]}` : x.companhia ?? modeloDe(x) ?? (x.pais && !x.reservado ? nomePais(x.pais) : "Não identificado")}</small></span><em>{metros(x)}<small>{kmh(x)}</small></em>
                </button></li>))}</ul> : <p>{e.fase === "direto" ? (q ? "Nenhum avião corresponde à procura." : "Nenhum avião com posição recebida neste momento.") : ""}</p>}
            </div>
          )}
          <p className="ea-hora" aria-live="off">{hora ? <>Posições recebidas às {hora}</> : null}</p>
        </div>
      </div>
    </section>
  );
}
