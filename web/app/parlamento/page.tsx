import { AvisoParagem } from "@/components/parlamento/AvisoParagem";
import type { Metadata } from "next";
import Link from "@/components/Ligacao";
import { notFound } from "next/navigation";

import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { Deputados } from "@/components/parlamento/Deputados";
import { Hemiciclo } from "@/components/parlamento/Hemiciclo";
import { Homem, Mulher } from "@/components/Pictogramas";
import { Avatar, VotoIcone } from "@/components/parlamento/comum";
import { Votacoes } from "@/components/parlamento/Votacoes";
import { Analise } from "@/components/Analise";
import { DiasPlenario } from "@/components/parlamento/DiasPlenario";
import { Orbita } from "@/components/parlamento/Orbita";
import { Triangulo } from "@/components/parlamento/Triangulo";
import { analiseParlamento, diasDeVotacao, partidosAR, SLUG_GP, votosDesenho } from "@/lib/votosParlamento";
import { PerguntasAoGoverno, Peticoes } from "@/components/parlamento/Escrutinio";
import { PerfilDosDeputados } from "@/components/parlamento/Perfil";
import { DIAS_SEMANA, MESES, diaDaSemana, hojeLisboa } from "@/lib/calendario";
import { dadosAgendaAR, dadosComissoesAR } from "@/lib/agendaAR";
import { pontosAgrupados } from "@/lib/agendaPontos";
import { compararNomes } from "@/lib/ordem";
import { apoio, contasPorGrupo, daEsquerdaParaADireita, dadosEscrutinio, dadosGoverno, dadosParlamento, dadosPerfil, gruposComVotos, pastaDe, pastaDoSecretario, resumoLegislatura, votacoes, type DadosParlamento, type GovernoPortal, type MembroPortal } from "@/lib/parlamento";
import { dataHora } from "@/lib/periodos";
import { semJuntor } from "@/lib/texto";

import "@/components/graficos/graficos.css";
import "./parlamento.css";
import { GrupoChip, SIMBOLO_GP, SimboloGrupo } from "@/components/parlamento/SimboloGrupo";

import { cartaoParlamento } from "@/lib/cartoes/politica";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
export const metadata: Metadata = {
  title: "Parlamento: deputados, iniciativas e votações",
  description: "A Assembleia da República na legislatura atual: o hemiciclo com os deputados de cada grupo parlamentar e de cada círculo, as iniciativas apresentadas e o voto de cada partido em cada votação em plenário.",
  alternates: { canonical: "/parlamento" },
};

const n = (x: number) => x.toLocaleString("pt-PT").replace(/\s/g, " ");
const dataExtensa = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
};

/** Pictogramas dos números da legislatura. */
const ICONES: Record<string, React.ReactNode> = {
  iniciativas: <><path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20z" /><path d="M14 3.5v4h4M10 12h5M10 15.5h5" /></>,
  votacoes: <><path d="M3.5 17a8.5 8.5 0 0 1 17 0" /><path d="M7.5 17a4.5 4.5 0 0 1 9 0" /><path d="M2.5 20.5h19" /></>,
  unanimes: <><circle cx="8" cy="8.5" r="2.5" /><circle cx="16" cy="8.5" r="2.5" /><path d="M3.5 19a4.5 4.5 0 0 1 9 0M11.5 19a4.5 4.5 0 0 1 9 0" /></>,
  leis: <><path d="M6 4.5h10.5a2 2 0 0 1 2 2v13H8a2 2 0 0 1-2-2z" /><path d="M6 17.5a2 2 0 0 1 2-2h10.5M10 8.5h5M10 11.5h3" /></>,
};
function Pictograma({ nome, tamanho = 28 }: { nome: string; tamanho?: number }) {
  return <svg className="numero-icone" width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONES[nome]}</svg>;
}

/**
 * Intensidade do azul de cada célula da matriz. Abaixo de 50 % o texto é escuro; a partir daí é claro e
 * o azul salta para 73 %, para o número se ler bem nos dois casos (contraste de 4,5:1, nos dois temas).
 */
function intensidadeMz(v: number): number {
  return v < 50 ? v : 73 + ((v - 50) * 27) / 50;
}

/** Mulheres primeiro, depois homens: um pictograma por pessoa. */
function PictosSexo({ pessoas }: { pessoas: MembroPortal[] }) {
  const ordem = [...pessoas].sort((a, b) => Number(b.sexo === "F") - Number(a.sexo === "F"));
  return (
    <span className="governo-pictos" aria-hidden="true">
      {ordem.map((m) => (m.sexo === "F" ? <Mulher key={m.id ?? m.nome} className="picto-mulher" /> : <Homem key={m.id ?? m.nome} className="picto-homem" />))}
    </span>
  );
}

/** O Governo em funções, como o Portal do Governo o apresenta. */
function Governo({ g }: { g: GovernoPortal }) {
  const pm = g.membros.find((m) => m.tipo === "pm");
  const ministros = g.membros.filter((m) => m.tipo === "ministro").sort((a, b) => pastaDe(a.cargo).localeCompare(pastaDe(b.cargo), "pt"));
  const secretarios = g.membros.filter((m) => m.tipo === "se");
  const secretariosDe = (area: string) => secretarios.filter((s) => s.area_slug === area).sort((a, b) => pastaDoSecretario(a.cargo).localeCompare(pastaDoSecretario(b.cargo), "pt"));
  const ministras = ministros.filter((m) => m.sexo === "F").length;
  const secretarias = secretarios.filter((m) => m.sexo === "F").length;
  return (
    <div className="governo">
      <div className="governo-topo">
        {pm && (
          <div className="governo-pm">
            <Avatar nome={pm.nome} grupo="GOV" tamanho={112} foto={pm.foto} />
            <div className="governo-pm-texto">
              <span className="governo-cargo">{pm.cargo}</span>
              <a href={pm.url} rel="noopener"><b>{pm.nome}</b></a>
              <span className="governo-nome">{g.nome}{g.inicio && <>, desde <time dateTime={g.inicio}>{dataExtensa(g.inicio)}</time></>}</span>
            </div>
          </div>
        )}
        <dl className="governo-numeros">
          <div>
            <dt>Ministérios</dt>
            <dd>{ministros.length}</dd>
            <dd className="numero-nota governo-sexos">
              <PictosSexo pessoas={ministros} />
              <span aria-hidden="true"><b className="cor-mulheres">{ministras}</b> ministras, <b className="cor-homens">{ministros.length - ministras}</b> ministros</span>
              <span className="sr-only">{`${ministras} ministras e ${ministros.length - ministras} ministros`}</span>
            </dd>
          </div>
          <div>
            <dt>Secretários de Estado</dt>
            <dd>{secretarios.length}</dd>
            <dd className="numero-nota governo-sexos">
              <PictosSexo pessoas={secretarios} />
              <span aria-hidden="true"><b className="cor-mulheres">{secretarias}</b> secretárias, <b className="cor-homens">{secretarios.length - secretarias}</b> secretários</span>
              <span className="sr-only">{`${secretarias} secretárias e ${secretarios.length - secretarias} secretários de Estado`}</span>
            </dd>
          </div>
        </dl>
      </div>
      <ul className="governo-ministerios">
        {ministros.map((m) => {
          const se = secretariosDe(m.area_slug);
          return (
            <li key={m.id ?? m.cargo}>
              <div className="ministro">
                <Avatar nome={m.nome} grupo="GOV" tamanho={64} foto={m.foto} />
                <span className="ministro-texto">
                  <a href={m.url} rel="noopener"><b>{m.nome}</b></a>
                  <span className="ministro-cargo">{m.cargo}</span>
                </span>
              </div>
              {se.length > 0 && (
                <ul className="secretarios" aria-label={`Secretários de Estado: ${m.area}`}>
                  {se.map((s) => (
                    <li key={s.id ?? s.cargo} title={semJuntor(s.cargo)}>
                      <Avatar nome={s.nome} grupo="GOV" tamanho={36} foto={s.foto} />
                      <span>
                        <a href={s.url} rel="noopener">{s.nome}</a>
                        <small>{pastaDoSecretario(s.cargo)}</small>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      {g.saidas.length > 0 && (
        <div className="governo-saidas">
          <h3>Saíram deste Governo</h3>
          <ul>
            {g.saidas.map((m) => (
              <li key={(m.id ?? m.nome) + m.cargo}>
                <Avatar nome={m.nome} grupo="GOV" tamanho={40} foto={m.foto} />
                <span>
                  <b>{m.nome}</b>
                  <small>{m.cargo}{m.fim && <>, até <time dateTime={m.fim}>{dataExtensa(m.fim)}</time></>}</small>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Os cargos da Mesa da Assembleia, por ordem: o Presidente primeiro. */
const CARGOS_MESA = [
  { cargo: "Vice-Presidente", plural: "Vice-presidentes" },
  { cargo: "Secretário", plural: "Secretários" },
  { cargo: "Vice-Secretário", plural: "Vice-secretários" },
];

/** A Mesa da Assembleia: o Presidente da Assembleia da República e quem o acompanha na direção dos trabalhos. */
function Mesa({ deputados, nomes }: { deputados: DadosParlamento["lista_deputados"]; nomes: Record<string, string> }) {
  const par = deputados.find((x) => x.cargo === "Presidente");
  const grupos = CARGOS_MESA.map((c) => ({ ...c, lista: deputados.filter((x) => x.cargo === c.cargo) })).filter((c) => c.lista.length);
  if (!par && !grupos.length) return null;
  return (
    <div className="mesa">
      {par && (
        <div className="governo-pm mesa-par">
          <Avatar nome={par.nome} grupo={par.grupo} tamanho={104} foto={par.foto ? par.id : null} />
          <div className="governo-pm-texto">
            <span className="governo-cargo">Presidente da Assembleia da República</span>
            <b>{par.nome}</b>
            <span className="governo-nome">
              <GrupoChip sigla={par.grupo} nome={nomes[par.grupo]} />{" "}
              {par.cargo_desde && <>desde <time dateTime={par.cargo_desde}>{dataExtensa(par.cargo_desde)}</time></>}
            </span>
          </div>
        </div>
      )}
      <div className="mesa-outros">
        {grupos.map((g) => (
          <div key={g.cargo} className="mesa-grupo">
            <h3>{g.plural}</h3>
            <ul>
              {daEsquerdaParaADireita(g.lista.map((x) => ({ ...x, sigla: x.grupo }))).map((x) => (
                <li key={x.id || x.nome}>
                  <Avatar nome={x.nome} grupo={x.grupo} tamanho={44} foto={x.foto ? x.id : null} />
                  <span><b>{x.nome}</b><GrupoChip sigla={x.grupo} nome={nomes[x.grupo]} /></span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Parlamento() {
  const d = dadosParlamento();
  if (!d) notFound();
  const resumo = resumoLegislatura(d);
  const { grupos: contas, governo } = contasPorGrupo(d);
  const todas = votacoes(d);
  const deputados = d.lista_deputados;
  // Da esquerda para a direita, como nos hemiciclos das eleições
  const grupos = daEsquerdaParaADireita(d.grupos);
  const contasOrd = daEsquerdaParaADireita(contas);
  const partidosDaAR = partidosAR(d);
  const desenho = votosDesenho(d);
  const siglasOrd = grupos.map((g) => g.sigla);
  // Na grelha, só os grupos com votos registados pela AR (um deputado que acabou de ficar não
  // inscrito ainda não tem) e só as percentagens com pelo menos 10 votações
  const comVotos = gruposComVotos(d);
  const siglasMz = siglasOrd.filter((s) => comVotos.has(s));
  const autoresMz = [...siglasMz, "Governo"];
  const gov = dadosGoverno();
  const perfil = dadosPerfil();
  const escrutinio = dadosEscrutinio();
  const cartao = cartaoParlamento();
  const apoios = apoio(d, siglasMz, autoresMz);
  const MIN_VOTACOES = 10;
  const temPoucasMz = siglasMz.some((a, ia) => autoresMz.some((b, ib) => a !== b && apoios.n[ia][ib] < MIN_VOTACOES));
  const ultimaVotacaoMz = d.iniciativas.flatMap((i) => (i.votos ?? []).map((v) => v.data ?? "")).reduce((a, b) => (b > a ? b : a), "");
  // Como se lê, com um exemplo dos próprios dados (a primeira linha com valor na segunda coluna)
  const exemploMz = (() => {
    const v = siglasMz.length > 1 && apoios.n[0][1] >= MIN_VOTACOES ? apoios.pct[0][1] : null;
    return v === null ? null : `Como ler: na linha do ${siglasMz[0]}, a coluna do ${siglasMz[1]} diz que o ${siglasMz[0]} votou a favor de ${Math.round(v)} % das propostas do ${siglasMz[1]}.`;
  })();
  const doTipo = (t: string) => resumo.porTipo.find(([x]) => x === t)?.[1] ?? 0;

  const circulos = Object.entries(
    deputados.reduce<Record<string, number>>((acc, x) => ({ ...acc, [x.circulo]: (acc[x.circulo] ?? 0) + 1 }), {}),
  ).map(([nome, lugares]) => ({ nome, lugares })).sort((a, b) => compararNomes(a.nome, b.nome));

  return (
    <Pagina>
      <div className="pagina-parlamento">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <IconeTema tema="parlamento" tamanho={72} classe="tema-icone" />
          <h1>Parlamento</h1>
          <p className="tema-resumo">
            A Assembleia da República na {d.legislatura.sigla} Legislatura, desde {dataExtensa(d.legislatura.inicio)}: quem lá está, o que
            se propõe e como vota cada grupo.
          </p>
          <p className="parlamento-nota">Dados abertos da Assembleia da República, atualizados a {dataHora(d.atualizado)}.</p>
        </header>
        <AvisoParagem partes={["votacoes", "agenda", "comissoes", "escrutinio", "perfil"]} />

        <section className="parlamento-seccao parlamento-primeira" aria-label="Composição">
          <Hemiciclo grupos={grupos} deputados={deputados} />
        </section>

        <section className="parlamento-seccao" aria-labelledby="p-numeros">
          <TituloSeccao id="p-numeros">A legislatura em números</TituloSeccao>
          <dl className="parlamento-numeros">
            <div>
              <dt><Pictograma nome="iniciativas" />Iniciativas</dt>
              <dd>{n(resumo.iniciativas)}</dd>
              <dd className="numero-nota">{n(doTipo("Projeto de Lei"))} projetos e {n(doTipo("Proposta de Lei"))} propostas de lei</dd>
            </div>
            <div>
              <dt><Pictograma nome="votacoes" />Votações</dt>
              <dd>{n(resumo.votacoes)}</dd>
              <dd className="numero-nota parlamento-par">
                <span title="Aprovadas"><VotoIcone sentido="favor" tamanho={15} />{n(resumo.aprovadas)}</span>
                <span title="Rejeitadas"><VotoIcone sentido="contra" tamanho={15} />{n(resumo.rejeitadas)}</span>
              </dd>
            </div>
            <div>
              <dt><Pictograma nome="unanimes" />Por unanimidade</dt>
              <dd>{n(resumo.unanimes)}</dd>
              <dd className="numero-nota">aprovadas com o voto de todos</dd>
            </div>
            <div>
              <dt><Pictograma nome="leis" />Leis publicadas</dt>
              <dd>{n(resumo.leis)}</dd>
              <dd className="numero-nota">e {n(resumo.resolucoes)} resoluções</dd>
            </div>
          </dl>
        </section>

        <ProximasSessoes />

        <section className="parlamento-seccao" aria-labelledby="p-votacoes">
          <TituloSeccao id="p-votacoes">
            Votações
            <Info sobre="as votações">
              Cada iniciativa votada em plenário, com o resultado e o sentido de voto de cada grupo parlamentar, tal como a Assembleia o
              regista. Quando parte de um grupo vota de outra forma, aparece o número desses deputados (por exemplo, «6 do PSD»). O
              hemiciclo pequeno de cada votação abre o hemiciclo inteiro, deputado a deputado.
            </Info>
          </TituloSeccao>
          {todas.length > 0 && (
            <p className="parlamento-nota votacoes-ultima">
              Última votação nos dados abertos da Assembleia: {dataExtensa(todas.reduce((a, b) => (b.data > a ? b.data : a), todas[0].data))}. A
              Assembleia junta os resultados alguns dias depois de cada sessão.
            </p>
          )}
          <Votacoes iniciais={todas.slice(0, 40)} total={todas.length} grupos={grupos} deputados={deputados} />
        </section>

        <section className="parlamento-seccao" aria-labelledby="p-dias">
          <TituloSeccao id="p-dias">
            O plenário, dia a dia
            <Info sobre="os quadrados"><Ler>Cada coluna é um dia de votações e cada quadradinho é uma votação: para cima, a verde, as aprovadas; para baixo, a vermelho, as rejeitadas. Toque num dia para ver o que se votou.</Ler>Um quadrado por votação, no dia em que se votou: para cima as aprovadas, para baixo as rejeitadas. Os dias sem votações não aparecem.</Info>
          </TituloSeccao>
          <DiasPlenario dias={diasDeVotacao(d)} />
        </section>

        <section className="parlamento-seccao" aria-labelledby="p-analise">
          <TituloSeccao id="p-analise">
            O que as votações dizem
            <Info sobre="esta análise">Frases escritas automaticamente a partir dos registos da Assembleia, com as mesmas regras para todos os partidos.</Info>
          </TituloSeccao>
          <Analise itens={analiseParlamento(d)} />
          <p className="parlamento-nota">Fonte: Assembleia da República, dados abertos.</p>
        </section>

        <section className="parlamento-seccao" aria-labelledby="p-triangulo">
          <TituloSeccao id="p-triangulo">
            O triângulo do voto
            <Info sobre="o triângulo"><Ler>Cada canto é uma forma de votar: a favor, contra ou abstenção. Quanto mais perto está um partido de um canto, mais vezes votou assim. As barras ao lado dão a percentagem de cada um.</Ler>Um partido que votasse sempre a favor estaria no canto direito; sempre contra, no esquerdo; sempre com abstenção, em cima. Contam as votações em plenário em que votou como grupo; as unanimidades contam como votos a favor. Quando dois partidos ficam quase no mesmo sítio, os símbolos afastam-se e um traço liga cada um ao seu lugar exato. Só entram os partidos com dez votações ou mais.</Info>
          </TituloSeccao>
          <Triangulo partidos={partidosDaAR} por={desenho.por} autores={[{ valor: "todos", rotulo: "Todos os autores" }, { valor: "Governo", rotulo: "Governo" }, ...partidosDaAR.map((p) => ({ valor: p.sigla, rotulo: p.nome }))]} />
          <p className="parlamento-nota">Fonte: Assembleia da República, dados abertos.</p>
        </section>

        <section className="parlamento-seccao" aria-labelledby="p-orbita">
          <TituloSeccao id="p-orbita">
            Quem vota com quem
            <Info sobre="a distância"><Ler>O partido escolhido está no centro. Quanto mais perto dele está outro partido, mais vezes votaram da mesma forma. A percentagem é essa parte das votações. Toque noutro partido para o pôr no centro.</Ler>Para cada par de partidos, a parte das votações em que os dois votaram e o fizeram da mesma forma (a favor, contra ou abstenção). As votações por unanimidade ficam de fora, porque nelas todos votam igual. Quanto mais perto do centro, mais vezes votaram como o partido do centro. O ângulo não tem significado.</Info>
          </TituloSeccao>
          <Orbita partidos={partidosDaAR} iguais={desenho.iguais} inicial={[...partidosDaAR].sort((a, b) => b.lugares - a.lugares)[0].sigla} />
          <p className="parlamento-nota">Fonte: Assembleia da República, dados abertos.</p>
        </section>

        <section className="parlamento-seccao" aria-labelledby="p-mesa">
          <TituloSeccao id="p-mesa">
            A Mesa da Assembleia
            <Info sobre="a Mesa">
              O Presidente da Assembleia da República, eleito pelos deputados, dirige os trabalhos com a Mesa: vice-presidentes,
              secretários e vice-secretários, de vários grupos parlamentares. É também quem substitui o Presidente da República, se for
              preciso.
            </Info>
          </TituloSeccao>
          <Mesa deputados={deputados} nomes={Object.fromEntries(d.grupos.map((g) => [g.sigla, g.nome]))} />
        </section>

        <section className="parlamento-seccao" aria-labelledby="p-grupos">
          <TituloSeccao id="p-grupos">
            Os grupos parlamentares
            <Info sobre="as contas por grupo"><Ler>Cada linha é um partido. As três percentagens dizem como votou: a favor, abstenção e contra.</Ler>Iniciativas: as de que o grupo é autor, sozinho ou com outros, e quantas foram aprovadas na última votação em plenário.
              Como votou: a parte das {n(resumo.votacoes)} votações em que o grupo votou a favor, se absteve ou votou contra (as
              votações por unanimidade contam como votos a favor dos grupos presentes).
            </Info>
          </TituloSeccao>
          <p className="gt-legenda-movel" aria-hidden="true">
            Como votou: <VotoIcone sentido="favor" tamanho={14} comTexto /> <VotoIcone sentido="abstencao" tamanho={14} comTexto /> <VotoIcone sentido="contra" tamanho={14} comTexto />
          </p>
          <div className="gt-caixa">
            <table className="gt">
              <thead>
                <tr>
                  <th scope="col">Da esquerda para a direita</th>
                  <th scope="col" className="gt-col-num">Deputados</th>
                  <th scope="col" className="gt-col-num">Iniciativas</th>
                  <th scope="col" className="gt-col-voto">
                    <span className="gt-legenda">
                      Como votou
                      <span><VotoIcone sentido="favor" tamanho={14} /><VotoIcone sentido="abstencao" tamanho={14} /><VotoIcone sentido="contra" tamanho={14} /></span>
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {contasOrd.map((g) => {
                  const total = g.favor + g.abstencao + g.contra || 1;
                  const p = (x: number) => (x / total) * 100;
                  return (
                    <tr key={g.sigla} data-gp={g.sigla}>
                      <th scope="row">
                        <span className="gt-grupo"><SimboloGrupo sigla={g.sigla} altura={18} /><b>{SLUG_GP[g.sigla] && comVotos.has(g.sigla) ? <Link href={`/parlamento/${SLUG_GP[g.sigla]}`}>{g.sigla}</Link> : g.sigla}</b><span>{g.nome}</span></span>
                      </th>
                      <td className="gt-col-num" data-rotulo="Deputados">
                        <span className="gt-lugares"><b>{g.lugares}</b></span>
                      </td>
                      <td className="gt-col-num" data-rotulo="Iniciativas">
                        <b>{n(g.apresentadas)}</b>
                        <small>{n(g.aprovadas)} {g.aprovadas === 1 ? "aprovada" : "aprovadas"}</small>
                      </td>
                      <td className="gt-col-voto">
                        {!comVotos.has(g.sigla) ? <span className="gt-nota">Ainda sem votos registados</span> : (
                        <span className="gt-votos">
                          {([["favor", g.favor], ["abstencao", g.abstencao], ["contra", g.contra]] as const).map(([st, x]) => <span key={st}><VotoIcone sentido={st} tamanho={16} />{Math.round(p(x))}&nbsp;%</span>)}
                        </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                <tr className="gt-governo">
                  <th scope="row"><span className="gt-grupo"><i aria-hidden="true" className="gt-sem-cor" /><b>Governo</b><span>propostas de lei e de resolução</span></span></th>
                  <td className="gt-col-num gt-vazio">–</td>
                  <td className="gt-col-num" data-rotulo="Propostas">
                    <b>{n(governo.apresentadas)}</b>
                    <small>{n(governo.aprovadas)} {governo.aprovadas === 1 ? "aprovada" : "aprovadas"}</small>
                  </td>
                  <td className="gt-col-voto gt-nota">Não vota no Parlamento</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="parlamento-nota">Cada partido tem a sua página, com quem vota, o destino das suas propostas, os deputados e a história eleitoral: {partidosDaAR.map((p, i) => <span key={p.sigla}>{i > 0 && ", "}<Link href={`/parlamento/${p.slug}`}>{p.nome}</Link></span>)}.</p>
        </section>

        {perfil && (
          <section className="parlamento-seccao" aria-labelledby="p-perfil">
            <TituloSeccao id="p-perfil">
              Quem são os deputados
              <Info sobre="os deputados"><Ler>Cada figura é um deputado: as cor de vinho são mulheres e as azuis homens. As barras das idades e dos estudos têm as mulheres à esquerda e os homens à direita. Nas profissões, cada figura volta a ser um deputado.</Ler>Totais do registo biográfico que a Assembleia publica para cada deputado em funções: o sexo, a idade a{" "}
                {dataExtensa(perfil.data_referencia)}, a habilitação mais alta concluída, a profissão declarada (as formas feminina e
                masculina contam juntas) e as legislaturas em que já foi deputado. Sem informação: o deputado não declarou habilitações.
              </Info>
            </TituloSeccao>
            <PerfilDosDeputados p={perfil} grupos={grupos} />
          </section>
        )}

        <section className="parlamento-seccao" aria-labelledby="p-quem">
          <TituloSeccao
            id="p-quem"
            matriz={{
              nota: exemploMz ?? "Cada linha é o partido que vota; cada coluna, o autor das propostas.",
              colunas: autoresMz,
              linhas: siglasMz,
              valores: siglasMz.map((a, ia) => autoresMz.map((b, ib) => (a !== b && apoios.n[ia][ib] >= MIN_VOTACOES ? apoios.pct[ia][ib] : null))),
              simbolos: Object.fromEntries(siglasMz.filter((s) => SIMBOLO_GP[s]).map((s) => [s, SIMBOLO_GP[s]])),
              nomes: { Governo: "Governo" },
              notas: [
                `Votações em plenário da ${d.legislatura.sigla} Legislatura, até ${dataExtensa(ultimaVotacaoMz)}.${temPoucasMz ? ` «–»: menos de ${MIN_VOTACOES} votações.` : ""}`,
                "Percentagens calculadas pelo Lusómetro a partir das votações publicadas pela Assembleia da República.",
              ],
            }}
          >
            Quem vota a favor de quem
            <Info sobre="esta conta"><Ler>Cada linha é o partido que vota e cada coluna é quem fez a proposta. O número é a percentagem de vezes que votou a favor: quanto mais escuro o quadrado, mais apoio. Lê‑se assim: a linha do PS com a coluna do PCP diz quantas propostas do PCP o PS aprovou.</Ler>
              Para cada grupo (nas linhas) e cada autor de propostas (nas colunas), contam-se as votações em plenário das iniciativas
              desse autor em que o grupo votou como grupo. A percentagem é a parte dessas votações em que votou a favor. As votações por
              unanimidade contam como votos a favor; as iniciativas com vários autores contam para cada um deles. Com menos de 10 votações,
              não se mostra a percentagem.
            </Info>
          </TituloSeccao>
          <p className="parlamento-nota mz-nota">
            Cada linha é o grupo que vota; cada coluna, o autor das propostas. {exemploMz}
          </p>
          <div className="mz-caixa" tabIndex={0} role="region" aria-label="Matriz (desliza na horizontal)">
            <div className="mz" style={{ "--k": autoresMz.length } as React.CSSProperties} role="table" aria-label="Percentagem de votos a favor de cada grupo nas propostas de cada autor">
              <div className="mz-linha" role="row">
                <span className="mz-canto" role="columnheader">
                  <span>Propostas de</span>
                  <span>Votos de</span>
                </span>
                {autoresMz.map((s) => (
                  <span key={s} className="mz-topo" role="columnheader" data-gp={s === "Governo" ? "GOV" : s}><SimboloGrupo sigla={s} altura={14} />{s === "Governo" ? "Gov." : s}</span>
                ))}
              </div>
              {siglasMz.map((a, ia) => (
                <div key={a} className="mz-linha" role="row">
                  <span className="mz-lado" role="rowheader" data-gp={a}><SimboloGrupo sigla={a} altura={14} />{a}</span>
                  {autoresMz.map((b, ib) => {
                    const v = apoios.n[ia][ib] >= MIN_VOTACOES ? apoios.pct[ia][ib] : null;
                    if (a === b) return <span key={b} className="mz-c mz-diag" role="cell" data-gp={a} data-simbolo={SIMBOLO_GP[a] ? "" : undefined} aria-label={`${a}: propostas próprias`}>{SIMBOLO_GP[a] && <SimboloGrupo sigla={a} altura={20} />}</span>;
                    return (
                      <span
                        key={b}
                        className="mz-c"
                        role="cell"
                        data-forte={v !== null && v >= 50 ? "" : undefined}
                        data-governo={b === "Governo" ? "" : undefined}
                        style={v === null ? undefined : ({ "--p": `${Math.round(intensidadeMz(v))}%` } as React.CSSProperties)}
                        title={v === null ? undefined : `${a} votou a favor de ${Math.round(v)} % das propostas ${b === "Governo" ? "do Governo" : `do ${b}`} (${n(apoios.n[ia][ib])} votações)`}
                      >
                        {v === null ? "–" : `${Math.round(v)}\u00a0%`}
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          <p className="parlamento-nota mz-pe">
            Votações em plenário da {d.legislatura.sigla} Legislatura, até {dataExtensa(ultimaVotacaoMz)}. Percentagens calculadas pelo Lusómetro a partir
            das votações publicadas pela Assembleia da República.{temPoucasMz ? ` «–»: menos de ${MIN_VOTACOES} votações.` : ""}
          </p>
        </section>

        {gov && (
          <section className="parlamento-seccao" aria-labelledby="p-governo">
            <TituloSeccao id="p-governo">
              O Governo
              <Info sobre="o Governo">
                A composição do Governo, as datas e as fotografias são do <a href={gov.url} rel="noopener">Portal do Governo</a>; os
                secretários de Estado aparecem com o ministério onde o portal os coloca.
              </Info>
            </TituloSeccao>
            <Governo g={gov} />
          </section>
        )}

        {escrutinio && (
          <section className="parlamento-seccao" aria-labelledby="p-perguntas">
            <TituloSeccao id="p-perguntas">
              O Governo responde?
              <Info sobre="as perguntas ao Governo"><Ler>Cada anel é um ministério e a volta toda são as perguntas que recebeu. Verde escuro são as respondidas a tempo, verde claro as respondidas fora do prazo e vermelho as que passaram do prazo sem resposta. O número do meio é a parte respondida a tempo. Em baixo, o tamanho do círculo são as perguntas que cada partido fez.</Ler>Os deputados fazem perguntas escritas ao Governo; o Regimento da Assembleia diz que a resposta não deve exceder{" "}
                {escrutinio.perguntas.prazo} dias, e o prazo pode ser prorrogado. Contam as perguntas desta legislatura e a primeira
                resposta que a Assembleia registou; as retiradas ficam de fora.
              </Info>
            </TituloSeccao>
            <p className="perfil-total"><b>{n(escrutinio.perguntas.total)}</b> perguntas dos deputados ao Governo nesta legislatura.</p>
            <PerguntasAoGoverno e={escrutinio.perguntas} grupos={grupos} />
          </section>
        )}

        {escrutinio && escrutinio.peticoes.total > 0 && (
          <section className="parlamento-seccao" aria-labelledby="p-peticoes">
            <TituloSeccao id="p-peticoes">
              Petições
              <Info sobre="as petições"><Ler>A barra junta as petições pelo número de assinaturas, porque é isso que decide onde são discutidas. Na lista, quanto maior o círculo, mais assinaturas.</Ler>Qualquer pessoa pode apresentar uma petição à Assembleia. Pela lei do direito de petição, as que têm mais de 7500 assinaturas
                são debatidas no plenário e as que têm entre 2501 e 7500 são debatidas na comissão.
              </Info>
            </TituloSeccao>
            <Peticoes e={escrutinio.peticoes} />
          </section>
        )}

        <section className="parlamento-seccao" aria-labelledby="p-deputados">
          <TituloSeccao id="p-deputados">
            Os deputados
          </TituloSeccao>
          <Deputados lista={deputados} circulos={circulos} grupos={grupos} />
        </section>

        <p className="parlamento-fonte">
          <IconeTema tema="fontes" tamanho={18} />
          <span>
            Fontes: <a href={d.url} rel="noopener">Assembleia da República, dados abertos</a> (incluindo o registo biográfico, as perguntas e as petições)
            {gov && <> e <a href={gov.url} rel="noopener">Portal do Governo</a></>}. Fotografias: Assembleia da República (deputados)
            {gov && <> e Portal do Governo (membros do Governo)</>}. Ver também as{" "}
            <Link href="/eleicoes/legislativas">eleições legislativas</Link> e o <Link href="/presidente">Presidente da República</Link>.
          </span>
        </p>
      </div>
    </Pagina>
  );
}

/** As próximas sessões do Plenário (agenda da AR), com o primeiro ponto da ordem do dia. */
function ProximasSessoes() {
  const a = dadosAgendaAR();
  const c = dadosComissoesAR();
  if (!a) return null;
  const hoje = hojeLisboa();
  const proximas = a.eventos.filter((e) => e.tipo === "plenario" && e.data >= hoje).slice(0, 3);
  const comissoes = a.eventos.filter((e) => e.data >= hoje && e.tipo !== "plenario" && e.tipo !== "presidente").length;
  return (
    <section className="parlamento-seccao" aria-labelledby="p-agenda">
      <TituloSeccao id="p-agenda">Na agenda</TituloSeccao>
      {proximas.length > 0 ? (
        <ol className="p-proximas">
          {proximas.map((e) => {
            const [, m, d] = e.data.split("-").map(Number);
            const primeiro = pontosAgrupados(e.pontos ?? [])[0];
            return (
              <li key={`${e.data}-${e.inicio}`}>
                <span className="p-proximas-dia">{DIAS_SEMANA[diaDaSemana(e.data)].replace("-feira", "")}, {d} de {MESES[m - 1]}{e.inicio ? `, ${e.inicio}` : ""}</span>
                <span className="p-proximas-titulo">{primeiro ? primeiro.titulo : "Sessão plenária (ordem do dia por publicar)"}</span>
                {primeiro?.ref && <span className="p-proximas-ref">{primeiro.ref}</span>}
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="parlamento-nota">Sem sessões do Plenário marcadas nos próximos dias.</p>
      )}
      <p className="parlamento-nota">
        {comissoes > 0 && <>E {comissoes} {comissoes === 1 ? "reunião marcada" : "reuniões marcadas"} de comissões e grupos de trabalho{c ? ` (${c.comissoes.length} comissões em funções)` : ""}. </>}
        <Link href="/parlamento/agenda">Agenda da semana e comissões</Link>
      </p>
    </section>
  );
}
