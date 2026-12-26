/**
 * O corpo da página de um distrito ou de uma região: o que os números dizem, o perfil, os concelhos um a um (mapa, nuvem e
 * matriz), as eleições, as contas das câmaras somadas, a chuva e, no fim, todos os indicadores.
 */
import Link from "@/components/Ligacao";

import { Analise, type Achado } from "@/components/Analise";
import { HistoricoContas } from "@/components/autarquias/HistoricoContas";
import { Info, Ler } from "@/components/Info";
import { AvisosConcelho } from "@/components/meteorologia/AvisosConcelho";
import { PerfilTerritorio } from "@/components/PerfilTerritorio";
import { TituloSeccao } from "@/components/TituloSeccao";
import { historicoDoGrupo } from "@/lib/contasLongas";
import type { PesoPais } from "@/lib/analiseTerritorio";
import { dadosMeteorologia, dadosPrecipitacao } from "@/lib/meteorologia";
import { cssCores } from "@/lib/partidos";
import { petalas, type Medida } from "@/lib/perfis";
import { DISTRITOS, distritoDoConcelho, indicadoresTerritorio, type Concelho, type ValorTerritorio } from "@/lib/territorio";
import { RiscasCalor } from "@/components/clima/RiscasCalor";
import { analiseClima } from "@/lib/analiseTempo";
import { nuts3De, regioesClima } from "@/lib/clima";
import { votoDoGrupo } from "@/lib/votoGrupo";

import { CamarasGrupo } from "./CamarasGrupo";
import { ChuvaGrupo } from "./ChuvaGrupo";
import { Longa } from "./Longa";
import { MapaNuvem } from "./MapaNuvem";
import { MatrizConcelhos } from "./MatrizConcelhos";
import { PesoNoPais } from "./PesoNoPais";
import { RosaPosicoes } from "./RosaPosicoes";
import { VotoGrupo } from "./VotoGrupo";

import "@/components/eleicoes/eleicoes.css";
import "@/app/parlamento/parlamento.css";
import "@/app/contratos/contratos.css";
import "@/app/financas-das-camaras/contas.css";
import "./territorio.css";

export async function PaginaGrupo({ nome, curto, do: doGrupo, no, concelhos, valores, medidas, entre, distrito, analise, pesos }: {
  nome: string;
  /** Nome da coluna da tabela («Açores»). */
  curto: string;
  /** «do distrito de Aveiro», «da Região de Leiria». */
  do: string;
  /** «no distrito de Aveiro». */
  no: string;
  concelhos: Concelho[];
  valores: ValorTerritorio[];
  medidas: Medida[];
  /** «as 26 regiões». */
  entre: string;
  /** Código do distrito, quando a página é de um distrito (o círculo eleitoral das legislativas). */
  distrito: string | null;
  analise: Achado[];
  pesos?: { populacao: number; itens: PesoPais[] } | null;
}) {
  const codigos = concelhos.map((c) => c.codigo);
  const rosa = petalas(valores, medidas);
  const voto = votoDoGrupo(codigos, distrito);
  const contas = historicoDoGrupo(codigos);
  const indicadores = indicadoresTerritorio("concelhos").map((i) => ({ id: i.id, nome: i.nome, temaNome: i.temaNome, tema: i.tema, href: i.href }));
  const chuva = dadosPrecipitacao();
  const comChuva = chuva ? concelhos.filter((c) => chuva.concelhos[c.codigo]) : [];
  const meteo = dadosMeteorologia();
  const seusDistritos = [...new Set(concelhos.map((c) => distritoDoConcelho(c.codigo)))];
  const avisos = meteo?.avisos.filter((a) => seusDistritos.includes(a.regiao)) ?? [];
  const nomesDistritos = seusDistritos.map((d) => DISTRITOS.find((x) => x.codigo === d)!.nome).sort((a, b) => a.localeCompare(b, "pt"));
  const clima = await regioesClima([...new Set(codigos.flatMap((c) => nuts3De(c) ?? []))]);
  const climaPais = clima?.regioes.length ? await regioesClima(["PT"]) : null;
  const regioesDoClima = clima && climaPais ? [...clima.regioes.sort((a, b) => a.nome.localeCompare(b.nome, "pt")), ...climaPais.regioes] : [];
  const lista = concelhos.map((c) => ({ codigo: c.codigo, nome: c.nome, slug: c.slug }));
  return (
    <>
      <style>{cssCores()}</style>
      {analise.length > 2 && (
        <section className="tg-seccao" aria-labelledby="analise">
          <TituloSeccao base="" id="analise">
            Principais resultados
            <Info sobre="esta análise">Textos gerados automaticamente a partir dos dados publicados, com as mesmas regras em todos os territórios. São atualizados com cada novo valor.</Info>
          </TituloSeccao>
          <Analise itens={analise} />
          <p className="ranking-nota">Fontes: INE e Ministério da Administração Interna.</p>
        </section>
      )}

      {rosa.length > 5 && (
        <section className="tg-seccao" aria-labelledby="perfil">
          <TituloSeccao base="" id="perfil" ler={<>Cada pétala é um indicador e a cor é o assunto. Quanto mais comprida, mais alto é o valor deste território entre {entre}. Um valor mais alto não significa um resultado melhor. Toque numa pétala para ver o número.</>}>Perfil {doGrupo}</TituloSeccao>
          <RosaPosicoes petalas={rosa} entre={entre} />
          <p className="ranking-nota">Fonte: INE.</p>
        </section>
      )}

      {pesos && pesos.itens.length > 5 && (
        <section className="tg-seccao" aria-labelledby="peso">
          <TituloSeccao base="" id="peso">
            Peso no total do país
            <Info sobre="os pesos"><Ler>A linha vertical é a percentagem da população do país. Os círculos à direita, a azul, são os indicadores em que este território tem um peso superior ao da sua população; à esquerda, a vermelho, aqueles em que tem um peso inferior.</Ler>Percentagem do total do país {no}, em cada indicador. A escala é logarítmica, para representar valores pequenos e grandes no mesmo gráfico. Cada valor é do ano mais recente publicado.</Info>
          </TituloSeccao>
          <PesoNoPais populacao={pesos.populacao} itens={pesos.itens} />
          <p className="ranking-nota">Fonte: INE. Pesos calculados sobre os totais do país que o INE publica.</p>
        </section>
      )}

      {concelhos.length > 1 && (
        <section className="tg-seccao" aria-labelledby="mapa">
          <TituloSeccao base="" id="mapa" ler={<>Quanto mais escuro o concelho, maior o valor, e as cores comparam com o país todo. Ao lado, cada ponto é um concelho do país, do mais baixo, à esquerda, ao mais alto: os azuis são os deste distrito.</>}>Indicadores por concelho</TituloSeccao>
          <MapaNuvem indicadores={indicadores} inicial="pt.habitacao.vendas-m2" concelhos={lista} nomeGrupo={doGrupo} />
          <p className="ranking-nota">Fontes: INE e IEFP. As cores do mapa comparam com todos os concelhos do país.</p>
        </section>
      )}

      {concelhos.length > 1 && (
        <section className="tg-seccao" aria-labelledby="matriz">
          <TituloSeccao base="" id="matriz">
            Comparação entre concelhos
            <Info sobre="as cores"><Ler>Cada linha é um concelho e cada coluna um indicador. Quanto mais escuro o quadrado, mais alto é o valor entre todos os concelhos do país, o que nem sempre é melhor.</Ler>Em cada coluna, os concelhos do país com valor dividem-se em cinco grupos iguais. O quadrado mais escuro está entre os 20 % com valores mais altos; o mais claro, entre os 20 % com valores mais baixos. Um valor mais alto não significa um resultado melhor.</Info>
          </TituloSeccao>
          <Longa quantos={lista.length}><MatrizConcelhos concelhos={lista} rotulo={`Indicadores dos concelhos ${doGrupo}`} /></Longa>
          <p className="ranking-nota">Fonte: INE.</p>
        </section>
      )}

      {voto && (
        <section className="tg-seccao" aria-labelledby="voto">
          <TituloSeccao base="" id="voto">
            Votos nas eleições legislativas
            <Info sobre="os votos"><Ler>Em cada eleição, a altura de cada cor é a percentagem de votos desse partido. Os valores do ano escolhido estão à direita.</Ler>Percentagens sobre o total de votantes. Uma coligação conta no partido que a lidera (a AD, no PSD). Os partidos estão da esquerda para a direita do espetro, de baixo para cima; os que nunca atingiram 4 % estão agrupados em «Outros».{!distrito && " É a soma dos votos dos concelhos: as regiões não são círculos eleitorais e por isso não elegem deputados."}</Info>
          </TituloSeccao>
          <VotoGrupo dados={voto} nome={nome} />
          <p className="ranking-nota">Fonte: Ministério da Administração Interna. <Link href="/eleicoes/legislativas" data-sem-imagem="">Todos os resultados das legislativas</Link></p>
        </section>
      )}

      {concelhos.length > 1 && (
        <section className="tg-seccao" aria-labelledby="camaras">
          <TituloSeccao base="" id="camaras">
            Partido mais votado em cada câmara
            <Info sobre="as cores"><Ler>Cada linha é um concelho e cada coluna uma eleição. A cor é a do partido mais votado.</Ler>A cor é a do partido com mais votos para a câmara municipal. Numa coligação, é a do partido que a lidera e o quadrado tem uma marca no canto.</Info>
          </TituloSeccao>
          <Longa quantos={lista.length}><CamarasGrupo concelhos={lista} /></Longa>
          <p className="ranking-nota">Fonte: Ministério da Administração Interna. <Link href="/eleicoes/autarquicas" data-sem-imagem="">Todos os resultados das autárquicas</Link></p>
        </section>
      )}

      {contas && concelhos.length > 1 && (
        <section className="tg-seccao" aria-labelledby="contas">
          <TituloSeccao base="" id="contas">
            Contas das câmaras, em conjunto
            <Info sobre="a soma"><Ler>No gráfico principal, a altura de cada cor é o valor dessa rubrica em cada ano e a altura total é a soma. Na lista, cada linha tem a sua escala e mostra apenas a evolução dessa rubrica.</Ler>A soma das contas de gerência das {concelhos.length} câmaras {doGrupo}, calculada pelo Lusómetro. Inclui as transferências entre câmaras. Os valores são os de cada ano, sem ajuste à inflação.</Info>
          </TituloSeccao>
          <HistoricoContas dados={contas} inicial="d" />
          <p className="ranking-nota">Fonte: DGAL. <span data-sem-imagem="">As contas de cada câmara: {concelhos.map((c, i) => <span key={c.codigo}>{i > 0 && ", "}<Link href={`/financas-das-camaras/${c.slug}`}>{c.nome}</Link></span>)}.</span></p>
        </section>
      )}

      {meteo && (
        <section className="tg-seccao" aria-labelledby="tempo">
          <TituloSeccao base="" id="tempo" ler={<>Cada linha é um concelho e cada quadrado é um dia. Quanto mais escuro, maior a precipitação. À direita, o total desses dias.</>}>{comChuva.length > 0 ? "Chuva e avisos" : "Avisos meteorológicos"}</TituloSeccao>
          <div className="tg-avisos"><AvisosConcelho avisos={avisos} lido={meteo.avisos_lidos ?? meteo.atualizado} onde={no} /></div>
          {chuva && comChuva.length > 0 && <Longa quantos={comChuva.length}><ChuvaGrupo datas={chuva.datas} linhas={comChuva.map((c) => ({ chave: c.codigo, nome: c.nome, valores: chuva.concelhos[c.codigo] }))} /></Longa>}
          <p className="ranking-nota">
            Fonte: IPMA.{comChuva.length > 0 && " A chuva é o valor médio da precipitação acumulada em cada dia na área do concelho."}
            {!distrito && avisos.length > 0 && ` Os avisos são por distrito: ${nomesDistritos.join(", ")}.`} <Link href="/meteorologia" data-sem-imagem="">Todo o país em meteorologia</Link>
          </p>
        </section>
      )}

      {regioesDoClima.length > 0 && (
        <section className="tg-seccao" aria-labelledby="clima">
          <TituloSeccao base="" id="clima">
            Calor e frio desde {clima!.anos[0]}
            <Info sobre="os graus-dia"><Ler>Cada faixa é um ano desde 1980: vermelha se teve mais calor do que o habitual e azul se teve menos. Na grelha, cada coluna é um ano e cada linha é um mês: quanto mais escuro, mais calor. Os botões permitem escolher calor ou frio.</Ler>Os graus-dia somam a diferença entre a temperatura média de cada dia e um limiar, o que reflete a intensidade e a duração do calor ou do frio. O Eurostat publica-os por sub-região. A cor de cada ano depende da sua posição entre todos os anos da mesma sub-região.</Info>
          </TituloSeccao>
          <RiscasCalor anos={clima!.anos} regioes={regioesDoClima} />
          {regioesDoClima.length === 2 && <Analise itens={analiseClima(clima!.anos, regioesDoClima[0])} />}
          <p className="ranking-nota">Fonte: Eurostat, com os dados meteorológicos do Centro Comum de Investigação da Comissão Europeia.</p>
        </section>
      )}

      <section className="tg-seccao" id="indicadores" aria-label="Todos os indicadores">
        <h2 className="tg-todos">Todos os indicadores</h2>
        <PerfilTerritorio valores={valores} nomeTerritorio={curto} />
      </section>
    </>
  );
}
