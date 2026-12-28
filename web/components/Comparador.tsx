"use client";

/**
 * Comparar dois indicadores, com o mesmo eixo do tempo, de duas maneiras:
 *  - num só gráfico: com a mesma unidade, um só eixo dos valores; com unidades diferentes, o
 *    segundo indicador lê-se num eixo à direita, com as marcas alinhadas com as da esquerda;
 *  - em dois gráficos, um por cima do outro, cada um na sua escala.
 * O cursor é partilhado: ao apontar uma data, os dois mostram o valor nessa data. Os dados vêm
 * de /dados/serie/<slug>, ficheiros estáticos gerados na compilação.
 *
 * Cada indicador escolhe-se numa caixa onde se escreve o nome (a lista vai encolhendo). Um
 * indicador com várias maneiras de o ver ("Ver como" na página dele) pode escolher-se duas vezes,
 * com vistas diferentes: por exemplo, o preço da gasolina com e sem impostos.
 */
import Link from "@/components/Ligacao";
import { useEffect, useMemo, useRef, useState } from "react";
import { scaleLinear, scaleUtc } from "d3-scale";
import { curveMonotoneX, line } from "d3-shape";

import { guardarEndereco } from "@/lib/endereco";
import { lerChave, serieDaChave, urlDaChave } from "@/lib/chaves";
import { numero, unidadeExtensa, valorComUnidade } from "@/lib/formato";
import { minuscula } from "@/lib/texto";
import { desenharImagem, nomeFicheiro } from "@/lib/imagemGrafico";
import { entrePeriodos, inicio, meio, periodoLongo } from "@/lib/periodos";
import type { Frequencia, Ponto } from "@/lib/tipos";
import { EscolherPais, type TextosEscolha } from "./EscolherPais";
import { Partilhar } from "./Partilhar";
import { Seletor } from "./Seletor";
import { ComoLer } from "@/components/Info";

/** Um indicador da lista, com os rótulos das maneiras de o ver (a principal primeiro). */
export type Opcao = { slug: string; nome: string; tema: string; temaNome: string; vistas: string[] };
type Serie = { nome: string; unidade: string; casas: number; freq: Frequencia; fonte: string; pontos: Ponto[]; quebras: string[] };
/** O que /dados/serie/<slug> devolve: as séries de cada vista, pela ordem da página. */
type Ficheiro = { slug: string; nome: string; tema: string; vistas: (Serie & { rotulo: string })[] };
/** Uma das duas séries do gráfico: um indicador numa das suas vistas. */
type Dados = Serie & { slug: string; vista: number };

const TEXTOS_INDICADOR: TextosEscolha = {
  placeholder: "Escreva ou escolha um indicador",
  abrir: "Abrir a lista de indicadores",
  fechar: "Fechar a lista de indicadores",
  vazio: "Nenhum indicador com esse nome.",
};

const PERIODOS: { rotulo: string; anos: number | null }[] = [
  { rotulo: "5 anos", anos: 5 },
  { rotulo: "10 anos", anos: 10 },
  { rotulo: "20 anos", anos: 20 },
  { rotulo: "Período comum", anos: null },
];
const ANO = 365.25 * 86_400_000;

export function Comparador({ opcoes, inicialA, inicialB }: { opcoes: Opcao[]; inicialA: string; inicialB: string }) {
  const porSlug = useMemo(() => new Map(opcoes.map((o) => [o.slug, o])), [opcoes]);
  const nVistas = (slug: string) => porSlug.get(slug)?.vistas.length ?? 1;
  const [a, setA] = useState(inicialA);
  const [b, setB] = useState(inicialB);
  const [va, setVa] = useState(0);
  const [vb, setVb] = useState(0);
  const [anos, setAnos] = useState<number | null>(10);
  const [ficheiros, setFicheiros] = useState<Record<string, Ficheiro | "erro">>({});
  const [cursor, setCursor] = useState<number | null>(null);
  const [junto, setJunto] = useState(true);
  const pronto = useRef(false);

  // A escolha vem na morada (/comparar?a=inflacao&b=desemprego, com va=1 ou vb=1 para outra
  // maneira de ver o indicador), para se poder partilhar.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const qa = q.get("a"), qb = q.get("b");
    const vista = (k: string, slug: string | null) => { const v = Number(q.get(k)); return slug && v > 0 && v < nVistas(slug) ? v : 0; };
    const qva = vista("va", qa), qvb = vista("vb", qb);
    if (qa && porSlug.has(qa)) { setA(qa); setVa(qva); }
    if (q.get("vista") === "separados") setJunto(false);
    if (qb && porSlug.has(qb) && (qb !== qa || nVistas(qb) > 1)) {
      setB(qb);
      // O mesmo indicador duas vezes só com vistas diferentes.
      setVb(qb === qa && qvb === qva ? (qva === 0 ? 1 : 0) : qvb);
    }
    // Vindo da página de um indicador (só "a"): se for o mesmo do segundo por omissão, troca-o.
    else if (qa && qa === inicialB) setB(inicialA);
    pronto.current = true;
    // (só ao abrir a página)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [porSlug, inicialA, inicialB]);
  useEffect(() => {
    if (!pronto.current) return;
    const q = `a=${encodeURIComponent(a)}${va ? `&va=${va}` : ""}&b=${encodeURIComponent(b)}${vb ? `&vb=${vb}` : ""}${junto ? "" : "&vista=separados"}`;
    guardarEndereco(`/comparar?${q}`);
  }, [a, b, va, vb, junto]);

  useEffect(() => {
    for (const s of [a, b]) {
      if (ficheiros[s]) continue;
      // Indicadores sem página própria: a série de Portugal da cópia guardada no site
      const pedido: Promise<Ficheiro> = lerChave(s).tipo === "site"
        ? fetch(`/dados/serie/${s}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        : serieDaChave(s).then((r) => {
          if (!r) throw new Error("sem valores");
          const x = r.serie;
          return {
            slug: s, nome: porSlug.get(s)?.nome ?? r.nome, tema: porSlug.get(s)?.tema ?? "",
            vistas: [{ rotulo: "Valores", nome: porSlug.get(s)?.nome ?? r.nome, unidade: x.unidade, casas: x.casas, freq: x.freq, fonte: x.fonte.entidade, pontos: x.pontos, quebras: x.quebras }],
          };
        });
      pedido
        .then((d: Ficheiro) => setFicheiros((x) => ({ ...x, [s]: d })))
        .catch(() => setFicheiros((x) => ({ ...x, [s]: "erro" })));
    }
  }, [a, b, ficheiros, porSlug]);

  // A série de cada lado: o indicador na vista escolhida, com o nome dessa série. Com o mesmo
  // indicador dos dois lados, cada um leva o rótulo da sua vista: "Preço da gasolina 95 (com
  // impostos)" e "Preço da gasolina 95 (sem impostos)".
  const serie = (slug: string, v: number): Dados | "erro" | undefined => {
    const f = ficheiros[slug];
    if (!f || f === "erro") return f;
    const s = f.vistas[v] ?? f.vistas[0];
    const nome = a === b && f.vistas.length > 1 ? `${f.nome} (${minuscula(s.rotulo.replace(/\s*\([^)]*\)/g, ""))})` : v > 0 ? s.nome : f.nome;
    return { ...s, nome, slug, vista: f.vistas[v] ? v : 0 };
  };
  const A = serie(a, va), B = serie(b, vb);
  const prontos = A && B && A !== "erro" && B !== "erro" ? [A, B] : null;

  const escolherA = (slug: string) => {
    setA(slug);
    setVa(slug === b ? (vb === 0 ? 1 : 0) : 0);
  };
  const escolherB = (slug: string) => {
    setB(slug);
    setVb(slug === a ? (va === 0 ? 1 : 0) : 0);
  };

  // Eixo do tempo comum: até ao último valor dos dois; "Período comum" começa quando os dois têm valores.
  const dominio = useMemo<[number, number] | null>(() => {
    if (!prontos) return null;
    const lim = prontos.map((d) => {
      const v = d.pontos.filter((p) => p[1] !== null);
      return [inicio(v[0][0], d.freq), meio(v[v.length - 1][0], d.freq)];
    });
    const fim = Math.max(lim[0][1], lim[1][1]);
    const comum = Math.max(lim[0][0], lim[1][0]);
    const ini = anos === null ? comum : Math.max(fim - anos * ANO, Math.min(lim[0][0], lim[1][0]));
    return [ini, fim];
  }, [prontos, anos]);

  const trocar = () => { setA(b); setB(a); setVa(vb); setVb(va); };

  return (
    <div className="comparador">
      <div className="comparador-controlos">
        <Escolha rotulo="Primeiro indicador" valor={a} vista={va} opcoes={opcoes} outro={b} outraVista={vb} mudar={escolherA} mudarVista={setVa} />
        <button type="button" className="comparador-trocar" onClick={trocar} aria-label="Trocar a ordem dos indicadores">
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 2v11M5 13l-3-3M5 13l3-3M11 14V3M11 3L8 6M11 3l3 3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <Escolha rotulo="Segundo indicador" valor={b} vista={vb} opcoes={opcoes} outro={a} outraVista={va} mudar={escolherB} mudarVista={setVb} />
      </div>
      <div className="comparador-opcoes">
        <div className="segmentado">
          <span className="segmentado-legenda" id="comparador-periodo">Período</span>
          <div className="segmentado-opcoes" role="radiogroup" aria-labelledby="comparador-periodo">
            {PERIODOS.map((p) => (
              <button key={p.rotulo} type="button" role="radio" aria-checked={anos === p.anos} className="segmento" onClick={() => setAnos(p.anos)}>
                {p.rotulo}
              </button>
            ))}
          </div>
        </div>
        <div className="segmentado">
          <span className="segmentado-legenda" id="comparador-vista">Mostrar</span>
          <div className="segmentado-opcoes" role="radiogroup" aria-labelledby="comparador-vista">
            <button type="button" role="radio" aria-checked={junto} className="segmento" onClick={() => setJunto(true)}>Num só gráfico</button>
            <button type="button" role="radio" aria-checked={!junto} className="segmento" onClick={() => setJunto(false)}>Em dois gráficos</button>
          </div>
        </div>
      </div>

      {junto ? (
        <Conjunto a={A} b={B} dominio={dominio} cursor={cursor} setCursor={setCursor} />
      ) : (
        [{ d: A, cor: "var(--s-pt)" }, { d: B, cor: "var(--s-fr)" }].map(({ d, cor }, i) => (
          <Painel key={i} indice={i} dados={d} cor={cor} dominio={dominio} cursor={cursor} setCursor={setCursor} />
        ))
      )}
    </div>
  );
}

function Escolha({ rotulo, valor, vista, opcoes, outro, outraVista, mudar, mudarVista }: {
  rotulo: string;
  valor: string;
  vista: number;
  opcoes: Opcao[];
  /** O indicador escolhido do outro lado (e a vista dele). */
  outro: string;
  outraVista: number;
  mudar: (slug: string) => void;
  mudarVista: (v: number) => void;
}) {
  // O indicador do outro lado só aparece se tiver outra maneira de o ver; as vistas entram na
  // procura ("gasolina sem impostos").
  const lista = useMemo(
    () => opcoes
      .filter((o) => o.slug !== outro || o.vistas.length > 1)
      .map((o) => ({ valor: o.slug, rotulo: o.nome, grupo: o.temaNome, extra: o.vistas.length > 1 ? o.vistas.join(" ") : undefined })),
    [opcoes, outro],
  );
  const atual = opcoes.find((o) => o.slug === valor);
  return (
    <div className="comparador-escolha">
      <EscolherPais classe="escolher-coluna" rotulo={rotulo} opcoes={lista} valor={valor} onEscolher={mudar} textos={TEXTOS_INDICADOR} />
      {atual && atual.vistas.length > 1 && (
        <Seletor
          legenda="Ver como"
          opcoes={atual.vistas.map((r, i) => {
            const usada = valor === outro && i === outraVista;
            return { valor: String(i), rotulo: r, desligado: usada, ajuda: usada ? "Já está escolhida no outro indicador." : undefined };
          })}
          valor={String(vista)}
          onMudar={(v) => mudarVista(Number(v))}
        />
      )}
    </div>
  );
}

/** A página do indicador, já na vista escolhida. */
const ligacao = (d: Dados) => (lerChave(d.slug).tipo === "site" ? `/indicadores/${d.slug}${d.vista ? `?vista=${d.vista}` : ""}` : urlDaChave(d.slug));

const M = { esq: 58, dir: 14, cima: 14, baixo: 28 };

const tDe = (p: Ponto, freq: Frequencia) => meio(p[0], freq);

/** Os pontos com valor dentro do período à vista (e um antes e outro depois, para a linha chegar às margens). */
function recorte(dados: Dados, dominio: [number, number]) {
  const pontos = dados.pontos.filter((p) => p[1] !== null);
  const t = (p: Ponto) => tDe(p, dados.freq);
  const iIni = Math.max(0, pontos.findIndex((p) => t(p) >= dominio[0]) - 1);
  const visiveis = pontos.slice(iIni).filter((p, k, arr) => t(p) <= dominio[1] || (k > 0 && t(arr[k - 1]) <= dominio[1]));
  const dentro = visiveis.filter((p) => t(p) >= dominio[0] && t(p) <= dominio[1]);
  const ultimoDefinitivo = (() => { for (let k = visiveis.length - 1; k >= 0; k--) if (!visiveis[k][2]) return k; return -1; })();
  const definitivos = ultimoDefinitivo >= 0 ? visiveis.slice(0, ultimoDefinitivo + 1) : [];
  const provisorios = ultimoDefinitivo < visiveis.length - 1 ? visiveis.slice(Math.max(0, ultimoDefinitivo)) : [];
  return { visiveis, dentro, definitivos, provisorios };
}

/** O valor na data do cursor (o ponto mais próximo) ou, sem cursor, o último. */
function leitura(dentro: Ponto[], freq: Frequencia, cursor: number | null): Ponto | null {
  if (!dentro.length) return null;
  if (cursor === null) return dentro[dentro.length - 1];
  let melhor = dentro[0];
  for (const p of dentro) if (Math.abs(tDe(p, freq) - cursor) < Math.abs(tDe(melhor, freq) - cursor)) melhor = p;
  return melhor;
}

/** Rótulos dos anos no eixo: cada um no meio do seu ano, onde estão os pontos desse ano. */
function anosDoEixo(d0: Date, d1: Date): number[] {
  const a0 = d0.getUTCFullYear(), a1 = d1.getUTCFullYear();
  const n = a1 - a0;
  const passo = n <= 6 ? 1 : n <= 14 ? 2 : n <= 30 ? 5 : n <= 85 ? 10 : 20;
  const r: number[] = [];
  for (let ano = a0; ano <= a1; ano++) {
    const t = (Date.UTC(ano, 0, 1) + Date.UTC(ano + 1, 0, 1)) / 2;
    if (ano % passo === 0 && t >= d0.getTime() && t <= d1.getTime()) r.push(t);
  }
  return r;
}

/** Passo "redondo" (1, 2, 2,5 ou 5 vezes uma potência de 10) igual ou maior do que v. */
function passoRedondo(v: number): number {
  if (!(v > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v - 1e-12) return m * p;
  return 10 * p;
}

/** Escala com n intervalos de um passo redondo que cobre [min, max]: as marcas dos dois eixos ficam à mesma altura. */
function escalaAlinhada(min: number, max: number, n: number): { dominio: [number, number]; marcas: number[]; passo: number } {
  if (min === max) { const d = Math.abs(min) || 1; min -= d / 2; max += d / 2; }
  let passo = passoRedondo((max - min) / n);
  let ini = Math.floor(min / passo) * passo;
  while (ini + passo * n < max - 1e-9) { passo = passoRedondo(passo * 1.0001 + 1e-12); ini = Math.floor(min / passo) * passo; }
  const marcas = Array.from({ length: n + 1 }, (_, k) => Number((ini + k * passo).toPrecision(12)));
  return { dominio: [marcas[0], marcas[n]], marcas, passo };
}

/** Casas decimais para as marcas de um eixo com este passo. */
const casasDoPasso = (passo: number) => (passo >= 1 ? 0 : passo >= 0.1 ? 1 : 2);

const M2 = { esq: 52, dir: 52, cima: 12, baixo: 28 };

function Conjunto({ a, b, dominio, cursor, setCursor }: { a: Dados | "erro" | undefined; b: Dados | "erro" | undefined; dominio: [number, number] | null; cursor: number | null; setCursor: (t: number | null) => void }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState(0);
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setLargura(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (a === "erro" || b === "erro") return <section className="comparador-painel"><p className="comparador-aviso">Não foi possível carregar um dos indicadores.</p></section>;
  const prontos = a && b && dominio ? ([a, b] as const) : null;
  const altura = largura && largura < 560 ? 280 : 360;
  const mesma = prontos ? prontos[0].unidade === prontos[1].unidade : true;
  const cores = ["var(--s-pt)", "var(--s-fr)"];
  const recortes = prontos ? prontos.map((d) => recorte(d, dominio!)) : [];
  const esq = M2.esq;
  const dir = mesma ? M.dir : M2.dir;

  // Escalas: com a mesma unidade, uma só para os dois; com unidades diferentes, uma de cada lado,
  // com o mesmo número de intervalos para as marcas ficarem à mesma altura.
  const extremos = (ps: Ponto[]) => [Math.min(...ps.map((p) => p[1] as number)), Math.max(...ps.map((p) => p[1] as number))] as const;
  let eixos: { dominio: [number, number]; marcas: number[]; passo: number }[] = [];
  if (prontos && recortes.every((r) => r.dentro.length)) {
    const n = largura && largura < 560 ? 4 : 5;
    if (mesma) {
      const [lo1, hi1] = extremos(recortes[0].dentro), [lo2, hi2] = extremos(recortes[1].dentro);
      const e = escalaAlinhada(Math.min(lo1, lo2), Math.max(hi1, hi2), n);
      eixos = [e, e];
    } else {
      eixos = recortes.map((r) => { const [lo, hi] = extremos(r.dentro); return escalaAlinhada(lo, hi, n); });
    }
  }
  const x = dominio ? scaleUtc().domain(dominio).range([esq, Math.max(esq + 10, largura - dir)]) : null;
  const ys = eixos.map((e) => scaleLinear().domain(e.dominio).range([altura - M2.baixo, M2.cima]));
  const lidos = prontos ? prontos.map((d, i) => leitura(recortes[i].dentro, d.freq, cursor)) : [null, null];

  // Teclado: as setas percorrem as datas dos dois indicadores
  const datas = prontos ? [...new Set(prontos.flatMap((d, i) => recortes[i].dentro.map((p) => tDe(p, d.freq))))].sort((p, q) => p - q) : [];
  const mover = (clienteX: number) => {
    if (!x || !caixa.current) return;
    const px = clienteX - caixa.current.getBoundingClientRect().left;
    if (px < esq || px > largura - dir) { setCursor(null); return; }
    setCursor(x.invert(px).getTime());
  };
  const teclas = (e: React.KeyboardEvent) => {
    if (!datas.length) return;
    if (e.key === "Escape") { setCursor(null); return; }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const atual = cursor ?? datas[datas.length - 1];
    let k = 0;
    for (let j = 0; j < datas.length; j++) if (Math.abs(datas[j] - atual) < Math.abs(datas[k] - atual)) k = j;
    setCursor(datas[Math.min(datas.length - 1, Math.max(0, k + (e.key === "ArrowRight" ? 1 : -1)))]);
  };

  const titulo = prontos ? `${prontos[0].nome} e ${minuscula(prontos[1].nome)}` : "";
  const imagem = () => {
    if (!prontos || !dominio || eixos.length < 2 || recortes.some((r) => !r.dentro.length)) return Promise.reject(new Error("Sem valores neste período."));
    const [d1, d2] = prontos;
    const todos = recortes.flatMap((r, i) => r.dentro.map((p) => ({ p, f: prontos[i].freq })));
    const ini = todos.reduce((m, q) => (tDe(q.p, q.f) < tDe(m.p, m.f) ? q : m)), fim = todos.reduce((m, q) => (tDe(q.p, q.f) > tDe(m.p, m.f) ? q : m));
    const quando = entrePeriodos(periodoLongo(ini.p[0], ini.f), periodoLongo(fim.p[0], fim.f));
    const lado = (i: number) => (mesma ? "" : i === 0 ? " (eixo da esquerda)" : " (eixo da direita)");
    return desenharImagem({
      titulo,
      subtitulo: `${quando.replace(/^./, (l: string) => l.toUpperCase())}.`,
      tituloEixo: unidadeExtensa(d1.unidade),
      tituloEixo2: mesma ? undefined : unidadeExtensa(d2.unidade),
      linhas: prontos.map((d, i) => ({ rotulo: `${d.nome}${lado(i)}`, pontos: d.pontos, freq: d.freq, cor: cores[i], espessura: 2.5, principal: i === 0, regiao: false, eixo: i === 1 && !mesma ? "dir" as const : "esq" as const })),
      x: dominio,
      y: eixos[0].dominio,
      marcasY: eixos[0].marcas,
      y2: mesma ? undefined : eixos[1].dominio,
      marcasY2: mesma ? undefined : eixos[1].marcas,
      unidade: d1.unidade,
      unidade2: d2.unidade,
      eventos: [],
      quebras: [],
      referencia: null,
      fonte: d1.fonte === d2.fonte ? `Fonte: ${d1.fonte}.` : `Fontes: ${d1.fonte} e ${d2.fonte}.`,
      notas: recortes.some((r) => r.dentro.some((q) => q[2])) ? ["Tracejado: valores provisórios."] : [],
      endereco: window.location.host,
    });
  };

  return (
    <section className="comparador-painel comparador-conjunto" aria-label={titulo || "A carregar"}>
      <header className="comparador-legenda">
        {[a, b].map((d, i) => {
          const lido = lidos[i];
          return (
            <div key={i} className="comparador-legenda-item">
              <span className="comparador-legenda-traco" style={{ background: cores[i] }} aria-hidden="true" />
              <div>
                <p className="comparador-nome">
                  {d ? <Link href={ligacao(d)}>{d.nome}</Link> : "A carregar…"}
                  {d && !mesma && <span className="comparador-lado">{i === 0 ? "eixo da esquerda" : "eixo da direita"}</span>}
                </p>
                {d && lido && (
                  <p className="comparador-leitura">
                    <strong>{valorComUnidade(lido[1] as number, d.unidade, d.casas)}</strong>{" "}
                    <span>{periodoLongo(lido[0], d.freq)}{lido[2] ? ", provisório" : ""}</span>
                  </p>
                )}
              </div>
            </div>
          );
        })}
        {prontos && eixos.length === 2 && (
          <ComoLer>{mesma ? "Cada linha é um indicador e as duas usam a mesma escala: a que está mais acima tem o valor maior." : "Cada linha tem a sua escala: a primeira lê‑se nos números da esquerda e a segunda nos da direita. Por isso, uma linha mais acima não significa um valor maior. Compare as datas em que cada uma sobe ou desce."} Duas linhas que sobem ao mesmo tempo não provam que uma seja a causa da outra.</ComoLer>
        )}
        {prontos && eixos.length === 2 && (
          <Partilhar
            ligacao={() => window.location.href}
            imagem={imagem}
            nomeFicheiro={() => nomeFicheiro(titulo, dominio![0], dominio![1])}
            titulo={titulo}
          />
        )}
      </header>
      {prontos && eixos.length === 2 && (
        <div className="comparador-unidades" aria-hidden="true">
          <span>{unidadeExtensa(prontos[0].unidade)}</span>
          {!mesma && <span>{unidadeExtensa(prontos[1].unidade)}</span>}
        </div>
      )}
      <div
        ref={caixa}
        className="comparador-grafico"
        tabIndex={prontos ? 0 : -1}
        role="group"
        aria-label={prontos ? `Gráfico de ${titulo}. Use as setas para percorrer os valores.` : undefined}
        onPointerMove={(e) => mover(e.clientX)}
        onPointerLeave={() => setCursor(null)}
        onKeyDown={teclas}
        onBlur={() => setCursor(null)}
      >
        {largura > 0 && x && prontos && ys.length === 2 && (
          <svg width={largura} height={altura} aria-hidden="true">
            {eixos[0].marcas.map((v, k) => (
              <g key={v}>
                <line x1={esq} x2={largura - dir} y1={ys[0](v)} y2={ys[0](v)} className="comparador-grelha" />
                <text x={esq - 8} y={ys[0](v)} dy="0.32em" textAnchor="end" className="comparador-eixo">{numero(v, casasDoPasso(eixos[0].passo))}</text>
                {!mesma && (
                  <text x={largura - dir + 8} y={ys[1](eixos[1].marcas[k])} dy="0.32em" textAnchor="start" className="comparador-eixo">
                    {numero(eixos[1].marcas[k], casasDoPasso(eixos[1].passo))}
                  </text>
                )}
              </g>
            ))}
            {anosDoEixo(...(x.domain() as [Date, Date])).map((d) => (
              <text key={d} x={x(d)} y={altura - 8} textAnchor="middle" className="comparador-eixo">{new Date(d).getUTCFullYear()}</text>
            ))}
            <clipPath id="corte-conjunto"><rect x={esq} y={0} width={Math.max(0, largura - esq - dir)} height={altura} /></clipPath>
            <g clipPath="url(#corte-conjunto)">
              {prontos.map((d, i) => {
                const y = ys[i];
                const linha = line<Ponto>().x((p) => x(tDe(p, d.freq))).y((p) => y(p[1] as number)).curve(curveMonotoneX);
                const r = recortes[i];
                return (
                  <g key={i}>
                    {r.definitivos.length > 1 && <path d={linha(r.definitivos) ?? ""} fill="none" stroke={cores[i]} strokeWidth={2.2} />}
                    {r.provisorios.length > 1 && <path d={linha(r.provisorios) ?? ""} fill="none" stroke={cores[i]} strokeWidth={2.2} strokeDasharray="4 4" />}
                  </g>
                );
              })}
              {cursor !== null && (
                <>
                  <line x1={x(cursor)} x2={x(cursor)} y1={M2.cima} y2={altura - M2.baixo} className="comparador-cursor" />
                  {prontos.map((d, i) => {
                    const lido = lidos[i];
                    return lido ? <circle key={i} cx={x(tDe(lido, d.freq))} cy={ys[i](lido[1] as number)} r={4.5} fill={cores[i]} stroke="var(--superficie)" strokeWidth={2} /> : null;
                  })}
                </>
              )}
            </g>
          </svg>
        )}
        {prontos && recortes.some((r) => !r.dentro.length) && <p className="comparador-aviso">Um dos indicadores não tem valores neste período.</p>}
      </div>
      {prontos && (
        <p className="comparador-rodape">
          {prontos[0].fonte === prontos[1].fonte ? `Fonte: ${prontos[0].fonte}.` : `Fontes: ${prontos[0].fonte} e ${prontos[1].fonte}.`}
        </p>
      )}
    </section>
  );
}

function Painel({ indice, dados, cor, dominio, cursor, setCursor }: { indice: number; dados: Dados | "erro" | undefined; cor: string; dominio: [number, number] | null; cursor: number | null; setCursor: (t: number | null) => void }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [largura, setLargura] = useState(0);
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setLargura(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (dados === "erro") return <section className="comparador-painel"><p className="comparador-aviso">Não foi possível carregar este indicador.</p></section>;
  const altura = largura && largura < 560 ? 200 : 240;

  const pontos = dados && dominio ? dados.pontos.filter((p) => p[1] !== null) : [];
  const t = (p: Ponto) => meio(p[0], dados!.freq);
  // Um ponto antes e outro depois do intervalo, para a linha chegar às margens.
  const iIni = Math.max(0, pontos.findIndex((p) => t(p) >= (dominio?.[0] ?? 0)) - 1);
  const visiveis = dominio ? pontos.slice(iIni).filter((p, k, arr) => t(p) <= dominio[1] || (k > 0 && t(arr[k - 1]) <= dominio[1])) : [];
  const dentro = visiveis.filter((p) => dominio && t(p) >= dominio[0] && t(p) <= dominio[1]);

  const x = dominio ? scaleUtc().domain(dominio).range([M.esq, Math.max(M.esq + 10, largura - M.dir)]) : null;
  const valores = dentro.map((p) => p[1] as number);
  const y = valores.length
    ? scaleLinear().domain([Math.min(...valores), Math.max(...valores)]).nice(4).range([altura - M.baixo, M.cima])
    : null;

  // Leitura: o valor na data do cursor (o ponto mais próximo) ou, sem cursor, o último.
  let lido: Ponto | null = dentro.length ? dentro[dentro.length - 1] : null;
  if (cursor !== null && dentro.length) {
    let melhor = dentro[0];
    for (const p of dentro) if (Math.abs(t(p) - cursor) < Math.abs(t(melhor) - cursor)) melhor = p;
    lido = melhor;
  }

  const anosEixo = x ? anosDoEixo(...(x.domain() as [Date, Date])) : [];

  const ultimoDefinitivo = (() => { for (let k = visiveis.length - 1; k >= 0; k--) if (!visiveis[k][2]) return k; return -1; })();
  const linha = x && y ? line<Ponto>().x((p) => x(t(p))).y((p) => y(p[1] as number)).curve(curveMonotoneX) : null;
  const definitivos = ultimoDefinitivo >= 0 ? visiveis.slice(0, ultimoDefinitivo + 1) : [];
  const provisorios = ultimoDefinitivo < visiveis.length - 1 ? visiveis.slice(Math.max(0, ultimoDefinitivo)) : [];

  const mover = (clienteX: number) => {
    if (!x || !caixa.current) return;
    const px = clienteX - caixa.current.getBoundingClientRect().left;
    if (px < M.esq || px > largura - M.dir) { setCursor(null); return; }
    setCursor(x.invert(px).getTime());
  };
  const teclas = (e: React.KeyboardEvent) => {
    if (!dentro.length) return;
    if (e.key === "Escape") { setCursor(null); return; }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const k = lido ? dentro.indexOf(lido) : dentro.length - 1;
    const novo = Math.min(dentro.length - 1, Math.max(0, k + (e.key === "ArrowRight" ? 1 : -1)));
    setCursor(t(dentro[novo]));
  };

  const unidade = dados ? unidadeExtensa(dados.unidade) : "";
  // A imagem de cada painel: o mesmo período e a mesma escala do gráfico da página.
  const imagem = () => {
    if (!dados || !dominio || !y || !dentro.length) return Promise.reject(new Error("Sem valores neste período."));
    const quando = dentro.length > 1 ? entrePeriodos(periodoLongo(dentro[0][0], dados.freq), periodoLongo(dentro[dentro.length - 1][0], dados.freq)) : periodoLongo(dentro[0][0], dados.freq);
    return desenharImagem({
      titulo: dados.nome,
      subtitulo: `${quando.replace(/^./, (l: string) => l.toUpperCase())}.`,
      tituloEixo: unidade,
      linhas: [{ rotulo: dados.nome, pontos: dados.pontos, freq: dados.freq, cor: "var(--s-pt)", espessura: 2.5, principal: true, regiao: false }],
      x: dominio,
      y: y.domain() as [number, number],
      unidade: dados.unidade,
      eventos: [],
      quebras: dados.quebras.map((q) => inicio(q, dados.freq)),
      referencia: null,
      fonte: `Fonte: ${dados.fonte}.`,
      notas: dentro.some((q) => q[2]) ? ["Tracejado: valores provisórios."] : [],
      endereco: window.location.host,
    });
  };
  return (
    <section className="comparador-painel" aria-label={dados ? dados.nome : "A carregar"}>
      <header className="comparador-cabeca">
        <h2 className="comparador-nome">{dados ? <Link href={ligacao(dados)}>{dados.nome}</Link> : "A carregar…"}{dados && <ComoLer>A altura da linha é o valor em cada data. Os dois gráficos têm o mesmo tempo, mas cada um tem a sua escala. Passe o rato ou toque para ler os valores da mesma data.</ComoLer>}</h2>
        {dados && dominio && dentro.length > 0 && (
          <Partilhar
            ligacao={() => window.location.href}
            imagem={imagem}
            nomeFicheiro={() => nomeFicheiro(dados.nome, dominio[0], dominio[1])}
            titulo={dados.nome}
          />
        )}
        {dados && lido && (
          <p className="comparador-leitura">
            <strong>{valorComUnidade(lido[1] as number, dados.unidade, dados.casas)}</strong>{" "}
            <span>{periodoLongo(lido[0], dados.freq)}{lido[2] ? ", provisório" : ""}</span>
          </p>
        )}
      </header>
      <div
        ref={caixa}
        className="comparador-grafico"
        tabIndex={dados ? 0 : -1}
        role="group"
        aria-label={dados ? `Gráfico de ${dados.nome}. Use as setas para percorrer os valores.` : undefined}
        onPointerMove={(e) => mover(e.clientX)}
        onPointerLeave={() => setCursor(null)}
        onKeyDown={teclas}
        onBlur={() => setCursor(null)}
      >
        {largura > 0 && x && y && linha && dados && (
          <svg width={largura} height={altura} aria-hidden="true">
            {y.ticks(4).map((v) => (
              <g key={v}>
                <line x1={M.esq} x2={largura - M.dir} y1={y(v)} y2={y(v)} className="comparador-grelha" />
                <text x={M.esq - 8} y={y(v)} dy="0.32em" textAnchor="end" className="comparador-eixo">{numero(v, Math.min(dados.casas, 2))}</text>
              </g>
            ))}
            {anosEixo.map((d) => (
              <text key={d} x={x(d)} y={altura - 8} textAnchor="middle" className="comparador-eixo">{new Date(d).getUTCFullYear()}</text>
            ))}
            <clipPath id={`corte-painel-${indice}`}><rect x={M.esq} y={0} width={Math.max(0, largura - M.esq - M.dir)} height={altura} /></clipPath>
            <g clipPath={`url(#corte-painel-${indice})`}>
              {dados.quebras.map((q) => <line key={q} x1={x(inicio(q, dados.freq))} x2={x(inicio(q, dados.freq))} y1={M.cima} y2={altura - M.baixo} className="comparador-quebra" />)}
              {definitivos.length > 1 && <path d={linha(definitivos) ?? ""} fill="none" stroke={cor} strokeWidth={2} />}
              {provisorios.length > 1 && <path d={linha(provisorios) ?? ""} fill="none" stroke={cor} strokeWidth={2} strokeDasharray="4 4" />}
              {cursor !== null && lido && (
                <>
                  <line x1={x(cursor)} x2={x(cursor)} y1={M.cima} y2={altura - M.baixo} className="comparador-cursor" />
                  <circle cx={x(t(lido))} cy={y(lido[1] as number)} r={4.5} fill={cor} stroke="var(--superficie)" strokeWidth={2} />
                </>
              )}
            </g>
          </svg>
        )}
        {dados && dominio && !dentro.length && <p className="comparador-aviso">Sem valores neste período.</p>}
      </div>
      {dados && <p className="comparador-rodape">{unidade}. Fonte: {dados.fonte}.</p>}
    </section>
  );
}
