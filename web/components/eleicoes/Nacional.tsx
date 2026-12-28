"use client";

/**
 * Legislativas, presidenciais e europeias: a eleição, o território (o total, só o território
 * nacional, só o estrangeiro, um continente ou um país do estrangeiro, um distrito ou região), o
 * concelho e a freguesia à escolha.
 *
 * Os resultados do território escolhido: todas as candidaturas, com a diferença para a eleição
 * anterior; o hemiciclo e o simulador de maiorias quando há mandatos; onde ganhou cada partido.
 * Os mapas: Portugal (distritos ou concelhos) e o mundo (os votos no estrangeiro, por país).
 * Carregar num partido mostra só as áreas que ganhou. A evolução: os votos de cada partido, a
 * participação, os brancos e os nulos ao longo das eleições, no mesmo território.
 *
 * Os resultados por concelho carregam-se quando fazem falta (/dados/eleicoes/<tipo>/<id>); os de
 * freguesia, por distrito, quando se escolhe um concelho (/dados/eleicoes/freguesias/...).
 */
import Link from "@/components/Ligacao";
import { deLugar } from "@/lib/lugares";
import { useEffect, useMemo, useState } from "react";

import {
  brancosComNulos, candidaturas, dataPorExtenso, diferencas, ganhos, maioriaAbsoluta, participacao, pctBrancos, pctNulos, porPartido,
  rotuloCurto, rotuloEleicao, somar, totalMandatos, vencedor, type Candidatura, type Resultado,
} from "@/lib/eleicoesCalc";
import { corVar, partido } from "@/lib/partidos";
import { naEuropa, nomePais } from "@/lib/paisesMundo";

import { useAnimado } from "@/lib/useAnimado";

import { ListaPendente, type OpcaoLista } from "../ListaPendente";
import { Seletor } from "../Seletor";
import { Evolucao, type SerieEvolucao } from "./Evolucao";
import { Hemiciclo } from "./Hemiciclo";
import { MapaMundo } from "./MapaMundo";
import { MapaVencedores, type AreaMapa } from "./MapaVencedores";
import { NOMES_CIRCULOS, Numeros } from "./Numeros";
import { Simbolos } from "./Pecas";
import { pct, TabelaResultados } from "./Tabela";
import { TituloSeccao } from "@/components/TituloSeccao";

export type TipoNacional = "legislativas" | "presidenciais" | "europeias";

export interface EleicaoLeve {
  id: string;
  data: string;
  pagina: string;
  total: Resultado;
  territorio_nacional?: Resultado;
  estrangeiro?: Resultado;
  distritos: Record<string, Resultado>;
  circulos_fora?: Record<string, Resultado>;
  paises?: Record<string, Resultado>;
}

export interface ConcelhoEle { codigo: string; nome: string; slug: string; distrito: string }

type PorConcelho = Record<string, Resultado>;
type PorFreguesia = Record<string, Record<string, Resultado>>;

const DISTRITOS = ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12", "13", "14", "15", "16", "17", "18"];
const REGIOES = ["20", "30"];
const NOME_REGIAO: Record<string, string> = { "20": "Região Autónoma dos Açores", "30": "Região Autónoma da Madeira" };

function temEstrangeiro(e: EleicaoLeve): boolean {
  return !!(e.estrangeiro || e.circulos_fora || (e.paises && Object.keys(e.paises).length));
}

/** O resultado de um território (sem concelho): PT, TN, ES, EU, FE, P:<país> ou um distrito. */
function doTerritorio(e: EleicaoLeve, terr: string): Resultado | undefined {
  if (terr === "PT") return e.total;
  if (terr === "TN") return e.territorio_nacional ?? (temEstrangeiro(e) ? undefined : e.total);
  if (terr === "ES") return e.estrangeiro ?? (e.circulos_fora ? somar("Estrangeiro", Object.values(e.circulos_fora)) : undefined);
  if (terr === "EU" || terr === "FE") {
    if (e.circulos_fora?.[terr]) return e.circulos_fora[terr];
    const ps = Object.entries(e.paises ?? {}).filter(([k]) => naEuropa(k) === (terr === "EU"));
    return ps.length ? somar(terr, ps.map(([, r]) => r)) : undefined;
  }
  if (terr.startsWith("P:")) return e.paises?.[terr.slice(2)];
  return e.distritos[terr];
}

function nomeTerritorio(terr: string, tipo: TipoNacional, comEstrangeiro: boolean): string {
  if (terr === "PT") return comEstrangeiro ? "Portugal, com o estrangeiro" : "Portugal";
  if (terr === "TN") return "Território nacional";
  if (terr === "ES") return "Estrangeiro";
  if (terr === "EU") return "Estrangeiro, Europa";
  if (terr === "FE") return "Estrangeiro, fora da Europa";
  if (terr.startsWith("P:")) return `Estrangeiro, ${nomePais(terr.slice(2))}`;
  if (NOME_REGIAO[terr]) return NOME_REGIAO[terr];
  return `${tipo === "legislativas" ? "Círculo" : "Distrito"} de ${NOMES_CIRCULOS[terr] ?? terr}`;
}

const estrangeiroTerr = (t: string) => t === "ES" || t === "EU" || t === "FE" || t.startsWith("P:");

export function VistaNacional({ tipo, eleicoes, concelhos, fonte, comFreguesias }: {
  tipo: TipoNacional;
  eleicoes: EleicaoLeve[];
  concelhos: ConcelhoEle[];
  fonte: { entidade: string; pagina: string };
  /** As eleições com resultados por freguesia. */
  comFreguesias: string[];
}) {
  const pr = tipo === "presidenciais";
  const [i, setI] = useState(eleicoes.length - 1);
  const [terr, setTerr] = useState("PT");
  const [concelho, setConcelho] = useState<string | null>(null);
  const [freguesia, setFreguesia] = useState<string | null>(null);
  const [nivel, setNivel] = useState<"distrito" | "concelho">("distrito");
  const [realce, setRealce] = useState<string | null>(null);
  const [simul, setSimul] = useState<Set<string>>(new Set());
  const [porConcelho, setPorConcelho] = useState<Record<string, PorConcelho>>({});
  const [porFreg, setPorFreg] = useState<Record<string, PorFreguesia>>({});
  const [erro, setErro] = useState(false);

  const e = eleicoes[i];
  const ant = i > 0 ? eleicoes[i - 1] : undefined;
  const chave = (c: Candidatura) => (pr ? c.sigla : c.id);
  const comEstr = temEstrangeiro(e);
  const terrValido = doTerritorio(e, terr) ? terr : "PT";
  const conc = concelho ? concelhos.find((c) => c.codigo === concelho) : undefined;
  const distConc = conc?.distrito;

  // Resultados por concelho: os da eleição escolhida e os da anterior; com um concelho escolhido, os de todas (evolução)
  const precisos = useMemo(() => (concelho ? eleicoes.map((x) => x.id) : [e.id, ...(ant ? [ant.id] : [])]), [concelho, e.id, ant, eleicoes]);
  useEffect(() => {
    const falta = precisos.filter((id) => !porConcelho[id]);
    if (!falta.length) return;
    let vivo = true;
    Promise.all(falta.map((id) => fetch(`/dados/eleicoes/${tipo}/${id}`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })))
      .then((ds: { concelhos: PorConcelho }[]) => {
        if (!vivo) return;
        setPorConcelho((p) => { const n = { ...p }; falta.forEach((id, k) => { n[id] = ds[k].concelhos; }); return n; });
        setErro(false);
      })
      .catch(() => { if (vivo) setErro(true); });
    return () => { vivo = false; };
  }, [precisos, porConcelho, tipo]);

  // Freguesias do distrito do concelho escolhido
  const temFreg = comFreguesias.includes(e.id);
  const chaveFreg = temFreg && distConc ? `${e.id}/${distConc}` : null;
  useEffect(() => {
    if (!chaveFreg || porFreg[chaveFreg]) return;
    let vivo = true;
    fetch(`/dados/eleicoes/freguesias/${tipo}/${chaveFreg}`)
      .then((r) => (r.ok ? r.json() : {}))
      .then((d: PorFreguesia) => { if (vivo) setPorFreg((p) => ({ ...p, [chaveFreg]: d })); })
      .catch(() => { if (vivo) setPorFreg((p) => ({ ...p, [chaveFreg]: {} })); });
    return () => { vivo = false; };
  }, [chaveFreg, porFreg, tipo]);

  const concDoAno = porConcelho[e.id];
  const fregsConc = chaveFreg && concelho ? porFreg[chaveFreg]?.[concelho] : undefined;
  const fregValida = freguesia && fregsConc?.[freguesia] ? freguesia : null;

  // O resultado mostrado
  const rTerr = doTerritorio(e, terrValido);
  const r: Resultado | undefined = fregValida ? fregsConc![fregValida] : concelho ? concDoAno?.[concelho] : rTerr;
  const rAnt: Resultado | undefined = !ant ? undefined : concelho ? (fregValida ? undefined : porConcelho[ant.id]?.[concelho]) : doTerritorio(ant, terrValido);
  const cands = useMemo(() => (r ? candidaturas(r, pr ? e.id : undefined) : []), [r, pr, e.id]);
  const venc = cands[0];
  const nMandatos = r ? totalMandatos(r) : 0;
  const lugar = fregValida ? `Freguesia de ${fregValida}` : conc ? `Concelho ${deLugar(conc.nome)}` : nomeTerritorio(terrValido, tipo, comEstr);
  const subLugar = fregValida && conc ? `concelho ${deLugar(conc.nome)}` : conc ? (NOME_REGIAO[conc.distrito] ?? `distrito de ${NOMES_CIRCULOS[conc.distrito]}`) : "";

  // Mudar de eleição limpa o que deixou de existir
  useEffect(() => { setSimul(new Set()); }, [e.id, terrValido]);
  useEffect(() => { setRealce(null); }, [e.id]);

  // Opções das listas
  const opcoesEleicao: OpcaoLista[] = [...eleicoes].reverse().map((x) => ({ valor: x.id, rotulo: rotuloEleicao(x.id) }));
  const opcoesTerr: OpcaoLista[] = [
    ...(comEstr
      ? [
          { valor: "PT", rotulo: "Total, com o estrangeiro", grupo: "País" },
          { valor: "TN", rotulo: "Só o território nacional", grupo: "País" },
          { valor: "ES", rotulo: "Só o estrangeiro", grupo: "País" },
        ]
      : [{ valor: "PT", rotulo: "Território nacional", grupo: "País" }]),
    ...(doTerritorio(e, "EU") ? [{ valor: "EU", rotulo: "Europa", grupo: "Estrangeiro" }] : []),
    ...(doTerritorio(e, "FE") ? [{ valor: "FE", rotulo: "Fora da Europa", grupo: "Estrangeiro" }] : []),
    ...DISTRITOS.filter((d) => e.distritos[d]).map((d) => ({ valor: d, rotulo: NOMES_CIRCULOS[d], grupo: "Distritos" })),
    ...REGIOES.filter((d) => e.distritos[d]).map((d) => ({ valor: d, rotulo: NOME_REGIAO[d], grupo: "Regiões autónomas" })),
    ...Object.keys(e.paises ?? {})
      .sort((a, b) => nomePais(a).localeCompare(nomePais(b), "pt"))
      .map((k) => ({ valor: `P:${k}`, rotulo: nomePais(k), grupo: "Países e grupos de países" })),
  ];
  const daLista = /^\d\d$/.test(terrValido) ? concelhos.filter((c) => c.distrito === terrValido) : concelhos;
  const opcoesConcelho: OpcaoLista[] = [
    { valor: "", rotulo: "Nenhum" },
    ...[...daLista].sort((a, b) => a.nome.localeCompare(b.nome, "pt")).map((c) => ({ valor: c.codigo, rotulo: c.nome, grupo: /^\d\d$/.test(terrValido) ? undefined : (NOME_REGIAO[c.distrito] ?? NOMES_CIRCULOS[c.distrito]) })),
  ];
  const opcoesFreg: OpcaoLista[] = [
    { valor: "", rotulo: concelho ? "Todas (o concelho)" : "Escolha um concelho" },
    ...Object.keys(fregsConc ?? {}).sort((a, b) => a.localeCompare(b, "pt")).map((f) => ({ valor: f, rotulo: f })),
  ];

  const escolherTerr = (v: string) => {
    setTerr(v);
    setFreguesia(null);
    if (estrangeiroTerr(v) || (conc && /^\d\d$/.test(v) && conc.distrito !== v) || v === "PT" || v === "TN") setConcelho(null);
  };
  const escolherConcelho = (v: string | null) => {
    setConcelho(v);
    setFreguesia(null);
    if (v) setNivel("concelho");
    if (v && estrangeiroTerr(terrValido)) setTerr("PT");
  };

  // Áreas dos mapas
  const area = (rr: Resultado, porMandatos: boolean): AreaMapa | undefined => {
    const v = vencedor(rr, pr ? e.id : undefined);
    if (!v) return undefined;
    const maioria = porMandatos && totalMandatos(rr) > 1 ? maioriaAbsoluta(rr) : v.pctValidos > 50;
    return { cores: v.cores, maioria, id: chave(v), rotulo: `${v.sigla}${v.coligacao ? ` (${v.nome.replace("Coligação ", "")})` : ""}, ${pct(v.pct)} %` };
  };
  const areasDist = useMemo(() => {
    const out: Record<string, AreaMapa> = {};
    for (const [d, rr] of Object.entries(e.distritos)) { const a = area(rr, tipo === "legislativas"); if (a) out[d] = a; }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e]);
  const areasConc = useMemo(() => {
    const out: Record<string, AreaMapa> = {};
    for (const [c, rr] of Object.entries(concDoAno ?? {})) { const a = area(rr, false); if (a) out[c] = a; }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [concDoAno]);
  const areasPaises = useMemo(() => {
    const out: Record<string, AreaMapa> = {};
    for (const [c, rr] of Object.entries(e.paises ?? {})) { const a = area(rr, false); if (a) out[c] = a; }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e]);
  const temPaises = Object.keys(areasPaises).length > 0;

  // Onde ganhou cada partido, no âmbito escolhido
  const ambito = useMemo(() => {
    const cols: { nome: string; rs: Resultado[] }[] = [];
    if (fregsConc && concelho) cols.push({ nome: "Freguesias", rs: Object.values(fregsConc) });
    else if (concelho) { /* um concelho: nada abaixo, além das freguesias */ }
    else if (estrangeiroTerr(terrValido)) {
      const ps = Object.entries(e.paises ?? {}).filter(([k]) => terrValido === "ES" || (terrValido === "EU" ? naEuropa(k) : terrValido === "FE" ? !naEuropa(k) : `P:${k}` === terrValido));
      if (ps.length > 1) cols.push({ nome: "Países", rs: ps.map(([, x]) => x) });
    } else if (/^\d\d$/.test(terrValido)) {
      if (concDoAno) cols.push({ nome: "Concelhos", rs: concelhos.filter((c) => c.distrito === terrValido).map((c) => concDoAno[c.codigo]).filter(Boolean) });
    } else {
      cols.push({ nome: tipo === "legislativas" ? "Círculos" : "Distritos", rs: Object.values(e.distritos) });
      if (concDoAno) cols.push({ nome: "Concelhos", rs: Object.values(concDoAno) });
      if (terrValido === "PT" && temPaises) cols.push({ nome: "Países", rs: Object.values(e.paises!) });
    }
    const porCol = cols.map((c) => ({ nome: c.nome, n: c.rs.length, g: new Map(ganhos(c.rs, pr ? e.id : undefined).map((x) => [x.id, x.total])) }));
    const ids = [...new Set(porCol.flatMap((c) => [...c.g.keys()]))];
    const total = (id: string) => porCol.reduce((s, c) => s + (c.g.get(id) ?? 0), 0);
    ids.sort((a, b) => (porCol[0]?.g.get(b) ?? 0) - (porCol[0]?.g.get(a) ?? 0) || total(b) - total(a));
    return { cols: porCol, ids };
  }, [fregsConc, concelho, terrValido, e, concDoAno, concelhos, tipo, temPaises, pr]);

  // Aparência de um partido/candidato pela chave (para as listas fora da tabela)
  const aspeto = (k: string): { sigla: string; cores: string[]; partidos: { id: string }[] } => {
    if (pr) return { sigla: k, cores: [cands.find((c) => c.sigla === k)?.cor ?? corVar(candidaturas(e.total, e.id).find((c) => c.sigla === k)?.id ?? "outros")], partidos: [] };
    return { sigla: partido(k).sigla, cores: [corVar(k)], partidos: [{ id: k }] };
  };

  // Evolução no mesmo âmbito (território, ou concelho)
  const rDe = (x: EleicaoLeve): Resultado | undefined => (concelho ? porConcelho[x.id]?.[concelho] : doTerritorio(x, terrValido));
  const rotulos = eleicoes.map((x) => rotuloCurto(x.id));
  const seriesPartidos: SerieEvolucao[] = useMemo(() => {
    if (pr) return [];
    const porEle = eleicoes.map((x) => { const rr = rDe(x); return rr ? new Map(porPartido(rr).map((t) => [t.id, t.pct])) : null; });
    const ids = new Set<string>();
    porEle.forEach((m) => m?.forEach((v, k) => { if (v >= 1) ids.add(k); }));
    return [...ids].map((id) => ({ id, nome: partido(id).sigla, cor: corVar(id), valores: porEle.map((m) => (m ? m.get(id) ?? null : null)) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eleicoes, terrValido, concelho, porConcelho, pr]);
  const serieDe = (f: (rr: Resultado) => number | null) => eleicoes.map((x) => { const rr = rDe(x); return rr ? f(rr) : null; });
  const sPart = serieDe((rr) => participacao(rr));
  const sAbst = sPart.map((v) => (v === null ? null : 100 - v));
  // Em 1975 os nulos estão somados aos brancos: não entram em nenhum dos dois gráficos
  const sem1975 = (vs: (number | null)[]) => vs.map((v, k) => (brancosComNulos(tipo, eleicoes[k].id) ? null : v));
  const sBr = sem1975(serieDe(pctBrancos));
  const sNu = sem1975(serieDe(pctNulos));
  const temPart = sPart.some((v) => v !== null);

  // Simulador de maiorias (legislativas, total do país ou território nacional)
  const comLugar = cands.filter((c) => c.mandatos > 0);
  const simulador = tipo === "legislativas" && !concelho && (terrValido === "PT" || terrValido === "TN") && nMandatos > 10;
  const somaSimul = comLugar.filter((c) => simul.has(c.sigla)).reduce((s, c) => s + c.mandatos, 0);
  const maioria = Math.floor(nMandatos / 2) + 1;
  const somaVisivel = Math.round(useAnimado(somaSimul, 380));
  const alternarSimul = (s: string) => setSimul((p) => { const n = new Set(p); if (n.has(s)) n.delete(s); else n.add(s); return n; });

  const anteriores = rAnt && ant ? { rotulo: rotuloCurto(ant.id), dif: diferencas(cands, rAnt, pr ? e.id : undefined, pr ? ant.id : undefined) } : undefined;
  const nomeRealce = realce ? aspeto(realce).sigla : "";
  const ganhosRealce = realce ? ambito.cols.map((c) => `${c.g.get(realce) ?? 0} ${c.nome.toLowerCase()}`).join(", ") : "";
  const notas = NOTAS[tipo](e);
  // Participação, abstenção, brancos e nulos: três gráficos lado a lado, na secção da evolução
  const multiplos = (
    <div className="ele-multiplos">
      <figure className="ele-multiplo">
        <figcaption><span className="ele-sub">Participação e abstenção</span><span className="ele-multiplo-unid">% dos inscritos</span></figcaption>
        <Evolucao compacto rotulos={rotulos} marcado={i} onMarcar={setI} titulo="Participação e abstenção"
          series={[{ id: "part", nome: "Participação", cor: "var(--azulejo)", valores: sPart }, { id: "abst", nome: "Abstenção", cor: "var(--tinta-3)", valores: sAbst }]} />
        <ul className="ele-legenda"><li><span className="ele-cor" style={{ background: "var(--azulejo)" }} />Participação</li><li><span className="ele-cor" style={{ background: "var(--tinta-3)" }} />Abstenção</li></ul>
      </figure>
      <figure className="ele-multiplo">
        <figcaption><span className="ele-sub">Votos em branco</span><span className="ele-multiplo-unid">% dos votantes</span></figcaption>
        <Evolucao compacto rotulos={rotulos} marcado={i} onMarcar={setI} titulo="Votos em branco, em percentagem dos votantes" series={[{ id: "br", nome: "Brancos", cor: "var(--p-ind1)", valores: sBr }]} />
      </figure>
      <figure className="ele-multiplo">
        <figcaption><span className="ele-sub">Votos nulos</span><span className="ele-multiplo-unid">% dos votantes</span></figcaption>
        <Evolucao compacto rotulos={rotulos} marcado={i} onMarcar={setI} titulo="Votos nulos, em percentagem dos votantes" series={[{ id: "nu", nome: "Nulos", cor: "var(--p-ind5)", valores: sNu }]} />
      </figure>
    </div>
  );
  // Com muitas candidaturas, os números da participação ficam ao lado da tabela (sem espaço vazio)
  const numerosAoLado = cands.length > 4;
  const carregando = !!concelho && !concDoAno && !erro;

  return (
    <div className="ele">
      <div className="ele-controlos">
        <ListaPendente rotulo="Eleição" opcoes={opcoesEleicao} valor={e.id} onMudar={(v) => setI(eleicoes.findIndex((x) => x.id === v))} />
        <ListaPendente rotulo="Território" opcoes={opcoesTerr} valor={terrValido} onMudar={escolherTerr} procurar />
        <ListaPendente rotulo="Concelho" opcoes={opcoesConcelho} valor={concelho ?? ""} onMudar={(v) => escolherConcelho(v || null)} procurar desativada={estrangeiroTerr(terrValido)} />
        {temFreg && (
          <ListaPendente rotulo="Freguesia" opcoes={opcoesFreg} valor={fregValida ?? ""} onMudar={(v) => setFreguesia(v || null)} procurar desativada={!concelho || !fregsConc} />
        )}
      </div>

      <section className="ele-seccao" aria-labelledby="ele-resultados">
        <header className="ele-cabeca ele-entra" key={`${e.id}|${lugar}`}>
          <TituloSeccao base="" id="ele-resultados" ler={<>Na tabela, a barra por baixo de cada {pr ? "candidato" : "partido"} é a percentagem de votos.{nMandatos > 1 ? " No meio círculo, cada ponto é um deputado eleito, com a cor do partido." : ""}{simulador ? " Escolha partidos na lista para ver se a soma dos seus deputados atinge a maioria." : ""}</>}>{lugar}</TituloSeccao>
          <p className="ele-cabeca-data">{subLugar ? `${subLugar[0].toUpperCase()}${subLugar.slice(1)}. ` : ""}{tituloTipo(tipo)}, {dataPorExtenso(e.data)}</p>
        </header>
        {carregando ? (
          <p className="ele-lead" aria-live="polite">A carregar os resultados do concelho…</p>
        ) : erro && concelho && !concDoAno ? (
          <p className="ele-lead">Não foi possível carregar os resultados por concelho. Tente novamente.</p>
        ) : !r || r.sem_votacao || cands.length === 0 ? (
          <p className="ele-lead">{r?.sem_votacao ? `Não houve votação neste território nesta eleição.` : `Sem resultados para este território nesta eleição.`}</p>
        ) : (
          <>
            <p className="ele-lead">
              {venc && (
                <>
                  {pr ? (e.id.endsWith("-2") && terrValido === "PT" && !concelho ? "Eleito" : "Mais votado") : "Mais votada"}:{" "}
                  {!pr && <span className="ele-lead-simbolo"><Simbolos ids={venc.partidos.map((q) => q.id)} cores={venc.cores} soSimbolo /></span>}
                  <strong>{venc.sigla}</strong>{pr && venc.nome ? ` (${venc.nome})` : venc.coligacao ? ` (${venc.nome})` : ""}, com {pct(venc.pct, 2)} % dos votos
                  {venc.mandatos && nMandatos > 1 ? ` e ${venc.mandatos} de ${nMandatos} mandatos` : ""}.
                  {pr && e.id.endsWith("-1") && venc.pctValidos <= 50 && terrValido === "PT" && !concelho ? " Nenhum candidato teve mais de metade dos votos: houve segunda volta entre os dois mais votados." : ""}
                </>
              )}
            </p>
            {!numerosAoLado && <Numeros r={r} juntos={brancosComNulos(tipo, e.id)} anterior={rAnt} rotuloAnterior={ant ? rotuloEleicao(ant.id) : undefined} />}
            <div className="ele-resultados">
              <div className="ele-tabela-rolar" tabIndex={0} role="group" aria-label="Tabela (desliza na horizontal)">
                <TabelaResultados
                  cands={cands}
                  legenda={`Resultados em ${lugar}, ${rotuloEleicao(e.id)}`}
                  mostrarMandatos={nMandatos > 0 && !pr}
                  anteriores={anteriores}
                  onEscolher={setRealce}
                  escolhido={realce}
                  chavePor={pr ? "sigla" : "id"}
                  rotuloCand={pr ? "Candidato" : "Candidatura"}
                />
                <p className="ele-nota">
                  Escolha uma candidatura para ver no mapa onde foi a mais votada.
                  {anteriores && !pr && " A diferença compara o total de cada partido, com as coligações que lidera, com a eleição anterior."}
                </p>
              </div>
              <div className="ele-lado">
                {numerosAoLado && <Numeros lado r={r} juntos={brancosComNulos(tipo, e.id)} anterior={rAnt} rotuloAnterior={ant ? rotuloEleicao(ant.id) : undefined} />}
                {nMandatos > 1 && (
                  <div className="ele-hemiciclo-bloco">
                    <Hemiciclo cands={cands} escolhidos={simulador ? simul : undefined}
                      rotulo={`Distribuição dos ${nMandatos} mandatos: ${comLugar.map((x) => `${x.sigla} ${x.mandatos}`).join(", ")}`} />
                    {simulador ? (
                      <div className="ele-simulador">
                        <p className="ele-simulador-titulo">Simulador de maioria <span>Escolha partidos para somar os mandatos</span></p>
                        <ul className="ele-simulador-lista">
                          {comLugar.map((c) => (
                            <li key={c.sigla}>
                              <button type="button" className="ele-pastilha" aria-pressed={simul.has(c.sigla)} onClick={() => alternarSimul(c.sigla)}>
                                <Simbolos ids={c.partidos.map((q) => q.id)} cores={c.cores} />{c.sigla}<strong>{c.mandatos}</strong>
                              </button>
                            </li>
                          ))}
                        </ul>
                        <div className={`ele-simulador-barra${somaSimul >= maioria ? " chega" : ""}`} role="img" aria-label={`${somaSimul} de ${nMandatos} mandatos; a maioria absoluta são ${maioria}`}>
                          {comLugar.map((c) => (
                            <span key={c.sigla} style={{ width: simul.has(c.sigla) ? `${(100 * c.mandatos) / nMandatos}%` : 0, background: c.cor }} />
                          ))}
                          <i style={{ left: `${(100 * maioria) / nMandatos}%` }} />
                        </div>
                        <p className={`ele-simulador-soma${somaSimul >= maioria ? " chega" : ""}`} aria-live="polite">
                          <strong>{somaVisivel}</strong> de {nMandatos} mandatos{simul.size ? (somaSimul >= maioria ? ": maioria absoluta" : `: faltam ${maioria - somaSimul} para a maioria (${maioria})`) : `. Maioria absoluta: ${maioria}`}
                        </p>
                      </div>
                    ) : (
                      <ul className="ele-legenda">
                        {comLugar.map((x) => <li key={x.sigla}><Simbolos ids={x.partidos.map((q) => q.id)} cores={x.cores} />{x.sigla} <strong>{x.mandatos}</strong></li>)}
                      </ul>
                    )}
                  </div>
                )}
                {ambito.cols.length > 0 && ambito.ids.length > 0 && (
                  <div className="ele-ganhou">
                    <p className="ele-sub">Territórios onde foi o mais votado</p>
                    <table className="ele-ganhou-tabela">
                      <thead>
                        <tr>
                          <th scope="col"><span className="sr-only">{pr ? "Candidato" : "Partido"}</span></th>
                          {ambito.cols.map((c) => <th key={c.nome} scope="col" className="ele-num">{c.nome}<span className="ele-ganhou-n">de {c.n}</span></th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {ambito.ids.map((id) => {
                          const a = aspeto(id);
                          return (
                            <tr key={id} className={realce === id ? "ativo" : realce ? "apagado" : undefined}>
                              <th scope="row">
                                <button type="button" className="ele-cand-botao" aria-pressed={realce === id} onClick={() => setRealce(realce === id ? null : id)}>
                                  <Simbolos ids={a.partidos.map((q) => q.id)} cores={a.cores} /><span className="ele-sigla">{a.sigla}</span>
                                </button>
                              </th>
                              {ambito.cols.map((c) => <td key={c.nome} className="ele-num">{c.g.get(id) ?? "–"}</td>)}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    {!pr && <p className="ele-nota">As coligações contam no partido que as lidera.</p>}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </section>

      {fregsConc && concelho && !fregValida && Object.keys(fregsConc).length > 0 && (
        <section className="ele-seccao" aria-labelledby="ele-freg">
          <TituloSeccao base="" id="ele-freg">Freguesias do concelho {deLugar(conc?.nome ?? "")}</TituloSeccao>
          <Freguesias fregs={fregsConc} pr={pr ? e.id : undefined} realce={realce} chave={chave} onEscolher={setFreguesia} />
        </section>
      )}

      {(seriesPartidos.length > 0 || temPart) && <section className="ele-seccao" aria-labelledby="ele-evolucao">
        <TituloSeccao base="" id="ele-evolucao" ler={<>{seriesPartidos.length > 0 ? "Cada linha é um partido e a altura é a percentagem de votos em cada eleição. Quando duas linhas se cruzam, um partido ultrapassou o outro. " : ""}{temPart ? "Os gráficos pequenos mostram a participação e os votos em branco e nulos." : ""}</>}>Evolução {concelho ? `no concelho ${deLugar(conc?.nome ?? "")}` : terrValido === "PT" ? "no país" : `em: ${nomeTerritorio(terrValido, tipo, comEstr)}`}</TituloSeccao>
        {concelho && Object.keys(porConcelho).length < eleicoes.length && <p className="ele-nota">A carregar as eleições anteriores…</p>}
        {seriesPartidos.length > 0 && (
          <>
            <p className="ele-sub">Votos por partido (% dos votantes)</p>
            <Evolucao rotulos={rotulos} series={seriesPartidos} marcado={i} onMarcar={setI} realce={realce}
              titulo={`Percentagem de votos por partido, ${rotulos[0]} a ${rotulos[rotulos.length - 1]}`} />
          </>
        )}
        {temPart && multiplos}
        <p className="ele-nota">Escolha um ano, em qualquer gráfico, para ver essa eleição.</p>
      </section>}

      <section className="ele-seccao" aria-labelledby="ele-mapa">
        <div className="ele-titulo-linha">
          <TituloSeccao base="" id="ele-mapa" ler={<>A cor é a {pr ? "do candidato" : "do partido"} mais votado em cada território, qualquer que seja a diferença de votos. O padrão de pontos indica vitória sem maioria absoluta{pr ? "" : "; as riscas indicam uma coligação"}. A área no mapa não corresponde ao número de votos: muitos concelhos extensos têm pouca população.</>}>Mais votado em cada território{realce ? `: onde ganhou ${nomeRealce}` : ""}</TituloSeccao>
          {realce && <button type="button" className="ele-botao" onClick={() => setRealce(null)}>Mostrar todos</button>}
        </div>
        {realce && <p className="ele-lead" aria-live="polite"><strong>{nomeRealce}</strong> foi o mais votado em {ganhosRealce || "nenhuma área deste âmbito"}.</p>}
        <div className={`ele-mapas${temPaises ? "" : " so-portugal"}`}>
          <div className="ele-mapa-pt">
            <Seletor legenda="Mapa" opcoes={[{ valor: "distrito", rotulo: tipo === "legislativas" ? "Círculos" : "Distritos" }, { valor: "concelho", rotulo: "Concelhos" }]} valor={nivel} onMudar={(v) => setNivel(v as "distrito" | "concelho")} />
            <MapaVencedores
              nivel={nivel}
              areas={nivel === "distrito" ? areasDist : areasConc}
              escolhido={nivel === "distrito" ? (/^\d\d$/.test(terrValido) && !concelho ? terrValido : null) : concelho}
              onEscolher={(c) => (nivel === "distrito" ? escolherTerr(c ?? "PT") : escolherConcelho(c))}
              zoom={nivel === "concelho" && /^\d\d$/.test(terrValido) ? concelhos.filter((c) => c.distrito === terrValido).map((c) => c.codigo) : null}
              titulo={`Mais votado em cada ${nivel === "distrito" ? "distrito" : "concelho"}, ${rotuloEleicao(e.id)}`}
              realce={realce}
              coligacoes={!pr}
            />
          </div>
          {temPaises && (
            <div className="ele-mapa-mundo">
              <p className="ele-sub">Votos no estrangeiro, por país</p>
              <MapaMundo areas={areasPaises} escolhido={terrValido.startsWith("P:") ? terrValido.slice(2) : null}
                onEscolher={(c) => escolherTerr(c ? `P:${c}` : "ES")} realce={realce} titulo={`Mais votado em cada país, ${rotuloEleicao(e.id)}`} />
              <p className="ele-nota">Como nos resultados do MAI, alguns países aparecem juntos, num só bloco (por exemplo, «países de África» ou «restantes países da América»).</p>
              <Pastilhas ids={ambito.ids} aspeto={aspeto} realce={realce} onRealce={setRealce} />
            </div>
          )}
          {!temPaises && (
            <div className="ele-mapa-lado">
              <Pastilhas ids={ambito.ids} aspeto={aspeto} realce={realce} onRealce={setRealce} />
            </div>
          )}
        </div>
      </section>

      <section className="ele-notas" aria-labelledby="ele-notas">
        <h2 id="ele-notas">Notas</h2>
        <ul>{notas.map((n) => <li key={n}>{n}</li>)}</ul>
        <p>
          Fonte: <a href={fonte.pagina}>{fonte.entidade}</a>, resultados do escrutínio provisório (
          <a href={e.pagina}>{rotuloEleicao(e.id)}</a>).{" "}
          {tipo === "legislativas" ? <>Ver também <Link href="/sondagens">Sondagens</Link>.</> : null}
        </p>
      </section>
    </div>
  );
}

/** Os partidos (ou candidatos) que ficaram à frente em algum lado: carregar mostra onde. */
function Pastilhas({ ids, aspeto, realce, onRealce }: {
  ids: string[]; aspeto: (k: string) => { sigla: string; cores: string[]; partidos: { id: string }[] }; realce: string | null; onRealce: (k: string | null) => void;
}) {
  if (!ids.length) return null;
  return (
    <div className="ele-pastilhas-bloco">
      <p className="ele-sub">Escolher para ver no mapa</p>
      <ul className="ele-pastilhas">
        {ids.map((id) => {
          const a = aspeto(id);
          return (
            <li key={id}>
              <button type="button" className="ele-pastilha" aria-pressed={realce === id} onClick={() => onRealce(realce === id ? null : id)}>
                <Simbolos ids={a.partidos.map((q) => q.id)} cores={a.cores} />{a.sigla}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function tituloTipo(t: TipoNacional): string {
  return t === "legislativas" ? "Legislativas" : t === "presidenciais" ? "Presidenciais" : "Europeias";
}

/** As freguesias de um concelho: a mais votada em cada uma (carregar escolhe a freguesia). */
export function Freguesias({ fregs, pr, realce, chave, onEscolher }: {
  fregs: Record<string, Resultado>;
  pr?: string;
  realce: string | null;
  chave: (c: Candidatura) => string;
  onEscolher: (f: string) => void;
}) {
  const linhas = Object.entries(fregs)
    .map(([nome, rr]) => ({ nome, v: vencedor(rr, pr), part: participacao(rr) }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
  return (
    <ul className="ele-freg-lista">
      {linhas.map(({ nome, v, part }, k) => (
        <li key={nome} className={realce && v ? (chave(v) === realce ? "ativo" : "apagado") : undefined} style={{ "--i": Math.min(k, 30) } as React.CSSProperties}>
          <button type="button" className="ele-freg-item" onClick={() => onEscolher(nome)}>
            <span className="ele-freg-nome">{nome}</span>
            {v ? (
              <span className="ele-freg-venc">
                <Simbolos ids={v.partidos.map((q) => q.id)} cores={v.cores} />
                <span className="ele-sigla">{v.sigla}</span>
                <span className="ele-pct">{pct(v.pct)} %</span>
              </span>
            ) : <span className="ele-freg-venc">Sem resultados</span>}
            {part !== null && <span className="ele-freg-part">Participação {pct(part)} %</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** As eleições sem sítio de resultados: os números vêm dos ficheiros da página da Secretaria-Geral do MAI. */
const doFicheiro = (e: EleicaoLeve) => e.pagina.includes("sg.mai.gov.pt");

const NOTA_FICHEIRO = "Esta eleição não tem página oficial de resultados: os números são os do ficheiro que a Secretaria-Geral do MAI publica na sua página de resultados eleitorais, só com o território nacional.";
const NOTA_CONCELHOS = "Os concelhos criados depois de uma eleição (a Amadora em 1979; Odivelas, Trofa e Vizela em 1998) não têm resultados nas anteriores: os seus votos contam no concelho a que pertenciam.";

const NOTAS: Record<TipoNacional, (e: EleicaoLeve) => string[]> = {
  legislativas: (e) => [
    ...(e.id === "1975" ? ["Em 1975 elegeu-se a Assembleia Constituinte, que redigiu a Constituição; a primeira Assembleia da República foi eleita em 1976."] : []),
    ...(doFicheiro(e) ? [`${NOTA_FICHEIRO} Os ${totalMandatos(e.total)} deputados são os eleitos nos distritos e nas regiões autónomas; faltam os dos círculos da emigração.`] : []),
    ...(e.id === "1975" ? ["No ficheiro oficial de 1975, os votos nulos estão somados aos votos em branco: a coluna dos nulos está a zero e a dos brancos é igual à diferença entre os votantes e os votos nas listas. Por isso, aparecem num só número e não entram nos gráficos dos votos em branco e dos votos nulos."] : []),
    "As percentagens são sobre o total de votantes, como nos resultados do MAI: os votos em branco e os nulos também contam (as listas, os brancos e os nulos somam 100 %).",
    "Cada partido tem a sua cor. Uma coligação mostra as cores de todos os partidos que a formam. Nos mapas, fica com a cor do partido que a lidera e faixas com as cores dos parceiros. Nas contas por partido, conta no partido que a lidera: a AD conta no PSD. A CDU, coligação permanente do PCP e do PEV, tem cor própria, que é também a da APU e da FEPU.",
    ...(["1999", "2002", "2005"].includes(e.id) ? ["Nesta eleição a página oficial de resultados só tem o território nacional: faltam os dois círculos da emigração e os seus quatro deputados (226 de 230)."] : []),
    ...(e.id === "2011" ? ["Em 2011 a página oficial de resultados só tem o total dos votos no estrangeiro e por país, sem os mandatos dos círculos da Europa e de Fora da Europa."] : []),
    "Os deputados elegem-se por círculo (distrito, região autónoma ou emigração): não há deputados por concelho nem por freguesia.",
    "Há resultados por freguesia em todas as eleições, com as freguesias de cada uma (antes e depois da reorganização de 2013); até 2005 são das folhas de cálculo da Secretaria-Geral do MAI.",
    NOTA_CONCELHOS,
    "No gráfico da evolução entram os partidos que tiveram pelo menos 1 % dos votos numa das eleições.",
  ],
  presidenciais: (e) => [
    ...(doFicheiro(e) ? [NOTA_FICHEIRO] : []),
    ...(e.id === "1976" ? ["O ficheiro de 1976 junta os votos de Macau aos do distrito de Lisboa (e, por isso, aos do país)."] : []),
    "As percentagens são as dos resultados do MAI: até 2021, sobre o total de votantes (os votos em branco e os nulos também contam); em 2026, sobre os votos válidos (sem brancos nem nulos), como na página oficial de 2026. Os brancos e os nulos estão sempre em percentagem dos votantes.",
    "Cada candidato tem a cor do partido que o propôs ou apoiou (a do partido que lidera, quando foram vários); os candidatos sem partido têm cores próprias, diferentes das dos partidos.",
    ...(["2001", "2006"].includes(e.id) ? ["Nesta eleição a página oficial de resultados só tem o território nacional, sem os votos no estrangeiro."] : []),
    "É eleito o candidato com mais de metade dos votos válidos; se nenhum a tiver, há segunda volta entre os dois mais votados (só aconteceu em 1986 e em 2026).",
    "Há resultados por freguesia em todas as eleições; até 2006 são das folhas de cálculo da Secretaria-Geral do MAI.",
    NOTA_CONCELHOS,
  ],
  europeias: (e) => [
    ...(doFicheiro(e) ? [NOTA_FICHEIRO] : []),
    ...(e.id === "1999" ? ["O ficheiro de 1999 é anterior à atribuição dos 25 mandatos: tem os votos, mas os mandatos estão por atribuir."] : []),
    "As percentagens são sobre o total de votantes, como nos resultados do MAI: os votos em branco e os nulos também contam.",
    "Cada partido tem a sua cor. Uma coligação mostra as cores de todos os partidos que a formam. Nos mapas, fica com a cor do partido que a lidera e faixas com as cores dos parceiros.",
    ...(e.id === "2004" ? ["Nesta eleição a página oficial de resultados só tem o território nacional, sem os votos no estrangeiro."] : []),
    ...(e.id === "2014" ? ["Em 2014 não houve votação em Murça."] : []),
    "Nas europeias há um só círculo, o país inteiro: os mandatos só existem no total.",
    "Há resultados por freguesia em todas as eleições; até 2004 são dos ficheiros da Secretaria-Geral do MAI.",
    NOTA_CONCELHOS,
    "No gráfico da evolução entram os partidos que tiveram pelo menos 1 % dos votos numa das eleições.",
  ],
};
