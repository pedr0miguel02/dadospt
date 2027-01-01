"use client";

/**
 * Os contratos dos últimos dias: uma fita com os dias, um mapa com os concelhos onde se executam e, por baixo dele (ao lado, no computador),
 * a lista, com filtros. Uma escolha nunca muda o sítio de nada: no telemóvel, a página desce até ao resultado. Escolhe-se um
 * município e se se querem ver todos os contratos no concelho ou só os da câmara; a lista completa da câmara está na página do município.
 * O endereço guarda as duas escolhas (?concelho=braga&quem=camara), para se poderem partilhar.
 */
import { enderecoAtual, guardarEndereco } from "@/lib/endereco";
import { deLugar, emLugar } from "@/lib/lugares";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Ambito } from "@/components/contratos/Nivel";
import { EscolherPais, type OpcaoPais } from "@/components/EscolherPais";
import { MapaZoom } from "@/components/MapaZoom";
import { CampoEscolha, CampoProcura, PainelFiltros, type Escolhido } from "@/components/filtros/Filtros";
import { centro } from "@/lib/desenho";
import { euros } from "@/lib/euros";
import { DIVISOES, GRUPOS } from "@/lib/lupaTipos";
import { geometria as carregar, type Geometria } from "@/lib/mapaTerritorio";
import { pedirJson } from "@/lib/pedirJson";
import { concelhosDe, ehDoConcelho, filtrarContratos, type PacoteContratos } from "@/lib/recentesTipos";

import "@/components/graficos/graficos.css";
import { Linhas } from "./Linhas";

export interface ConcelhoRecente { codigo: string; nome: string; slug: string; grupo: string }
type Pacote = PacoteContratos;
const TEXTOS = { placeholder: "Escreva o nome do município", abrir: "Abrir a lista de concelhos", fechar: "Fechar a lista de concelhos", vazio: "Nenhum concelho com esse nome." };
const SEMANA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", weekday: "short" });
const LONGO = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const data = (d: string) => new Date(`${d}T12:00:00Z`);
const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const PASSO = 20;
const MINIMOS: [string, string][] = [["20", "20 mil € ou mais"], ["75", "75 mil € ou mais"], ["250", "250 mil € ou mais"], ["1000", "1 M€ ou mais"], ["5000", "5 M€ ou mais"]];

export function Recentes({ inicial, dias, faltam, concelhos, historico }: {
  inicial: Pacote; dias: [string, number, number][]; faltam: Record<string, number>; concelhos: ConcelhoRecente[];
  /** O ano a partir do qual a página do município tem todos os contratos da câmara (null: ainda só tem os últimos dias). */
  historico: number | null;
}) {
  const [tudo, setTudo] = useState<Pacote | null>(null);
  const [erro, setErro] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [dia, setDia] = useState<string | null>(null);
  const [tipo, setTipo] = useState("");
  const [ordem, setOrdem] = useState<"data" | "valor">("data");
  const [texto, setTexto] = useState("");
  const [area, setArea] = useState("");
  const [minimo, setMinimo] = useState("");
  const [camaras, setCamaras] = useState(false);
  const [quantos, setQuantos] = useState(12);
  const [geo, setGeo] = useState<Geometria | null>(null);
  const [passa, setPassa] = useState<string | null>(null);
  const mapaDe = useMemo(() => Object.fromEntries(concelhos.map((c) => [c.codigo, { nome: c.nome, slug: c.slug }])), [concelhos]);
  const ler = useCallback(() => {
    setErro(false);
    pedirJson<Pacote>("/dados/contratos/recentes.json").then(setTudo).catch(() => setErro(true));
  }, []);
  useEffect(() => {
    ler();
    carregar("concelho", null, false).then(setGeo);
    const p = new URLSearchParams(window.location.search), s = p.get("concelho");
    if (p.get("quem") === "camara") setCamaras(true);
    const c = s && concelhos.find((x) => x.slug === s);
    if (c) setCodigo(c.codigo);
  }, [concelhos, ler]);
  // No telemóvel, o resultado fica por baixo do mapa: depois de uma escolha, a página desce só o preciso para se verem o título e o primeiro contrato
  const resultado = useRef<HTMLDivElement>(null), mostrar = useRef(false);
  useEffect(() => {
    if (!mostrar.current) return;
    mostrar.current = false;
    const el = resultado.current, folga = Math.min(470, window.innerHeight - 90);
    if (!el || !matchMedia("(max-width: 900px)").matches) return;
    const falta = el.getBoundingClientRect().top + folga - window.innerHeight;
    if (falta > 0) window.scrollBy({ top: falta, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [codigo]);
  const escolher = useCallback((c: string) => {
    mostrar.current = true;
    setCodigo(c); setQuantos(12); setDia(null);
    const u = enderecoAtual();
    const slug = concelhos.find((x) => x.codigo === c)?.slug;
    if (slug) u.searchParams.set("concelho", slug); else u.searchParams.delete("concelho");
    guardarEndereco(u);
  }, [concelhos]);

  const quem = (so: boolean) => {
    setCamaras(so); setQuantos(12);
    const u = enderecoAtual();
    if (so) u.searchParams.set("quem", "camara"); else u.searchParams.delete("quem");
    guardarEndereco(u);
  };

  const base: Pacote = tudo ?? inicial;
  // Com um concelho escolhido, «a câmara» é a desse concelho: as de outros concelhos também podem lá ter contratos
  const doMunicipio = useMemo(() => (codigo ? { nomes: base.nomes, contratos: base.contratos.filter((c) => (camaras ? base.nomes[c[3]][3] === codigo : ehDoConcelho(c, base.nomes, codigo))) } : base), [base, camaras, codigo]);
  const { lista, contas, areas } = useMemo(() => filtrarContratos(doMunicipio, { texto, tipo, area, minimo, dia, ordem, camaras }), [doMunicipio, texto, tipo, area, minimo, dia, ordem, camaras]);
  // Quantos contratos há em cada concelho, com os mesmos filtros (menos o do concelho)
  const porConcelho = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of tudo?.contratos ?? []) if ((!camaras || tudo!.nomes[c[3]][3]) && (!dia || c[1] === dia) && (!tipo || c[6] === tipo) && (!area || c[9] === area) && (!minimo || c[5] >= Number(minimo) * 1000)) for (const l of camaras ? [tudo!.nomes[c[3]][3]!] : concelhosDe(c, tudo!.nomes)) m.set(l, (m.get(l) ?? 0) + 1);
    return m;
  }, [tudo, dia, tipo, area, minimo, camaras]);
  const recomecar = () => setQuantos(12);
  const escolhidos: Escolhido[] = [
    ...(texto ? [{ chave: "texto", texto: `«${texto}»`, tirar: () => { setTexto(""); recomecar(); } }] : []),
    ...(dia ? [{ chave: "dia", texto: `Publicados ${LONGO.format(data(dia))}`, tirar: () => { setDia(null); recomecar(); } }] : []),
    ...(tipo ? [{ chave: "tipo", texto: GRUPOS.find((g) => g.chave === tipo)!.nome, tirar: () => { setTipo(""); recomecar(); } }] : []),
    ...(area ? [{ chave: "area", texto: DIVISOES[area] ?? area, tirar: () => { setArea(""); recomecar(); } }] : []),
    ...(minimo ? [{ chave: "minimo", texto: MINIMOS.find((m) => m[0] === minimo)![1], tirar: () => { setMinimo(""); recomecar(); } }] : []),
  ];
  const limparTudo = () => { setTexto(""); setDia(null); setTipo(""); setArea(""); setMinimo(""); recomecar(); };
  const maxC = Math.max(...porConcelho.values(), 1);
  const centros = useMemo(() => geo?.formas.map((f) => ({ ...f, c: centro(f.d) })) ?? [], [geo]);
  const opcoes: OpcaoPais[] = useMemo(() => [...(codigo ? [{ valor: "", rotulo: "Todo o país", grupo: "Portugal" }] : []), ...concelhos.map((c) => ({ valor: c.codigo, rotulo: c.nome, grupo: c.grupo }))], [concelhos, codigo]);
  // Com um município ou só com as câmaras, os dias contam apenas esses contratos
  const diasVistos = useMemo(() => {
    if (!tudo || (!codigo && !camaras)) return dias;
    const m = new Map(dias.map(([d]) => [d, [0, 0]]));
    for (const c of tudo.contratos) { const x = m.get(c[1]), casa = tudo.nomes[c[3]][3]; if (x && (camaras ? casa && (!codigo || casa === codigo) : ehDoConcelho(c, tudo.nomes, codigo))) { x[0]++; x[1] += c[5]; } }
    return dias.map(([d]) => [d, ...m.get(d)!] as [string, number, number]);
  }, [tudo, dias, codigo, camaras]);
  const soma = lista.reduce((t, c) => t + c[5], 0);
  const maxDia = Math.max(...diasVistos.map((d) => d[2]), 1), desde = dias[0]?.[0];
  const a = passa ?? codigo;
  // Enquanto os contratos destes dias não chegam, uma escolha não tem contagens: nunca se diz que não há contratos sem os ter lido
  const porLerEscolha = !tudo && !!(codigo || camaras || dia);
  // Um dia que ainda não se acabou de ler no portal não pode parecer completo
  const incompletos = Object.entries(faltam).map(([d, q]) => `${LONGO.format(data(d)).replace(/^[^,]+, /, "")}${q > 0 ? ` (faltam ${n(q)})` : ""}`);
  const porLer = incompletos.length ? `Por acabar de ler: ${incompletos.join(", ").replace(/, ([^,]*)$/, " e $1")}.` : "";
  const escolhido = codigo ? mapaDe[codigo] : null;
  return (
    <div className="rct">
      <div className="crc-escolha" data-sem-imagem="">
        <EscolherPais key={codigo} opcoes={opcoes} valor={codigo} onEscolher={escolher} rotulo="Município" textos={TEXTOS} classe="escolher-coluna" />
        <div className="crc-quem-contrata" role="group" aria-labelledby="crc-quem-contrata">
          <span id="crc-quem-contrata">Quem contrata</span>
          <div className="crc-opcoes">
            <button type="button" aria-pressed={!camaras} onClick={() => quem(false)}>{codigo ? "Todos no concelho" : "Todas as entidades"}</button>
            <button type="button" aria-pressed={camaras} onClick={() => quem(true)}>{codigo ? "Só a Câmara" : "Só as câmaras"}</button>
          </div>
        </div>
      </div>
      <ol className="crc-dias" aria-label="Dias de publicação">
        {diasVistos.map(([d, q, v]) => (
          <li key={d}>
            <button type="button" aria-pressed={dia === d} onClick={() => { setDia(dia === d ? null : d); setQuantos(12); }}>
              <span className="crc-bola" aria-hidden="true"><i style={{ width: `${porLerEscolha && (codigo || camaras) ? 0 : Math.sqrt(v / maxDia) * 100}%` }} /></span>
              <b>{porLerEscolha && (codigo || camaras) ? "…" : <>{n(q)}<span className="sr-only"> contratos, {euros(v)},</span></>}</b>
              <small>{SEMANA.format(data(d)).replace(".", "")} {Number(d.slice(8))}</small>
            </button>
          </li>
        ))}
      </ol>
      <p className="crc-legenda-dias">O número é o de contratos publicados nesse dia; o tamanho do círculo é o valor. Escolha um dia para ver apenas esses contratos.{porLer && <> {porLer}</>}</p>

      <div className="crc-corpo">
        <div className="crc-mapa">
          {geo ? (
            <MapaZoom vista={geo.vista as [number, number, number, number]} max={10} role="group" aria-label="Contratos por concelho de execução">
              {geo.caixas.map((x) => <rect key={x.codigo} x={x.caixa[0]} y={x.caixa[1]} width={x.caixa[2]} height={x.caixa[3]} rx={8} className="crc-caixa" />)}
              {centros.map((f) => <path key={f.codigo} d={f.d} fillRule="evenodd" className={`crc-area${f.codigo === a ? " ativa" : ""}`} onPointerEnter={(ev) => { if (ev.pointerType === "mouse") setPassa(f.codigo); }} onPointerLeave={() => setPassa(null)} onClick={() => escolher(codigo === f.codigo ? "" : f.codigo)} />)}
              <g className="crc-pontos">{centros.filter((f) => porConcelho.get(f.codigo)).sort((x, y) => porConcelho.get(y.codigo)! - porConcelho.get(x.codigo)!).map((f) => <circle key={f.codigo} cx={f.c[0]} cy={f.c[1]} r={Math.max(Math.sqrt(porConcelho.get(f.codigo)! / maxC) * (camaras ? 9 : 26), 1.1)} className={f.codigo === a ? "ativo" : undefined} />)}</g>
            </MapaZoom>
          ) : <div className="crc-mapa-espera" />}
          <p className="crc-mapa-nota" aria-live="polite">{a && !tudo ? <b>{mapaDe[a]?.nome}</b> : a ? <><b>{mapaDe[a]?.nome}</b>: {n(porConcelho.get(a) ?? 0)} {porConcelho.get(a) === 1 ? "contrato" : "contratos"} {dia ? "nesse dia" : `em ${dias.length} dias`}</> : camaras ? "Toque num concelho para ver os contratos da câmara municipal." : "Toque num concelho para ver os contratos aí executados e os da câmara municipal."}</p>
        </div>

        <div className="crc-lado" ref={resultado}>
          <div className="crc-ambito">
            <h3>{escolhido ? (camaras ? `Câmara Municipal ${deLugar(escolhido.nome)}` : `Concelho ${deLugar(escolhido.nome)}`) : camaras ? "Todas as câmaras municipais" : "Todo o país"}</h3>
            {codigo && <button type="button" onClick={() => escolher("")} data-sem-imagem="">Ver todo o país</button>}
            <Ambito nivel={escolhido ? (camaras ? "camaras" : "concelho") : camaras ? "camaras" : "pais"}>{escolhido ? (camaras ? "Só os contratos desta câmara" : "Contratos de todas as entidades públicas neste concelho, e os da câmara") : camaras ? "Só as 308 câmaras municipais" : "Contratos de todas as entidades públicas"}</Ambito>
          </div>
          {escolhido && camaras && (
            <a className="crc-todos" href={`/concelhos/${escolhido.slug}#contratos-da-camara`}>
              <span>{historico ? `Ver todos os contratos da Câmara Municipal ${deLugar(escolhido.nome)} desde ${historico}` : `Contratos da Câmara Municipal ${deLugar(escolhido.nome)} na página do município`}<small>{historico ? "Na página do município, com pesquisa por ano, empresa e valor" : "Com os totais de cada ano desde 2012"}</small></span>
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.5 10h13M11 4.5l5.5 5.5-5.5 5.5" /></svg>
            </a>
          )}
          <PainelFiltros
            rotulo="Filtros dos contratos" escolhidos={escolhidos} aoLimpar={limparTudo}
            procura={<CampoProcura rotulo="Procurar" valor={texto} exemplo="Entidade, empresa, NIF ou o que foi comprado" aoMudar={(v) => { setTexto(v); recomecar(); }} />}
          >
            <CampoEscolha rotulo="Ordenar por" valor={ordem} opcoes={[{ valor: "data", rotulo: "Mais recentes" }, { valor: "valor", rotulo: "Maior valor" }]} aoMudar={(v) => setOrdem(v as "data" | "valor")} />
            <CampoEscolha rotulo="Procedimento" valor={tipo} opcoes={[{ valor: "", rotulo: "Todos" }, ...GRUPOS.map((g) => ({ valor: g.chave, rotulo: g.nome, quantos: tudo ? contas[g.chave] ?? 0 : undefined }))]} aoMudar={(v) => { setTipo(v); recomecar(); }} />
            <CampoEscolha rotulo="O que se comprou" valor={area} opcoes={[{ valor: "", rotulo: "Tudo" }, ...Object.entries(DIVISOES).filter(([k]) => areas.get(k) || area === k).sort((x, y) => x[1].localeCompare(y[1], "pt")).map(([k, v]) => ({ valor: k, rotulo: v, quantos: areas.get(k) ?? 0 }))]} aoMudar={(v) => { setArea(v); recomecar(); }} />
            <CampoEscolha rotulo="Valor" valor={minimo} opcoes={[{ valor: "", rotulo: "Qualquer" }, ...MINIMOS.map(([valor, rotulo]) => ({ valor, rotulo }))]} aoMudar={(v) => { setMinimo(v); recomecar(); }} />
          </PainelFiltros>
          <p className="crc-conta" aria-live="polite">
            {tudo ? <><b>{n(lista.length)} {lista.length === 1 ? "contrato" : "contratos"}</b>{escolhido ? <> {camaras ? `da Câmara Municipal ${deLugar(escolhido.nome)}` : emLugar(escolhido.nome)}</> : camaras && <> de câmaras municipais</>}{lista.length > 0 && <>, no valor de {euros(soma)}</>}{dia ? <>, publicados {LONGO.format(data(dia))}</> : desde && <>, publicados desde {LONGO.format(data(desde)).replace(/^[^,]+, /, "")}</>}</> : erro ? <>Não foi possível carregar todos os contratos destes dias. <button type="button" className="crc-tentar" onClick={ler}>Tentar novamente</button></> : "A carregar os contratos dos últimos dias…"}
          </p>
          {porLerEscolha ? (erro ? null : <ol className="crc-lista crc-espera" aria-hidden="true">{[0, 1, 2, 3].map((k) => <li key={k}><i /><i /><i /></li>)}</ol>) : lista.length > 0 ? <Linhas contratos={lista.slice(0, quantos)} nomes={base.nomes} concelhos={mapaDe} esconder={codigo || undefined} semEntidade={!!codigo && camaras} anoAtual={dias.at(-1)?.[0].slice(0, 4)} /> : <p className="crc-vazio">{codigo && !escolhidos.length ? (camaras ? "Esta câmara não publicou contratos nos últimos dias." : "Não foram publicados contratos neste concelho nos últimos dias.") : "Nenhum contrato com estes filtros."}</p>}
          {lista.length > quantos && <button type="button" className="crc-mais" onClick={() => setQuantos(quantos + PASSO)} data-sem-imagem="">Ver mais {n(Math.min(PASSO, lista.length - quantos))}</button>}
        </div>
      </div>
    </div>
  );
}
