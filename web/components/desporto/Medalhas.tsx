"use client";

/**
 * As medalhas olímpicas de Portugal numa vitrina: penduradas nos varões por ano, por metal ou por modalidade, com a gravura da modalidade em
 * cada disco. A escolhida aparece em grande ao lado, com a frente, o verso (a marca) e a ficha.
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { arrumar, listar, NOME_METAL, PRIMEIRO_ANO_COM_FITA, type Arrumacao, type DadosMedalhas, type MedalhaNaLista } from "@/lib/medalhasArrumacao";
import { useLargura } from "@/lib/useLargura";
import { naVistaLarga } from "@/lib/vistaLarga";

import { Gravado, Louro, Objeto, Simbolo } from "./Gravuras";
import { usePendulos } from "./usePendulos";

/** Os milhares de um número não se separam no fim de uma linha, nem a unidade do número. */
const junto = (s: string) => s.replace(/(\d) (?=\d|m\b|s\b|kg\b|km\b|metros\b)/g, "$1\u00a0");
const nomes = (l: string[]) => (l.length < 2 ? l[0] : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`);
const marca = (m: MedalhaNaLista) => (m.marca ? junto(m.tipo?.startsWith("ponto") ? `${m.marca} ${m.tipo}` : m.marca) : null);
const ROTULO: Record<string, string> = { tempo: "Tempo", salto: "Salto" };

export function Medalhas({ d }: { d: DadosMedalhas }) {
  const l = useMemo(() => listar(d), [d]), [modo, setModo] = useState<Arrumacao>("edicao"), [sel, setSel] = useState(() => l.findIndex((m) => m.metal === "ouro")), [caixa, W] = useLargura<HTMLDivElement>(780);
  const v = useMemo(() => arrumar(d, modo, W), [d, modo, W]), { quadro, botoes, tocar } = usePendulos(v, modo), com = d.edicoes.filter((e) => e.medalhas.length).length, m = l[sel];
  const escolher = (i: number, foco = false) => { const k = (i + l.length) % l.length; setSel(k); tocar(k); if (foco) botoes.current[k]?.focus({ preventScroll: true }); };
  // Os vizinhos pela ordem em que se veem na vitrina
  const ordem = useMemo(() => l.map((_, i) => i).sort((a, b) => v.lugares[a].y - v.lugares[b].y || v.lugares[a].x - v.lugares[b].x), [l, v]);
  const tecla = (e: React.KeyboardEvent) => { const p = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!p) return; e.preventDefault(); escolher(ordem[(ordem.indexOf(sel) + p + l.length) % l.length], true); };
  const passar = (p: number) => escolher(ordem[(ordem.indexOf(sel) + p + l.length) % l.length]);
  return (
    <section className="parlamento-seccao parlamento-primeira" aria-labelledby="medalhas-olimpicas">
      <TituloSeccao id="medalhas-olimpicas">
        {l.length} medalhas olímpicas de Portugal
        <Info sobre="as medalhas">
          <Ler>Cada medalha é um lugar no pódio e a gravura indica a modalidade. Uma medalha de equipa conta uma vez. Os ganchos vazios são os Jogos de verão em que Portugal participou sem ganhar medalhas. As medalhas anteriores a {PRIMEIRO_ANO_COM_FITA} não têm fita: só a partir dos Jogos de Roma foram feitas para pendurar ao pescoço.</Ler>
          Portugal participou em {d.participacoesVerao} edições dos Jogos de verão, desde {d.primeiraVerao}, e em {d.participacoesInverno} dos Jogos de inverno, desde {d.primeiraInverno}. Não ganhou medalhas nos Jogos de inverno. Os Jogos de Tóquio 2020 realizaram‑se em 2021. As medalhas são ilustrações e não reproduzem as originais.
        </Info>
      </TituloSeccao>
      <p className="parlamento-nota">{d.totais.ouro} de ouro, {d.totais.prata} de prata e {d.totais.bronze} de bronze. Todas foram ganhas em Jogos de verão, em {com} das {d.participacoesVerao} edições em que Portugal participou desde {d.primeiraVerao}.</p>
      <div className="mdl-vitrina">
        <div className="mdl-arrumar" data-sem-imagem><Seletor legenda="Arrumar por" valor={modo} onMudar={(x) => setModo(x as Arrumacao)} opcoes={[{ valor: "edicao", rotulo: "Ano" }, { valor: "metal", rotulo: "Metal" }, { valor: "modalidade", rotulo: "Modalidade" }]} /></div>
        <Palco m={m} i={sel} n={l.length} lista={l} lugar={ordem.indexOf(sel) + 1} passar={passar} escolher={escolher} />
        <div ref={caixa} className="mdl-parede">
          <div ref={quadro} className="mdl-quadro" data-sem-movimento role="group" aria-label={`As ${l.length} medalhas olímpicas de Portugal`} style={{ height: v.H, "--D": `${v.D}px` } as React.CSSProperties} onKeyDown={tecla}>
            {v.varoes.map((y, i) => <i key={i} className="mdl-varao" style={{ top: y }} />)}
            {v.placas.map((p) => <p key={`${modo}-${p.id}`} className={`mdl-placa ${p.lado}${p.vazio ? " vazia" : ""}`} style={{ left: p.x, top: p.y }} data-dica={p.vazio ? `${p.sub} ${p.titulo}\nSem medalhas` : undefined}><b>{p.titulo}</b>{!p.vazio && (modo !== "edicao" || v.D >= 48) && (modo !== "edicao" || W >= 620) && <small>{p.sub}</small>}{p.vazio && <span className="sr-only">, {p.sub}: sem medalhas</span>}</p>)}
            {l.map((x, i) => {
              const p = v.lugares[i];
              return (
                <button key={i} ref={(e) => { botoes.current[i] = e; }} type="button" className={`mdl ${x.metal}${x.ano < PRIMEIRO_ANO_COM_FITA ? " sem-fita" : ""}${p.fita > v.D * 1.2 ? " comprida" : ""}`} aria-pressed={i === sel} tabIndex={i === sel ? 0 : -1} onClick={() => escolher(i)}
                  aria-label={`${NOME_METAL[x.metal]}, ${x.cidade} ${x.ano}: ${junto(x.prova)}, ${nomes(x.atletas)}`} data-dica={`${x.atletas.length > 2 ? `Equipa de ${x.modalidade.toLowerCase()}` : nomes(x.atletas)}\n${junto(x.prova)}\n${NOME_METAL[x.metal]}, ${x.cidade} ${x.ano}`}
                  style={{ transform: `translate3d(${p.x - v.D / 2}px, ${p.y}px, 0)`, "--fita": `${p.fita}px` } as React.CSSProperties}>
                  <span className="mdl-fita" /><span className="mdl-disco"><Simbolo m={x.modalidade} /></span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <p className="parlamento-nota">Fontes: Comité Olímpico de Portugal e Comité Olímpico Internacional.</p>
    </section>
  );
}

/** A medalha escolhida, em grande: gira ao mudar, inclina‑se com o rato e vira‑se com um toque. */
function Palco({ m, i, n, lista, lugar, passar, escolher }: { m: MedalhaNaLista; i: number; n: number; lista: MedalhaNaLista[]; lugar: number; passar: (p: number) => void; escolher: (i: number) => void }) {
  const eixo = useRef<HTMLDivElement>(null), luz = useRef<HTMLSpanElement>(null), pedido = useRef(0), e = useRef({ a: 0, w: 0, alvo: 0, ix: 0, iy: 0, ax: 0, ay: 0 }), [face, setFace] = useState({ i, verso: false }), quer = useRef({ i, verso: false }), [verso, setVerso] = useState(false);
  const f = lista[face.i], aro = useId().replace(/:/g, "");
  const correr = useCallback(() => {
    if (pedido.current) return;
    let antes = performance.now();
    const um = (t: number) => {
      const s = e.current, dt = Math.min(0.032, (t - antes) / 1000); antes = t;
      for (let k = 0; k < 4; k++) { const h = dt / 4; s.w += (62 * (s.alvo - s.a) - 11.5 * s.w) * h; s.a += s.w * h; s.ix += (s.ax - s.ix) * Math.min(1, h * 9); s.iy += (s.ay - s.iy) * Math.min(1, h * 9); }
      const fim = Math.abs(s.alvo - s.a) < 0.15 && Math.abs(s.w) < 0.6 && Math.abs(s.ax - s.ix) + Math.abs(s.ay - s.iy) < 0.05; if (fim) { s.a = s.alvo; s.w = 0; s.ix = s.ax; s.iy = s.ay; }
      // De perfil, troca-se a face; o verso desenha-se direito
      const c = Math.cos((s.a * Math.PI) / 180), frente = c >= 0; if (Math.abs(c) < 0.3 || fim) setFace((x) => { const q = quer.current; return x.i === q.i && x.verso === !frente ? x : { i: q.i, verso: !frente }; });
      const r = ((s.a % 360) + 360) % 360, y = frente ? (r > 180 ? r - 360 : r) : r - 180;
      if (eixo.current) eixo.current.style.transform = fim && !s.ix && !s.iy ? "none" : `rotateX(${s.ix.toFixed(2)}deg) rotateY(${(y + s.iy).toFixed(2)}deg)`;
      if (luz.current) luz.current.style.transform = `rotate(${(s.a * 0.9 + s.iy * 4 - s.ix * 3).toFixed(1)}deg)`;
      pedido.current = fim ? 0 : requestAnimationFrame(um);
    };
    pedido.current = requestAnimationFrame(um);
  }, []);
  const quieto = () => naVistaLarga() || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Outra medalha: uma volta inteira, ou meia se estava de verso
  const antes = useRef(i);
  useEffect(() => {
    if (antes.current === i) return; antes.current = i; quer.current = { i, verso: false }; setVerso(false);
    if (quieto()) { setFace({ i, verso: false }); return; }
    const s = e.current, volta = Math.round(s.alvo / 180); s.alvo = (volta % 2 ? volta + 1 : volta + 2) * 180; s.w = Math.max(s.w, 420); correr();
  }, [i, correr]);
  useEffect(() => () => { cancelAnimationFrame(pedido.current); pedido.current = 0; }, []);
  const virar = () => { const x = !verso; setVerso(x); quer.current = { i, verso: x }; if (quieto()) { setFace({ i, verso: x }); return; } e.current.alvo += 180; correr(); };
  const inclinar = (ev: React.PointerEvent) => { if (ev.pointerType !== "mouse" || quieto()) return; const r = ev.currentTarget.getBoundingClientRect(); e.current.ay = ((ev.clientX - r.left) / r.width - 0.5) * 34; e.current.ax = -((ev.clientY - r.top) / r.height - 0.5) * 30; correr(); }, direita = () => { e.current.ax = e.current.ay = 0; correr(); };
  const outras = lista.flatMap((x, k) => (k !== i && x.atletas.some((a) => m.atletas.includes(a)) ? [{ k, x, quem: x.atletas.find((a) => m.atletas.includes(a))! }] : [])), valor = marca(m), fitada = f.ano >= PRIMEIRO_ANO_COM_FITA;
  return (
    <div className="mdl-palco">
      <div className="mdl-fixo">
      <button type="button" className={`pal ${f.metal}${fitada ? "" : " sem-fita"}`} onClick={virar} onPointerMove={inclinar} onPointerLeave={direita} aria-label={verso ? "Ver a frente da medalha" : "Ver o verso da medalha"} data-sem-movimento>
        {fitada ? <Fita /> : <span className="pal-apoio" />}
        <span className="pal-cena"><span ref={eixo as React.RefObject<HTMLSpanElement & HTMLDivElement>} className="pal-eixo">
          {[7, 5, 3, 1].map((z) => <i key={z} className="pal-fundo" style={{ transform: `translateZ(${-z}px)` }} />)}
          <span className="pal-disco"><span ref={luz} className="pal-luz" />
            <svg className="grv" viewBox="0 0 240 240" aria-hidden="true">
              <defs><path id={`${aro}c`} d="M30 120a90 90 0 0 1 180 0" /><path id={`${aro}b`} d="M18.500 120a101.500 101.500 0 0 0 203 0" /></defs>
              <Gravado desvio={1.3}>
                <circle className="fino" cx="120" cy="120" r="109" />
                <text><textPath href={`#${aro}c`} startOffset="50%" textAnchor="middle">{face.verso ? f.modalidade.toUpperCase() : f.cidade.toUpperCase()}</textPath></text>
                <text><textPath href={`#${aro}b`} startOffset="50%" textAnchor="middle">{face.verso ? NOME_METAL[f.metal].toUpperCase() : f.ano}</textPath></text>
                {face.verso ? <><Louro r={74} /><Marca m={f} /></> : <g className="grande" transform="translate(63 63) scale(2.375)"><Objeto m={f.modalidade} /></g>}
              </Gravado>
            </svg>
          </span>
        </span></span>
      </button>
      <div className="mdl-ficha" aria-live="polite">
        <p className="mdl-jogos"><i className={m.metal} aria-hidden="true" />{NOME_METAL[m.metal]}, {m.cidade} {m.ano}</p>
        <h3 className={m.atletas.length > 2 ? "muitos" : undefined}>{nomes(m.atletas)}</h3>
        <p className="mdl-prova">{m.modalidade}: {junto(m.prova.charAt(0).toLowerCase() + m.prova.slice(1)).replace(/^k(?=\d)/, "K")}</p>
        {valor && <p className="mdl-marca">{m.tipo && ROTULO[m.tipo] && <span>{ROTULO[m.tipo]}</span>}<b>{valor}</b></p>}
      </div>
      </div>
      <div className="mdl-resto">
        {m.nota && <p className="mdl-nota">{junto(m.nota)}</p>}
        {outras.length > 0 && <p className="mdl-outras" data-sem-imagem>{outras.map(({ k, x, quem }) => <button key={k} type="button" className={x.metal} onClick={() => escolher(k)}><i aria-hidden="true" />{m.atletas.length > 1 ? `${quem}: ` : "Também ganhou "}{NOME_METAL[x.metal].toLowerCase()}{x.ano === m.ano ? ` nos mesmos Jogos` : ` em ${x.ano}`}</button>)}</p>}
      </div>
      <div className="mdl-passar" data-sem-imagem>
        <button type="button" onClick={() => passar(-1)} aria-label="Medalha anterior"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.500 4.500 7 10l5.500 5.500" /></svg></button>
        <span>{lugar} de {n}</span>
        <button type="button" onClick={() => passar(1)} aria-label="Medalha seguinte"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.500 4.500 13 10l-5.500 5.500" /></svg></button>
        <button type="button" className="mdl-virar" onClick={virar}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16.500 10a6.500 6.500 0 1 1-2-4.700M16.500 3v3.500H13" /></svg>{verso ? "Frente" : "Verso"}</button>
      </div>
    </div>
  );
}

/** A marca gravada no verso; sem marca publicada, a prova. */
function Marca({ m }: { m: MedalhaNaLista }) {
  const [a, b] = m.marca ? (m.tipo?.startsWith("ponto") ? [junto(m.marca), "pontos"] : [junto(m.marca), ROTULO[m.tipo ?? ""]?.toLowerCase() ?? ""]) : [m.modalidade === "Judo" ? junto(m.prova.split(",")[0].replace("Até ", "−")) : "3.º", m.modalidade === "Judo" ? "categoria" : "lugar"], t = a.length;
  return <><text className="valor" x="120" y={132} textAnchor="middle" style={{ fontSize: t > 9 ? 20 : t > 7 ? 23 : t > 5 ? 29 : 40 }}>{a}</text><text className="unidade" x="120" y="154" textAnchor="middle">{b}</text></>;
}

/** A fita: duas pontas que se juntam na argola. */
function Fita() {
  return (
    <svg className="pal-fita" viewBox="0 0 240 150" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <path className="atras" d="M176 -40 214 -40 131 134 109 134Z" /><path className="atras risca" d="M197 -40 214 -40 131 134 121 134Z" />
      <path className="verde" d="M26 -40 46 -40 122 134 109 134Z" /><path className="vermelha" d="M46 -40 64 -40 131 134 122 134Z" /><path className="sombra" d="M26 -40 64 -40 131 134 109 134Z" />
      <path className="argola" d="M106 132h28v7h-28z" /><circle className="aro" cx="120" cy="143" r="7" />
    </svg>
  );
}
