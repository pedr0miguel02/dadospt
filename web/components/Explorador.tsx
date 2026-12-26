"use client";

/**
 * Gráfico interativo de um indicador: período (botões ou arrastando na faixa de
 * baixo), frequência, vistas, comparações e uma nota sobre a evolução que se
 * refaz com o período escolhido.
 *
 * Regras de honestidade: um só eixo vertical; a curva suave (monótona) passa
 * sempre por todos os valores publicados e nunca inventa máximos ou mínimos;
 * valores provisórios a tracejado; agregações feitas por nós ficam escritas.
 */
import { bisector } from "d3-array";
import { scaleLinear, scaleUtc } from "d3-scale";
import { area, curveMonotoneX, line } from "d3-shape";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { guardarEndereco } from "@/lib/endereco";
import { codigoEntidade, estiloDe, FIXOS_EUROPA, LIGADAS_POR_OMISSAO, MAX_ESCOLHA, MEDIAS_ZONA_EURO, type Estilo } from "@/lib/cores";

import { usarPublicarDestaque } from "./Destaque";
import { EscolherPaises, TEXTOS_CATEGORIAS } from "./EscolherPaises";
import { Partilhar } from "./Partilhar";
import { Seletor } from "./Seletor";
import { Variacao } from "./Variacao";
import { ReguaPeriodo } from "./porDentro/ReguaPeriodo";
import { marcasTempo } from "@/lib/eixos";
import { desenharImagem, nomeFicheiro } from "@/lib/imagemGrafico";
import { figurasEvolucao, notaEvolucao } from "@/lib/frases";
import { variacaoDe } from "@/lib/variacao";
import { numero, rotuloEixo, unidadeCurta, unidadeExtensa, valorComUnidade } from "@/lib/formato";
import {
  comFalhas, DESCRICAO_AGREGACAO, entrePeriodos, fimDe, frequenciasPossiveis, inicio, meio, naFrequencia, NOMES_FREQ, NOMES_FREQ_PLURAL,
  ORDEM_FREQ, periodoCurto, periodoLongo, POR_ANO, type NaFrequencia,
} from "@/lib/periodos";
import type { Evento, Frequencia, Ponto, SerieCliente, VistaCliente } from "@/lib/tipos";
import { juntar, leituraPronta, lerVivo, ouvirVivo } from "@/lib/vivo";

const ANO = 365.25 * 864e5;
/** O texto da medida já começa por maiúscula; sem o ponto final, para levar «(%)» a seguir. */
const minusculaFinal = (t: string) => t.replace(/\.$/, "");
/** Grupos de comparação com mais linhas do que isto (e que não são de países) mostram-se numa lista. */
const MAX_BOTOES_GRUPO = 8;
const NOME_SUBPERIODO: Record<Frequencia, string> = { diaria: "dia", semanal: "semana", mensal: "mês", trimestral: "trimestre", semestral: "semestre", anual: "ano", letivo: "ano letivo" };
const PRESETS = [
  { anos: 1, rotulo: "1 ano" },
  { anos: 5, rotulo: "5 anos" },
  { anos: 10, rotulo: "10 anos" },
  { anos: 20, rotulo: "20 anos" },
  { anos: Infinity, rotulo: "Tudo" },
];

/** "2016-09" → início (ou fim) desse mês; "2016" → início (ou fim) do ano. */
function lerMes(texto: string | null, fim: boolean): number | null {
  const m = /^(\d{4})(?:-(\d{2}))?$/.exec(texto ?? "");
  if (!m) return null;
  const ano = Number(m[1]);
  if (ano < 1900) return null;
  if (!m[2]) return fim ? Date.UTC(ano, 11, 31) : Date.UTC(ano, 0, 1);
  const mes = Number(m[2]);
  if (mes < 1 || mes > 12) return null;
  return fim ? Date.UTC(ano, mes, 0) : Date.UTC(ano, mes - 1, 1);
}
function mesDe(t: number): string {
  const d = new Date(t);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
/** Nomes das entidades na imagem, quando o nome curto não chega fora do site. */
const ENTIDADE_LONGA: Record<string, string> = { SNS: "Portal da Transparência do SNS" };

type TipoGrafico = "linhas" | "barras" | "area";

interface Linha {
  id: string;
  rotulo: string;
  pontos: Ponto[];
  freq: Frequencia;
  estilo: Estilo;
  principal: boolean;
  regiao: boolean;
  incompleto: string | null;
  agregada: boolean;
  oficial: boolean;
  entidade: string;
  unidade: string;
  casas: number;
  /** Quebras de série, já na frequência desenhada. */
  quebras: string[];
  /** Períodos que a fonte só publica como estimativa (desenhados com um círculo vazio). */
  estimados: Set<string>;
}

interface Props {
  vistas: VistaCliente[];
  eventos: Evento[];
  /** Guardar as escolhas no endereço da página (só o gráfico principal de cada página o faz). */
  endereco?: boolean;
  /** Frequência com que o gráfico abre, se a série a puder mostrar (por omissão, a da fonte). */
  freqInicial?: Frequencia;
  /**
   * Título da imagem partilhada que descreve o conjunto (ex.: "Exportações de bens de Portugal,
   * por país de destino"). Usa-se sempre que a linha principal não é Portugal (um país, uma
   * parte, uma unidade de saúde: o nome dela vai para a ponta da linha) e, quando é Portugal,
   * sempre que há mais de uma linha.
   */
  tituloGrupo?: string;
  /** O que mede a percentagem, quando a unidade é só «%» (título do eixo na imagem partilhada). */
  medida?: string | null;
  /** Comparações que aparecem logo ao abrir (ids das séries dos grupos; nas listas, até MAX_ESCOLHA). */
  ligadasIniciais?: string[];
  /** Ao lado da leitura do período (ex.: "Como interpretar"), para as duas ocuparem a largura. */
  aoLado?: React.ReactNode;
  /** Página do gráfico para incorporar noutros sites (só nas páginas dos indicadores). */
  incorporar?: string | null;
}

function usarMovimentoReduzido(): boolean {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setR(m.matches);
    const f = () => setR(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return r;
}

/**
 * Largura do contentor, medida no navegador. Na página gerada no servidor usa-se 720 px; o
 * viewBox e o max-width do CSS encolhem esse desenho inicial em ecrãs estreitos, para a
 * página nunca ficar mais larga do que o ecrã antes de o JavaScript medir o espaço real.
 */
function usarLargura(ref: React.RefObject<HTMLElement | null>): number {
  const [w, setW] = useState(720);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver((e) => setW(Math.max(280, Math.round(e[0].contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

const suavizar = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * As séries principais de cada vista com os valores mais recentes da fonte (ver lib/vivo.ts): o
 * gráfico abre com os valores guardados e junta os novos quando a fonte responde.
 */
/** As séries de comparação do Eurostat (os outros países) também se atualizam: um só pedido para todos. */
const doEurostat = (s: SerieCliente) => /ec\.europa\.eu\/eurostat\/api\//.test(s.fonte.urlValor ?? "");

function usarVistasVivas(vistas: VistaCliente[]): VistaCliente[] {
  const [, mudou] = useState(0);
  const todas = useMemo(
    () => vistas.flatMap((v) => [v.serie, ...v.grupos.flatMap((g) => g.series.filter(doEurostat))]),
    [vistas],
  );
  useEffect(() => {
    const parar = todas.map((s) => ouvirVivo(s, () => mudou((x) => x + 1)));
    for (const s of todas) lerVivo(s);
    return () => parar.forEach((f) => f());
  }, [todas]);
  const leituras = todas.map((s) => leituraPronta(s));
  return useMemo(
    () => {
      const viva = (s: SerieCliente) => {
        const l = leituraPronta(s);
        if (!l) return s;
        const j = juntar(s, l.lidos);
        return j.novos || j.revistos ? j.serie : s;
      };
      return vistas.map((v) => ({
        ...v,
        serie: viva(v.serie),
        grupos: v.grupos.map((g) => ({ ...g, series: g.series.map((s) => (doEurostat(s) ? viva(s) : s)) })),
      }));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [vistas, ...leituras],
  );
}

/** Um nome em linhas de até n letras (três no máximo; a última leva reticências se não couber). */
function partirRotulo(texto: string, n: number): string[] {
  const linhas = [""];
  for (const p of texto.split(" ")) {
    const u = linhas[linhas.length - 1];
    if (!u) linhas[linhas.length - 1] = p;
    else if (u.length + 1 + p.length <= n) linhas[linhas.length - 1] = `${u} ${p}`;
    else linhas.push(p);
  }
  if (linhas.length <= 3) return linhas;
  return [linhas[0], linhas[1], `${linhas[2].slice(0, n - 1)}…`];
}

export function Explorador({ vistas: vistasGuardadas, eventos, endereco = true, freqInicial, tituloGrupo, medida = null, ligadasIniciais = [], aoLado = null, incorporar = null }: Props) {
  const vistas = usarVistasVivas(vistasGuardadas);
  const uid = useId().replace(/:/g, "");
  const reduzido = usarMovimentoReduzido();
  const [iVista, setIVista] = useState(0);
  const vista = vistas[iVista];
  // A secção «Na União Europeia» acompanha a vista escolhida (ver EuropaFaixa)
  useEffect(() => { window.dispatchEvent(new CustomEvent("lusometro:vista", { detail: iVista })); }, [iVista]);
  const gruposEmLista = new Set(vista.grupos.filter((g) => !/europa/i.test(g.titulo) && g.series.length > MAX_BOTOES_GRUPO).map((g) => g.titulo));
  const p = vista.serie;
  const freqs = frequenciasPossiveis(p);
  const [freq, setFreq] = useState<Frequencia>(freqInicial && freqs.includes(freqInicial) ? freqInicial : p.freq);
  const freqEfetiva = freqs.includes(freq) ? freq : p.freq;
  // A série principal na frequência escolhida (a oficial dessa frequência, se houver).
  const prep = useMemo(() => naFrequencia(p, freqEfetiva) as NaFrequencia, [p, freqEfetiva]);
  const mostrada = prep.serie;

  // Comparações ligadas (por id)
  // Tipo de gráfico escolhido pelo leitor (null: o que faz sentido por omissão; ver mais abaixo).
  const [tipoEscolhido, setTipoEscolhido] = useState<TipoGrafico | null>(null);
  // A tabela de valores das séries longas (diárias, semanais) só se desenha quando se abre: com
  // milhares de linhas, fechada pesava na página sem ninguém a ver.
  const [tabelaAberta, setTabelaAberta] = useState(false);
  const [ligadas, setLigadas] = useState<Set<string>>(() => {
    const s = new Set<string>();
    for (const g of vistas[0].grupos) {
      for (const x of g.series) if (LIGADAS_POR_OMISSAO.has(codigoEntidade(x.id))) s.add(x.id);
    }
    for (const id of ligadasIniciais) s.add(id);
    return s;
  });
  // Lugar de cor de cada país escolhido na lista "Outros países da UE" (e das escolhas iniciais nas listas)
  const [lugares, setLugares] = useState<Record<string, number>>(() => {
    const lug: Record<string, number> = {};
    for (const g of vistas[0].grupos) {
      if (/europa/i.test(g.titulo) || g.series.length <= MAX_BOTOES_GRUPO) continue;
      for (const x of g.series) if (ligadasIniciais.includes(x.id) && Object.keys(lug).length < MAX_ESCOLHA) lug[x.id] = Object.keys(lug).length;
    }
    return lug;
  });
  const [destaque, setDestaque] = useState<string | null>(null);
  const [verEventos, setVerEventos] = useState(true);

  // Extensão completa da série principal
  const completo = useMemo(() => {
    const com = prep.pontos.filter((x) => x[1] !== null);
    return [inicio(com[0][0], prep.freq), fimDe(com[com.length - 1][0], prep.freq)] as [number, number];
  }, [prep]);
  const anosTotal = (completo[1] - completo[0]) / ANO;
  // Séries com poucos valores nos últimos 10 anos (ex.: Censos, de dez em dez anos) abrem com a
  // série toda, para o gráfico não mostrar só um ou dois pontos.
  const pontosRecentes = prep.pontos.filter((x) => x[1] !== null && inicio(x[0], prep.freq) >= completo[1] - 10 * ANO).length;
  const presetInicial = anosTotal > 12 && pontosRecentes >= 4 ? 10 : Infinity;
  const [alcance, setAlcance] = useState<[number, number]>(() =>
    presetInicial === Infinity ? completo : [Math.max(completo[0], completo[1] - presetInicial * ANO), completo[1]],
  );
  const doPreset = useCallback((anos: number, c: [number, number]): [number, number] =>
    anos === Infinity ? c : [Math.max(c[0], c[1] - anos * ANO), c[1]], []);
  // O botão de período escolhido (ou null, se o leitor arrastou a faixa): mantém-se ao mudar de vista ou de frequência.
  const presetEscolhido = useRef<number | null>(presetInicial);
  // Ao mudar de vista, manter o período: o mesmo botão, ou o mesmo intervalo se couber
  useEffect(() => {
    if (presetEscolhido.current !== null) { setAlcance(doPreset(presetEscolhido.current, completo)); return; }
    setAlcance((a) => [Math.max(completo[0], Math.min(a[0], completo[1] - ANO)), Math.min(completo[1], Math.max(a[1], completo[0] + ANO))]);
  }, [completo, doPreset]);
  const presetAtivo = PRESETS.find((pr) => {
    const alvo0 = pr.anos === Infinity ? completo[0] : Math.max(completo[0], completo[1] - pr.anos * ANO);
    return Math.abs(alcance[1] - completo[1]) < 864e5 * 2 && Math.abs(alcance[0] - alvo0) < 864e5 * 20;
  });

  // --- Estado no endereço (para partilhar uma vista: ?anos=10&freq=anual&com=es,eu27_2020, ou
  // ?de=2015-03&ate=2026-06 para um período arrastado à mão) ---
  const lido = useRef(false);
  const mexeu = useRef(false); // só se escreve no endereço depois de o leitor mexer no gráfico
  useEffect(() => {
    if (lido.current) return;
    lido.current = true;
    if (!endereco) return;
    const q = new URLSearchParams(window.location.search);
    const v = Number(q.get("vista"));
    if (v > 0 && v < vistas.length) setIVista(v);
    const f = q.get("freq") as Frequencia | null;
    if (f && ORDEM_FREQ.includes(f)) setFreq(f);
    const anos = q.get("anos");
    const nAnos = anos === "tudo" ? Infinity : Number(anos);
    const de = lerMes(q.get("de"), false);
    const ate = lerMes(q.get("ate"), true);
    if (anos && PRESETS.some((pr) => pr.anos === nAnos)) {
      presetEscolhido.current = nAnos;
      setAlcance(doPreset(nAnos, completo));
    } else if (de !== null && ate !== null && ate > de) {
      presetEscolhido.current = null;
      setAlcance([Math.max(completo[0], de), Math.min(completo[1], ate)]);
    }
    const g = q.get("grafico");
    if (g === "linhas" || g === "barras" || g === "area") setTipoEscolhido(g);
    const com = q.get("com");
    if (com !== null) {
      const codigos = new Set(com.split(",").filter(Boolean));
      const ids = new Set<string>();
      const ordem = com.split(",").filter(Boolean);
      const lug: Record<string, number> = {};
      for (const g of vistas[v > 0 && v < vistas.length ? v : 0].grupos) {
        const europa = /europa/i.test(g.titulo);
        const lista = !europa && g.series.length > MAX_BOTOES_GRUPO;
        const escolhas = g.series
          .filter((s) => codigos.has(codigoEntidade(s.id)))
          .sort((a, b) => ordem.indexOf(codigoEntidade(a.id)) - ordem.indexOf(codigoEntidade(b.id)));
        for (const s of escolhas) {
          if ((europa && !FIXOS_EUROPA.has(codigoEntidade(s.id))) || lista) {
            const k = Object.keys(lug).length;
            if (k >= MAX_ESCOLHA) continue;
            lug[s.id] = k;
          }
          ids.add(s.id);
        }
      }
      setLugares(lug);
      setLigadas(ids);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const consulta = useMemo(() => {
    const q = new URLSearchParams();
    if (iVista) q.set("vista", String(iVista));
    if (freqEfetiva !== p.freq) q.set("freq", freqEfetiva);
    if (presetAtivo) q.set("anos", presetAtivo.anos === Infinity ? "tudo" : String(presetAtivo.anos));
    else { q.set("de", mesDe(alcance[0])); q.set("ate", mesDe(alcance[1])); }
    q.set("com", [...ligadas].map((x) => x.split(".").pop()).join(","));
    if (tipoEscolhido) q.set("grafico", tipoEscolhido);
    return q.toString().replace(/%2C/g, ",");
  }, [iVista, freqEfetiva, p.freq, presetAtivo, alcance, ligadas, tipoEscolhido]);
  useEffect(() => {
    if (!lido.current || !mexeu.current || !endereco) return;
    const id = window.setTimeout(() => guardarEndereco(`${window.location.pathname}?${consulta}`), 400);
    return () => window.clearTimeout(id);
  }, [consulta, endereco]);

  // --- Linhas a desenhar ------------------------------------------------------
  const todasLinhas: Linha[] = useMemo(() => {
    const res: Linha[] = [];
    const dados = (q: NaFrequencia) => ({
      pontos: q.pontos, freq: q.freq, incompleto: q.incompleto, agregada: q.agregada, oficial: q.oficial, quebras: q.quebras,
      unidade: q.serie.unidade, casas: q.serie.casas, entidade: q.serie.fonte.entidade,
      // As estimativas só se assinalam na frequência publicada (nas outras, os valores são outros).
      estimados: new Set(q.freq === q.serie.freq ? q.serie.estimados ?? [] : []),
    });
    res.push({ id: p.id, rotulo: p.rotulo, ...dados(prep), estilo: estiloDe(p.id, true), principal: true, regiao: false });
    let comCategorias = false;
    let comPaises = false;
    for (const g of vista.grupos) {
      g.series.forEach((s, i) => {
        if (!ligadas.has(s.id)) return;
        // Uma comparação que não se pode mostrar nesta frequência fica de fora (ver a legenda).
        const q = naFrequencia(s, freqEfetiva);
        if (!q) return;
        if (/europa/i.test(g.titulo)) comPaises = true;
        else if (!/regi/i.test(g.titulo)) comCategorias = true;
        res.push({
          id: s.id, rotulo: s.rotulo, ...dados(q), estilo: estiloDe(s.id, false, g.titulo, g.series.map((x) => x.id), lugares[s.id]), principal: false,
          regiao: /regi/i.test(g.titulo),
        });
      });
    }
    // Ao lado de outras categorias do mesmo lugar (ex.: a saúde, na página da velhice), a linha
    // principal diz que categoria é; se também houver outros países, diz ainda de onde é.
    if (comCategorias && p.rotuloCategoria) res[0].rotulo = comPaises ? `${p.rotuloCategoria} (${p.rotulo})` : p.rotuloCategoria;
    return res.sort((a, b) => a.estilo.ordem - b.estilo.ordem);
  }, [p, prep, vista, ligadas, freqEfetiva, lugares]);
  // Com uma parte do total escolhida (uma origem, um destino, um tipo de bens, um setor), a linha do
  // total sai do gráfico e da tabela, para não se misturar com as partes; volta ao tirar as partes.
  const semTotal = vista.grupos.some((g) => g.parteDoTotal && g.series.some((s) => todasLinhas.some((l) => l.id === s.id)));
  const linhas = useMemo(() => (semTotal ? todasLinhas.filter((l) => !l.principal) : todasLinhas), [semTotal, todasLinhas]);
  // Comparações ligadas que não têm valores nesta frequência
  const semFrequencia = vista.grupos.flatMap((g) => g.series.filter((s) => ligadas.has(s.id) && !naFrequencia(s, freqEfetiva)).map((s) => s.rotulo));

  const principal = todasLinhas.find((l) => l.principal) as Linha;

  // O número do topo da página acompanha a vista e a frequência escolhidas
  const publicar = usarPublicarDestaque();
  useEffect(() => {
    publicar?.({
      serie: mostrada, pontos: principal.pontos, freq: principal.freq, agregada: prep.agregada, oficial: prep.oficial,
      metodo: prep.metodo, origem: prep.origem, comoLer: prep.comoLer,
    });
  }, [publicar, mostrada, principal, prep]);
  // Mudar a vista ou a frequência redesenha tudo; ligar uma comparação só desenha a linha nova.
  const chaveDados = `${iVista}|${freqEfetiva}`;

  // --- Tipo de gráfico ----------------------------------------------------------------
  // Linhas, barras e área estão sempre disponíveis, com quaisquer comparações, regiões ou
  // frequências. Barras: lado a lado, cada linha no seu período. Área: uma por linha, do zero ao
  // valor. O tipo escolhido mantém-se ao alargar o período. Barras e área começam no zero.
  // Por omissão, os totais anuais (somas) aparecem em barras; o resto em linhas.
  const linhaUnica = linhas.length === 1 ? linhas[0] : null;
  const podeBarras = true;
  const podeArea = true;
  const semBarras: string | undefined = undefined;
  const semArea: string | undefined = undefined;
  // Com dois ou três valores anuais, uma linha num eixo cortado faz parecer grande uma diferença pequena: barras desde o zero
  const poucos = mostrada.pontos.filter((p) => p[1] !== null).length <= 3;
  const tipoPadrao: TipoGrafico = podeBarras && freqEfetiva === "anual" && (mostrada.agregacao === "soma" || poucos) ? "barras" : "linhas";
  const tipo: TipoGrafico =
    tipoEscolhido === "linhas" ? "linhas"
    : tipoEscolhido === "barras" && podeBarras ? "barras"
    : tipoEscolhido === "area" && podeArea ? "area"
    : tipoPadrao;

  // --- Domínios-alvo e animação -----------------------------------------------------
  const alvoY = useMemo(() => {
    let lo = Infinity;
    let hi = -Infinity;
    for (const l of linhas) {
      for (const pt of l.pontos) {
        if (pt[1] === null) continue;
        const x = meio(pt[0], l.freq);
        if (x < alcance[0] || x > alcance[1]) continue;
        lo = Math.min(lo, pt[1]);
        hi = Math.max(hi, pt[1]);
      }
    }
    if (!isFinite(lo)) { lo = 0; hi = 1; }
    // Barras e área medem-se a partir do zero: o eixo inclui-o sempre.
    if (tipo !== "linhas") { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
    if (p.referencia) {
      const r = p.referencia.valor;
      const amplitude = hi - lo || Math.abs(hi) || 1;
      if (r >= lo - amplitude * 0.6 && r <= hi + amplitude * 0.6) { lo = Math.min(lo, r); hi = Math.max(hi, r); }
    }
    const folga = (hi - lo || Math.abs(hi) || 1) * 0.08;
    // Valores que nunca são negativos (pessoas, áreas, percentagens de um total): o eixo não desce abaixo de zero.
    const base = lo >= 0 && lo - folga < 0 ? 0 : lo - folga;
    const s = scaleLinear().domain([base, hi + folga]).nice(8);
    const d = s.domain() as [number, number];
    return [lo >= 0 ? Math.max(0, d[0]) : d[0], d[1]] as [number, number];
  }, [linhas, alcance, p.referencia, tipo]);

  const [dom, setDom] = useState({ x0: alcance[0], x1: alcance[1], y0: alvoY[0], y1: alvoY[1] });
  const domRef = useRef(dom);
  domRef.current = dom;
  const arrastando = useRef(false);

  useEffect(() => {
    const destino = { x0: alcance[0], x1: alcance[1], y0: alvoY[0], y1: alvoY[1] };
    if (reduzido || arrastando.current) { setDom(destino); return; }
    const de = { ...domRef.current };
    const t0 = performance.now();
    const dur = 520;
    let raf = 0;
    const passo = (t: number) => {
      const k = suavizar(Math.min(1, (t - t0) / dur));
      setDom({
        x0: de.x0 + (destino.x0 - de.x0) * k, x1: de.x1 + (destino.x1 - de.x1) * k,
        y0: de.y0 + (destino.y0 - de.y0) * k, y1: de.y1 + (destino.y1 - de.y1) * k,
      });
      if (k < 1) raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [alcance, alvoY, reduzido]);

  // --- Medidas ----------------------------------------------------------------
  const caixa = useRef<HTMLDivElement>(null);
  const largura = usarLargura(caixa);
  const estreito = largura < 560;
  const altura = estreito ? 300 : 400;
  const nRotulos = linhas.filter((l) => !l.regiao || l.id === destaque).length;
  // À direita, espaço para o rótulo mais comprido das linhas ("União Europeia", "Continente").
  // Os nomes compridos partem-se em linhas, para não encolherem o gráfico
  const letrasRotulo = Math.max(16, Math.min(34, Math.floor((largura * 0.23 - 26) / 6.8)));
  const maiorRotulo = Math.max(0, ...linhas.filter((l) => !l.regiao || l.id === destaque).flatMap((l) => partirRotulo(l.rotulo, letrasRotulo).map((t) => t.length)));
  const margem = { t: 26, r: estreito ? 12 : Math.max(nRotulos > 1 ? 112 : 72, 26 + maiorRotulo * 6.8), b: 30, l: estreito ? 40 : 52 };
  const y = scaleLinear().domain([dom.y0, dom.y1]).range([altura - margem.b, margem.t]);
  const marcasY = y.ticks(estreito ? 4 : 5);
  const passoY = marcasY.length > 1 ? marcasY[1] - marcasY[0] : 1;
  // À esquerda, espaço para o rótulo mais comprido do eixo ("2000 mil", "1,25 %").
  const maiorMarca = Math.max(0, ...marcasY.map((t) => rotuloEixo(t, mostrada.unidade, passoY).length));
  margem.l = Math.max(margem.l, 12 + maiorMarca * (estreito ? 6.2 : 6.8));
  const x = scaleUtc().domain([dom.x0, dom.x1]).range([margem.l, largura - margem.r]);

  // --- Entrada em cena --------------------------------------------------------
  const [visivel, setVisivel] = useState(false);
  useEffect(() => {
    if (!caixa.current) return;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { setVisivel(true); io.disconnect(); } }, { threshold: 0.25 });
    io.observe(caixa.current);
    return () => io.disconnect();
  }, []);

  // --- Caminhos ----------------------------------------------------------------
  const gerador = useMemo(
    () => (freqL: Frequencia) =>
      line<Ponto>().digits(1)
        .defined((d) => d[1] !== null)
        .curve(curveMonotoneX)
        .x((d) => x(meio(d[0], freqL)))
        .y((d) => y(d[1] as number)),
    [x, y],
  );

  function caminhos(l: Linha): { firme: string; provisorio: string; falhas: string; isolados: Ponto[] } {
    // Corta aos pontos visíveis (com um de folga de cada lado, para a linha chegar à margem)
    const pts = l.pontos;
    let a = 0;
    let b = pts.length - 1;
    while (a < pts.length - 1 && meio(pts[a + 1][0], l.freq) < dom.x0) a++;
    while (b > 0 && meio(pts[b - 1][0], l.freq) > dom.x1) b--;
    const vis = pts.slice(a, b + 1);
    let k = vis.length;
    while (k > 0 && vis[k - 1][2] === 1) k--;
    const g0 = gerador(l.freq);
    // Uma só linha suave por todos os valores, também por cima dos anos sem valor (os Censos, de dez em
    // dez anos): os pontos mostram onde há valores.
    const g = (pts: Ponto[]) => g0(pts.filter((p) => p[1] !== null));
    const firme = g(vis.slice(0, k)) ?? "";
    const provisorio = k < vis.length ? (g(vis.slice(Math.max(0, k - 1))) ?? "") : "";
    const f = comFalhas(vis, l.freq);
    // Os valores separados por anos sem valor ficam marcados com um ponto
    return { firme, provisorio, falhas: "", isolados: f.isolados };
  }

  // --- Interação: cursor -------------------------------------------------------
  const [cursor, setCursor] = useState<number | null>(null); // índice em principal.pontos
  const comValorPrincipal = useMemo(() => principal.pontos.map((pt, i) => [i, meio(pt[0], principal.freq), pt[1]] as const).filter((q) => q[2] !== null), [principal]);
  const bis = bisector<readonly [number, number, number | null], number>((q) => q[1]).center;

  const moverPara = useCallback((px: number) => {
    const t = x.invert(px).getTime();
    const vis = comValorPrincipal.filter((q) => q[1] >= dom.x0 && q[1] <= dom.x1);
    if (!vis.length) return;
    const j = bis(vis, t);
    setCursor(vis[j][0]);
  }, [x, comValorPrincipal, dom.x0, dom.x1, bis]);

  /** O instante t cai entre o primeiro e o último valor da linha (então, sem valor é uma falha). */
  function emFalha(l: Linha, t: number): boolean {
    const com = l.pontos.filter((pt) => pt[1] !== null);
    if (com.length < 2) return false;
    return t > meio(com[0][0], l.freq) && t < meio(com[com.length - 1][0], l.freq);
  }

  function valorEm(l: Linha, t: number): Ponto | null {
    const meioPeriodo = (12 / POR_ANO[l.freq]) * 15.2 * 864e5;
    let melhor: Ponto | null = null;
    let dist = Infinity;
    for (const pt of l.pontos) {
      if (pt[1] === null) continue;
      const d = Math.abs(meio(pt[0], l.freq) - t);
      if (d < dist) { dist = d; melhor = pt; }
    }
    return dist <= meioPeriodo ? melhor : null;
  }

  const onTecla = (e: React.KeyboardEvent) => {
    const vis = comValorPrincipal.filter((q) => q[1] >= dom.x0 && q[1] <= dom.x1);
    if (!vis.length) return;
    const pos = cursor === null ? vis.length - 1 : Math.max(0, vis.findIndex((q) => q[0] === cursor));
    if (e.key === "ArrowLeft") { setCursor(vis[Math.max(0, pos - 1)][0]); e.preventDefault(); }
    else if (e.key === "ArrowRight") { setCursor(vis[Math.min(vis.length - 1, pos + 1)][0]); e.preventDefault(); }
    else if (e.key === "Home") { setCursor(vis[0][0]); e.preventDefault(); }
    else if (e.key === "End") { setCursor(vis[vis.length - 1][0]); e.preventDefault(); }
    else if (e.key === "Escape") setCursor(null);
  };

  // --- Eixos --------------------------------------------------------------------
  const marcasX = useMemo(() => marcasTempo(dom.x0, dom.x1, estreito, principal.freq), [dom.x0, dom.x1, estreito, principal.freq]);

  // --- Rótulos diretos nas pontas das linhas ---------------------------------
  const rotulos = useMemo(() => {
    if (estreito) return [];
    const lista = linhas
      .filter((l) => !l.regiao || l.id === destaque)
      .map((l) => {
        let ult: Ponto | null = null;
        for (const pt of l.pontos) if (pt[1] !== null && meio(pt[0], l.freq) <= dom.x1 + 1) ult = pt;
        return ult ? { l, texto: partirRotulo(l.rotulo, letrasRotulo), y: y(ult[1] as number), x: x(Math.min(meio(ult[0], l.freq), dom.x1)) } : null;
      })
      .filter((r): r is { l: Linha; texto: string[]; y: number; x: number } => !!r && r.x >= margem.l)
      .sort((a, b) => a.y - b.y);
    // Cada nome ocupa a altura das suas linhas; se a pilha passar do fundo, sobe
    const folga = (i: number) => 1 + 7 * (lista[i].texto.length + lista[i - 1].texto.length);
    for (let i = 1; i < lista.length; i++) if (lista[i].y - lista[i - 1].y < folga(i)) lista[i].y = lista[i - 1].y + folga(i);
    const fundo = altura - 8;
    if (lista.length && lista[lista.length - 1].y > fundo) {
      lista[lista.length - 1].y = fundo;
      for (let i = lista.length - 1; i > 0; i--) if (lista[i].y - lista[i - 1].y < folga(i)) lista[i - 1].y = lista[i].y - folga(i);
    }
    return lista;
  }, [linhas, destaque, dom.x1, x, y, estreito, margem.l, letrasRotulo, altura]);

  const quebrasVisiveis = principal.quebras.map((q) => inicio(q, principal.freq)).filter((t) => t >= dom.x0 && t <= dom.x1);

  // --- Notas -------------------------------------------------------------------
  const visPrincipal = principal.pontos.filter((pt) => { const t = meio(pt[0], principal.freq); return t >= alcance[0] && t <= alcance[1]; });
  // Comparação com a média europeia: se o indicador nacional não é o do Eurostat (há uma
  // série "Portugal (...)" harmonizada no grupo), compara-se essa, e só se estiver no gráfico.
  const temHarmonizada = vista.grupos.some((g) => g.series.some((s) => s.id.endsWith(".pt")));
  const harmonizada = linhas.find((l) => !l.principal && l.id.endsWith(".pt") && l.freq === principal.freq);
  const comparadores = temHarmonizada && !harmonizada ? [] : linhas
    .filter((l) => !l.principal && l.freq === principal.freq && /União Europeia|Zona Euro/.test(l.rotulo))
    .map((l) => ({ rotulo: l.rotulo, pontos: l.pontos, freq: l.freq }));
  const notas = notaEvolucao({
    serie: { ...mostrada, referencia: mostrada.referencia ?? p.referencia, freq: principal.freq, quebras: principal.quebras },
    pontos: visPrincipal,
    todos: principal.pontos,
    freq: principal.freq,
    comparadores,
    baseComparacao: harmonizada ? { rotulo: harmonizada.rotulo, pontos: harmonizada.pontos } : undefined,
  });

  const contextoNumeros = {
    serie: { ...mostrada, referencia: mostrada.referencia ?? p.referencia, freq: principal.freq, quebras: principal.quebras },
    pontos: visPrincipal,
    todos: principal.pontos,
    freq: principal.freq,
    comparadores,
    baseComparacao: harmonizada ? { rotulo: harmonizada.rotulo, pontos: harmonizada.pontos } : undefined,
  };
  // Sem ajustamento sazonal, só se diz se melhorou ou piorou quando o primeiro e o último valor são da mesma época do ano
  const epoca = (per: string) => per.split("-")[1] ?? "";
  const numeros = figurasEvolucao(contextoNumeros, (ini, fim) => variacaoDe([ini, fim], {
    tipo: mostrada.tipo, freq: principal.freq, homologa: false, casas: mostrada.casas,
    polaridade: mostrada.comparacao === "ano_anterior" && principal.freq !== "anual" && principal.freq !== "letivo" && epoca(ini[0]) !== epoca(fim[0]) ? "neutra" : mostrada.polaridade,
    alvo: mostrada.alvo, unidade: mostrada.unidade, quebras: principal.quebras, avaliarQuebra: mostrada.avaliarQuebra,
  }));

  const temProvisorio = linhas.some((l) => l.pontos.some((pt) => pt[2] === 1 && meio(pt[0], l.freq) >= alcance[0]));
  const temEstimativa = linhas.some((l) => l.pontos.some((pt) => l.estimados.has(pt[0]) && meio(pt[0], l.freq) >= alcance[0] && meio(pt[0], l.freq) <= alcance[1]));
  const outrasFontes = [...new Set(linhas.filter((l) => !l.principal).map((l) => l.entidade))].filter((e) => e !== mostrada.fonte.entidade);

  const cursorPt = cursor !== null ? principal.pontos[cursor] : null;
  const cursorT = cursorPt ? meio(cursorPt[0], principal.freq) : null;
  const cursorX = cursorT !== null ? x(cursorT) : null;

  function alternar(id: string, grupo = "") {
    mexeu.current = true;
    if ((/europa/i.test(grupo) && !FIXOS_EUROPA.has(codigoEntidade(id))) || gruposEmLista.has(grupo)) {
      if (ligadas.has(id)) {
        setLugares((l) => { const n = { ...l }; delete n[id]; return n; });
      } else {
        const usados = new Set(Object.values(lugares));
        const livre = Array.from({ length: MAX_ESCOLHA }, (_, k) => k).find((k) => !usados.has(k));
        if (livre === undefined) return;
        setLugares((l) => ({ ...l, [id]: livre }));
      }
    }
    setLigadas((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  // --- Partilhar: ligação para esta vista e imagem pronta a enviar --------------------------
  const ligacao = endereco ? () => `${window.location.origin}${window.location.pathname}?${consulta}#evolucao` : null;
  const comValorVisivel = visPrincipal.filter((pt) => pt[1] !== null);
  const periodoImagem = comValorVisivel.length
    ? comValorVisivel.length === 1 || comValorVisivel[0][0] === comValorVisivel[comValorVisivel.length - 1][0]
      ? periodoLongo(comValorVisivel[0][0], principal.freq)
      : entrePeriodos(periodoLongo(comValorVisivel[0][0], principal.freq), periodoLongo(comValorVisivel[comValorVisivel.length - 1][0], principal.freq))
    : "";
  const umaLinha = linhas.filter((l) => !l.regiao).length <= 1;
  // A linha principal é o país (Portugal ou o continente) ou outra coisa (um país de destino, uma
  // parte de um todo, uma unidade de saúde)? No segundo caso, o título diz o que é o conjunto e o
  // nome da linha fica na ponta dela, mesmo sozinha.
  const principalEhLugar = p.rotulo === "Portugal" || p.rotulo === "Continente";
  const comPaises = linhas.some((l) => !l.principal && vista.grupos.some((g) => /europa/i.test(g.titulo) && g.series.some((s) => s.id === l.id)));
  const usarTituloGrupo = !!tituloGrupo && (!principalEhLugar || !umaLinha);
  const tituloImagem = usarTituloGrupo ? (tituloGrupo as string) : mostrada.nome;
  // O lugar vai para o subtítulo quando todas as linhas são de Portugal (sozinha ou com as suas
  // partes ou regiões) e o título ainda não o diz. A Euribor, a taxa do BCE e o câmbio do euro
  // são da Zona Euro, não de Portugal.
  const daZonaEuro = !p.id.startsWith("pt.") || p.rotulo === "Zona Euro" || p.rotulo === "Euro";
  const lugar = usarTituloGrupo || comPaises || daZonaEuro ? null : p.rotulo === "Continente" ? "Portugal continental" : "Portugal";
  // Título do eixo na imagem: a unidade por extenso; nas taxas de variação só em «%», o que mede.
  const PERIODO_DE: Partial<Record<Frequencia, string>> = { mensal: "mês", trimestral: "trimestre", semestral: "semestre" };
  const tituloEixoImagem =
    mostrada.unidade !== "%" || mostrada.id !== p.id || freqEfetiva !== p.freq ? unidadeExtensa(mostrada.unidade)
    : medida ? `${minusculaFinal(medida)} (%)`
    : p.deTaxa ? (PERIODO_DE[p.freq] ? `Variação face ao mesmo ${PERIODO_DE[p.freq]} do ano anterior (%)` : "Variação face ao ano anterior (%)")
    : "Percentagem";
  const gerarImagem = () => {
    const notasImg: string[] = [];
    if (prep.agregada && prep.metodo) notasImg.push(`Valores ${NOMES_FREQ_PLURAL[freqEfetiva]} calculados a partir dos valores ${NOMES_FREQ_PLURAL[prep.origem]} publicados (${DESCRICAO_AGREGACAO[prep.metodo]}).`);
    if ((mostrada.fonte.citacao ?? "").includes("total calculado pelo Lusómetro")) notasImg.push("Total somado pelo Lusómetro a partir dos valores publicados por unidade.");
    if (mostrada.ajustada) notasImg.push("Série ajustada de sazonalidade.");
    // Atribuição exigida pelas condições de reutilização da Euribor (ver lib/licencas.ts).
    if (mostrada.id.startsWith("zona-euro.juros.euribor")) notasImg.push("Euribor® é uma marca registada do EMMI; só para fins não comerciais.");
    if (temProvisorio) notasImg.push(tipo === "barras" ? "Barras mais claras: valores provisórios." : "Tracejado: valores provisórios.");
    if (temEstimativa && tipo === "linhas") notasImg.push("Círculos vazios: estimativas da fonte.");
    const quebrasT = principal.quebras.map((q) => inicio(q, principal.freq));
    if (quebrasT.some((t) => t >= alcance[0] && t <= alcance[1])) notasImg.push("Linha a pontilhado: a fonte mudou o método e os valores anteriores e posteriores não são diretamente comparáveis.");
    const nome = (e: string) => ENTIDADE_LONGA[e] ?? e;
    return desenharImagem({
      titulo: tituloImagem,
      // O subtítulo diz onde e quando; a unidade vai por extenso por cima do eixo dos valores.
      subtitulo: `${[lugar, periodoImagem, freqEfetiva !== p.freq ? `valores ${NOMES_FREQ_PLURAL[freqEfetiva]}` : ""].filter(Boolean).join(", ").replace(/^./, (c) => c.toUpperCase())}.`,
      tituloEixo: tituloEixoImagem,
      tipo,
      linhas: linhas.map((l) => ({ rotulo: l.rotulo, pontos: l.pontos, freq: l.freq, cor: l.estilo.cor, traco: l.estilo.traco, espessura: l.estilo.espessura, principal: l.principal, regiao: l.regiao, estimados: [...l.estimados] })),
      rotularSempre: !!tituloGrupo && !principalEhLugar,
      x: alcance,
      y: alvoY,
      unidade: mostrada.unidade,
      eventos: verEventos
        ? eventos.map((ev) => ({
            rotulo: ev.rotulo,
            a: Date.UTC(Number(ev.inicio.slice(0, 4)), Number(ev.inicio.slice(5, 7)) - 1, 1),
            b: Date.UTC(Number(ev.fim.slice(0, 4)), Number(ev.fim.slice(5, 7)), 1),
          }))
        : [],
      quebras: quebrasT,
      referencia: p.referencia ? { valor: p.referencia.valor, rotulo: p.referencia.rotulo } : null,
      fonte: `Fonte: ${nome(mostrada.fonte.entidade)}${outrasFontes.length ? `; comparações: ${outrasFontes.map(nome).join(", ")}` : ""}.`,
      notas: notasImg,
      endereco: window.location.host,
    });
  };

  const titulo = `${p.nome}: gráfico de ${periodoLongo(visPrincipal[0]?.[0] ?? principal.pontos[0][0], principal.freq)} a ${periodoLongo(visPrincipal[visPrincipal.length - 1]?.[0] ?? principal.pontos[principal.pontos.length - 1][0], principal.freq)}`;

  return (
    <section className="explorador" aria-label={`Explorar ${p.nome}`}>
      <div className="controlos" role="group" aria-label="Opções do gráfico">
        {vistas.length > 1 && (
          <Seletor
            legenda="Ver como"
            opcoes={vistas.map((v, i) => ({ valor: String(i), rotulo: v.rotulo }))}
            valor={String(iVista)}
            onMudar={(v) => { mexeu.current = true; setIVista(Number(v)); }}
          />
        )}
        <Seletor
          legenda="Período"
          opcoes={PRESETS.filter((pr) => pr.anos === Infinity || pr.anos < anosTotal + 0.5).map((pr) => ({ valor: String(pr.anos), rotulo: pr.rotulo }))}
          valor={presetAtivo ? String(presetAtivo.anos) : ""}
          onMudar={(v) => {
            const anos = Number(v);
            mexeu.current = true;
            presetEscolhido.current = anos;
            setAlcance(doPreset(anos, completo));
          }}
        />
        {freqs.length > 1 && <Seletor
          legenda="Frequência"
          opcoes={(p.freq === "letivo" || p.freq === "semanal" || p.freq === "diaria" ? [p.freq] : ORDEM_FREQ).map((f) => ({
            valor: f,
            rotulo: NOMES_FREQ[f],
            desligado: !freqs.includes(f),
            ajuda: !freqs.includes(f)
              ? ORDEM_FREQ.indexOf(f) < ORDEM_FREQ.indexOf(p.freq)
                ? `A fonte só publica valores ${NOMES_FREQ_PLURAL[p.freq]}.`
                : `A fonte não publica valores ${NOMES_FREQ_PLURAL[f]} deste indicador, e não é possível calculá-los com exatidão a partir dos valores ${NOMES_FREQ_PLURAL[p.freq]}.`
              : undefined,
          }))}
          valor={freqEfetiva}
          onMudar={(v) => { mexeu.current = true; setFreq(v as Frequencia); }}
        />}
        <Seletor
          legenda="Gráfico"
          opcoes={[
            { valor: "linhas", rotulo: "Linhas" },
            { valor: "barras", rotulo: "Barras", desligado: !podeBarras, ajuda: podeBarras ? undefined : semBarras },
            { valor: "area", rotulo: "Área", desligado: !podeArea, ajuda: podeArea ? undefined : semArea },
          ]}
          valor={tipo}
          onMudar={(v) => { mexeu.current = true; setTipoEscolhido(v as TipoGrafico); }}
        />
      </div>

      <div className="comparar">
        {vista.grupos.map((g) => {
          const europa = /europa/i.test(g.titulo);
          // Grupos grandes que não são de países (ex.: os 13 tipos de despesa da inflação): todos na lista.
          const lista = !europa && g.series.length > MAX_BOTOES_GRUPO;
          // Partes do total (origens, destinos, tipos de bens...): pela ordem do peso nos últimos cinco
          // anos (soma dos valores publicados), para as mais importantes aparecerem primeiro.
          const porPeso = !!g.parteDoTotal && !/todos/i.test(g.titulo);
          const fixos = europa ? g.series.filter((s) => FIXOS_EUROPA.has(codigoEntidade(s.id))) : lista ? [] : porPeso ? ordenarPorPeso(g.series) : g.series;
          const outros = europa ? g.series.filter((s) => !FIXOS_EUROPA.has(codigoEntidade(s.id))) : lista ? (porPeso ? ordenarPorPeso(g.series) : g.series) : [];
          const escolhidos = outros.filter((s) => ligadas.has(s.id)).sort((a, b) => (lugares[a.id] ?? 0) - (lugares[b.id] ?? 0));
          const botao = (s: SerieCliente, i: number, retirar = false) => {
            const e = estiloDe(s.id, false, g.titulo, g.series.map((x) => x.id), lugares[s.id]);
            const on = ligadas.has(s.id);
            return (
              <button
                key={s.id}
                type="button"
                className={`chip${retirar ? " chip-escolhido" : ""}`}
                aria-pressed={on}
                aria-label={retirar ? `Tirar ${s.rotulo} do gráfico` : undefined}
                onClick={() => alternar(s.id, g.titulo)}
                onMouseEnter={() => setDestaque(s.id)}
                onMouseLeave={() => setDestaque(null)}
                onFocus={() => setDestaque(s.id)}
                onBlur={() => setDestaque(null)}
              >
                <svg width="18" height="8" aria-hidden="true">
                  <line x1="1" x2="17" y1="4" y2="4" stroke={on ? e.cor : "currentColor"} strokeWidth={on ? 2.5 : 1.5} strokeDasharray={e.traco} strokeLinecap="round" />
                </svg>
                {s.rotulo}
                {retirar && (
                  <svg className="chip-x" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2.5 2.5l5 5M7.5 2.5l-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
                )}
              </button>
            );
          };
          return (
            <div key={g.titulo} className="comparar-grupo" role="group" aria-label={`Comparar com: ${g.titulo}`}>
              <span className="comparar-titulo">{/regi/i.test(g.titulo) ? "Regiões" : g.titulo.replace(/\s*\(.*\)/, "")}</span>
              {fixos.map((s, i) => botao(s, i))}
              {escolhidos.map((s) => botao(s, 0, true))}
              {outros.length > 0 && (
                <EscolherPaises
                  opcoes={outros.map((s) => ({ id: s.id, rotulo: s.rotulo }))}
                  escolhidos={ligadas}
                  cor={(id) => (lugares[id] !== undefined ? estiloDe(id, false, g.titulo, [], lugares[id]).cor : undefined)}
                  maximo={MAX_ESCOLHA}
                  onEscolher={(id) => alternar(id, g.titulo)}
                  rotulo={lista ? `Escolher ${g.titulo.replace(/^Por /, "").toLowerCase()}` : g.series.some((x) => codigoEntidade(x.id) === "eu27_2020") || !g.series.some((x) => MEDIAS_ZONA_EURO.has(codigoEntidade(x.id))) ? "Outros países da UE" : "Outros países da Zona Euro"}
                  textos={lista && !/pa[ií]s/i.test(g.titulo) ? TEXTOS_CATEGORIAS : undefined}
                  ordem={porPeso ? "Pela ordem do peso no total nos últimos cinco anos." : undefined}
                />
              )}
            </div>
          );
        })}
        {eventos.length > 0 && (
          <button type="button" className="chip chip-contexto" aria-pressed={verEventos} onClick={() => setVerEventos((v) => !v)}>
            Contexto histórico
          </button>
        )}
        <Partilhar
          ligacao={ligacao}
          imagem={gerarImagem}
          nomeFicheiro={() => nomeFicheiro(tituloImagem, alcance[0], alcance[1])}
          titulo={tituloImagem}
          incorporar={incorporar}
        />
      </div>

      <figure className="figura">
        <div
          ref={caixa}
          className={`grafico${visivel ? " visivel" : ""}`}
          tabIndex={0}
          role="img"
          aria-label={titulo}
          aria-describedby={`${uid}-ajuda`}
          onPointerMove={(e) => { const r = (e.currentTarget as HTMLDivElement).getBoundingClientRect(); moverPara(e.clientX - r.left); }}
          onPointerLeave={() => setCursor(null)}
          onKeyDown={onTecla}
          onBlur={() => setCursor(null)}
        >
          <svg width={largura} height={altura} viewBox={`0 0 ${largura} ${altura}`} className="grafico-svg" aria-hidden="true">
            <defs>
              <clipPath id={`${uid}-area`}>
                <rect x={margem.l} y={0} width={Math.max(0, largura - margem.l - margem.r)} height={altura} />
              </clipPath>
            </defs>

            {verEventos && (() => {
              // Rótulos dos acontecimentos: só se mostra o que cabe sem tocar no anterior nem sair do gráfico;
              // os outros ficam só com a faixa, e o nome aparece ao passar o rato (title).
              let fimAnterior = -Infinity;
              const direita = largura - margem.r;
              return eventos.map((ev) => {
                const a = Date.UTC(Number(ev.inicio.slice(0, 4)), Number(ev.inicio.slice(5, 7)) - 1, 1);
                const b = Date.UTC(Number(ev.fim.slice(0, 4)), Number(ev.fim.slice(5, 7)), 1);
                if (b < dom.x0 || a > dom.x1) return null;
                const xa = Math.max(margem.l, x(a));
                const xb = Math.min(direita, x(b));
                const larguraEv = Math.max(1.5, xb - xa);
                const largTexto = ev.rotulo.length * 5.6 + 4;
                let xt: number | null = xa + 4;
                let ancora: "start" | "end" = "start";
                if (xt + largTexto > direita) { xt = xb - 4; ancora = "end"; }
                const ini = ancora === "start" ? xt : xt - largTexto;
                if (estreito || ini < fimAnterior + 8 || ini < margem.l) xt = null;
                else fimAnterior = ini + largTexto;
                return (
                  <g key={ev.rotulo} className="evento">
                    <title>{ev.rotulo}</title>
                    <rect x={xa} y={margem.t - 6} width={larguraEv} height={altura - margem.b - margem.t + 6} />
                    {xt !== null && <text x={xt} y={margem.t - 10} textAnchor={ancora}>{ev.rotulo}</text>}
                  </g>
                );
              });
            })()}

            {marcasY.map((t) => (
              <g key={t}>
                <line className={t === 0 ? "eixo-zero" : "grelha"} x1={margem.l} x2={largura - margem.r} y1={y(t)} y2={y(t)} />
                <text className="marca-y" x={margem.l - 8} y={y(t)} dy="0.32em" textAnchor="end">{rotuloEixo(t, mostrada.unidade, passoY)}</text>
              </g>
            ))}
            {marcasX.map((m) => (
              <text key={m.t} className="marca-x" x={x(m.t)} y={altura - margem.b + 20} textAnchor="middle">{m.texto}</text>
            ))}

            {p.referencia && p.referencia.valor >= dom.y0 && p.referencia.valor <= dom.y1 && (
              <g className="referencia">
                <line x1={margem.l} x2={largura - margem.r} y1={y(p.referencia.valor)} y2={y(p.referencia.valor)} />
              </g>
            )}

            {quebrasVisiveis.map((t) => (
              <g key={`quebra-${t}`} className="quebra">
                <line x1={x(t)} x2={x(t)} y1={margem.t - 6} y2={altura - margem.b} />
                {/* Com mais de uma quebra à vista, só as linhas (os rótulos sobrepor-se-iam); a legenda explica. */}
                {!estreito && quebrasVisiveis.length === 1 && (
                  <text x={x(t) > largura * 0.7 ? x(t) - 4 : x(t) + 4} y={altura - margem.b - 6} textAnchor={x(t) > largura * 0.7 ? "end" : "start"}>
                    Mudança de método
                  </text>
                )}
              </g>
            ))}

            <g clipPath={`url(#${uid}-area)`}>
              {tipo === "barras" && linhas.map((l, j) => (
                <g key={`${chaveDados}-barras-${l.id}`} className={`serie barras aparecer${destaque !== null && destaque !== l.id && !l.principal ? " apagada" : ""}`}>
                  {l.pontos.map((pt) => {
                    if (pt[1] === null) return null;
                    const xa = x(inicio(pt[0], l.freq));
                    const xb = x(fimDe(pt[0], l.freq));
                    if (xb < margem.l || xa > largura - margem.r) return null;
                    // Cada período tem 72 % da largura para as barras, lado a lado pela ordem das linhas
                    // (com períodos muito estreitos, a largura toda, sem intervalo).
                    const total = (xb - xa) * ((xb - xa) / linhas.length < 4 ? 1 : 0.72);
                    const w = Math.max(0.8, total / linhas.length);
                    const x0 = (xa + xb) / 2 - total / 2 + j * (total / linhas.length);
                    const y0 = y(0);
                    const y1 = y(pt[1]);
                    return (
                      <rect
                        key={pt[0]}
                        x={x0}
                        y={Math.min(y0, y1)}
                        width={w}
                        height={Math.max(0.5, Math.abs(y1 - y0))}
                        rx={Math.min(9, w / 2)}
                        fill={l.estilo.cor}
                        fillOpacity={pt[2] ? 0.45 : 1}
                      />
                    );
                  })}
                </g>
              ))}
              {tipo === "area" && linhas.map((l) => {
                // Uma área por linha, do zero ao valor; com várias, mais transparentes para se verem todas.
                const vis = l.pontos.filter((pt) => pt[1] !== null);
                const d = area<Ponto>().digits(1).defined((q) => q[1] !== null).curve(curveMonotoneX)
                  .x((q) => x(meio(q[0], l.freq))).y0(y(0)).y1((q) => y(q[1] as number))(vis) ?? "";
                const apagada = destaque !== null && destaque !== l.id && !l.principal;
                return <path key={`${chaveDados}-area-${l.id}`} d={d} className={`serie-area aparecer${apagada ? " apagada" : ""}`} fill={l.estilo.cor} fillOpacity={linhaUnica ? 0.16 : 0.1} />;
              })}
              {tipo !== "barras" && linhas.map((l) => {
                const c = caminhos(l);
                const apagada = destaque !== null && destaque !== l.id && !l.principal;
                const realce = l.regiao && destaque === l.id;
                return (
                  <g key={`${chaveDados}-${l.id}`} className={`serie${apagada ? " apagada" : ""}`}>
                    <path
                      d={c.firme}
                      pathLength={reduzido || l.estilo.traco ? undefined : 1}
                      className={reduzido || l.estilo.traco ? "aparecer" : "desenho"}
                      fill="none"
                      stroke={realce ? "var(--destaque)" : l.estilo.cor}
                      strokeWidth={realce ? 3 : l.estilo.espessura}
                      strokeDasharray={l.estilo.traco}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                    {c.provisorio && (
                      <path d={c.provisorio} fill="none" stroke={l.estilo.cor} strokeWidth={l.estilo.espessura} strokeDasharray="2 4" strokeLinecap="round" className="provisorio" />
                    )}
                    {c.falhas && (
                      <path d={c.falhas} fill="none" stroke={l.estilo.cor} strokeWidth={1.25} strokeDasharray="1 5" strokeLinecap="round" className="falha aparecer" />
                    )}
                    {tipo === "linhas" && l.pontos.filter((pt) => pt[1] !== null && l.estimados.has(pt[0]) && meio(pt[0], l.freq) >= dom.x0 && meio(pt[0], l.freq) <= dom.x1).map((pt) => (
                      <circle key={`e${pt[0]}`} className="estimativa aparecer" cx={x(meio(pt[0], l.freq))} cy={y(pt[1] as number)} r={3.5} stroke={l.estilo.cor} />
                    ))}
                    {c.isolados.map((pt) => (
                      <circle key={pt[0]} className="aparecer" cx={x(meio(pt[0], l.freq))} cy={y(pt[1] as number)} r={Math.max(2.5, l.estilo.espessura + 0.5)} fill={l.estilo.cor} />
                    ))}
                  </g>
                );
              })}
              {/* A agulha do último valor: marca o agora, como na abertura do site */}
              {tipo === "linhas" && linhas.filter((l) => l.principal).map((l) => {
                const u = [...l.pontos].reverse().find((q) => q[1] !== null);
                if (!u) return null;
                const cx = x(meio(u[0], l.freq)), cy = y(u[1] as number), base = y(Math.min(Math.max(0, dom.y0), dom.y1));
                return (
                  <g key={`agora-${chaveDados}-${l.id}`} className="agora aparecer" style={{ color: l.estilo.cor }}>
                    {Math.abs(base - cy) > 16 && <line x1={cx} x2={cx} y1={base + (cy < base ? -3 : 3)} y2={cy + (cy < base ? 9 : -9)} />}
                    <circle className="agora-halo" cx={cx} cy={cy} r={12} /><circle className="agora-ponto" cx={cx} cy={cy} r={6.5} />
                  </g>
                );
              })}
            </g>

            {/* O rótulo da linha de referência fica por cima das séries, com halo, para se ler sempre. */}
            {p.referencia && p.referencia.valor >= dom.y0 && p.referencia.valor <= dom.y1 && (
              <text className="referencia-texto" x={margem.l + 6} y={y(p.referencia.valor) - 6}>{p.referencia.rotulo}</text>
            )}

            {rotulos.map(({ l, texto, y: yy }) => (
              <g key={l.id} className="rotulo-linha" transform={`translate(${largura - margem.r + 8}, ${yy})`}>
                <line x1={0} x2={10} y1={0} y2={0} stroke={l.estilo.cor} strokeWidth={2.5} strokeDasharray={l.estilo.traco} />
                <text x={14} y={-7 * (texto.length - 1)} dy="0.32em">{texto.map((t, i) => <tspan key={i} x={14} dy={i ? 14 : undefined}>{t}</tspan>)}</text>
              </g>
            ))}

            {cursorX !== null && cursorX >= margem.l && cursorX <= largura - margem.r && (
              <g className="cursor">
                <line x1={cursorX} x2={cursorX} y1={margem.t - 6} y2={altura - margem.b} />
                {linhas.map((l) => {
                  const v = valorEm(l, cursorT as number);
                  if (!v || v[1] === null) return null;
                  return <circle key={l.id} cx={x(meio(v[0], l.freq))} cy={y(v[1])} r={l.principal ? 4.5 : 3.5} fill={l.estilo.cor} />;
                })}
              </g>
            )}
          </svg>

          {cursorPt && cursorX !== null && (
            <div className="dica" style={{ transform: `translate(${cursorX > largura * 0.62 ? cursorX - 14 : cursorX + 14}px, ${margem.t}px) translateX(${cursorX > largura * 0.62 ? "-100%" : "0"})` }}>
              <p className="dica-periodo">{periodoLongo(cursorPt[0], principal.freq)}</p>
              {linhas
                .map((l) => ({ l, v: valorEm(l, cursorT as number) }))
                .filter((q) => q.v && q.v[1] !== null && (!q.l.regiao || q.l.id === destaque || linhas.filter((z) => z.regiao).length <= 4))
                .sort((a, b) => (b.v![1] as number) - (a.v![1] as number))
                .map(({ l, v }) => (
                  <p key={l.id} className="dica-linha">
                    <svg width="14" height="6" aria-hidden="true"><line x1="0" x2="14" y1="3" y2="3" stroke={l.estilo.cor} strokeWidth="2.5" strokeDasharray={l.estilo.traco} /></svg>
                    <strong>{valorComUnidade(v![1] as number, l.unidade, l.casas)}</strong>
                    <span>{l.rotulo}{v![2] === 1 ? ", provisório" : ""}{l.estimados.has(v![0]) ? ", estimativa da fonte" : ""}{l.freq !== principal.freq ? ` (${periodoCurto(v![0], l.freq)})` : ""}</span>
                  </p>
                ))}
              {/* Linhas com uma falha neste período: «sem valor», em vez de desaparecerem da caixa. */}
              {linhas
                .filter((l) => !l.regiao && !valorEm(l, cursorT as number) && emFalha(l, cursorT as number))
                .map((l) => (
                  <p key={`${l.id}-falha`} className="dica-linha dica-sem-valor">
                    <svg width="14" height="6" aria-hidden="true"><line x1="0" x2="14" y1="3" y2="3" stroke={l.estilo.cor} strokeWidth="2.5" strokeDasharray={l.estilo.traco} /></svg>
                    <strong>sem valor</strong>
                    <span>{l.rotulo}</span>
                  </p>
                ))}
            </div>
          )}
        </div>

        <VisaoGeral
          serie={{ ...mostrada, freq: prep.freq, pontos: prep.pontos }}
          completo={completo}
          alcance={alcance}
          onMudar={(a, final) => { mexeu.current = true; presetEscolhido.current = null; arrastando.current = !final; setAlcance(a); }}
        />

        <figcaption className="legenda-grafico" id={`${uid}-ajuda`}>
          {prep.agregada && prep.metodo && (
            <p>
              Valores {NOMES_FREQ_PLURAL[freqEfetiva]} calculados a partir dos valores {NOMES_FREQ_PLURAL[prep.origem]} publicados pela fonte ({DESCRICAO_AGREGACAO[prep.metodo]}).
              {prep.incompleto && ` ${periodoLongo(prep.incompleto, freqEfetiva).replace(/^./, (c) => c.toUpperCase())} ainda não está completo e não aparece.`}
            </p>
          )}
          {prep.oficial && !prep.agregada && (
            <p>
              {prep.metodo === "fim"
                ? `Valores ${NOMES_FREQ_PLURAL[freqEfetiva]}: o valor do último ${NOME_SUBPERIODO[prep.origem]} de cada ${NOME_SUBPERIODO[freqEfetiva]} da série «${mostrada.nome}», publicada pela fonte (${mostrada.fonte.entidade}).`
                : `Valores ${NOMES_FREQ_PLURAL[freqEfetiva]} publicados pela fonte (${mostrada.fonte.entidade}) numa série própria, e não calculados a partir dos valores ${NOMES_FREQ_PLURAL[p.freq]}.`}
              {prep.incompleto && ` ${periodoLongo(prep.incompleto, freqEfetiva).replace(/^./, (c) => c.toUpperCase())} ainda não está completo e não aparece.`}
            </p>
          )}
          {semTotal && (
            <p>
              A linha do total não aparece enquanto houver partes escolhidas
              ({vista.grupos.filter((g) => g.parteDoTotal).map((g) => g.titulo.toLowerCase()).join(", ")}), para não se misturar com elas. Volta a aparecer quando as retirar do gráfico.
            </p>
          )}
          {semFrequencia.length > 0 && (
            <p>Sem valores {NOMES_FREQ_PLURAL[freqEfetiva]} publicados para: {semFrequencia.join(", ").replace(/, ([^,]*)$/, " e $1")}.</p>
          )}
          {mostrada.ajustada && <p>Série ajustada de sazonalidade pela fonte.</p>}
          {temProvisorio && <p>{tipo === "barras" ? "Barras mais claras" : "Tracejado"}: valores provisórios, sujeitos a revisão pela fonte.</p>}
          {temEstimativa && <p>{tipo === "linhas" ? "Círculos vazios" : "Na tabela, «e»"}: valores que a fonte só publica como estimativa.</p>}
          {principal.quebras.length > 0 && (
            <p>
              Linha vertical a pontilhado: quebra de série. Mudança de método na fonte:{" "}
              {principal.quebras.map((q) => periodoCurto(q, principal.freq)).join(", ").replace(/, ([^,]*)$/, " e $1")}. Os
              valores anteriores e posteriores não são diretamente comparáveis.
            </p>
          )}
          {outrasFontes.length > 0 && <p>Comparações: {outrasFontes.join(", ")}.</p>}
          <p className="so-teclado">Use as setas do teclado para percorrer os valores.</p>
        </figcaption>
      </figure>

      {(numeros || aoLado) && (
        <div className="leituras">
          {aoLado}
          {numeros && (
            <div>
              <ReguaPeriodo figuras={numeros.figuras} pontos={visPrincipal} freq={principal.freq} unidade={mostrada.unidade} casas={mostrada.casas} de={numeros.de} ate={numeros.ate} />
              {numeros.quebra && <p className="figuras-nota">{numeros.quebra}</p>}
            </div>
          )}
        </div>
      )}

      <details className="tabela-valores" onToggle={(e) => setTabelaAberta((e.currentTarget as HTMLDetailsElement).open)}>
        <summary>Tabela de valores{unidadeCurta(mostrada.unidade) ? ` (${unidadeCurta(mostrada.unidade)})` : ""}</summary>
        {(tabelaAberta || principal.pontos.length <= 600) && (
          <TabelaValores referencia={principal} linhas={linhas.filter((l) => l.freq === principal.freq && (!l.regiao || linhas.filter((z) => z.regiao).length <= 4))} de={alcance[0]} ate={alcance[1]} />
        )}
      </details>
    </section>
  );
}

// --- Faixa de visão geral: arrastar para escolher o período ---------------------------

function VisaoGeral({ serie, completo, alcance, onMudar }: {
  serie: SerieCliente;
  completo: [number, number];
  alcance: [number, number];
  onMudar: (a: [number, number], final: boolean) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const largura = usarLargura(ref);
  const h = 44;
  const m = 2;
  const x = scaleUtc().domain(completo).range([m, largura - m]);
  const vals = serie.pontos.filter((p) => p[1] !== null).map((p) => p[1] as number);
  const y = scaleLinear().domain([Math.min(...vals), Math.max(...vals)]).range([h - 6, 6]);
  const d = line<Ponto>().digits(1).defined((q) => q[1] !== null).curve(curveMonotoneX).x((q) => x(meio(q[0], serie.freq))).y((q) => y(q[1] as number))(serie.pontos) ?? "";
  const minimo = Math.max(ANO * (serie.freq === "anual" ? 3 : 1), (completo[1] - completo[0]) / 60);
  const arr = useRef<{ modo: "mover" | "esq" | "dir" | "novo"; t0: number; a0: [number, number] } | null>(null);

  const tempo = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    return Math.max(completo[0], Math.min(completo[1], x.invert(clientX - r.left).getTime()));
  };
  const limitar = (a: number, b: number): [number, number] => {
    if (b - a < minimo) {
      if (arr.current?.modo === "esq") a = b - minimo;
      else b = a + minimo;
    }
    if (a < completo[0]) { b += completo[0] - a; a = completo[0]; }
    if (b > completo[1]) { a -= b - completo[1]; b = completo[1]; }
    return [Math.max(completo[0], a), Math.min(completo[1], b)];
  };

  const baixo = (modo: "mover" | "esq" | "dir" | "novo") => (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const t = tempo(e.clientX);
    arr.current = { modo, t0: t, a0: modo === "novo" ? [t, t] : alcance };
  };
  const mover = (e: React.PointerEvent) => {
    if (!arr.current) return;
    const t = tempo(e.clientX);
    const { modo, t0, a0 } = arr.current;
    if (modo === "mover") onMudar(limitar(a0[0] + t - t0, a0[1] + t - t0), false);
    else if (modo === "esq") onMudar(limitar(Math.min(t, a0[1] - minimo), a0[1]), false);
    else if (modo === "dir") onMudar(limitar(a0[0], Math.max(t, a0[0] + minimo)), false);
    else onMudar(limitar(Math.min(t0, t), Math.max(t0, t)), false);
  };
  const cima = () => {
    if (!arr.current) return;
    arr.current = null;
    onMudar(alcance, true);
  };
  const tecla = (e: React.KeyboardEvent) => {
    const passo = (alcance[1] - alcance[0]) * 0.1;
    if (e.key === "ArrowLeft") { onMudar(limitar(alcance[0] - passo, alcance[1] - passo), true); e.preventDefault(); }
    if (e.key === "ArrowRight") { onMudar(limitar(alcance[0] + passo, alcance[1] + passo), true); e.preventDefault(); }
  };

  const xa = x(alcance[0]);
  const xb = x(alcance[1]);
  const anoIni = new Date(completo[0]).getUTCFullYear();
  const anoFim = new Date(completo[1]).getUTCFullYear();

  return (
    <div className="visao-geral" ref={ref}>
      <svg width={largura} height={h} viewBox={`0 0 ${largura} ${h}`} onPointerDown={baixo("novo")} onPointerMove={mover} onPointerUp={cima} onPointerCancel={cima}>
        <path d={d} className="visao-linha" />
        <rect x={0} y={0} width={Math.max(0, xa)} height={h} className="visao-fora" />
        <rect x={xb} y={0} width={Math.max(0, largura - xb)} height={h} className="visao-fora" />
        <rect
          x={xa} y={1} width={Math.max(2, xb - xa)} height={h - 2} className="visao-janela"
          tabIndex={0} role="slider" aria-label="Período visível: arraste ou use as setas"
          aria-valuemin={anoIni} aria-valuemax={anoFim} aria-valuenow={new Date(alcance[0]).getUTCFullYear()}
          aria-valuetext={`${new Date(alcance[0]).getUTCFullYear()} a ${new Date(alcance[1]).getUTCFullYear()}`}
          onPointerDown={baixo("mover")} onKeyDown={tecla}
        />
        <rect x={xa - 5} y={8} width={10} height={h - 16} rx={3} className="visao-pega" onPointerDown={baixo("esq")} />
        <rect x={xb - 5} y={8} width={10} height={h - 16} rx={3} className="visao-pega" onPointerDown={baixo("dir")} />
      </svg>
      <div className="visao-anos" aria-hidden="true"><span>{anoIni}</span><span>Arraste para escolher o período</span><span>{anoFim}</span></div>
    </div>
  );
}

// --- Tabela ------------------------------------------------------------------------

/** Séries pela soma dos valores dos últimos cinco anos, da maior para a menor. */
function ordenarPorPeso(series: SerieCliente[]): SerieCliente[] {
  const peso = (s: SerieCliente) => {
    const n = s.freq === "mensal" ? 60 : s.freq === "trimestral" ? 20 : s.freq === "semestral" ? 10 : s.freq === "semanal" ? 260 : s.freq === "diaria" ? 1300 : 5;
    return s.pontos.slice(-n).reduce((t, p) => t + Math.abs(p[1] ?? 0), 0);
  };
  return [...series].sort((a, b) => peso(b) - peso(a));
}

function TabelaValores({ referencia: principal, linhas, de, ate }: { referencia: Linha; linhas: Linha[]; de: number; ate: number }) {
  const mapas = linhas.map((l) => new Map(l.pontos.map((p) => [p[0], p])));
  const periodos = principal.pontos
    .filter((p) => { const t = meio(p[0], principal.freq); return t >= de && t <= ate; })
    .map((p) => p[0])
    .reverse();
  return (
    <div className="tabela-caixa">
      <table>
        <thead>
          <tr>
            <th scope="col">Período</th>
            {linhas.map((l) => <th key={l.id} scope="col" className="num">{l.rotulo}</th>)}
          </tr>
        </thead>
        <tbody>
          {periodos.map((per) => (
            <tr key={per}>
              <th scope="row">{periodoCurto(per, principal.freq)}</th>
              {linhas.map((l, i) => {
                const pt = mapas[i].get(per);
                return (
                  <td key={l.id} className="num">
                    {pt && pt[1] !== null ? numero(pt[1], l.casas) : "sem valor"}
                    {pt && pt[2] === 1 ? <span className="prov" title="provisório">p</span> : null}
                    {pt && l.estimados.has(per) ? <span className="prov" title="estimativa da fonte">e</span> : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
