import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { Analise } from "@/components/Analise";
import { Info, Ler } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { AvisoParagem } from "@/components/parlamento/AvisoParagem";
import { Avatar, Resultado, VotoIcone } from "@/components/parlamento/comum";
import { Orbita } from "@/components/parlamento/Orbita";
import { PercursoEleitoral } from "@/components/parlamento/PercursoEleitoral";
import { SimboloGrupo } from "@/components/parlamento/SimboloGrupo";
import { Triangulo } from "@/components/parlamento/Triangulo";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
import { cartaoPartido } from "@/lib/cartoes/politica";
import { compararNomes } from "@/lib/ordem";
import { dadosParlamento, sentidoDe, urlIniciativa, votacoes } from "@/lib/parlamento";
import { dataHora, dataLonga } from "@/lib/periodos";
import { analisePartido, deAutores, destinoDe, DESTINOS, doPartido, oPartido, partidosAR, percursoEleitoral, votosDesenho } from "@/lib/votosParlamento";

import "@/components/graficos/graficos.css";
import "../parlamento.css";
import "./partido.css";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
export const dynamicParams = false;
export function generateStaticParams() {
  const d = dadosParlamento();
  return d ? partidosAR(d).map((p) => ({ partido: p.slug })) : [];
}
const procurar = async (params: Promise<{ partido: string }>) => { const { partido } = await params; const d = dadosParlamento(); const p = d && partidosAR(d).find((x) => x.slug === partido); return d && p ? { d, p } : null; };

export async function generateMetadata({ params }: { params: Promise<{ partido: string }> }): Promise<Metadata> {
  const x = await procurar(params);
  if (!x) return {};
  return {
    title: x.p.nome.length > 25 ? `${x.p.nome} no Parlamento` : `${x.p.nome} no Parlamento: votações e propostas`,
    description: `Votações ${doPartido(x.p.sigla)} na Assembleia da República, comparação com os outros partidos, resultado das suas propostas, deputados e resultados nas legislativas.`,
    alternates: { canonical: `/parlamento/${x.p.slug}` },
  };
}

export default async function PaginaPartido({ params }: { params: Promise<{ partido: string }> }) {
  const x = await procurar(params);
  if (!x) notFound();
  const { d, p } = x;
  const do_ = doPartido(p.sigla);
  const partidos = partidosAR(d);
  const v = votosDesenho(d);
  const suas = d.iniciativas.filter((i) => i.autores.includes(p.sigla)).sort((a, b) => ((a.entrada ?? "") < (b.entrada ?? "") ? 1 : -1));
  const destinos = DESTINOS.map((k) => ({ ...k, itens: suas.filter((i) => destinoDe(i) === k.chave) }));
  const todas = votacoes(d);
  const recentes = todas.filter((q) => !q.unanime && sentidoDe(q, p.sigla)).slice(0, 10);
  const deputados = d.lista_deputados.filter((q) => q.grupo === p.sigla);
  const circulos = [...new Set(deputados.map((q) => q.circulo))].sort(compararNomes).map((c) => ({ nome: c, lista: deputados.filter((q) => q.circulo === c).sort((a, b) => compararNomes(a.nome, b.nome)) }));
  const percurso = percursoEleitoral(p.sigla);
  const cartao = cartaoPartido(p.sigla);
  const semPropria = percurso.filter((q) => q.pct === null).map((q) => q.ano);
  return (
    <Pagina>
      <div className="pagina-parlamento pagina-partido" data-gp={p.sigla}>
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link><span aria-hidden="true">/</span><Link href="/parlamento">Parlamento</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca parlamento-cabeca">
          <span className="pt-simbolo"><SimboloGrupo sigla={p.sigla} altura={52} /></span>
          <h1>{p.nome}</h1>
          <p className="tema-resumo">
            {p.lugares === 1 ? "Um deputado" : `${n(p.lugares)} deputados`} na Assembleia da República, {n(suas.length)} iniciativas apresentadas e {n(v.por.todos[p.sigla].reduce((t, q) => t + q, 0))} votações
            em plenário na {d.legislatura.sigla} Legislatura, desde {dataLonga(d.legislatura.inicio)}.
          </p>
          <p className="parlamento-nota">Dados abertos da Assembleia da República, atualizados a {dataHora(d.atualizado)}.</p>
          <nav className="pt-outros" aria-label="Outros partidos">{partidos.map((q) => q.sigla === p.sigla ? <span key={q.sigla} aria-current="page" title={q.nome}><SimboloGrupo sigla={q.sigla} altura={20} /><span className="sr-only">{q.nome}</span></span> : <Link key={q.sigla} href={`/parlamento/${q.slug}`} title={q.nome}><SimboloGrupo sigla={q.sigla} altura={20} /><span className="sr-only">{q.nome}</span></Link>)}</nav>
        </header>
        <AvisoParagem partes={["votacoes", "escrutinio", "perfil"]} />

        <section className="parlamento-seccao" aria-labelledby="pt-analise">
          <TituloSeccao id="pt-analise">Principais resultados<Info sobre="esta análise">Textos gerados automaticamente a partir dos registos da Assembleia e dos resultados eleitorais, com as mesmas regras para todos os partidos.</Info></TituloSeccao>
          <Analise itens={analisePartido(d, p.sigla)} />
          <p className="parlamento-nota">Fontes: Assembleia da República e Ministério da Administração Interna.</p>
        </section>

        <section className="parlamento-seccao" aria-labelledby="pt-orbita">
          <TituloSeccao id="pt-orbita">Votos iguais aos dos outros partidos<Info sobre="a distância"><Ler>O partido desta página está no centro. Quanto mais próximo está outro partido, maior a percentagem de votações em que os dois votaram da mesma forma.</Ler>São consideradas as votações em que os dois partidos votaram a favor, contra ou se abstiveram, sem as votações por unanimidade. O ângulo não tem significado.</Info></TituloSeccao>
          <Orbita partidos={partidos} iguais={v.iguais} inicial={p.sigla} fixo />
          <p className="parlamento-nota">Fonte: Assembleia da República, dados abertos.</p>
        </section>

        <section className="parlamento-seccao" aria-labelledby="pt-destino">
          <TituloSeccao id="pt-destino">Resultado das propostas<Info sobre="os quadrados"><Ler>Cada quadrado é uma proposta do partido: verde se foi aprovada, vermelho se foi rejeitada e cinzento se ainda não foi votada. Toque num quadrado para abrir a proposta.</Ler>Um quadrado por iniciativa {do_}, sozinho ou com outros autores: projetos de lei e de resolução, apreciações e outras. Um projeto aprovado na generalidade ainda vai à comissão e à votação final. Cada quadrado abre a iniciativa na página da Assembleia.</Info></TituloSeccao>
          <div className="pt-destinos">
            {destinos.map((k) => (
              <div key={k.chave} data-d={k.chave}>
                <p><b>{n(k.itens.length)}</b> {k.itens.length === 1 ? k.nome.replace(/das\b/, "da") : k.nome}</p>
                {k.itens.length > 0 && <div className="pt-quadrados">{k.itens.map((i) => <a key={i.id} href={urlIniciativa(i.id)} rel="noopener" title={`${i.tipo} n.º ${i.nr}: ${i.titulo}`} aria-label={`${i.tipo} n.º ${i.nr}: ${i.titulo}`} />)}</div>}
              </div>
            ))}
          </div>
          <p className="parlamento-nota">Fonte: Assembleia da República, dados abertos.</p>
        </section>

        <section className="parlamento-seccao" aria-labelledby="pt-triangulo">
          <TituloSeccao id="pt-triangulo">Votos dos outros partidos nas suas propostas<Info sobre="o triângulo"><Ler>Cada canto é uma forma de votar: a favor, contra ou abstenção. Quanto mais próximo está um partido de um canto, mais frequente foi esse sentido de voto nas propostas do partido desta página. As barras indicam a percentagem.</Ler>São consideradas as votações das propostas {do_}. Inclui apenas os partidos com dez votações ou mais.</Info></TituloSeccao>
          <Triangulo partidos={partidos} por={{ [p.sigla]: v.por[p.sigla] }} autores={[]} inicial={p.sigla} />
          <p className="parlamento-nota">Fonte: Assembleia da República, dados abertos.</p>
        </section>

        {recentes.length > 0 && (
          <section className="parlamento-seccao" aria-labelledby="pt-recentes">
            <TituloSeccao id="pt-recentes">Últimas votações</TituloSeccao>
            <ol className="pt-votos">
              {recentes.map((q) => <li key={q.k}><VotoIcone sentido={sentidoDe(q, p.sigla)!} tamanho={26} /><span><a href={urlIniciativa(q.id)} rel="noopener">{q.titulo}</a><small>{q.tipo} n.º {q.nr}, {deAutores(q.autores)}. {dataLonga(q.data)}</small></span><Resultado resultado={q.resultado} /></li>)}
            </ol>
            <p className="parlamento-nota">Sem as votações por unanimidade. O símbolo é o voto {do_}. <Link href="/parlamento#p-votacoes" data-sem-imagem="">Todas as votações, com filtros</Link></p>
          </section>
        )}

        {percurso.length > 1 && (
          <section className="parlamento-seccao" aria-labelledby="pt-percurso">
            <TituloSeccao id="pt-percurso">Resultados nas legislativas<Info sobre="os resultados"><Ler>Cada círculo é uma eleição: quanto mais alto, maior a percentagem de votos. O número dentro do círculo é o de deputados eleitos.</Ler>Percentagem sobre o total de votantes, como nas páginas das eleições. Uma coligação é atribuída ao partido que a lidera{p.sigla === "PSD" ? " (a AD conta no PSD)" : p.sigla === "PCP" ? " (os resultados do PCP são os da CDU e, antes, os das coligações que liderou)" : ""}.</Info></TituloSeccao>
            <PercursoEleitoral pontos={percurso} sigla={p.sigla} />
            <p className="parlamento-nota">Fonte: Ministério da Administração Interna.{semPropria.length > 0 && ` Sem resultado próprio em ${semPropria.join(", ")}, por não ter concorrido ou por ter integrado uma coligação liderada por outro partido.`} <Link href="/eleicoes/legislativas" data-sem-imagem="">Todas as legislativas</Link></p>
          </section>
        )}

        <section className="parlamento-seccao" aria-labelledby="pt-deputados">
          <TituloSeccao id="pt-deputados">{deputados.length === 1 ? "O deputado" : "Deputados por círculo"}</TituloSeccao>
          <ul className="pt-circulos">
              {circulos.map((c) => <li key={c.nome}><h3>{c.nome} <span>{c.lista.length}</span></h3><ul>{c.lista.map((q) => <li key={q.id || q.nome}><Avatar nome={q.nome} grupo={q.grupo} tamanho={48} foto={q.foto ? q.id : null} /><span>{q.nome}</span></li>)}</ul></li>)}
          </ul>
          <p className="parlamento-nota">Deputados em funções. Fotografias: Assembleia da República.</p>
        </section>
      </div>
    </Pagina>
  );
}
