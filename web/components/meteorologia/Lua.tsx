"use client";

/**
 * A Lua, ao jeito da app Tempo da Apple: a Lua iluminada conforme a fase (desenhada no navegador a partir da
 * imagem da NASA), os valores do dia e uma régua que se arrasta para percorrer os 30 dias seguintes, com
 * inércia e encaixe no dia mais próximo.
 *
 * Os valores (fase, percentagem iluminada, horas) são os do USNO para cada dia. Entre um dia e o seguinte, o
 * desenho da Lua é só transição visual.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { DadosLua, FaseLua } from "@/lib/meteorologia";

const NOME: Record<FaseLua, string> = {
  nova: "Lua nova", crescente: "Crescente", "quarto-crescente": "Quarto crescente", "crescente-gibosa": "Crescente gibosa",
  cheia: "Lua cheia", "minguante-gibosa": "Minguante gibosa", "quarto-minguante": "Quarto minguante", minguante: "Minguante",
};
const A_CRESCER = new Set<FaseLua>(["nova", "crescente", "quarto-crescente", "crescente-gibosa"]);
const SEMANA_CURTA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

const DIA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const HORA = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit" });
const QUANDO = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const DATA_LISBOA = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" });
const dt = (d: string) => new Date(`${d}T12:00:00Z`);
const diasEntre = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
const maiuscula = (t: string) => t.replace(/^./, (c) => c.toUpperCase());

/** Elongação em graus (0 lua nova, 90 quarto crescente, 180 cheia, 270 quarto minguante), da fração iluminada e do sentido. */
const elongacao = (f: number, aCrescer: boolean) => {
  const a = (Math.acos(Math.min(Math.max(1 - 2 * f, -1), 1)) * 180) / Math.PI;
  return aCrescer ? a : 360 - a;
};

// ---------- O desenho da Lua: a imagem da face visível, iluminada pelo Sol na direção da fase ----------
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2);
const SRGB = Uint8ClampedArray.from({ length: 4096 }, (_, i) => Math.round(255 * (i / 4095) ** (1 / 2.2)));

interface Superficie { lado: number; r: Float32Array; g: Float32Array; b: Float32Array; nx: Float32Array; nz: Float32Array; alfa: Uint8Array; img: ImageData }

function prepararSuperficie(imagem: HTMLImageElement, lado: number): Superficie | null {
  const tela = document.createElement("canvas");
  tela.width = tela.height = lado;
  const c = tela.getContext("2d", { willReadFrequently: true });
  if (!c) return null;
  c.drawImage(imagem, 0, 0, lado, lado);
  const px = c.getImageData(0, 0, lado, lado).data;
  const n = lado * lado;
  const s: Superficie = {
    lado, r: new Float32Array(n), g: new Float32Array(n), b: new Float32Array(n), nx: new Float32Array(n), nz: new Float32Array(n),
    alfa: new Uint8Array(n), img: new ImageData(lado, lado),
  };
  for (let j = 0; j < lado; j++) {
    const y = ((j + 0.5) / lado) * 2 - 1;
    for (let i = 0; i < lado; i++) {
      const k = j * lado + i;
      const x = ((i + 0.5) / lado) * 2 - 1;
      const r2 = x * x + y * y;
      const borda = (1 - Math.sqrt(r2)) * (lado / 2) + 0.5;
      s.alfa[k] = Math.round(Math.min(Math.max(borda, 0), 1) * 255);
      s.nx[k] = x;
      s.nz[k] = Math.sqrt(Math.max(0, 1 - r2));
      s.r[k] = LINEAR[px[k * 4]];
      s.g[k] = LINEAR[px[k * 4 + 1]];
      s.b[k] = LINEAR[px[k * 4 + 2]];
    }
  }
  return s;
}

/** Ilumina a superfície para a elongação `e` (graus): reflexão de Lommel-Seeliger (o disco cheio parece plano, como a Lua
 * verdadeira), um pouco de Lambert, e a luz cinzenta da Terra na parte escura, mais forte perto da lua nova. */
function iluminar(s: Superficie, e: number): ImageData {
  const rad = (e * Math.PI) / 180;
  const sx = Math.sin(rad);
  const sz = -Math.cos(rad);
  const terra = 0.004 + 0.02 * ((1 + Math.cos(rad)) / 2) ** 1.5;
  const d = s.img.data;
  for (let k = 0; k < s.alfa.length; k++) {
    const a = s.alfa[k];
    const o = k * 4;
    if (a === 0) {
      d[o + 3] = 0;
      continue;
    }
    const mu0 = s.nx[k] * sx + s.nz[k] * sz;
    let luz = terra;
    if (mu0 > 0) {
      const ls = Math.min((2 * mu0) / (mu0 + s.nz[k] + 0.02), 1.2);
      luz += 0.78 * ls + 0.22 * mu0;
    }
    d[o] = SRGB[Math.min(4095, (s.r[k] * luz * 1.05 * 4095) | 0)];
    d[o + 1] = SRGB[Math.min(4095, (s.g[k] * luz * 1.05 * 4095) | 0)];
    d[o + 2] = SRGB[Math.min(4095, (s.b[k] * luz * 1.05 * 4095) | 0)];
    d[o + 3] = a;
  }
  return s.img;
}

// ---------- Movimento: mola (amortecimento + resposta, como a Apple) e projeção da inércia ----------
const projetar = (velocidade: number, desaceleracao = 0.998) => ((velocidade / 1000) * desaceleracao) / (1 - desaceleracao);
const elastico = (excesso: number, dimensao: number, c = 0.55) => (excesso * dimensao * c) / (dimensao + c * Math.abs(excesso));

/** As pequenas luas das próximas fases (fração 0, ½ ou 1), com a mesma imagem. */
function MiniLua({ fase, tamanho }: { fase: FaseLua; tamanho: number }) {
  const r = 50;
  const caminho =
    fase === "cheia" ? `M0 ${-r}A${r} ${r} 0 1 1 0 ${r}A${r} ${r} 0 1 1 0 ${-r}Z`
      : fase === "quarto-crescente" ? `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}Z`
        : fase === "quarto-minguante" ? `M0 ${-r}A${r} ${r} 0 0 0 0 ${r}Z`
          : "";
  const id = `lua-mini-${fase}`;
  return (
    <svg className="lua-mini" width={tamanho} height={tamanho} viewBox="-50 -50 100 100" aria-hidden="true">
      <image href="/lua.webp" x={-50} y={-50} width={100} height={100} className="lua-mini-escura" />
      {caminho && (
        <>
          <clipPath id={id}><path d={caminho} /></clipPath>
          <image href="/lua.webp" x={-50} y={-50} width={100} height={100} clipPath={`url(#${id})`} />
        </>
      )}
    </svg>
  );
}

export function Lua({ dados, hojeConstrucao }: { dados: DadosLua; hojeConstrucao: string }) {
  const dias = dados.dias;
  const n = dias.length;
  const indiceDe = useCallback((d: string) => Math.max(dias.findIndex((x) => x.data === d), 0), [dias]);
  const [hoje, setHoje] = useState(hojeConstrucao);
  const iHoje = indiceDe(hoje);
  const [k, setK] = useState(iHoje);

  // A elongação de cada dia; o sentido (a crescer ou a minguar) vem da variação da parte iluminada
  const elong = useMemo(() => {
    const brutas = dias.map((d, i) => {
      const seguinte = dias[i + 1]?.iluminada;
      const anterior = dias[i - 1]?.iluminada;
      let aCrescer = A_CRESCER.has(d.fase);
      if (seguinte !== undefined && seguinte !== d.iluminada) aCrescer = seguinte > d.iluminada;
      else if (anterior !== undefined && anterior !== d.iluminada) aCrescer = d.iluminada > anterior;
      return elongacao(d.iluminada / 100, aCrescer);
    });
    // Sempre a aumentar (depois de 360 volta a 0), para a transição entre dias não andar para trás
    for (let i = 1; i < brutas.length; i++) while (brutas[i] < brutas[i - 1] - 180) brutas[i] += 360;
    return brutas;
  }, [dias]);

  const raiz = useRef<HTMLDivElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const caixaDisco = useRef<HTMLDivElement>(null);
  const regua = useRef<HTMLDivElement>(null);
  const faixa = useRef<HTMLDivElement>(null);
  const superficie = useRef<Superficie | null>(null);
  const pos = useRef(iHoje);
  const desvioIntro = useRef(0);
  const quadro = useRef(0);
  const largura = useRef({ centro: 0, dia: 64 });
  const [tocando, setTocando] = useState(false);

  const elongDe = useCallback((p: number) => {
    const i = Math.min(Math.max(Math.floor(p), 0), n - 1);
    const j = Math.min(i + 1, n - 1);
    const t = Math.min(Math.max(p - i, 0), 1);
    return elong[i] + (elong[j] - elong[i]) * t;
  }, [elong, n]);

  /** Desenha a Lua e coloca a régua na posição `pos` (em dias, contínua). */
  const pintar = useCallback(() => {
    const p = pos.current;
    if (faixa.current) faixa.current.style.transform = `translate3d(${largura.current.centro - (p + 0.5) * largura.current.dia}px,0,0)`;
    const s = superficie.current;
    const c = tela.current?.getContext("2d");
    if (s && c) c.putImageData(iluminar(s, elongDe(p) + desvioIntro.current), 0, 0);
    const f = (1 - Math.cos(((elongDe(p) + desvioIntro.current) * Math.PI) / 180)) / 2;
    caixaDisco.current?.style.setProperty("--brilho", f.toFixed(3));
    const ki = Math.min(Math.max(Math.round(p), 0), n - 1);
    setK((atual) => (atual === ki ? atual : ki));
  }, [elongDe, n]);

  const parar = () => {
    cancelAnimationFrame(quadro.current);
    setTocando(false);
  };

  /** Mola até ao dia `alvo`, a partir da posição e velocidade atuais (interrompível a qualquer momento). */
  const molaPara = useCallback((alvo: number, velocidade = 0, amortecimento = 1, resposta = 0.4) => {
    cancelAnimationFrame(quadro.current);
    const rigidez = (2 * Math.PI / resposta) ** 2;
    const atrito = (4 * Math.PI * amortecimento) / resposta;
    let x = pos.current - alvo;
    let v = velocidade;
    let antes = performance.now();
    const passo = (agora: number) => {
      let dt = Math.min((agora - antes) / 1000, 1 / 20);
      antes = agora;
      while (dt > 0) {
        const h = Math.min(dt, 1 / 240);
        v += (-rigidez * x - atrito * v) * h;
        x += v * h;
        dt -= h;
      }
      if (Math.abs(x) < 0.0005 && Math.abs(v) < 0.005) {
        pos.current = alvo;
        pintar();
        return;
      }
      pos.current = alvo + x;
      pintar();
      quadro.current = requestAnimationFrame(passo);
    };
    quadro.current = requestAnimationFrame(passo);
  }, [pintar]);

  // Medidas: o tamanho do desenho (nítido em ecrãs de alta densidade) e o espaço de cada dia na régua
  // A imagem só é carregada e preparada quando a secção se aproxima do ecrã, para não pesar no carregamento da página
  useEffect(() => {
    const imagem = new Image();
    imagem.decoding = "async";
    let lado = 0;
    const medir = () => {
      const caixa = caixaDisco.current;
      const t = tela.current;
      const r = regua.current;
      if (r) {
        const w = r.clientWidth;
        largura.current = { centro: w / 2, dia: Math.min(Math.max(w / 9, 52), 76) };
        r.style.setProperty("--dia", `${largura.current.dia}px`);
      }
      if (caixa && t && imagem.complete && imagem.naturalWidth) {
        const novo = Math.round(caixa.clientWidth * Math.min(window.devicePixelRatio || 1, 2));
        if (novo > 0 && novo !== lado) {
          lado = novo;
          t.width = t.height = lado;
          superficie.current = prepararSuperficie(imagem, lado);
        }
      }
      pintar();
    };
    imagem.onload = medir;
    const ro = new ResizeObserver(medir);
    const perto = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      perto.disconnect();
      imagem.src = "/lua.webp";
    }, { rootMargin: "600px 0px" });
    if (raiz.current) {
      ro.observe(raiz.current);
      perto.observe(raiz.current);
    }
    medir();
    return () => {
      ro.disconnect();
      perto.disconnect();
    };
  }, [pintar]);

  // No navegador, o dia de hoje é o de Lisboa agora (a página pode ter sido construída na véspera)
  useEffect(() => {
    const h = DATA_LISBOA.format(new Date());
    if (h !== hojeConstrucao && dias.some((d) => d.data === h)) {
      setHoje(h);
      pos.current = indiceDe(h);
      pintar();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ao aparecer pela primeira vez, a luz chega à fase de hoje (1,4 s)
  useEffect(() => {
    const el = raiz.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let feito = false;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || feito) return;
      feito = true;
      io.disconnect();
      // A crescer, a luz parte da lua nova; a minguar, parte da lua cheia
      const e0 = ((elongDe(pos.current) % 360) + 360) % 360;
      const inicio = e0 <= 180 ? -e0 : 180 - e0;
      const t0 = performance.now();
      const passo = (agora: number) => {
        const x = Math.min((agora - t0) / 1400, 1);
        desvioIntro.current = inicio * (1 - x) ** 3;
        pintar();
        if (x < 1) requestAnimationFrame(passo);
      };
      requestAnimationFrame(passo);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, [pintar, elongDe]);

  useEffect(() => () => cancelAnimationFrame(quadro.current), []);

  // ---------- Arrastar a régua (1:1), soltar com inércia, rodinha, teclado e toque num dia ----------
  const arrasto = useRef<{ x0: number; p0: number; hist: [number, number][]; moveu: boolean } | null>(null);
  const aoPressionar = (e: React.PointerEvent) => {
    parar();
    regua.current?.setPointerCapture(e.pointerId);
    arrasto.current = { x0: e.clientX, p0: pos.current, hist: [[performance.now(), e.clientX]], moveu: false };
  };
  const aoMover = (e: React.PointerEvent) => {
    const a = arrasto.current;
    if (!a) return;
    const dx = e.clientX - a.x0;
    if (Math.abs(dx) > 4) a.moveu = true;
    const bruto = a.p0 - dx / largura.current.dia;
    const fim = n - 1;
    const larg = (regua.current?.clientWidth ?? 600) / largura.current.dia;
    pos.current = bruto < 0 ? -elastico(-bruto, larg) : bruto > fim ? fim + elastico(bruto - fim, larg) : bruto;
    const agora = performance.now();
    a.hist.push([agora, e.clientX]);
    while (a.hist.length > 2 && agora - a.hist[0][0] > 100) a.hist.shift();
    cancelAnimationFrame(quadro.current);
    quadro.current = requestAnimationFrame(pintar);
  };
  const aoSoltar = (e: React.PointerEvent) => {
    const a = arrasto.current;
    arrasto.current = null;
    if (!a) return;
    if (!a.moveu) {
      // Toque: vai para o dia tocado
      const r = regua.current!.getBoundingClientRect();
      const alvo = Math.round(pos.current + (e.clientX - r.left - largura.current.centro) / largura.current.dia);
      molaPara(Math.min(Math.max(alvo, 0), n - 1));
      return;
    }
    const [t0, x0] = a.hist[0];
    const [t1, x1] = a.hist[a.hist.length - 1];
    const vPx = t1 > t0 ? ((x1 - x0) / (t1 - t0)) * 1000 : 0;
    const alvo = Math.min(Math.max(Math.round(pos.current - projetar(vPx) / largura.current.dia), 0), n - 1);
    // Com inércia, um pouco de ressalto; parado, sem ressalto
    molaPara(alvo, -vPx / largura.current.dia, Math.abs(vPx) > 300 ? 0.86 : 1, 0.42);
  };
  const rodinha = useRef(0);
  const aoRodar = (e: React.WheelEvent) => {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
    if (!delta) return;
    parar();
    pos.current = Math.min(Math.max(pos.current + delta / largura.current.dia, 0), n - 1);
    pintar();
    clearTimeout(rodinha.current);
    rodinha.current = window.setTimeout(() => molaPara(Math.round(pos.current)), 140);
  };
  const aoTeclar = (e: React.KeyboardEvent) => {
    const atual = Math.round(pos.current);
    const alvo = { ArrowRight: atual + 1, ArrowLeft: atual - 1, PageUp: atual + 7, PageDown: atual - 7, Home: iHoje, End: n - 1 }[e.key];
    if (alvo === undefined) return;
    e.preventDefault();
    parar();
    molaPara(Math.min(Math.max(alvo, 0), n - 1));
  };

  /** Ver a evolução ao longo do mês: a régua desliza de hoje até ao último dia. */
  const tocar = () => {
    if (tocando) {
      parar();
      molaPara(Math.round(pos.current));
      return;
    }
    cancelAnimationFrame(quadro.current);
    const de = Math.round(pos.current) >= n - 1 ? iHoje : pos.current;
    const ate = n - 1;
    const duracao = Math.max((ate - de) * 200, 400);
    const t0 = performance.now();
    setTocando(true);
    const passo = (agora: number) => {
      const x = Math.min((agora - t0) / duracao, 1);
      const suave = x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
      pos.current = de + (ate - de) * suave;
      pintar();
      if (x < 1) quadro.current = requestAnimationFrame(passo);
      else setTocando(false);
    };
    quadro.current = requestAnimationFrame(passo);
  };

  const d = dias[k];
  const proximaCheia = dados.fases.find((x) => x.fase === "cheia" && DATA_LISBOA.format(new Date(x.instante)) >= d.data);
  const diasCheia = proximaCheia ? diasEntre(d.data, DATA_LISBOA.format(new Date(proximaCheia.instante))) : null;
  const agoraRef = useMemo(() => Date.parse(`${hoje}T00:00:00Z`), [hoje]);
  const proximas = dados.fases.filter((x) => Date.parse(x.instante) >= agoraRef).slice(0, 4);
  const rotulo = k === iHoje ? "Hoje" : k === iHoje + 1 ? "Amanhã" : maiuscula(DIA.format(dt(d.data)));

  return (
    <div className="lua" ref={raiz}>
      <div className="lua-cartao">
        <div className="lua-corpo">
          <div className="lua-disco" ref={caixaDisco}>
            <canvas ref={tela} role="img" aria-label={`${NOME[d.fase]}, ${d.iluminada} % do disco iluminado`} />
          </div>
          <div className="lua-info" aria-live="polite">
            <p className="lua-quando">{k === iHoje ? `Hoje, ${DIA.format(dt(d.data))}` : maiuscula(DIA.format(dt(d.data)))}</p>
            <p className="lua-fase">{NOME[d.fase]}</p>
            <dl className="lua-dados">
              <div><dt>Iluminação</dt><dd>{d.iluminada}&nbsp;%</dd></div>
              <div><dt>Nascer da Lua</dt><dd>{d.nasce ? HORA.format(new Date(d.nasce)) : "—"}</dd></div>
              <div><dt>Pôr da Lua</dt><dd>{d.poe ? HORA.format(new Date(d.poe)) : "—"}</dd></div>
              {proximaCheia && diasCheia !== null && (
                <div>
                  <dt>Próxima lua cheia</dt>
                  <dd>{diasCheia === 0 ? "Neste dia" : diasCheia === 1 ? "Daqui a 1 dia" : `Daqui a ${diasCheia} dias`}</dd>
                </div>
              )}
            </dl>
            <p className="lua-onde">Horas de {dados.local}.</p>
          </div>
        </div>

        <div className="lua-regua-cabeca">
          <button type="button" className="lua-botao" onClick={tocar} aria-label={tocando ? "Parar" : "Ver a evolução ao longo do mês"}>
            {tocando
              ? <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="1.5" y="1" width="3" height="10" rx="1" /><rect x="7.5" y="1" width="3" height="10" rx="1" /></svg>
              : <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 1.2v9.6l8.3-4.8z" /></svg>}
          </button>
          <p className="lua-regua-dia">{rotulo}</p>
          <button type="button" className={`lua-hoje${k === iHoje ? " escondido" : ""}`} onClick={() => { parar(); molaPara(iHoje); }} tabIndex={k === iHoje ? -1 : 0}>
            Hoje
          </button>
        </div>
        <div
          className="lua-regua"
          ref={regua}
          role="slider"
          tabIndex={0}
          aria-label="Dia"
          aria-valuemin={0}
          aria-valuemax={n - 1}
          aria-valuenow={k}
          aria-valuetext={`${DIA.format(dt(d.data))}: ${NOME[d.fase].toLowerCase()}, ${d.iluminada} %`}
          onPointerDown={aoPressionar}
          onPointerMove={aoMover}
          onPointerUp={aoSoltar}
          onPointerCancel={aoSoltar}
          onWheel={aoRodar}
          onKeyDown={aoTeclar}
        >
          <div className="lua-faixa" ref={faixa} style={{ width: `calc(var(--dia) * ${n})` }}>
            {dias.map((x, i) => {
              const data = dt(x.data);
              return (
                <div key={x.data} className={`lua-marca${i === k ? " ativa" : ""}`} style={{ left: `calc(var(--dia) * ${i})` }}>
                  <span className="lua-marca-mes">{data.getUTCDate() === 1 || i === 0 ? MESES_CURTOS[data.getUTCMonth()] : ""}</span>
                  <span className="lua-marca-traco" />
                  <span className="lua-marca-num">{data.getUTCDate()}</span>
                  <span className="lua-marca-sem">{SEMANA_CURTA[data.getUTCDay()]}</span>
                </div>
              );
            })}
          </div>
          <span className="lua-ponteiro" aria-hidden="true" />
        </div>
      </div>

      {proximas.length > 0 && (
        <ul className="lua-proximas" aria-label="Próximas fases">
          {proximas.map((x) => (
            <li key={x.instante}>
              <MiniLua fase={x.fase} tamanho={36} />
              <span>
                <b>{NOME[x.fase]}</b>
                {maiuscula(QUANDO.format(new Date(x.instante)))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
