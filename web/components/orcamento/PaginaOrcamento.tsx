/**
 * Um Orçamento do Estado na Assembleia: a votação da proposta de lei, as propostas de alteração de
 * cada partido, como cada partido votou, quem aprova as propostas de quem e o que foi aprovado.
 */
import { AvisoParagem } from "@/components/parlamento/AvisoParagem";
import Link from "@/components/Ligacao";

import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import { VotoIcone } from "@/components/parlamento/comum";
import { ListaAprovadas } from "@/components/orcamento/ListaAprovadas";
import { OrcamentoNumeros } from "@/components/orcamento/OrcamentoNumeros";
import { MESES } from "@/lib/calendario";
import { dadosOrcamentoEstado, propostaDoOrcamento, type DadosOrcamento, type OrcamentoAno } from "@/lib/orcamento";
import { dadosParlamento, daEsquerdaParaADireita, urlIniciativa } from "@/lib/parlamento";
import { dataHora } from "@/lib/periodos";
import { GrupoChip, SIMBOLO_GP, SimboloGrupo } from "@/components/parlamento/SimboloGrupo";

import { cartaoOrcamento } from "@/lib/cartoes/politica";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, "\u00a0");
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const dataExtensa = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
};
const MIN_VOTACOES = 10;
const FASES: Record<string, string> = { generalidade: "Na generalidade", "final global": "Votação final global" };

export function PaginaOrcamento({ dados, o }: { dados: DadosOrcamento; o: OrcamentoAno }) {
  const par = dadosParlamento();
  const cartao = cartaoOrcamento(o.ano === dados.orcamentos[0]?.ano ? undefined : o.ano);
  const nomes = Object.fromEntries((par?.grupos ?? []).map((g) => [g.sigla, g.nome]));
  const partidos = daEsquerdaParaADireita(o.partidos.filter((p) => p.favor + p.abstencao + p.contra > 0 || p.apresentadas > 0));
  const comVotos = partidos.filter((p) => p.favor + p.abstencao + p.contra >= MIN_VOTACOES).map((p) => p.sigla);
  const comPropostas = partidos.filter((p) => p.apresentadas > 0).map((p) => p.sigla);
  // Partidos que aparecem em menos de metade das votações registadas pela AR: a sua linha conta só essas
  const votacoesDe = (p: (typeof partidos)[number]) => p.favor + p.abstencao + p.contra;
  const totalVotacoes = Math.max(0, ...partidos.map(votacoesDe));
  const notasPoucas = partidos
    .filter((p) => comVotos.includes(p.sigla) && votacoesDe(p) < totalVotacoes / 2)
    .map((p) => `${p.sigla}: votou em ${n(votacoesDe(p))} das ${n(totalVotacoes)} votações registadas pela Assembleia da República, por isso a sua linha tem menos votações.`);
  const ppl = propostaDoOrcamento(o.ano);
  const votos = (ppl?.votos ?? []).filter((v) => FASES[v.fase]);
  const maxTema = Math.max(...o.temas.map((t) => t.apresentadas), 1);
  const outros = dados.orcamentos.filter((x) => x.ano !== o.ano);
  const ultimo = dados.orcamentos[0].ano;
  return (
    <div className="pagina-parlamento pagina-orcamento">
      <div className="caminho-linha">
        <nav aria-label="Localização" className="caminho">
          <Link href="/">Portugal</Link>
          {o.ano !== ultimo && (<><span aria-hidden="true">/</span><Link href="/orcamento">Orçamento do Estado</Link></>)}
        </nav>
        {cartao && <PartilharPagina cartao={cartao} />}
      </div>
      <header className="tema-cabeca parlamento-cabeca">
        <IconeTema tema="orcamento" tamanho={72} classe="tema-icone" />
        <h1>Orçamento do Estado para {o.ano}</h1>
        <p className="tema-resumo">Votos de cada partido no Orçamento e nas {n(o.propostas)} propostas de alteração apresentadas na Assembleia da República.</p>
        {outros.length > 0 && (
          <p className="oe-anos">
            {dados.orcamentos.map((x) => (
              x.ano === o.ano
                ? <span key={x.ano} aria-current="page">{x.ano}</span>
                : <Link key={x.ano} href={x.ano === ultimo ? "/orcamento" : `/orcamento/${x.ano}`}>{x.ano}</Link>
            ))}
          </p>
        )}
        <p className="parlamento-nota">Dados abertos da Assembleia da República, atualizados a {dataHora(dados.atualizado)}.</p>
      </header>
      <AvisoParagem partes={["orcamento", "votacoes"]} />

      {votos.length > 0 && (
        <section className="oe-votacoes" aria-label="Votação da proposta de lei">
          {votos.map((v) => (
            <div key={v.fase} className="oe-votacao">
              <span className="oe-votacao-fase">{FASES[v.fase]}, <time dateTime={v.data}>{dataExtensa(v.data)}</time></span>
              <b className="oe-votacao-resultado">
                <VotoIcone sentido={v.resultado === "Aprovado" ? "favor" : "contra"} tamanho={22} /> {v.resultado}
              </b>
              <dl className="oe-sentidos">
                {(["favor", "abstencao", "contra"] as const).map((s) => (v[s]?.length ?? 0) > 0 && (
                  <div key={s}>
                    <dt><VotoIcone sentido={s} tamanho={15} comTexto /></dt>
                    <dd>{daEsquerdaParaADireita((v[s] ?? []).map((x) => ({ sigla: x }))).map(({ sigla }) => <GrupoChip key={sigla} sigla={sigla} nome={nomes[sigla]} />)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
          {ppl && <p className="parlamento-nota oe-ppl"><a href={urlIniciativa(ppl.id)} rel="noopener">Proposta de Lei n.º {ppl.nr}/{par?.legislatura.sigla} no site da Assembleia</a></p>}
        </section>
      )}

      <dl className="governo-numeros oe-numeros">
        <div><dt>Propostas de alteração</dt><dd>{n(o.propostas)}</dd><dd className="numero-nota">apresentadas pelos deputados</dd></div>
        <div><dt>Aprovadas</dt><dd className="pr-cor-favor">{n(o.aprovadas)}</dd><dd className="numero-nota">{pct(o.aprovadas, o.propostas)}&nbsp;% do total, algumas apenas parcialmente</dd></div>
        <div><dt>Rejeitadas</dt><dd className="pr-cor-contra">{n(o.rejeitadas)}</dd><dd className="numero-nota">{pct(o.rejeitadas, o.propostas)}&nbsp;% do total</dd></div>
        <div><dt>Outras</dt><dd>{n(o.outras)}</dd><dd className="numero-nota">retiradas, não admitidas ou prejudicadas</dd></div>
      </dl>

      {dadosOrcamentoEstado() && <OrcamentoNumeros d={dadosOrcamentoEstado()!} ano={o.ano} />}

      <section className="parlamento-seccao" aria-labelledby="oe-partidos">
        <TituloSeccao id="oe-partidos">
          Propostas e votos de cada partido
          <Info sobre="estas contas"><Ler>À esquerda, a barra clara são as propostas do partido e a parte verde as que foram aprovadas. À direita, a barra são todas as votações: verde a favor, cinzento abstenção, vermelho contra.</Ler>À esquerda, as propostas que cada partido apresentou e quantas foram aprovadas (uma proposta conjunta conta para cada partido).
            À direita, o sentido de voto do partido em todas as votações de propostas de alteração, na comissão e no plenário; as ausências não estão incluídas.
          </Info>
        </TituloSeccao>
        <ul className="oe-partidos">
          {partidos.map((p) => {
            const total = p.favor + p.abstencao + p.contra;
            return (
              <li key={p.sigla}>
                <GrupoChip sigla={p.sigla} nome={nomes[p.sigla]} />
                <span className="oe-apresentou">
                  <span className="oe-aprov-barra" aria-hidden="true"><span style={{ width: `${pct(p.aprovadas, p.apresentadas)}%` }} /></span>
                  <small><b>{n(p.aprovadas)}</b> de {n(p.apresentadas)} {p.apresentadas === 1 ? "aprovada" : "aprovadas"}</small>
                </span>
                {total > 0 ? (
                  <span className="oe-sentido" role="img" aria-label={`${p.sigla}: ${pct(p.favor, total)} % a favor, ${pct(p.abstencao, total)} % abstenção, ${pct(p.contra, total)} % contra, em ${n(total)} votações`}>
                    <span className="oe-sentido-barra" aria-hidden="true">
                      {(["favor", "abstencao", "contra"] as const).map((s) => p[s] > 0 && <span key={s} data-sentido={s} style={{ flexGrow: p[s] }} />)}
                    </span>
                    <small aria-hidden="true">{pct(p.favor, total)}&nbsp;% a favor, {pct(p.contra, total)}&nbsp;% contra{total < 300 ? `, em ${n(total)} votações` : ""}</small>
                  </span>
                ) : <span className="oe-sentido"><small>Sem votações registadas</small></span>}
              </li>
            );
          })}
        </ul>
      </section>

      {comVotos.length > 1 && (
        <section className="parlamento-seccao" aria-labelledby="oe-quem">
          <TituloSeccao
            id="oe-quem"
            matriz={{
              nota: "Em cada linha, a percentagem de vezes que esse partido votou a favor das propostas do partido de cada coluna.",
              colunas: comPropostas,
              linhas: comVotos,
              valores: comVotos.map((a) => comPropostas.map((b) => {
                const c = o.apoio[a]?.[b];
                return a !== b && c && c.n >= MIN_VOTACOES ? (c.favor / c.n) * 100 : null;
              })),
              simbolos: Object.fromEntries([...comVotos, ...comPropostas].filter((s) => SIMBOLO_GP[s]).map((s) => [s, SIMBOLO_GP[s]])),
              notas: [
                `«–»: menos de ${MIN_VOTACOES} votações das propostas desse partido.`,
                ...notasPoucas,
                "Percentagens calculadas pelo Lusómetro a partir das votações publicadas pela Assembleia da República.",
              ],
            }}
          >
            Votos a favor das propostas de cada partido
            <Info sobre="esta conta"><Ler>Cada linha é o partido que vota e cada coluna é o autor da proposta. O número é a percentagem de vezes que votou a favor: quanto mais escuro o quadrado, maior a percentagem.</Ler>
              Para cada partido (nas linhas) e cada autor de propostas (nas colunas), a percentagem das votações das propostas desse autor em que o partido votou a favor. Com menos de {MIN_VOTACOES} votações, a percentagem não é apresentada.
              {notasPoucas.map((t) => ` ${t}`).join("")}
            </Info>
          </TituloSeccao>
          <p className="parlamento-nota mz-nota">Em cada linha, a percentagem de vezes que esse partido votou a favor das propostas do partido de cada coluna.</p>
          <div className="mz-caixa" tabIndex={0} role="region" aria-label="Matriz (desliza na horizontal)">
            <div className="mz" style={{ "--k": comPropostas.length } as React.CSSProperties} role="table" aria-label="Percentagem de votos a favor de cada partido nas propostas de cada autor">
              <div className="mz-linha" role="row">
                <span className="mz-canto" role="columnheader"><span>Propostas de</span><span>Votos de</span></span>
                {comPropostas.map((s) => <span key={s} className="mz-topo" role="columnheader" data-gp={s}><SimboloGrupo sigla={s} altura={14} />{s}</span>)}
              </div>
              {comVotos.map((a) => (
                <div key={a} className="mz-linha" role="row">
                  <span className="mz-lado" role="rowheader" data-gp={a}><SimboloGrupo sigla={a} altura={14} />{a}</span>
                  {comPropostas.map((b) => {
                    if (a === b) return <span key={b} className="mz-c mz-diag" role="cell" data-gp={a} data-simbolo={SIMBOLO_GP[a] ? "" : undefined} aria-label={`${a}: propostas próprias`}>{SIMBOLO_GP[a] && <SimboloGrupo sigla={a} altura={20} />}</span>;
                    const c = o.apoio[a]?.[b];
                    const v = c && c.n >= MIN_VOTACOES ? (c.favor / c.n) * 100 : null;
                    return (
                      <span
                        key={b}
                        className="mz-c"
                        role="cell"
                        data-forte={v !== null && v >= 60 ? "" : undefined}
                        style={v === null ? undefined : ({ "--p": `${Math.round(v)}%` } as React.CSSProperties)}
                        title={v === null ? undefined : `${a} votou a favor de ${Math.round(v)} % das propostas do ${b} (${n(c!.n)} votações)`}
                      >
                        {v === null ? "–" : `${Math.round(v)} %`}
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="parlamento-seccao" aria-labelledby="oe-temas">
        <TituloSeccao id="oe-temas" ler={<>Cada barra é um assunto e o comprimento é o número de propostas de alteração. A parte verde são as aprovadas.</>}>Propostas por tema</TituloSeccao>
        <ul className="oe-temas">
          {o.temas.map((t) => (
            <li key={t.tema}>
              <span className="oe-tema-nome">{t.tema}</span>
              <span className="oe-tema-barra" aria-hidden="true">
                <span style={{ width: `${(t.apresentadas / maxTema) * 100}%` }}><span style={{ width: `${pct(t.aprovadas, t.apresentadas)}%` }} /></span>
              </span>
              <span className="oe-tema-n"><b>{n(t.aprovadas)}</b> de {n(t.apresentadas)}</span>
            </li>
          ))}
        </ul>
        <p className="parlamento-nota"><span className="oe-legenda-aprov" aria-hidden="true" /> aprovadas, entre as propostas apresentadas sobre cada tema (uma proposta pode ter mais de um tema).</p>
      </section>

      <section className="parlamento-seccao" aria-labelledby="oe-aprovadas">
        <TituloSeccao id="oe-aprovadas">
          Propostas aprovadas
          <Info sobre="a lista">
            O título de cada proposta é o que a Assembleia regista: muitas vezes, o artigo da proposta de lei e o assunto. A ligação abre
            o texto da proposta no site da Assembleia.
          </Info>
        </TituloSeccao>
        <ListaAprovadas
          lista={o.lista_aprovadas}
          partidos={daEsquerdaParaADireita(comPropostas.map((s) => ({ sigla: s }))).map((x) => x.sigla)}
          temas={o.temas.map((t) => t.tema).sort((a, b) => a.localeCompare(b, "pt"))}
        />
      </section>

      <p className="parlamento-fonte">
        <IconeTema tema="fontes" tamanho={18} />
        <span>
          Fonte: <a href={dados.url} rel="noopener">Assembleia da República, dados abertos do Orçamento do Estado</a>. A receita, a despesa e
          o saldo das contas públicas estão em <Link href="/temas/financas-publicas">Finanças públicas</Link>. Ver também o{" "}
          <Link href="/parlamento">Parlamento</Link>.
        </span>
      </p>
    </div>
  );
}
