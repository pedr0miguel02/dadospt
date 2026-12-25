import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import { EstadoMar } from "@/components/meteorologia/EstadoMar";
import { IndiceUv } from "@/components/meteorologia/IndiceUv";
import { Pagina } from "@/components/Pagina";
import { MapaPraias } from "@/components/praias/MapaPraias";
import { classesOrdenadas, dadosAguas } from "@/lib/aguasBalneares";
import { numero } from "@/lib/formato";
import { dadosTempo } from "@/lib/meteorologia";
import { dataHora, dataLonga } from "@/lib/periodos";
import { dadosPraias } from "@/lib/praias";
import { concelhos as listaConcelhos } from "@/lib/territorio";

import "../aguas-balneares/aguas.css";
import "../meteorologia/meteorologia.css";
import "./praias.css";

import { cartaoPraias } from "@/lib/cartoes/dia";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
export const metadata: Metadata = {
  title: "Praias",
  description: "As praias com Bandeira Azul do continente num mapa, o estado do mar previsto ao longo da costa, o índice ultravioleta e a qualidade da água das águas balneares.",
  alternates: { canonical: "/praias" },
};

const n0 = (v: number) => numero(v, 0);

export default async function Praias() {
  const cartao = cartaoPraias();
  const d = dadosPraias();
  if (!d) notFound();
  const tempo = dadosTempo();
  const aguas = dadosAguas();
  const todos = await listaConcelhos();
  const concelhos = Object.fromEntries(todos.map((c) => [c.codigo, { nome: c.nome, slug: c.slug }]));
  const costeiras = d.praias.filter((p) => p.tipo === "costeira").length;
  const nConcelhos = new Set(d.praias.map((p) => p.concelho)).size;

  // O mar de hoje no continente: a temperatura da água e a altura das ondas, do mínimo ao máximo da costa
  const mar = tempo?.mar;
  const hoje = mar?.datas[0];
  const doContinente = mar ? mar.locais.filter((l) => Number(l.regiao) <= 18) : [];
  const dia = (id: string) => mar?.valores[id]?.[0] ?? null;
  const aguaMin = doContinente.map((l) => dia(l.id)?.[5]).filter((v): v is number => typeof v === "number");
  const aguaMax = doContinente.map((l) => dia(l.id)?.[6]).filter((v): v is number => typeof v === "number");
  const ondasMin = doContinente.map((l) => dia(l.id)?.[0]).filter((v): v is number => typeof v === "number");
  const ondasMax = doContinente.map((l) => dia(l.id)?.[1]).filter((v): v is number => typeof v === "number");
  const c1 = (v: number) => numero(v, 1);

  const classes = aguas ? classesOrdenadas(aguas) : [];
  const excelente = aguas ? classes.find((c) => c.tipo === "excelente") : null;
  const totalAguas = aguas ? aguas.pais[aguas.total] ?? 0 : 0;

  return (
    <Pagina>
      <div className="pagina-tema pagina-praias">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/temas/energia-e-ambiente">Energia e ambiente</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="praias" tamanho={72} classe="tema-icone" />
          <h1>Praias</h1>
          <p className="tema-resumo">
            As praias com Bandeira Azul, o mar previsto para hoje e para os próximos dias ao longo da costa, o índice ultravioleta e a
            qualidade da água das praias e das zonas de banhos que o Estado vigia.
          </p>
        </header>

        <section className="pr-abertura" aria-label="As praias num relance">
          <div>
            <p className="pr-n">{n0(d.praias.length)}</p>
            <p className="pr-n-txt">praias com Bandeira Azul no continente, {n0(costeiras)} delas no mar, em {n0(nConcelhos)} concelhos</p>
          </div>
          {aguaMin.length > 0 && hoje && (
            <div>
              <p className="pr-n">{c1(Math.min(...aguaMin))}<span>–</span>{c1(Math.max(...aguaMax))}<small>&nbsp;°C</small></p>
              <p className="pr-n-txt">a temperatura da água do mar prevista para {dataLonga(hoje).replace(/ de \d{4}$/, "")}, de norte a sul</p>
            </div>
          )}
          {ondasMin.length > 0 && hoje && (
            <div>
              <p className="pr-n">{c1(Math.min(...ondasMin))}<span>–</span>{c1(Math.max(...ondasMax))}<small>&nbsp;m</small></p>
              <p className="pr-n-txt">a altura das ondas prevista ao longo da costa do continente</p>
            </div>
          )}
        </section>

        <section className="parlamento-seccao" aria-labelledby="pr-bandeira">
          <TituloSeccao id="pr-bandeira">
            Praias com Bandeira Azul
            <Info sobre="a Bandeira Azul"><Ler>Cada ponto no mapa é uma praia com Bandeira Azul, e as cores separam as da costa das do interior. Na lista, cada bolinha é uma praia: o concelho com mais bolinhas é o que tem mais.</Ler>A Bandeira Azul é um galardão que a Associação Bandeira Azul da Europa atribui em cada época balnear às praias que cumprem
              critérios de qualidade da água, de segurança, de serviços e de informação ambiental. A lista e a localização de cada praia
              são as dos dados abertos do Turismo de Portugal (licença CC BY 4.0), que só têm o continente.
            </Info>
          </TituloSeccao>
          <MapaPraias praias={d.praias} concelhos={concelhos} />
        </section>

        {mar && mar.locais.length > 0 && (
          <section className="parlamento-seccao" aria-labelledby="pr-mar">
            <TituloSeccao id="pr-mar">
              O mar
              <Info sobre="o estado do mar"><Ler>Cada cartão é um ponto da costa. O número é a altura das ondas, da menor à maior do dia, e a seta diz de onde vêm.</Ler>A previsão do IPMA para cada ponto da costa: a altura significativa das ondas (a média do terço mais alto das ondas), o
                período, a direção de onde vem a ondulação e a temperatura da água à superfície.
              </Info>
            </TituloSeccao>
            <EstadoMar datas={mar.datas} locais={mar.locais} valores={mar.valores} />
          </section>
        )}

        {tempo?.uv && Object.keys(tempo.uv.dias).length > 0 && (
          <section className="parlamento-seccao" aria-labelledby="pr-uv">
            <TituloSeccao id="pr-uv">
              O sol: índice ultravioleta
              <Info sobre="o índice ultravioleta"><Ler>Quanto mais comprida e mais escura a barra, mais forte está o sol. A partir de 3 já convém proteger a pele, e a partir de 8 a proteção tem de ser reforçada.</Ler>O índice ultravioleta máximo previsto pelo IPMA para o dia, com céu limpo, nos locais de cada distrito e de cada ilha. As
                classes são as da Organização Mundial da Saúde: a partir de 3 recomenda-se proteção e, a partir de 8, proteção reforçada.
              </Info>
            </TituloSeccao>
            <IndiceUv dias={tempo.uv.dias} locais={tempo.uv.locais} />
          </section>
        )}

        {aguas && totalAguas > 0 && (
          <section className="parlamento-seccao" aria-labelledby="pr-agua">
            <TituloSeccao id="pr-agua" ler={<>A barra são todas as águas balneares do país e cada cor é uma classe de qualidade. Quanto mais comprida a cor, mais praias tiveram essa nota.</>}>A qualidade da água</TituloSeccao>
            <p className="pr-agua-txt">
              Na época balnear de {aguas.ano}, o país tinha <strong>{n0(totalAguas)}</strong> águas balneares (praias de mar, de rio e de
              albufeira vigiadas pelo Estado){excelente && aguas.pais[excelente.c] !== undefined && <>, <strong>{n0(aguas.pais[excelente.c])}</strong> delas com água de qualidade excelente</>}.
            </p>
            <div className="ab-barra pr-agua-barra" role="img" aria-label={classes.map((c) => `${c.n}: ${n0(aguas.pais[c.c] ?? 0)}`).join(", ")}>
              {classes.map((c) => (aguas.pais[c.c] ?? 0) > 0 && <span key={c.c} data-classe={c.tipo} style={{ flexGrow: aguas.pais[c.c] }} title={`${c.n}: ${n0(aguas.pais[c.c])}`} />)}
            </div>
            <ul className="ab-legenda">
              {classes.map((c) => <li key={c.c} data-classe={c.tipo}><i aria-hidden="true" />{c.n}<strong>{n0(aguas.pais[c.c] ?? 0)}</strong></li>)}
            </ul>
            <p className="pr-agua-mais"><Link href="/aguas-balneares">A qualidade da água em cada concelho</Link></p>
          </section>
        )}

        <p className="parlamento-fonte">
          <IconeTema tema="fontes" tamanho={18} />
          <span>
            Fontes: <a href={d.pagina} rel="noopener">Turismo de Portugal, Praias com Bandeira Azul</a> (CC BY 4.0), verificado a{" "}
            {dataHora(d.verificado)}; IPMA, previsões do estado do mar e do índice ultravioleta
            {tempo ? `, lidas a ${dataHora(tempo.atualizado)}` : ""}; INE com a Agência Portuguesa do Ambiente, águas balneares.
          </span>
        </p>
      </div>
    </Pagina>
  );
}
