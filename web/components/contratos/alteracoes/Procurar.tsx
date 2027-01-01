"use client";

/** Todas as alterações desde 2024, com procura e filtros. Só se carregam os trimestres do período escolhido. */
import { useEffect, useMemo, useRef, useState } from "react";

import { CampoCaixa, CampoData, CampoEscolha, CampoProcura, PainelFiltros, type Escolhido } from "@/components/filtros/Filtros";
import { limparTexto, procurador, useFiltros } from "@/components/filtros/useFiltros";
import { MOTIVOS, type LinhaAlteracao, type PacoteAlteracoes } from "@/lib/alteracoesTipos";
import { TIPOS, tipoDe } from "@/lib/concursosTipos";
import { euros, percentagem } from "@/lib/euros";
import { urlBase } from "@/lib/lupaTipos";
import { pedirJson } from "@/lib/pedirJson";

interface Item { l: LinhaAlteracao; p: PacoteAlteracoes; texto: string; g: string }
export interface OpcaoConcelho { codigo: string; nome: string; slug: string; grupo: string }
const INICIO = { q: "", ordem: "recentes", periodo: "3", desde: "", ate: "", motivo: "", ato: "", variacao: "", tipo: "", concelho: "", sobe: "", duvida: "" };
const ORDENS = [{ valor: "recentes", rotulo: "Mais recentes" }, { valor: "euros", rotulo: "Maior aumento (€)" }, { valor: "pct", rotulo: "Maior aumento (%)" }, { valor: "desce", rotulo: "Maior redução (€)" }, { valor: "preco", rotulo: "Maior preço" }, { valor: "vezes", rotulo: "Mais vezes alterado" }];
const PERIODOS = [{ valor: "3", rotulo: "Últimos 3 meses" }, { valor: "12", rotulo: "Últimos 12 meses" }, { valor: "tudo", rotulo: "Desde 2024" }, { valor: "datas", rotulo: "Escolher datas" }];
const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
/** «de X para Y»: por extenso quando os dois, arredondados, ficavam iguais. */
const dePara = (a: number, b: number) => { const [x, y] = [valor(a), valor(b)]; return x !== y ? `de ${x} para ${y}` : `de ${inteiro(a)} para ${inteiro(b)}`; };
const inteiro = (v: number) => `${v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 0 })} €`;
const valor = (v: number) => (Math.abs(v) < 1_000_000 ? `${v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 0 })} €` : euros(v));
const CURTO = new Intl.DateTimeFormat("pt-PT", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" });
const dia = (d: string) => CURTO.format(new Date(`${d}T12:00:00Z`)).replace(/ de /g, " ").replace(".", "");
const menosMeses = (d: string, m: number) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCMonth(x.getUTCMonth() - m); return x.toISOString().slice(0, 10); };
const trimestre = (d: string) => `${d.slice(0, 4)}-t${Math.ceil(Number(d.slice(5, 7)) / 3)}`;

export function Procurar({ trimestres, ate, concelhos }: { trimestres: [string, number][]; ate: string; concelhos: OpcaoConcelho[] }) {
  const { f, mudar, limpar, ativos } = useFiltros(INICIO);
  const [pacotes, setPacotes] = useState<Record<string, Item[]>>({});
  const [erro, setErro] = useState(false);
  const [quantos, setQuantos] = useState(15);
  const pedidos = useRef(new Set<string>());
  const primeiro = `${trimestres[0][0].slice(0, 4)}-01-01`;
  const [de, a] = f.periodo === "datas" ? [f.desde || primeiro, f.ate || ate] : f.periodo === "tudo" ? [primeiro, ate] : [menosMeses(ate, Number(f.periodo) || 3), ate];
  const precisos = useMemo(() => trimestres.map((t) => t[0]).filter((t) => t >= trimestre(de) && t <= trimestre(a)), [trimestres, de, a]);
  useEffect(() => {
    for (const t of precisos) {
      if (pedidos.current.has(t)) continue;
      pedidos.current.add(t);
      pedirJson<PacoteAlteracoes>(`/dados/contratos/alteracoes-${t}.json`).then((p) => {
        const alvo = p.nomes.map((x) => limparTexto(`${x[1]} ${x[0] ?? ""}`));
        setPacotes((x) => ({ ...x, [t]: p.linhas.map((l) => ({ l, p, g: p.fundamentos[l[12]][1], texto: `${limparTexto(l[5])} ${alvo[l[3]]} ${l[4] >= 0 ? alvo[l[4]] : ""} ${l[0]} cpv${l[15]}` })) }));
      }).catch(() => { pedidos.current.delete(t); setErro(true); });
    }
  }, [precisos]);
  const prontos = precisos.filter((t) => pacotes[t]).length;
  const noPeriodo = useMemo(() => [...precisos].reverse().flatMap((t) => pacotes[t] ?? []).filter((i) => i.l[1] >= de && i.l[1] <= a), [precisos, pacotes, de, a]);
  const { lista, porMotivo, porTipo, porAto, duvidas } = useMemo(() => {
    const acha = procurador(f.q);
    const min = Number(f.variacao) / 100;
    const porMotivo = new Map<string, number>(), porTipo = new Map<string, number>(), porAto = new Map<string, number>();
    let duvidas = 0;
    const lista = noPeriodo.filter((i) => {
      const l = i.l;
      if ((f.q && !acha(i.texto)) || (f.concelho && !l[14].includes(f.concelho)) || (f.sobe && l[8] <= l[7]) || (min && !(l[7] > 0 && Math.abs(l[8] / l[7] - 1) >= min))) return false;
      if (l[17] && !f.duvida) { duvidas++; return false; }
      const [m, t, at] = [!f.motivo || i.g === f.motivo, !f.tipo || l[16] === f.tipo, !f.ato || i.p.atos[l[13]] === f.ato];
      if (t && at) porMotivo.set(i.g, (porMotivo.get(i.g) ?? 0) + 1);
      if (m && at) porTipo.set(l[16], (porTipo.get(l[16]) ?? 0) + 1);
      if (m && t) porAto.set(i.p.atos[l[13]], (porAto.get(i.p.atos[l[13]]) ?? 0) + 1);
      return m && t && at;
    });
    const dif = (i: Item) => (i.l[17] ? 0 : i.l[8] - i.l[7]);
    const pct = (i: Item) => (i.l[17] || i.l[7] <= 0 ? 0 : i.l[8] / i.l[7]);
    if (f.ordem === "euros") lista.sort((x, y) => dif(y) - dif(x));
    if (f.ordem === "desce") lista.sort((x, y) => dif(x) - dif(y));
    if (f.ordem === "pct") lista.sort((x, y) => pct(y) - pct(x));
    if (f.ordem === "preco") lista.sort((x, y) => (y.l[17] ? 0 : y.l[8]) - (x.l[17] ? 0 : x.l[8]));
    if (f.ordem === "vezes") lista.sort((x, y) => y.l[11] - x.l[11]);
    return { lista, porMotivo, porTipo, porAto, duvidas };
  }, [noPeriodo, f]);
  const ver = (x: Partial<typeof INICIO>) => { mudar(x); setQuantos(15); };
  const nomes: Partial<Record<keyof typeof INICIO, string>> = {
    q: `«${f.q}»`, periodo: PERIODOS.find((p) => p.valor === f.periodo)?.rotulo, motivo: MOTIVOS[f.motivo]?.nome, ato: f.ato, variacao: `Variação de ${f.variacao} % ou mais`, tipo: tipoDe(f.tipo).nome,
    concelho: concelhos.find((c) => c.codigo === f.concelho)?.nome, sobe: "Só aumentos", duvida: "Com preços por confirmar", desde: f.desde && `Desde ${dia(f.desde)}`, ate: f.ate && `Até ${dia(f.ate)}`,
  };
  const escolhidos: Escolhido[] = ativos.filter((k) => k !== "ordem" && !(k === "periodo" && f.periodo === "datas" && (f.desde || f.ate)) && nomes[k]).map((k) => ({ chave: k, texto: nomes[k]!, tirar: () => ver({ [k]: INICIO[k] }) }));
  const certas = lista.filter((i) => !i.l[17]);
  const mais = certas.reduce((t, i) => t + Math.max(i.l[8] - i.l[7], 0), 0);
  const nomeC = useMemo(() => new Map(concelhos.map((c) => [c.codigo, c.nome])), [concelhos]), slugs = useMemo(() => new Map(concelhos.map((c) => [c.codigo, c.slug])), [concelhos]);
  return (
    <div className="ap">
      <PainelFiltros
        rotulo="Filtros das alterações" escolhidos={escolhidos} aoLimpar={() => { limpar(); setQuantos(15); }}
        procura={<CampoProcura rotulo="Procurar" valor={f.q} exemplo="Objeto, entidade, empresa, NIF ou n.º do contrato" aoMudar={(q) => ver({ q })} />}
        conta={prontos < precisos.length ? (erro ? "Não foi possível carregar todas as alterações." : precisos.length > 2 ? `A carregar as alterações (${prontos} de ${precisos.length} trimestres)…` : "A carregar as alterações…") : <><b>{n(lista.length)} {lista.length === 1 ? "alteração" : "alterações"}</b>{mais > 0 && <>, {euros(mais)} a mais</>}{duvidas > 0 && <>. {n(duvidas)} com o preço por confirmar {duvidas === 1 ? "ficou" : "ficaram"} de fora</>}</>}
      >
        <CampoEscolha rotulo="Ordenar por" valor={f.ordem} opcoes={ORDENS} aoMudar={(ordem) => ver({ ordem })} />
        <CampoEscolha rotulo="Publicadas" valor={f.periodo} opcoes={PERIODOS} aoMudar={(periodo) => ver({ periodo, ...(periodo === "datas" ? {} : { desde: "", ate: "" }) })} />
        {f.periodo === "datas" && <CampoData rotulo="Desde" valor={f.desde} min={primeiro} max={ate} aoMudar={(desde) => ver({ desde })} />}
        {f.periodo === "datas" && <CampoData rotulo="Até" valor={f.ate} min={primeiro} max={ate} aoMudar={(x) => ver({ ate: x })} />}
        <CampoEscolha rotulo="Motivo" valor={f.motivo} opcoes={[{ valor: "", rotulo: "Todos" }, ...Object.entries(MOTIVOS).filter(([k]) => porMotivo.get(k) || f.motivo === k).sort((x, y) => x[1].nome.localeCompare(y[1].nome, "pt")).map(([k, m]) => ({ valor: k, rotulo: m.nome, quantos: porMotivo.get(k) ?? 0 }))]} aoMudar={(motivo) => ver({ motivo })} />
        <CampoEscolha rotulo="Tipo de ato" valor={f.ato} opcoes={[{ valor: "", rotulo: "Todos" }, ...["Acordo entre as partes", "Acto Administrativo", "Decisão Arbitral", "Decisão Judicial"].map((k) => ({ valor: k, rotulo: k.replace("Acto Administrativo", "Ato administrativo").replace("Judicial", "judicial").replace("Arbitral", "arbitral"), quantos: porAto.get(k) ?? 0 }))]} aoMudar={(ato) => ver({ ato })} />
        <CampoEscolha rotulo="Tipo de contrato" valor={f.tipo} opcoes={[{ valor: "", rotulo: "Todos" }, ...TIPOS.filter((t) => porTipo.get(t.chave) || f.tipo === t.chave).map((t) => ({ valor: t.chave, rotulo: t.nome, quantos: porTipo.get(t.chave) ?? 0 }))]} aoMudar={(tipo) => ver({ tipo })} />
        <CampoEscolha rotulo="Variação mínima" valor={f.variacao} opcoes={[{ valor: "", rotulo: "Qualquer" }, ...["10", "25", "50", "100"].map((v) => ({ valor: v, rotulo: `${v} %` }))]} aoMudar={(variacao) => ver({ variacao })} />
        <CampoEscolha rotulo="Concelho de execução" valor={f.concelho} opcoes={[{ valor: "", rotulo: "Todos" }, ...concelhos.map((c) => ({ valor: c.codigo, rotulo: c.nome, grupo: c.grupo }))]} aoMudar={(concelho) => ver({ concelho })} />
        <CampoCaixa rotulo="Só aumentos de preço" valor={!!f.sobe} aoMudar={(v) => ver({ sobe: v ? "1" : "" })} />
        <CampoCaixa rotulo="Mostrar preços por confirmar" valor={!!f.duvida} aoMudar={(v) => ver({ duvida: v ? "1" : "" })} ajuda="Dez vezes acima ou abaixo do que o contrato tinha: quase sempre um engano de registo" />
      </PainelFiltros>
      {lista.length > 0 ? (
        <ol className="al-lista">
          {lista.slice(0, quantos).map(({ l, p, g }, i) => {
            const [e, m] = [p.nomes[l[3]], l[4] >= 0 ? p.nomes[l[4]] : null];
            const dif = l[8] - l[7];
            const prazo = l[9] !== null && l[10] !== null && l[9] !== l[10];
            return (
              <li key={`${l[0]}-${l[11]}`} data-sem-imagem={i > 6 ? "" : undefined}>
                <time dateTime={l[1]}>{dia(l[1])}</time>
                <div className="crc-texto">
                  <a className="crc-objeto" href={urlBase(l[0])} rel="noopener">{l[5] || "Sem descrição"}</a>
                  <p className="al-quem">{e[3] && slugs.get(e[3]) ? <a href={`/concelhos/${slugs.get(e[3])}#contratos-da-camara`}>{e[1]}</a> : e[2] & 1 ? <a href={`/contratos/entidades?nif=${e[0]}`}>{e[1]}</a> : e[1]}, com {m ? (m[2] & 2 ? <a href={`/contratos/entidades?nif=${m[0]}&empresa=1`}>{m[1]}</a> : m[1]) : l[4] === -1 ? "pessoa singular" : l[4] === -3 ? "fornecedor de outro país" : "várias empresas"}</p>
                  <p className="crc-notas">
                    <span title={p.fundamentos[l[12]][0]}><i className={`gc-ponto gc-${MOTIVOS[g].cor}`} />Motivo: {MOTIVOS[g].nome.replace(/^\p{Lu}(?=\p{Ll})/u, (x) => x.toLowerCase())}</span>
                    {prazo && <span className="al-prazo">Prazo: de {n(l[9]!)} para {n(l[10]!)} dias</span>}
                    <span>{l[11]}.ª alteração ao contrato</span>
                    {l[14].length > 0 && <span>{l[14].length > 3 ? `${l[14].length} concelhos` : l[14].map((x) => nomeC.get(x)).join(", ")}</span>}
                  </p>
                </div>
                <div className="al-preco">
                  {l[17] ? <><b className="al-duvida">Preço por confirmar</b><small>registado {valor(l[8])}, antes {valor(l[7])}</small></> : dif === 0 ? <><b className="al-igual">Preço sem alteração</b><small>continua em {valor(l[8])}</small></> : <><b className={dif > 0 ? "al-sobe" : "al-desce"}>Preço {dif > 0 ? "subiu" : "desceu"} {valor(Math.abs(dif))}</b><small>{dif > 0 ? "+" : "−"}{percentagem(Math.abs(dif / l[7]) * 100)}, {dePara(l[7], l[8])}</small></>}
                </div>
              </li>
            );
          })}
        </ol>
      ) : prontos === precisos.length ? <p className="co-vazio">Nenhuma alteração com estes filtros.</p> : <div className="al-espera" />}
      {lista.length > quantos && <button type="button" className="crc-mais" onClick={() => setQuantos(quantos + 25)} data-sem-imagem="">Ver mais {n(Math.min(25, lista.length - quantos))}</button>}
    </div>
  );
}
