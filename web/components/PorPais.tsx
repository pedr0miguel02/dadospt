"use client";

/**
 * Comércio externo por país: um gráfico onde se escolhe um país e se lhe juntam outros, e por
 * baixo a tabela de todos os países no ano escolhido, ordenável pelo valor, pelo nome ou pela
 * variação, com procura e partilha (ligação e imagem).
 *
 * Os principais países também têm valores mensais publicados (o grupo "Por destino" ou "Por
 * país"): nesses, o gráfico mostra os meses e, na frequência anual, o valor anual oficial. Os
 * restantes só têm valores anuais. Blocos como a UE só existem na série mensal.
 */
import { useEffect, useMemo, useState } from "react";

import { Explorador } from "@/components/Explorador";
import { numero } from "@/lib/formato";
import { desenharTabela } from "@/lib/imagemTabela";
import type { GrupoCliente, SerieCliente } from "@/lib/tipos";
import { variacaoSerie, type Variacao as TipoVariacao } from "@/lib/variacao";
import { BandeiraPais } from "./BandeiraPais";
import { EscolherPais } from "./EscolherPais";
import { Partilhar } from "./Partilhar";
import { Sparkline } from "./Sparkline";
import { Variacao } from "./Variacao";
import { ListaEscolha } from "./ListaEscolha";

const INICIAIS = 20;
const ANOS_LINHA = 15;
const SETAS = { sobe: "↑", desce: "↓", estavel: "→" } as const;
type Ordem = "valor" | "nome" | "variacao";
type Sentido = "asc" | "desc";

const codigo = (id: string) => id.slice(id.lastIndexOf(".") + 1);

function semAcentos(t: string): string {
  return t.replaceAll("\u2060", "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function valorEm(s: SerieCliente, ano: string): number | null {
  const p = s.pontos.find((x) => x[0] === ano);
  return p && p[1] !== null ? (p[1] as number) : null;
}

function textoVariacao(v: TipoVariacao): string {
  const sinal = v.direcao === "sobe" ? "+" : v.direcao === "desce" ? "−" : "";
  const fim = v.unidade === "%" ? " %" : v.unidade === "pp" ? " p.p." : "";
  return `${SETAS[v.direcao]} ${sinal}${numero(Math.abs(v.diferenca), v.casas)}${fim}`;
}

/**
 * Uma série por país: a mensal, quando existe, com o valor anual oficial para a frequência
 * anual; senão, a anual.
 */
function juntar(anual: GrupoCliente, mensal: GrupoCliente | null): { series: SerieCliente[]; blocos: Set<string> } {
  const anuais = new Map(anual.series.map((s) => [codigo(s.id), s]));
  const mensais = new Map((mensal?.series ?? []).map((s) => [codigo(s.id), s]));
  const series: SerieCliente[] = [];
  const blocos = new Set<string>();
  for (const [c, m] of mensais) {
    const a = anuais.get(c);
    if (!a) blocos.add(c);
    series.push(a ? { ...m, frequencias: { ...m.frequencias, anual: { serie: a, metodo: null, comoLer: "Valor anual publicado pela fonte." } } } : m);
  }
  for (const [c, a] of anuais) if (!mensais.has(c)) series.push(a);
  return { series, blocos };
}

export function PorPais({ grupo, mensal, unidade, papel, nome }: {
  grupo: GrupoCliente;
  mensal: GrupoCliente | null;
  unidade: string;
  /** "de destino" ou "de origem". */
  papel: string;
  /** Nome do indicador (título da imagem da tabela). */
  nome: string;
}) {
  const series = grupo.series;
  const { series: todas, blocos } = useMemo(() => juntar(grupo, mensal), [grupo, mensal]);
  const porCodigo = useMemo(() => new Map(todas.map((s) => [codigo(s.id), s])), [todas]);

  // Anos com valores, do mais recente para o mais antigo; por omissão, o mais recente em que
  // pelo menos metade dos países já tem valor.
  const anos = useMemo(() => {
    const conta = new Map<string, number>();
    for (const s of series) for (const p of s.pontos) if (p[1] !== null) conta.set(p[0], (conta.get(p[0]) ?? 0) + 1);
    return [...conta.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [series]);
  const maxContagem = Math.max(...anos.map((a) => a[1]));
  const [ano, setAno] = useState(() => (anos.find((a) => a[1] >= maxContagem / 2) ?? anos[0])[0]);
  const [ordem, setOrdem] = useState<Ordem>("valor");
  const [sentido, setSentido] = useState<Sentido>("desc");
  const [procura, setProcura] = useState("");
  const [todos, setTodos] = useState(false);

  const porValor = useMemo(() => series
    .map((s) => ({ s, v: valorEm(s, ano) }))
    .filter((x): x is { s: SerieCliente; v: number } => x.v !== null)
    .sort((a, b) => b.v - a.v), [series, ano]);
  const [escolhido, setEscolhido] = useState<string>(() => codigo(porValor[0]?.s.id ?? todas[0].id));

  // Uma ligação partilhada abre a tabela com o mesmo ano, ordem e país.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const a = q.get("ano");
    if (a && anos.some(([x]) => x === a)) setAno(a);
    const o = q.get("ordenar") as Ordem | null;
    if (o && ["valor", "nome", "variacao"].includes(o)) setOrdem(o);
    const s = q.get("sentido") as Sentido | null;
    if (s === "asc" || s === "desc") setSentido(s);
    const p = q.get("pais");
    if (p && porCodigo.has(p)) setEscolhido(p);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const linhas = useMemo(() => {
    const res = porValor.map((x, k) => {
      const ate = x.s.pontos.filter((p) => p[0] <= ano);
      const corte = String(Number(ano) - ANOS_LINHA);
      const variacao = variacaoSerie({ ...x.s, pontos: ate });
      return {
        ...x,
        posicao: k + 1,
        variacao,
        dif: variacao && !variacao.quebra ? variacao.diferenca : null,
        linha: { ...x.s, pontos: ate.filter((p) => p[0] > corte) },
      };
    });
    const m = sentido === "asc" ? 1 : -1;
    if (ordem === "nome") res.sort((a, b) => m * a.s.rotulo.localeCompare(b.s.rotulo, "pt"));
    else if (ordem === "valor") res.sort((a, b) => m * (a.v - b.v));
    // Sem variação (sem valor no ano anterior) fica sempre no fim.
    else res.sort((a, b) => (a.dif === null ? (b.dif === null ? 0 : 1) : b.dif === null ? -1 : m * (a.dif - b.dif)));
    return res;
  }, [porValor, ano, ordem, sentido]);

  if (!linhas.length) return null;
  const termo = semAcentos(procura.trim());
  const filtradas = termo ? linhas.filter((x) => semAcentos(x.s.rotulo).includes(termo)) : linhas;
  const visiveis = termo || todos ? filtradas : filtradas.slice(0, INICIAIS);
  const maximo = Math.max(...linhas.map((x) => x.v));
  const principal = porCodigo.get(escolhido) ?? todas[0];
  const outras = todas.filter((s) => s !== principal).sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt"));
  const nomeUnidade = unidade.charAt(0).toUpperCase() + unidade.slice(1);

  const ordenar = (o: Ordem) => {
    if (o === ordem) setSentido((s) => (s === "asc" ? "desc" : "asc"));
    else { setOrdem(o); setSentido(o === "nome" ? "asc" : "desc"); }
  };
  const ariaSort = (o: Ordem) => (ordem === o ? (sentido === "asc" ? "ascending" : "descending") : undefined);
  const seta = (o: Ordem) => (ordem === o ? <span className="por-pais-seta" aria-hidden="true">{sentido === "asc" ? "↑" : "↓"}</span> : null);
  const escolher = (c: string) => {
    setEscolhido(c);
    document.getElementById("escolher-pais-bloco")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const descricaoOrdem =
    ordem === "nome" ? (sentido === "asc" ? "por ordem alfabética" : "por ordem alfabética inversa")
    : ordem === "valor" ? (sentido === "desc" ? "do maior para o menor valor" : "do menor para o maior valor")
    : sentido === "desc" ? "da maior para a menor variação face ao ano anterior" : "da menor para a maior variação face ao ano anterior";
  const ligacao = () => {
    const q = new URLSearchParams({ ano, ordenar: ordem, sentido, pais: escolhido });
    return `${window.location.origin}${window.location.pathname}?${q.toString()}#paises`;
  };
  const imagem = () => desenharTabela({
    titulo: `${nome} de Portugal, por país`,
    subtitulo: `Em ${ano}, em ${unidade}, ${descricaoOrdem}${termo ? `, com "${procura.trim()}" no nome` : ""}.`,
    colunaValor: nomeUnidade,
    colunaPais: `País ${papel}`,
    linhas: visiveis.slice(0, 30).map((x) => ({
      posicao: x.posicao, nome: x.s.rotulo.replaceAll("\u2060", ""), valor: numero(x.v, x.s.casas),
      barra: Math.max(x.v, 0) / maximo, variacao: x.variacao && !x.variacao.quebra ? textoVariacao(x.variacao) : null,
    })),
    fonte: `Fonte: ${series[0].fonte.entidade}.`,
    endereco: window.location.host,
  });
  const ficheiro = () => `lusometro-${`${nome} de Portugal por país`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${ano}.png`;

  return (
    <div className="por-pais">
      <div className="por-uls-escolha" id="escolher-pais-bloco">
        <EscolherPais
          rotulo={`País ${papel}`}
          valor={codigo(principal.id)}
          onEscolher={setEscolhido}
          opcoes={[
            ...todas.filter((s) => blocos.has(codigo(s.id))).map((s) => ({ valor: codigo(s.id), rotulo: s.rotulo, grupo: "Blocos e regiões" })),
            ...todas.filter((s) => !blocos.has(codigo(s.id))).sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt"))
              .map((s) => ({ valor: codigo(s.id), rotulo: s.rotulo, grupo: "Países" })),
          ]}
        />
      </div>

      <Explorador
        vistas={[{ rotulo: nomeUnidade, serie: principal, grupos: [{ titulo: "Outros países", series: outras }] }]}
        eventos={[]}
        endereco={false}
        freqInicial="anual"
        tituloGrupo={`${nome} de Portugal, por país`}
      />

      <div className="por-pais-tabela">
        <div className="por-pais-cabeca">
          <h3 className="por-uls-titulo">
            Todos os países {papel} em{" "}
            <label className="sr-only" htmlFor="ano-paises">Ano</label>
            <ListaEscolha id="ano-paises" className="por-pais-ano" rotulo="Ano" valor={ano} onEscolher={(a) => { setAno(a); setTodos(false); }} opcoes={anos.map(([a]) => ({ valor: a, rotulo: a }))} />
          </h3>
          <div className="por-pais-ferramentas">
            <div className="por-pais-procura">
              <label htmlFor="procurar-pais" className="sr-only">Procurar país</label>
              <input id="procurar-pais" type="search" placeholder="Procurar país" value={procura} onChange={(e) => setProcura(e.target.value)} autoComplete="off" />
            </div>
            <Partilhar ligacao={ligacao} imagem={imagem} nomeFicheiro={ficheiro} titulo={`${nome} de Portugal, por país, ${ano}`} objeto="tabela" />
          </div>
        </div>
        <p className="por-pais-conta" aria-live="polite">
          {termo
            ? filtradas.length === 1 ? "1 país encontrado" : `${filtradas.length} países encontrados`
            : `${linhas.length} países ${papel} em ${ano}, ${descricaoOrdem}.`}
        </p>
        <div className="tabela-caixa">
          <table>
            <thead>
              <tr>
                <th scope="col" className="num por-pais-pos">N.º</th>
                <th scope="col" aria-sort={ariaSort("nome")}>
                  <button type="button" className="por-pais-ordem" data-ativa={ordem === "nome" || undefined} onClick={() => ordenar("nome")}>País {papel}{seta("nome")}</button>
                </th>
                <th scope="col" className="num" aria-sort={ariaSort("valor")}>
                  <button type="button" className="por-pais-ordem" data-ativa={ordem === "valor" || undefined} onClick={() => ordenar("valor")}>{nomeUnidade}{seta("valor")}</button>
                </th>
                <th scope="col" className="por-pais-variacao-titulo" aria-sort={ariaSort("variacao")}>
                  <button type="button" className="por-pais-ordem" data-ativa={ordem === "variacao" || undefined} onClick={() => ordenar("variacao")}>Face ao ano anterior{seta("variacao")}</button>
                </th>
                <th scope="col" className="por-pais-linha">Últimos {ANOS_LINHA} anos</th>
              </tr>
            </thead>
            <tbody>
              {visiveis.map(({ s: x, v, posicao, variacao, linha }) => (
                <tr key={x.id} aria-current={codigo(x.id) === codigo(principal.id) || undefined}>
                  <td className="num por-pais-pos">{posicao}</td>
                  <th scope="row">
                    <button type="button" className="por-uls-nome por-pais-nome" onClick={() => escolher(codigo(x.id))}><BandeiraPais pais={codigo(x.id).toUpperCase()} largura={18} />{x.rotulo}</button>
                  </th>
                  <td className="num">
                    <span className="por-uls-valor">
                      <span className="por-uls-trilho" aria-hidden="true">
                        <span className="por-uls-barra" style={{ width: `${Math.max(1, (Math.max(v, 0) / maximo) * 100)}%` }} />
                      </span>
                      <span className="por-uls-num">{numero(v, x.casas)}</span>
                    </span>
                  </td>
                  <td>{variacao ? <Variacao v={variacao} freq={x.freq} curta /> : "sem valor anterior"}</td>
                  <td className="por-pais-linha"><Sparkline serie={linha} largura={110} altura={28} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!termo && filtradas.length > INICIAIS && (
          <button type="button" className="por-pais-mais" onClick={() => setTodos((t) => !t)} aria-expanded={todos}>
            {todos ? `Mostrar só os ${INICIAIS} primeiros` : `Mostrar os ${filtradas.length} países`}
          </button>
        )}
      </div>
    </div>
  );
}
