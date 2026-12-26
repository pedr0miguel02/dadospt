"use client";

/**
 * Eleições regionais (Assembleia Legislativa da Madeira e dos Açores): a região, a eleição, o
 * círculo (nos Açores, cada ilha e o círculo de compensação) e o concelho à escolha. O mapa mostra
 * os concelhos da região; a evolução, as eleições da mesma região.
 */
import { useMemo, useState } from "react";

import { candidaturas, dataPorExtenso, diferencas, participacao, pctBrancos, pctNulos, porPartido, totalMandatos, vencedor, type Resultado } from "@/lib/eleicoesCalc";
import { corVar, ordemEspetro, partido } from "@/lib/partidos";

import { ListaPendente, type OpcaoLista } from "../ListaPendente";
import { Seletor } from "../Seletor";
import { Evolucao } from "./Evolucao";
import { Hemiciclo } from "./Hemiciclo";
import { MapaVencedores, type AreaMapa } from "./MapaVencedores";
import { Numeros } from "./Numeros";
import { Simbolos } from "./Pecas";
import { pct, TabelaResultados } from "./Tabela";
import { TituloSeccao } from "@/components/TituloSeccao";

export interface EleicaoRegionalCli {
  id: string;
  regiao: "madeira" | "acores";
  data: string;
  pagina: string;
  total: Resultado;
  circulos?: Record<string, Resultado>;
  concelhos: Record<string, Resultado>;
}

const REGIOES = { madeira: "Madeira", acores: "Açores" } as const;
const ASSEMBLEIA = { madeira: "Assembleia Legislativa da Região Autónoma da Madeira", acores: "Assembleia Legislativa da Região Autónoma dos Açores" };

export function VistaRegional({ eleicoes, concelhos, fonte }: {
  eleicoes: EleicaoRegionalCli[];
  concelhos: { codigo: string; nome: string; slug: string; distrito: string }[];
  fonte: { entidade: string; pagina: string };
}) {
  const [regiao, setRegiao] = useState<"madeira" | "acores">("madeira");
  const daRegiao = eleicoes.filter((e) => e.regiao === regiao);
  const [id, setId] = useState(daRegiao[daRegiao.length - 1]?.id);
  const [circ, setCirc] = useState("R");
  const [concelho, setConcelho] = useState<string | null>(null);

  const e = daRegiao.find((x) => x.id === id) ?? daRegiao[daRegiao.length - 1];
  const i = daRegiao.indexOf(e);
  const ano = e.id.split("-")[1];
  const cods = useMemo(() => concelhos.filter((c) => c.distrito === (regiao === "madeira" ? "30" : "20")), [concelhos, regiao]);
  const nomeConcelho = new Map(cods.map((c) => [c.codigo, c.nome]));

  const mudarRegiao = (r: string) => {
    const reg = r as "madeira" | "acores";
    setRegiao(reg);
    const lista = eleicoes.filter((x) => x.regiao === reg);
    setId(lista[lista.length - 1]?.id);
    setCirc("R");
    setConcelho(null);
  };

  const circValido = circ === "R" || e.circulos?.[circ] ? circ : "R";
  const r = concelho ? e.concelhos[concelho] : circValido === "R" ? e.total : e.circulos![circValido];
  const lugar = concelho ? nomeConcelho.get(concelho) ?? concelho : circValido === "R" ? REGIOES[regiao] : `${e.circulos![circValido].nome}${circValido === "CP" ? "" : " (ilha)"}`;
  const cands = r ? candidaturas(r) : [];
  const nMandatos = r ? totalMandatos(r) : 0;
  const venc = cands[0];

  const opcoesCirc: OpcaoLista[] = [
    { valor: "R", rotulo: `Toda a região (${REGIOES[regiao]})` },
    ...Object.entries(e.circulos ?? {})
      .sort((a, b) => (a[0] === "CP" ? 1 : b[0] === "CP" ? -1 : (a[1].nome ?? a[0]).localeCompare(b[1].nome ?? b[0], "pt")))
      .map(([k, c]) => ({ valor: k, rotulo: k === "CP" ? "Círculo de compensação" : c.nome ?? k, grupo: k === "CP" ? "Compensação" : "Ilhas" })),
  ];
  const opcoesConcelho: OpcaoLista[] = [
    { valor: "", rotulo: "Nenhum (ver o círculo)" },
    ...cods.map((c) => ({ valor: c.codigo, rotulo: c.nome })).sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt")),
  ];

  const areas = useMemo(() => {
    const out: Record<string, AreaMapa> = {};
    for (const [k, rx] of Object.entries(e.concelhos)) {
      const v = vencedor(rx);
      if (v) out[k] = { cores: v.cores, id: v.id, maioria: v.pctValidos > 50, rotulo: `${v.sigla}${v.coligacao ? ` (${v.nome.replace("Coligação ", "")})` : ""}, ${pct(v.pct)} %` };
    }
    return out;
  }, [e]);
  const legenda = [...new Set(Object.values(areas).map((a) => a.id))].sort((a, b) => ordemEspetro(a) - ordemEspetro(b));
  const [realce, setRealce] = useState<string | null>(null);

  const evolucao = useMemo(() => {
    const porAno = daRegiao.map((x) => porPartido(x.total));
    const ids = [...new Set(porAno.flatMap((p) => p.filter((t) => t.pct >= 1).map((t) => t.id)))].sort((a, b) => ordemEspetro(a) - ordemEspetro(b));
    return {
      series: ids.map((id) => ({ id, nome: partido(id).sigla, cor: corVar(id), valores: porAno.map((p) => p.find((t) => t.id === id)?.pct ?? null) })),
      part: daRegiao.map((x) => participacao(x.total)),
      br: daRegiao.map((x) => pctBrancos(x.total)),
      nu: daRegiao.map((x) => pctNulos(x.total)),
    };
  }, [daRegiao]);
  const anos = daRegiao.map((x) => x.id.split("-")[1]);
  const iAnt = i > 0 ? daRegiao[i - 1] : undefined;
  const rAnt = iAnt ? (concelho ? iAnt.concelhos[concelho] : circValido === "R" ? iAnt.total : iAnt.circulos?.[circValido]) : undefined;

  return (
    <div className="ele">
      <div className="ele-controlos">
        <Seletor legenda="Região" opcoes={[{ valor: "madeira", rotulo: "Madeira" }, { valor: "acores", rotulo: "Açores" }]} valor={regiao} onMudar={mudarRegiao} />
        <ListaPendente rotulo="Eleição" opcoes={[...daRegiao].reverse().map((x) => ({ valor: x.id, rotulo: x.id.split("-")[1] }))} valor={e.id} onMudar={(v) => { setId(v); setConcelho(null); }} />
        {e.circulos && Object.keys(e.circulos).length > 0 && (
          <ListaPendente rotulo="Círculo" opcoes={opcoesCirc} valor={circValido} onMudar={(v) => { setCirc(v); setConcelho(null); }} />
        )}
        <ListaPendente rotulo="Concelho" opcoes={opcoesConcelho} valor={concelho ?? ""} onMudar={(v) => setConcelho(v || null)} procurar />
      </div>

      <section className="ele-seccao" aria-labelledby="ele-resultados">
        <TituloSeccao base="" id="ele-resultados" ler={<>Na tabela, a barra por baixo de cada partido é a percentagem de votos.{nMandatos > 1 ? " No meio círculo, cada ponto é um deputado eleito, com a cor do partido." : ""}</>}>{lugar}, {dataPorExtenso(e.data)}</TituloSeccao>
        {!r || cands.length === 0 ? (
          <p className="ele-lead">Sem resultados para {lugar} nesta eleição.</p>
        ) : (
          <>
            <p className="ele-lead">
              {ASSEMBLEIA[regiao]}. Lista mais votada: <span className="ele-lead-simbolo"><Simbolos ids={venc.partidos.map((q) => q.id)} cores={venc.cores} soSimbolo /></span><strong>{venc.sigla}</strong>{venc.coligacao ? ` (${venc.nome})` : ""}, com {pct(venc.pct, 2)} % dos votos
              {venc.mandatos && nMandatos ? ` e ${venc.mandatos} de ${nMandatos} mandatos` : ""}.
              {circValido === "CP" && " O círculo de compensação reparte deputados pelas listas com os votos de todas as ilhas."}
            </p>
            {nMandatos <= 1 && <Numeros r={r} anterior={rAnt} rotuloAnterior={iAnt ? iAnt.id.split("-")[1] : undefined} />}
            <div className={`ele-resultados${nMandatos > 1 ? "" : " so-tabela"}`}>
              <div className="ele-tabela-rolar" tabIndex={0} role="region" aria-label="Tabela (desliza na horizontal)">
                <TabelaResultados cands={cands} legenda={`Resultados em ${lugar}, ${ano}`} mostrarMandatos={nMandatos > 0} onEscolher={setRealce} escolhido={realce}
                  anteriores={rAnt && iAnt ? { rotulo: iAnt.id.split("-")[1], dif: diferencas(cands, rAnt) } : undefined} />
              </div>
              {nMandatos > 1 && (
                <aside className="ele-lado">
                  <Numeros lado r={r} anterior={rAnt} rotuloAnterior={iAnt ? iAnt.id.split("-")[1] : undefined} />
                  <div className="ele-hemiciclo-bloco">
                    <Hemiciclo cands={cands} rotulo={`Distribuição dos ${nMandatos} mandatos: ${cands.filter((x) => x.mandatos).map((x) => `${x.sigla} ${x.mandatos}`).join(", ")}`} />
                    <ul className="ele-legenda">
                      {cands.filter((x) => x.mandatos).map((x) => (
                        <li key={x.sigla}><Simbolos ids={x.partidos.map((q) => q.id)} cores={x.cores} />{x.sigla} <strong>{x.mandatos}</strong></li>
                      ))}
                    </ul>
                  </div>
                </aside>
              )}
            </div>
          </>
        )}
      </section>

      {daRegiao.length > 1 && (
        <section className="ele-seccao" aria-labelledby="ele-evolucao">
          <TituloSeccao base="" id="ele-evolucao" ler={<>Cada linha é um partido e a altura é a percentagem de votos em cada eleição. Quando duas linhas se cruzam, um partido ultrapassou o outro. Os gráficos pequenos mostram a participação e os votos em branco e nulos.</>}>Evolução desde {daRegiao[0].id.split("-")[1]}: {REGIOES[regiao]}</TituloSeccao>
          <p className="ele-sub">Votos por partido (%), em toda a região</p>
          <Evolucao rotulos={anos} series={evolucao.series} marcado={i} onMarcar={(k) => setId(daRegiao[k].id)} realce={realce} titulo={`Percentagem dos votos por partido, ${REGIOES[regiao]}`} />
          <div className="ele-multiplos">
            <div>
              <p className="ele-sub">Participação e abstenção (% dos inscritos)</p>
              <Evolucao compacto rotulos={anos} marcado={i} onMarcar={(k) => setId(daRegiao[k].id)} titulo="Participação e abstenção"
                series={[{ id: "part", nome: "Participação", cor: "var(--azulejo)", valores: evolucao.part }, { id: "abst", nome: "Abstenção", cor: "var(--tinta-3)", valores: evolucao.part.map((v) => (v === null ? null : 100 - v)) }]} />
              <ul className="ele-legenda"><li><span className="ele-cor" style={{ background: "var(--azulejo)" }} />Participação</li><li><span className="ele-cor" style={{ background: "var(--tinta-3)" }} />Abstenção</li></ul>
            </div>
            <div>
              <p className="ele-sub">Votos em branco (% dos votantes)</p>
              <Evolucao compacto rotulos={anos} marcado={i} onMarcar={(k) => setId(daRegiao[k].id)} titulo="Votos em branco" series={[{ id: "br", nome: "Brancos", cor: "var(--p-ind1)", valores: evolucao.br }]} />
            </div>
            <div>
              <p className="ele-sub">Votos nulos (% dos votantes)</p>
              <Evolucao compacto rotulos={anos} marcado={i} onMarcar={(k) => setId(daRegiao[k].id)} titulo="Votos nulos" series={[{ id: "nu", nome: "Nulos", cor: "var(--p-ind5)", valores: evolucao.nu }]} />
            </div>
          </div>
        </section>
      )}

      <section className="ele-seccao" aria-labelledby="ele-mapa">
        <TituloSeccao base="" id="ele-mapa" ler={<>A cor é a do partido mais votado em cada concelho, qualquer que seja a diferença de votos. O padrão de pontos indica vitória sem maioria absoluta e as riscas indicam uma coligação. A área no mapa não corresponde ao número de votos.</>}>Lista mais votada em cada concelho, {REGIOES[regiao]} {ano}</TituloSeccao>
        <div className="ele-mapas so-portugal">
          <MapaVencedores nivel="concelho" areas={areas} escolhido={concelho} onEscolher={setConcelho} zoom={cods.map((c) => c.codigo)} titulo={`Mapa: lista mais votada em cada concelho, ${REGIOES[regiao]}, ${ano}`} realce={realce} />
          <div className="ele-mapa-lado">
            <p className="ele-sub">Escolha um partido</p>
            <ul className="ele-pastilhas">
              {legenda.map((id) => (
                <li key={id}>
                  <button type="button" className="ele-pastilha" aria-pressed={realce === id} onClick={() => setRealce(realce === id ? null : id)}>
                    <Simbolos ids={[id]} cores={[corVar(id)]} />{partido(id).sigla}<strong>{Object.values(areas).filter((a) => a.id === id).length}</strong>
                  </button>
                </li>
              ))}
            </ul>
            <p className="ele-nota">Maioria absoluta: mais de metade dos votos no concelho. Escolha um concelho para ver os resultados.</p>
          </div>
        </div>
      </section>

      <section className="ele-seccao ele-notas" aria-labelledby="ele-notas">
        <h2 id="ele-notas">Notas</h2>
        <ul>
          <li>
            Resultados do escrutínio provisório, publicados pelo Ministério da Administração Interna na noite da eleição. Os resultados
            oficiais, apurados depois pela Comissão Nacional de Eleições, podem diferir um pouco.
          </li>
          <li>As percentagens são sobre o total de votantes, como nos resultados do MAI: os votos em branco e os nulos também contam.</li>
          <li>
            A página de resultados eleitorais da Secretaria-Geral do MAI só tem as regionais da Madeira desde 2007 e as dos Açores de 2024:
            as anteriores não são publicadas pelo MAI e por isso não estão incluídas.
          </li>
          <li>Na Madeira há um só círculo, a região inteira. Nos Açores cada ilha é um círculo e há ainda um círculo de compensação.</li>
          <li>Cada partido tem a sua cor. Uma coligação mostra as cores de todos os partidos que a formam. No mapa, fica com a cor do partido que a lidera e faixas com as cores dos parceiros. Nos gráficos, conta no partido que a lidera.</li>
        </ul>
        <p className="ranking-nota">
          Fonte: <a href={e.pagina}>{fonte.entidade}, resultados de {REGIOES[regiao]} {ano}</a>, a partir da <a href={fonte.pagina}>página de resultados eleitorais da Secretaria-Geral do MAI</a>.
        </p>
      </section>
    </div>
  );
}
