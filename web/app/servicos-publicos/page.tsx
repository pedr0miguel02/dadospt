import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Link from "@/components/Ligacao";
import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import { Pagina } from "@/components/Pagina";
import { MapaServicos, type ConcelhoServicos, type PontoMapa } from "@/components/servicos/MapaServicos";
import { numero } from "@/lib/formato";
import { ponto } from "@/lib/mapaTempo";
import { compararNomes } from "@/lib/ordem";
import { dataHora } from "@/lib/periodos";
import { dadosServicos, regiaoDoConcelho } from "@/lib/servicosPublicos";
import { concelhos as listaConcelhos } from "@/lib/territorio";

import "./servicos.css";

import { cartaoServicos } from "@/lib/cartoes/territorio";
import { PartilharPagina } from "@/components/PartilharPagina";
import { TituloSeccao } from "@/components/TituloSeccao";
export const metadata: Metadata = {
  title: "Lojas do Cidadão e Espaços Cidadão",
  description: "Onde tratar de assuntos com o Estado: as Lojas do Cidadão e os Espaços Cidadão abertos em cada concelho, no mapa, com a morada, o horário e as entidades que atendem em cada um.",
  alternates: { canonical: "/servicos-publicos" },
};

export default async function ServicosPublicos() {
  const cartao = cartaoServicos();
  const d = dadosServicos();
  if (!d || !d.pontos.length) notFound();
  const todos = await listaConcelhos();
  const usados = [...new Set(d.pontos.map((p) => p.c))];
  const nomes = new Map(todos.map((c) => [c.codigo, c]));
  const concelhos: ConcelhoServicos[] = usados.map((c) => nomes.get(c)).filter((c) => c !== undefined).map((c) => ({ c: c.codigo, n: c.nome, s: c.slug })).sort((a, b) => compararNomes(a.n, b.n));
  const indice = new Map(concelhos.map((c, k) => [c.c, k]));
  const pontos: PontoMapa[] = d.pontos
    .filter((p) => p.lat !== undefined && p.lon !== undefined && indice.has(p.c))
    .map((p) => {
      const [x, y] = ponto(regiaoDoConcelho(p.c), p.lat!, p.lon!);
      return [Math.round(x * 10) / 10, Math.round(y * 10) / 10, p.t === "loja" ? 0 : 1, indice.get(p.c)!, p.s ? 1 : 0] as PontoMapa;
    })
    // As Lojas por cima dos Espaços
    .sort((a, b) => b[2] - a[2]);
  const lojas = d.pontos.filter((p) => p.t === "loja");
  const espacos = d.pontos.length - lojas.length;
  const sabado = d.pontos.filter((p) => p.s).length;
  // Em quantas Lojas atende cada entidade
  const porEntidade = new Map<string, number>();
  for (const l of lojas) for (const e of l.e ?? []) porEntidade.set(e, (porEntidade.get(e) ?? 0) + 1);
  const entidades = [...porEntidade.entries()].filter(([, n]) => n >= 5).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 12);

  return (
    <Pagina>
      <div className="pagina-tema pagina-servicos">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/concelhos">Concelhos</Link>
          </nav>
          {cartao && <PartilharPagina cartao={cartao} />}
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="servicos" tamanho={72} classe="tema-icone" />
          <h1>Lojas do Cidadão e Espaços Cidadão</h1>
          <p className="tema-resumo">
            Onde tratar de assuntos com o Estado sem ir a cada serviço: os balcões que juntam as Finanças, os Registos, a Segurança Social e
            outros serviços públicos, em cada concelho, com a morada e o horário.
          </p>
          <p className="sv-fonte-topo sv-suave">
            Os balcões da lista que a Agência para a Reforma Tecnológica do Estado (ARTE) publica em dados.gov.pt, verificada a{" "}
            {dataHora(d.atualizado)}. A lista não tem as redes de atendimento próprias dos Açores e da Madeira.
          </p>
        </header>

        <dl className="sv-numeros">
          <div><dt>Lojas do Cidadão</dt><dd>{numero(lojas.length, 0)}</dd></div>
          <div><dt>Espaços Cidadão</dt><dd>{numero(espacos, 0)}</dd></div>
          <div><dt>Concelhos com balcões</dt><dd>{numero(usados.length, 0)}</dd></div>
          <div><dt>Abertos ao sábado</dt><dd>{numero(sabado, 0)}</dd></div>
        </dl>

        <MapaServicos pontos={pontos} concelhos={concelhos} />

        <section className="sv-seccao" aria-labelledby="sv-entidades">
          <TituloSeccao id="sv-entidades">
            Quem atende nas Lojas do Cidadão
            <Info sobre="as entidades"><Ler>Cada barra é uma entidade e o comprimento é o número de Lojas do Cidadão em que atende.</Ler>Cada Loja do Cidadão junta balcões de várias entidades. Conta-se em quantas das {lojas.length} Lojas abertas atende cada uma, tal
              como a ARTE as lista. Nos Espaços Cidadão, um só balcão trata de serviços de muitas entidades.
            </Info>
          </TituloSeccao>
          <ul className="sv-barras">
            {entidades.map(([e, n]) => (
              <li key={e}>
                <span className="sv-barras-nome"><strong>{e}</strong> {d.entidades[e] && d.entidades[e] !== e ? d.entidades[e] : ""}</span>
                <span className="sv-barras-pista" aria-hidden="true"><span style={{ width: `${(n / lojas.length) * 100}%` }} /></span>
                <span className="sv-barras-n">{n}</span>
              </li>
            ))}
          </ul>
        </section>

        <p className="sv-fonte">
          Fonte: Agência para a Reforma Tecnológica do Estado, <a href={d.url} rel="noopener">Pontos de Atendimento de Serviços Públicos</a> (dados.gov.pt,
          licença {d.licenca}). Contam-se só os balcões marcados como abertos. Os que a lista não tem não aparecem aqui.
        </p>
      </div>
    </Pagina>
  );
}
