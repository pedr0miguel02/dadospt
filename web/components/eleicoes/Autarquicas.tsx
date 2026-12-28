"use client";

/**
 * Eleições autárquicas: a eleição, o órgão (Câmara Municipal, Assembleia Municipal ou, com um
 * concelho escolhido, Assembleia de Freguesia), o distrito, o concelho e a freguesia à escolha.
 *
 * Sem concelho: o resumo do país ou do distrito (câmaras ganhas por partido, votos somados). Com
 * concelho: os resultados dele e o mais votado em cada freguesia. O mapa mostra o mais votado em cada
 * concelho; carregar num partido mostra só os concelhos que ganhou, e a lista deles. Os anos que não
 * vêm com a página carregam-se quando se escolhem (/dados/eleicoes/autarquicas/<ano>), as freguesias
 * por distrito (/dados/eleicoes/freguesias/autarquicas/<ano>/<distrito>).
 */
import { deLugar } from "@/lib/lugares";
import Link from "@/components/Ligacao";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  candidaturas, dataPorExtenso, diferencas, ganhos, maioriaAbsoluta, somar, totalMandatos, vencedor, type Candidatura, type GanhoPartido,
  type Resultado,
} from "@/lib/eleicoesCalc";
import { corVar, ordemEspetro, partido } from "@/lib/partidos";

import { ListaPendente, type OpcaoLista } from "../ListaPendente";
import { Seletor } from "../Seletor";
import { MapaVencedores, type AreaMapa } from "./MapaVencedores";
import { Freguesias } from "./Nacional";
import { NOMES_CIRCULOS, Numeros } from "./Numeros";
import { Simbolos } from "./Pecas";
import { pct, TabelaResultados } from "./Tabela";
import { TituloSeccao } from "@/components/TituloSeccao";

export interface AnoAutarquicas {
  id: string;
  data: string;
  pagina: string;
  CM: Record<string, Resultado>;
  AM: Record<string, Resultado>;
}

export interface ResumoAno {
  id: string;
  camaras: GanhoPartido[];
}

export interface ConcelhoEle { codigo: string; nome: string; slug: string; distrito: string }

type Orgao = "CM" | "AM" | "AF";
type FregDistrito = Record<string, Partial<Record<Orgao, Record<string, Resultado>>>>;

const NOME_ORGAO: Record<Orgao, string> = { CM: "Câmara Municipal", AM: "Assembleia Municipal", AF: "Assembleia de Freguesia" };
const NOME_ORGAO_PL: Record<Orgao, string> = { CM: "Câmaras Municipais", AM: "Assembleias Municipais", AF: "Assembleias de Freguesia" };

/** Uma linha da tabela para um partido (votos somados de vários concelhos). */
function linhaPartido(id: string, votos: number, pctv: number, mandatos: number, pctValidos: number): Candidatura {
  const p = partido(id);
  return {
    sigla: id === "gce" ? "Grupos de cidadãos" : p.sigla, votos, pct: pctv, pctValidos, mandatos, id, partidos: [p], coligacao: false, gce: id === "gce",
    cor: corVar(id), cores: [corVar(id)], nome: id === "gce" ? "Todos os grupos de cidadãos eleitores somados" : p.id.startsWith("x-") ? "" : p.nome,
  };
}

export function VistaAutarquicas({ inicial, anos, resumos, concelhos, distritos, fonte, comFreguesias, children }: {
  inicial: AnoAutarquicas;
  anos: string[];
  resumos: ResumoAno[];
  concelhos: ConcelhoEle[];
  distritos: { codigo: string; nome: string }[];
  fonte: { entidade: string; pagina: string };
  comFreguesias: string[];
  /** A secção das câmaras que mudaram de partido, antes das notas. */
  children?: React.ReactNode;
}) {
  const [ano, setAno] = useState(inicial.id);
  const [orgao, setOrgao] = useState<Orgao>("CM");
  const [distrito, setDistrito] = useState("PT");
  const [concelho, setConcelho] = useState<string | null>(null);
  const [freguesia, setFreguesia] = useState<string | null>(null);
  const [realce, setRealce] = useState<string | null>(null);
  const [cache, setCache] = useState<Record<string, AnoAutarquicas>>({ [inicial.id]: inicial });
  const [freg, setFreg] = useState<Record<string, FregDistrito>>({});
  const [erro, setErro] = useState(false);

  // Ligações diretas: ?ano=2021&concelho=1106
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const a = q.get("ano");
    const c = q.get("concelho");
    if (a && anos.includes(a)) setAno(a);
    if (c && concelhos.some((x) => x.codigo === c)) setConcelho(c);
  }, [anos, concelhos]);

  useEffect(() => {
    if (cache[ano]) return;
    let vivo = true;
    setErro(false);
    fetch(`/dados/eleicoes/autarquicas/${ano}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: AnoAutarquicas) => { if (vivo) setCache((c) => ({ ...c, [ano]: d })); })
      .catch(() => { if (vivo) setErro(true); });
    return () => { vivo = false; };
  }, [ano, cache]);

  const nomeConcelho = useMemo(() => new Map(concelhos.map((c) => [c.codigo, c])), [concelhos]);
  const nomeDistrito = useMemo(() => new Map(distritos.map((d) => [d.codigo, d.nome])), [distritos]);
  const c = concelho ? nomeConcelho.get(concelho) : undefined;

  // Freguesias do distrito do concelho escolhido
  const temFreg = comFreguesias.includes(ano);
  const chaveFreg = temFreg && c ? `${ano}/${c.distrito}` : null;
  useEffect(() => {
    if (!chaveFreg || freg[chaveFreg]) return;
    let vivo = true;
    fetch(`/dados/eleicoes/freguesias/autarquicas/${chaveFreg}`)
      .then((r) => (r.ok ? r.json() : {}))
      .then((d: FregDistrito) => { if (vivo) setFreg((p) => ({ ...p, [chaveFreg]: d })); })
      .catch(() => { if (vivo) setFreg((p) => ({ ...p, [chaveFreg]: {} })); });
    return () => { vivo = false; };
  }, [chaveFreg, freg]);

  const dados = cache[ano];
  const fregConc = chaveFreg && concelho ? freg[chaveFreg]?.[concelho] : undefined;
  const orgaoValido: Orgao = orgao === "AF" && !fregConc?.AF ? "CM" : orgao;
  const fregsOrgao = fregConc?.[orgaoValido];
  const fregValida = freguesia && fregsOrgao?.[freguesia] ? freguesia : null;
  useEffect(() => { setRealce(null); }, [ano, orgaoValido]);

  const doDistrito = useMemo(
    () => (distrito === "PT" ? null : concelhos.filter((x) => x.distrito === distrito).map((x) => x.codigo)),
    [distrito, concelhos],
  );
  const orgaoMapa: "CM" | "AM" = orgaoValido === "AM" ? "AM" : "CM";
  const resultados = dados?.[orgaoMapa] ?? {};
  const areas = useMemo(() => {
    const out: Record<string, AreaMapa> = {};
    for (const [k, r] of Object.entries(resultados)) {
      const v = vencedor(r);
      if (v) out[k] = { cores: v.cores, id: v.id, maioria: totalMandatos(r) ? maioriaAbsoluta(r) : v.pctValidos > 50, rotulo: `${v.sigla}${v.coligacao ? ` (${v.nome.replace("Coligação ", "")})` : ""}, ${pct(v.pct)} %` };
    }
    return out;
  }, [resultados]);

  // Resumo do país ou do distrito
  const resumo = useMemo(() => {
    const codigos = doDistrito ?? Object.keys(resultados);
    const rs = codigos.map((k) => resultados[k]).filter(Boolean);
    const soma = somar("", rs.map((r) => ({ ...r, votos: Object.fromEntries(candidaturas(r).map((x) => [`${x.id}§${x.sigla}`, x.votos])), mandatos: Object.fromEntries(candidaturas(r).map((x) => [`${x.id}§${x.sigla}`, x.mandatos])), tipos: undefined })));
    const porId = new Map<string, { votos: number; mandatos: number }>();
    for (const [k, v] of Object.entries(soma.votos)) {
      const id = k.split("§")[0];
      const t = porId.get(id) ?? { votos: 0, mandatos: 0 };
      t.votos += v;
      t.mandatos += soma.mandatos?.[k] ?? 0;
      porId.set(id, t);
    }
    const validos = [...porId.values()].reduce((s, x) => s + x.votos, 0);
    const tot = soma.votantes ?? validos;
    const linhas = [...porId.entries()].map(([id, t]) => linhaPartido(id, t.votos, tot ? (100 * t.votos) / tot : 0, t.mandatos, validos ? (100 * t.votos) / validos : 0)).sort((a, b) => b.votos - a.votos);
    return {
      n: rs.length,
      ganhos: ganhos(rs),
      linhas,
      total: { nome: "", votos: {}, inscritos: soma.inscritos, votantes: soma.votantes, brancos: soma.brancos, nulos: soma.nulos } as Resultado,
      comMandatos: rs.some((r) => totalMandatos(r) > 0),
    };
  }, [resultados, doDistrito]);

  // O resultado do concelho (ou da freguesia) escolhido
  const rc: Resultado | undefined = fregValida ? fregsOrgao![fregValida] : concelho ? (orgaoValido === "AF" ? (fregsOrgao ? somar("", Object.values(fregsOrgao)) : undefined) : resultados[concelho]) : undefined;
  const cands = rc ? candidaturas(rc) : [];
  const lugarDistrito = distrito === "PT" ? "Portugal" : distrito === "20" || distrito === "30" ? nomeDistrito.get(distrito) ?? "" : `Distrito ${deLugar(nomeDistrito.get(distrito) ?? "")}`;

  // A anterior eleição no mesmo concelho (diferenças)
  const iAno = anos.indexOf(ano);
  const anoAnt = iAno > 0 ? anos[iAno - 1] : null;
  const rAnt = concelho && !fregValida && orgaoValido !== "AF" && anoAnt ? cache[anoAnt]?.[orgaoValido]?.[concelho] : undefined;
  useEffect(() => {
    if (!concelho || !anoAnt || cache[anoAnt]) return;
    let vivo = true;
    fetch(`/dados/eleicoes/autarquicas/${anoAnt}`).then((r) => (r.ok ? r.json() : null)).then((d: AnoAutarquicas | null) => { if (vivo && d) setCache((x) => ({ ...x, [anoAnt]: d })); }).catch(() => {});
    return () => { vivo = false; };
  }, [concelho, anoAnt, cache]);

  const escolherDistrito = (d: string) => {
    setDistrito(d);
    setRealce(null);
    if (concelho && d !== "PT" && nomeConcelho.get(concelho)?.distrito !== d) { setConcelho(null); setFreguesia(null); }
    if (d === "PT") { setConcelho(null); setFreguesia(null); }
  };
  const escolherConcelho = (k: string | null) => {
    setConcelho(k);
    setFreguesia(null);
    if (k) { const d = nomeConcelho.get(k)?.distrito; if (d && distrito !== "PT" && d !== distrito) setDistrito(d); }
  };

  const opcoesDistrito: OpcaoLista[] = [
    { valor: "PT", rotulo: "Todo o país" },
    ...distritos.filter((d) => !["20", "30"].includes(d.codigo)).map((d) => ({ valor: d.codigo, rotulo: d.nome, grupo: "Distritos" })),
    ...distritos.filter((d) => ["20", "30"].includes(d.codigo)).map((d) => ({ valor: d.codigo, rotulo: d.nome, grupo: "Regiões autónomas" })),
  ];
  const opcoesConcelho: OpcaoLista[] = [
    { valor: "", rotulo: distrito === "PT" ? "Nenhum (o país todo)" : `Nenhum (o distrito todo)` },
    ...concelhos
      .filter((x) => distrito === "PT" || x.distrito === distrito)
      .map((x) => ({ valor: x.codigo, rotulo: x.nome, grupo: distrito === "PT" ? nomeDistrito.get(x.distrito) : undefined }))
      .sort((a, b) => (a.grupo ?? "").localeCompare(b.grupo ?? "", "pt") || a.rotulo.localeCompare(b.rotulo, "pt")),
  ];
  const opcoesFreg: OpcaoLista[] = [
    { valor: "", rotulo: concelho ? "Todas (o concelho)" : "Escolha um concelho" },
    ...Object.keys(fregConc?.CM ?? fregConc?.AF ?? {}).sort((a, b) => a.localeCompare(b, "pt")).map((f) => ({ valor: f, rotulo: f })),
  ];

  // Concelhos ganhos pelo partido realçado
  const ganhosRealce = realce
    ? (doDistrito ?? Object.keys(resultados)).filter((k) => areas[k]?.id === realce).map((k) => nomeConcelho.get(k)).filter((x): x is ConcelhoEle => !!x).sort((a, b) => a.nome.localeCompare(b.nome, "pt"))
    : [];
  const nomeRealce = realce ? (realce === "gce" ? "Grupos de cidadãos" : partido(realce).sigla) : "";

  return (
    <div className="ele">
      <div className="ele-controlos">
        <ListaPendente rotulo="Eleição" opcoes={[...anos].reverse().map((a) => ({ valor: a, rotulo: a }))} valor={ano} onMudar={setAno} />
        <ListaPendente rotulo="Distrito" opcoes={opcoesDistrito} valor={distrito} onMudar={escolherDistrito} procurar />
        <ListaPendente rotulo="Concelho" opcoes={opcoesConcelho} valor={concelho ?? ""} onMudar={(v) => escolherConcelho(v || null)} procurar />
        {temFreg && <ListaPendente rotulo="Freguesia" opcoes={opcoesFreg} valor={fregValida ?? ""} onMudar={(v) => setFreguesia(v || null)} procurar desativada={!fregConc} />}
        <Seletor
          legenda="Órgão"
          opcoes={[
            { valor: "CM", rotulo: "Câmara" },
            { valor: "AM", rotulo: "Assembleia Municipal" },
            ...(fregConc?.AF ? [{ valor: "AF", rotulo: "Assembleia de Freguesia" }] : []),
          ]}
          valor={orgaoValido}
          onMudar={(v) => setOrgao(v as Orgao)}
        />
      </div>

      {!dados ? (
        <p className="ele-lead" aria-live="polite">{erro ? "Não foi possível carregar os resultados deste ano. Tente novamente." : "A carregar os resultados…"}</p>
      ) : (
        <>
          <section className="ele-seccao" aria-labelledby="ele-quadro">
            {concelho && c ? (
              <>
                <header className="ele-cabeca ele-entra" key={`${ano}|${concelho}|${fregValida}|${orgaoValido}`}>
                  <TituloSeccao base="" id="ele-quadro" ler={<>A barra por baixo de cada lista é a percentagem de votos{rc && totalMandatos(rc) ? ", e «Mand.» é o número de mandatos" : ""}. A diferença é em relação às eleições anteriores.</>}>{fregValida ? `Freguesia de ${fregValida}` : `Concelho ${deLugar(c.nome)}`}</TituloSeccao>
                  <p className="ele-cabeca-data">
                    {orgaoValido === "AF" && !fregValida ? "Assembleias de Freguesia (votos somados de todas as freguesias)" : NOME_ORGAO[orgaoValido]}, {dataPorExtenso(dados.data)}.{" "}
                    {fregValida ? `Concelho ${deLugar(c.nome)}.` : NOMES_CIRCULOS[c.distrito] ? (["20", "30"].includes(c.distrito) ? `Região Autónoma ${c.distrito === "20" ? "dos Açores" : "da Madeira"}.` : `Distrito ${deLugar(NOMES_CIRCULOS[c.distrito])}.`) : ""}
                  </p>
                </header>
                {!rc || cands.length === 0 ? (
                  <p className="ele-lead">{fregConc === undefined && orgaoValido === "AF" ? "A carregar as freguesias…" : "Sem resultados."}</p>
                ) : (
                  <>
                    <p className="ele-lead">
                      Mais votada: <strong>{cands[0].sigla}</strong>{cands[0].nome && cands[0].nome !== cands[0].sigla ? ` (${cands[0].nome})` : ""}, com {pct(cands[0].pct, 2)} % dos votos
                      {totalMandatos(rc) ? <> e {cands[0].mandatos} de {totalMandatos(rc)} mandatos{orgaoValido === "AF" && !fregValida ? " em todas as assembleias de freguesia." : maioriaAbsoluta(rc) ? ", com maioria absoluta." : ", sem maioria absoluta."}</> : "."}{" "}
                      {orgaoValido === "CM" && !fregValida && "A lista mais votada elege o presidente da Câmara."}
                      {orgaoValido === "AM" && !fregValida && "Na Assembleia Municipal contam-se só os eleitos diretamente; os presidentes de junta também têm lugar."}
                      {orgaoValido === "AF" && fregValida && "A lista mais votada elege o presidente da Junta de Freguesia."}
                    </p>
                    <Numeros r={rc} anterior={rAnt} rotuloAnterior={rAnt && anoAnt ? anoAnt : undefined} />
                    <div className="ele-tabela-rolar" tabIndex={0} role="group" aria-label="Tabela (desliza na horizontal)">
                      <TabelaResultados
                        cands={cands}
                        legenda={`${fregValida ?? c.nome}, ${NOME_ORGAO[orgaoValido]}, ${ano}`}
                        mostrarMandatos={totalMandatos(rc) > 0}
                        anteriores={rAnt && anoAnt ? { rotulo: anoAnt, dif: diferencas(cands, rAnt) } : undefined}
                      />
                    </div>
                    {!fregValida && (
                      <p className="ele-mais"><Link href={`/concelhos/${c.slug}#eleicoes`}>A Câmara {deLugar(c.nome)} em todas as eleições</Link></p>
                    )}
                  </>
                )}
              </>
            ) : (
              <>
                <header className="ele-cabeca ele-entra" key={`${ano}|${distrito}|${orgaoMapa}`}>
                  <TituloSeccao base="" id="ele-quadro" ler={<>A barra de cima são os {resumo.n} concelhos, divididos pelos partidos que os ganharam. Na tabela, o comprimento da barra é a parte dos votos de cada partido{resumo.comMandatos ? ", e «Mand.» é o número de mandatos" : ""}.</>}>{lugarDistrito}: {distrito === "PT" ? `os ${resumo.n} concelhos` : `os ${resumo.n} concelhos`}</TituloSeccao>
                  <p className="ele-cabeca-data">{NOME_ORGAO_PL[orgaoMapa]}, {dataPorExtenso(dados.data)}. Resultados de todos os concelhos{distrito === "PT" ? " do país" : " do distrito"}, somados.</p>
                </header>
                <div className="ele-resultados">
                  <div>
                    <p className="ele-sub">{orgaoMapa === "CM" ? "Câmaras ganhas" : "Assembleias Municipais ganhas"} por partido</p>
                    <Ganhos ganhos={resumo.ganhos} n={resumo.n} orgao={orgaoMapa} comMandatos={resumo.comMandatos} realce={realce} onRealce={setRealce} />
                  </div>
                  <div>
                    <Numeros lado r={resumo.total} />
                  </div>
                </div>
                <p className="ele-sub">Votos somados por partido</p>
                <div className="ele-tabela-rolar" tabIndex={0} role="group" aria-label="Tabela (desliza na horizontal)">
                  <TabelaResultados cands={resumo.linhas} legenda={`Votos somados por partido, ${lugarDistrito}, ${ano}`} mostrarMandatos={resumo.comMandatos} onEscolher={setRealce} escolhido={realce} rotuloCand="Partido" />
                </div>
                <p className="ele-nota">
                  Soma do Lusómetro sobre os resultados de cada concelho. As coligações contam no partido que as lidera; os grupos de cidadãos eleitores
                  estão todos juntos. Os mandatos são {orgaoMapa === "CM" ? "vereadores" : "membros eleitos diretamente para as assembleias"}.
                  {!resumo.comMandatos && " A página oficial de resultados de 2005 não inclui os mandatos."}
                </p>
              </>
            )}
          </section>

          {concelho && c && !fregValida && fregsOrgao && Object.keys(fregsOrgao).length > 0 && (
            <section className="ele-seccao" aria-labelledby="ele-freg">
              <TituloSeccao base="" id="ele-freg">Freguesias do concelho {deLugar(c.nome)}</TituloSeccao>
              <p className="ele-nota">{orgaoValido === "AF" ? "A lista mais votada para cada Assembleia de Freguesia, que elege o presidente da Junta." : `Os votos para a ${NOME_ORGAO[orgaoValido]} em cada freguesia.`} Escolha uma freguesia para ver os resultados.</p>
              <Freguesias fregs={fregsOrgao} realce={null} chave={(x) => x.id} onEscolher={setFreguesia} />
            </section>
          )}

          <section className="ele-seccao" aria-labelledby="ele-evolucao">
            <TituloSeccao base="" id="ele-evolucao" ler={<>Cada linha é um partido e cada coluna uma eleição. O número indica as câmaras ganhas e, entre parênteses, as ganhas com maioria absoluta.</>}>Câmaras ganhas por partido, {anos[0]} a {anos[anos.length - 1]}</TituloSeccao>
            <TabelaEvolucao resumos={resumos} anos={anos} marcado={ano} />
            <p className="ele-nota">Em todo o país, sozinho ou à frente de uma coligação. Entre parênteses, as câmaras com maioria absoluta (em 2005 esta informação não está disponível, porque a página oficial de resultados não inclui os mandatos).</p>
          </section>

          <section className="ele-seccao" aria-labelledby="ele-mapa">
            <div className="ele-titulo-linha">
              <TituloSeccao base="" id="ele-mapa" ler={<>A cor é a do partido mais votado em cada concelho, qualquer que seja a diferença de votos. O padrão de pontos indica vitória sem maioria absoluta e as riscas indicam uma coligação. A área no mapa não corresponde ao número de votos: muitos concelhos extensos têm pouca população.</>}>{realce ? `Onde ganhou: ${nomeRealce}` : `Mais votado em cada concelho`}, {NOME_ORGAO_PL[orgaoMapa]}, {ano}</TituloSeccao>
              {realce && <button type="button" className="ele-botao" onClick={() => setRealce(null)}>Mostrar todos</button>}
            </div>
            <div className="ele-mapas so-portugal">
              <MapaVencedores
                nivel="concelho"
                areas={areas}
                escolhido={concelho}
                onEscolher={escolherConcelho}
                zoom={doDistrito}
                titulo={`Mapa: mais votado para a ${NOME_ORGAO[orgaoMapa]} em cada concelho, ${ano}`}
                realce={realce}
              />
              <div className="ele-mapa-lado">
                <p className="ele-sub">Escolha um partido</p>
                <ul className="ele-pastilhas">
                  {resumo.ganhos.map((g) => {
                    const p = partido(g.id);
                    return (
                      <li key={g.id}>
                        <button type="button" className="ele-pastilha" aria-pressed={realce === g.id} onClick={() => setRealce(realce === g.id ? null : g.id)}>
                          <Simbolos ids={[g.id]} cores={[corVar(g.id)]} />{g.id === "gce" ? "Grupos de cidadãos" : p.sigla}<strong>{g.total}</strong>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {realce ? (
                  <div className="ele-lista-ganhos">
                    <p><strong>{nomeRealce}</strong> foi o mais votado em {ganhosRealce.length} {ganhosRealce.length === 1 ? "concelho" : "concelhos"}{distrito === "PT" ? "" : ` do distrito`} (sozinho ou à frente de uma coligação):</p>
                    <ul>
                      {ganhosRealce.map((x) => (
                        <li key={x.codigo}><button type="button" className="ele-ligacao" onClick={() => escolherConcelho(x.codigo)}>{x.nome}</button></li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <>
                    <p className="ele-nota">Escolha um partido para ver os concelhos que ganhou, ou um concelho para ver os resultados.</p>
                    {distrito === "PT" && (
                      <PorDistrito distritos={distritos} concelhos={concelhos} resultados={resultados} onEscolher={escolherDistrito} orgao={orgaoMapa} />
                    )}
                  </>
                )}
              </div>
            </div>
          </section>
        </>
      )}

      {children}

      <section className="ele-notas" aria-labelledby="ele-notas">
        <h2 id="ele-notas">Notas</h2>
        <ul>
          <li>
            Resultados do escrutínio provisório, publicados pelo Ministério da Administração Interna na noite da eleição. Os resultados
            oficiais, apurados depois pela Comissão Nacional de Eleições, podem ter pequenas diferenças.
          </li>
          <li>As percentagens são sobre o total de votantes, como nos resultados do MAI: os votos em branco e os nulos também contam.</li>
          <li>
            Cada partido tem a sua cor. Uma coligação mostra as cores de todos os partidos que a formam (por exemplo, «L.PS» com as cores do
            PS e do Livre). No mapa, fica com a cor do partido que a lidera, o de maior peso eleitoral, e faixas com as cores dos parceiros. Nas
            contas por partido, conta no partido que a lidera.
          </li>
          <li>Há resultados por freguesia (também da Assembleia de Freguesia) em todas as eleições; até 2005 são das folhas de cálculo da Secretaria-Geral do MAI.</li>
          <li>De 1976 a 1997 não existe página oficial de resultados: os números são os dos ficheiros que a Secretaria-Geral do MAI publica na sua página de resultados eleitorais.</li>
          <li>Até 2001, só partidos e coligações podiam concorrer às câmaras e às assembleias municipais; os grupos de cidadãos só às assembleias de freguesia.</li>
          <li>Os concelhos criados depois de uma eleição (a Amadora em 1979; Odivelas, Trofa e Vizela em 1998) não têm resultados nas anteriores.</li>
          <li>Até 2013, os resultados do MAI identificam os grupos de cidadãos eleitores só por um número romano (Grupo de cidadãos I, II...), em cada concelho.</li>
          <li>Os resultados do MAI não indicam quais são as candidaturas de grupos de cidadãos antes de 2025: são as que não têm sigla de partido.</li>
        </ul>
        {dados && (
          <p className="ranking-nota">
            Fonte: <a href={dados.pagina}>{fonte.entidade}, resultados de {ano}</a>, a partir da <a href={fonte.pagina}>página de resultados eleitorais da Secretaria-Geral do MAI</a>.
          </p>
        )}
      </section>
    </div>
  );
}

/** Em cada distrito, as câmaras (ou assembleias) ganhas por cada partido: carregar aproxima o mapa. */
function PorDistrito({ distritos, concelhos, resultados, onEscolher, orgao }: {
  distritos: { codigo: string; nome: string }[];
  concelhos: ConcelhoEle[];
  resultados: Record<string, Resultado>;
  onEscolher: (d: string) => void;
  orgao: "CM" | "AM";
}) {
  return (
    <div className="ele-por-distrito">
      <p className="ele-sub">{orgao === "CM" ? "Câmaras" : "Assembleias"} ganhas em cada distrito</p>
      <ul>
        {distritos.map((d) => {
          const gs = ganhos(concelhos.filter((c) => c.distrito === d.codigo).map((c) => resultados[c.codigo]).filter(Boolean));
          const n = gs.reduce((s, g) => s + g.total, 0);
          return (
            <li key={d.codigo}>
              <button type="button" className="ele-por-distrito-item" onClick={() => onEscolher(d.codigo)}
                aria-label={`${d.nome}: ${gs.map((g) => `${g.id === "gce" ? "grupos de cidadãos" : partido(g.id).sigla} ${g.total}`).join(", ")}`}>
                <span className="ele-por-distrito-nome">{d.nome}</span>
                <span className="ele-por-distrito-faixa" aria-hidden="true">
                  {gs.map((g) => <span key={g.id} style={{ flexGrow: g.total, background: corVar(g.id) }} title={`${partido(g.id).sigla}: ${g.total}`} />)}
                </span>
                <span className="ele-por-distrito-n">{n}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Ganhos({ ganhos: gs, n, orgao, comMandatos, realce, onRealce }: {
  ganhos: GanhoPartido[]; n: number; orgao: "CM" | "AM"; comMandatos: boolean; realce: string | null; onRealce: (id: string | null) => void;
}) {
  const nome = (id: string) => (id === "gce" ? "Grupos de cidadãos" : partido(id).sigla);
  return (
    <div className="ele-ganhos">
      <div className="ele-faixa" role="img" aria-label={gs.map((g) => `${nome(g.id)}: ${g.total}`).join(", ")}>
        {gs.map((g) => <span key={g.id} style={{ flexGrow: g.total, background: corVar(g.id), opacity: realce && realce !== g.id ? 0.25 : 1 }} />)}
      </div>
      <ul className="ele-ganhos-lista">
        {gs.map((g) => (
          <li key={g.id} className={realce && realce !== g.id ? "apagado" : undefined}>
            <button type="button" className="ele-ganhos-botao" aria-pressed={realce === g.id} onClick={() => onRealce(realce === g.id ? null : g.id)}>
              <Simbolos ids={[g.id]} cores={[corVar(g.id)]} />
              <span className="ele-ganhos-nome">{nome(g.id)}</span>
              <span className="ele-ganhos-n numero">{g.total}</span>
              <span className="ele-ganhos-detalhe">
                {orgao === "CM" ? (g.total === 1 ? "câmara" : "câmaras") : g.total === 1 ? "assembleia" : "assembleias"}
                {comMandatos && g.maiorias ? `, ${g.maiorias} com maioria absoluta` : ""}
                {g.coligacao ? `, ${g.coligacao} em coligação` : ""}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="ele-nota">{n} concelhos.</p>
    </div>
  );
}

function TabelaEvolucao({ resumos, anos, marcado }: { resumos: ResumoAno[]; anos: string[]; marcado: string }) {
  const ids = [...new Set(resumos.flatMap((r) => r.camaras.map((c) => c.id)))].sort((a, b) => ordemEspetro(a) - ordemEspetro(b));
  const max = Math.max(...resumos.flatMap((r) => r.camaras.map((c) => c.total)), 1);
  // Num ecrã estreito, a tabela abre nas eleições mais recentes
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => { if (caixa.current) caixa.current.scrollLeft = caixa.current.scrollWidth; }, []);
  return (
    <div className="ele-tabela-rolar" ref={caixa} tabIndex={0} role="group" aria-label="Tabela (desliza na horizontal)">
      <table className="ele-tabela ele-evol-tabela">
        <caption className="sr-only">Câmaras ganhas por partido em cada eleição</caption>
        <thead>
          <tr>
            <th scope="col">Partido</th>
            {anos.map((a) => <th key={a} scope="col" className={`ele-num${a === marcado ? " marcado" : ""}`}>{a}</th>)}
          </tr>
        </thead>
        <tbody>
          {ids.map((id) => (
            <tr key={id}>
              <th scope="row"><span className="ele-cand"><Simbolos ids={[id]} cores={[corVar(id)]} /><span className="ele-sigla">{id === "gce" ? "Grupos de cidadãos" : partido(id).sigla}</span></span></th>
              {resumos.map((r) => {
                const c = r.camaras.find((x) => x.id === id);
                const a = r.id;
                return (
                  <td key={a} className={`ele-num${a === marcado ? " marcado" : ""}`}>
                    <span className="ele-mini" aria-hidden="true"><span style={{ width: `${(100 * (c?.total ?? 0)) / max}%`, background: corVar(id) }} /></span>
                    {c ? <>{c.total}{a !== "2005" && <> <span className="ele-maiorias">({c.maiorias})</span></>}</> : "0"}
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
