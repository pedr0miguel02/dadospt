"use client";

/**
 * Os contratos acabados de publicar: uma fita com os dias, um mapa com os concelhos onde se executam e a lista, com filtros. Ao
 * escolher um concelho, a lista passa a ter também os contratos mais antigos dele (os últimos 25 publicados). O endereço guarda
 * o concelho (?concelho=braga), para se poder partilhar.
 */
import { enderecoAtual, guardarEndereco } from "@/lib/endereco";
import { emLugar } from "@/lib/lugares";
import { useCallback, useEffect, useMemo, useState } from "react";

import { EscolherPais, type OpcaoPais } from "@/components/EscolherPais";
import { MapaZoom } from "@/components/MapaZoom";
import { CampoEscolha, CampoProcura, PainelFiltros, type Escolhido } from "@/components/filtros/Filtros";
import { centro } from "@/lib/desenho";
import { euros } from "@/lib/euros";
import { DIVISOES, GRUPOS } from "@/lib/lupaTipos";
import { geometria as carregar, type Geometria } from "@/lib/mapaTerritorio";
import { concelhosDe, ehDoConcelho, type ContratoRecente, type NomeRecente } from "@/lib/recentesTipos";

import "@/components/graficos/graficos.css";
import { Linhas } from "./Linhas";

export interface ConcelhoRecente { codigo: string; nome: string; slug: string; grupo: string }
interface Pacote { nomes: NomeRecente[]; contratos: ContratoRecente[] }
const TEXTOS = { placeholder: "Todos os concelhos", abrir: "Abrir a lista de concelhos", fechar: "Fechar a lista de concelhos", vazio: "Nenhum concelho com esse nome." };
const SEMANA = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", weekday: "short" });
const LONGO = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const data = (d: string) => new Date(`${d}T12:00:00Z`);
const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const limpar = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const PASSO = 20;
const MINIMOS: [string, string][] = [["20", "20 mil € ou mais"], ["75", "75 mil € ou mais"], ["250", "250 mil € ou mais"], ["1000", "1 M€ ou mais"], ["5000", "5 M€ ou mais"]];

export function Recentes({ inicial, dias, faltam, concelhos }: { inicial: Pacote; dias: [string, number, number][]; faltam: Record<string, number>; concelhos: ConcelhoRecente[] }) {
  const [tudo, setTudo] = useState<Pacote | null>(null);
  const [doLocal, setDoLocal] = useState<{ codigo: string; p: Pacote } | null>(null);
  const [erro, setErro] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [dia, setDia] = useState<string | null>(null);
  const [tipo, setTipo] = useState("");
  const [ordem, setOrdem] = useState<"data" | "valor">("data");
  const [texto, setTexto] = useState("");
  const [area, setArea] = useState("");
  const [minimo, setMinimo] = useState("");
  const [quantos, setQuantos] = useState(12);
  const [geo, setGeo] = useState<Geometria | null>(null);
  const [passa, setPassa] = useState<string | null>(null);
  const mapaDe = useMemo(() => Object.fromEntries(concelhos.map((c) => [c.codigo, { nome: c.nome, slug: c.slug }])), [concelhos]);
  useEffect(() => {
    fetch("/dados/contratos/recentes.json").then((r) => (r.ok ? r.json() : Promise.reject())).then(setTudo).catch(() => setErro(true));
    carregar("concelho", null, false).then(setGeo);
    const s = new URLSearchParams(window.location.search).get("concelho");
    const c = s && concelhos.find((x) => x.slug === s);
    if (c) setCodigo(c.codigo);
  }, [concelhos]);
  useEffect(() => {
    if (!codigo) return;
    let vivo = true;
    fetch(`/dados/contratos/concelho-${codigo}.json`).then((r) => (r.ok ? r.json() : Promise.reject())).then((p: Pacote) => { if (vivo) setDoLocal({ codigo, p }); }).catch(() => { if (vivo) setErro(true); });
    return () => { vivo = false; };
  }, [codigo]);
  const escolher = useCallback((c: string) => {
    setCodigo(c); setQuantos(12); setDia(null);
    const u = enderecoAtual();
    const slug = concelhos.find((x) => x.codigo === c)?.slug;
    if (slug) u.searchParams.set("concelho", slug); else u.searchParams.delete("concelho");
    guardarEndereco(u);
  }, [concelhos]);

  const base: Pacote = codigo && doLocal?.codigo === codigo ? doLocal.p : codigo && tudo ? { nomes: tudo.nomes, contratos: tudo.contratos.filter((c) => ehDoConcelho(c, tudo.nomes, codigo)) } : tudo ?? inicial;
  const pesquisa = useMemo(() => base.nomes.map((x) => limpar(x[1])), [base]);
  const { lista, contas, areas } = useMemo(() => {
    const partes = limpar(texto.trim()).split(/\s+/).filter(Boolean);
    const passaTexto = (c: ContratoRecente) => partes.every((p) => limpar(c[7]).includes(p) || pesquisa[c[3]].includes(p) || (c[4] >= 0 && pesquisa[c[4]].includes(p)) || base.nomes[c[3]][0] === p || (c[4] >= 0 && base.nomes[c[4]][0] === p));
    const comFiltros = (c: ContratoRecente) => (!dia || c[1] === dia) && (!minimo || c[5] >= Number(minimo) * 1000) && (!partes.length || passaTexto(c));
    const areas = new Map<string, number>();
    for (const c of base.contratos) if (comFiltros(c) && (!tipo || c[6] === tipo)) areas.set(c[9], (areas.get(c[9]) ?? 0) + 1);
    const semTipo = base.contratos.filter((c) => comFiltros(c) && (!area || c[9] === area));
    const contas: Record<string, number> = {};
    for (const c of semTipo) contas[c[6]] = (contas[c[6]] ?? 0) + 1;
    const lista = tipo ? semTipo.filter((c) => c[6] === tipo) : semTipo;
    return { lista: ordem === "valor" ? [...lista].sort((a, b) => b[5] - a[5]) : lista, contas, areas };
  }, [base, pesquisa, texto, tipo, dia, ordem, area, minimo]);
  // Quantos contratos há em cada concelho, com os mesmos filtros (menos o do concelho)
  const porConcelho = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of tudo?.contratos ?? []) if ((!dia || c[1] === dia) && (!tipo || c[6] === tipo) && (!area || c[9] === area) && (!minimo || c[5] >= Number(minimo) * 1000)) for (const l of concelhosDe(c, tudo!.nomes)) m.set(l, (m.get(l) ?? 0) + 1);
    return m;
  }, [tudo, dia, tipo, area, minimo]);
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
  const opcoes: OpcaoPais[] = useMemo(() => [{ valor: "", rotulo: "Todos os concelhos", grupo: "Portugal" }, ...concelhos.map((c) => ({ valor: c.codigo, rotulo: c.nome, grupo: c.grupo }))], [concelhos]);
  const soma = lista.reduce((t, c) => t + c[5], 0);
  const maxDia = Math.max(...dias.map((d) => d[2]), 1);
  const a = passa ?? codigo;
  // Um dia que ainda não se acabou de ler no portal não pode parecer completo
  const incompletos = Object.entries(faltam).map(([d, q]) => `${LONGO.format(data(d)).replace(/^[^,]+, /, "")}${q > 0 ? ` (faltam ${n(q)})` : ""}`);
  const porLer = incompletos.length ? `Por acabar de ler: ${incompletos.join(", ").replace(/, ([^,]*)$/, " e $1")}.` : "";
  const escolhido = codigo ? mapaDe[codigo] : null;
  return (
    <div className="rct">
      <ol className="crc-dias" aria-label="Dias de publicação">
        {dias.map(([d, q, v]) => (
          <li key={d}>
            <button type="button" aria-pressed={dia === d} onClick={() => { setDia(dia === d ? null : d); setQuantos(12); }}>
              <span className="crc-bola" aria-hidden="true"><i style={{ width: `${Math.sqrt(v / maxDia) * 100}%` }} /></span>
              <b>{n(q)}<span className="sr-only"> contratos, {euros(v)},</span></b>
              <small>{SEMANA.format(data(d)).replace(".", "")} {Number(d.slice(8))}</small>
            </button>
          </li>
        ))}
      </ol>
      <p className="crc-legenda-dias">O número é o de contratos publicados nesse dia; o tamanho do círculo é o valor. Escolha um dia para ver apenas esses contratos.{porLer && <> {porLer}</>}</p>

      <div className="crc-corpo">
        <div className="crc-mapa">
          <div data-sem-imagem=""><EscolherPais key={codigo} opcoes={opcoes} valor={codigo} onEscolher={escolher} rotulo="Concelho" textos={TEXTOS} classe="escolher-coluna" /></div>
          {geo ? (
            <MapaZoom vista={geo.vista as [number, number, number, number]} max={10} role="group" aria-label="Contratos por concelho de execução">
              {geo.caixas.map((x) => <rect key={x.codigo} x={x.caixa[0]} y={x.caixa[1]} width={x.caixa[2]} height={x.caixa[3]} rx={8} className="crc-caixa" />)}
              {centros.map((f) => <path key={f.codigo} d={f.d} fillRule="evenodd" className={`crc-area${f.codigo === a ? " ativa" : ""}`} onPointerEnter={(ev) => { if (ev.pointerType === "mouse") setPassa(f.codigo); }} onPointerLeave={() => setPassa(null)} onClick={() => escolher(codigo === f.codigo ? "" : f.codigo)} />)}
              <g className="crc-pontos">{centros.filter((f) => porConcelho.get(f.codigo)).sort((x, y) => porConcelho.get(y.codigo)! - porConcelho.get(x.codigo)!).map((f) => <circle key={f.codigo} cx={f.c[0]} cy={f.c[1]} r={Math.max(Math.sqrt(porConcelho.get(f.codigo)! / maxC) * 26, 1.1)} className={f.codigo === a ? "ativo" : undefined} />)}</g>
            </MapaZoom>
          ) : <div className="crc-mapa-espera" />}
          <p className="crc-mapa-nota" aria-live="polite">{a ? <><b>{mapaDe[a]?.nome}</b>: {n(porConcelho.get(a) ?? 0)} {porConcelho.get(a) === 1 ? "contrato" : "contratos"} {dia ? "nesse dia" : `em ${dias.length} dias`}</> : "Toque num concelho para ver os contratos aí executados e os da câmara municipal."}</p>
        </div>

        <div className="crc-lado">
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
            {tudo || codigo ? <><b>{n(lista.length)} {lista.length === 1 ? "contrato" : "contratos"}</b>, {euros(soma)}{escolhido && <> {emLugar(escolhido.nome)}</>}{dia && <>, publicados {LONGO.format(data(dia))}</>}{codigo && !dia && base.contratos.length > 0 && <>, publicados desde {LONGO.format(data(base.contratos[base.contratos.length - 1][1])).replace(/^[^,]+, /, "")} de {base.contratos[base.contratos.length - 1][1].slice(0, 4)}</>}</> : erro ? "Não foi possível carregar todos os contratos; são mostrados os mais recentes." : "A carregar os contratos dos últimos dias…"}
          </p>
          {lista.length > 0 ? <Linhas contratos={lista.slice(0, quantos)} nomes={base.nomes} concelhos={mapaDe} esconder={codigo || undefined} /> : <p className="crc-vazio">Nenhum contrato com estes filtros.</p>}
          {lista.length > quantos && <button type="button" className="crc-mais" onClick={() => setQuantos(quantos + PASSO)} data-sem-imagem="">Ver mais {n(Math.min(PASSO, lista.length - quantos))}</button>}
        </div>
      </div>
    </div>
  );
}
