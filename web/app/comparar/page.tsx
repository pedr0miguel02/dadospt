import { IconeTema } from "@/components/IconeTema";
import type { Metadata } from "next";
import Link from "@/components/Ligacao";

import { Comparador, type Opcao } from "@/components/Comparador";
import { Pagina } from "@/components/Pagina";
import { itensBPortugal, itensFontes } from "@/lib/catalogoBPortugal";
import { itensEurostat } from "@/lib/catalogoEurostat";
import { itensINEForaDoSite } from "@/lib/catalogoIne";
import { chaveDe, type TipoIndicador } from "@/lib/chaves";
import { paginas, vistasDe } from "@/lib/dados";
import { compararNomes } from "@/lib/ordem";
import { NOME_TEMA, TEMAS } from "@/lib/temas";
import { Info } from "@/components/Info";

export const metadata: Metadata = {
  title: "Comparar indicadores",
  description: "Dois indicadores oficiais sobre Portugal lado a lado, com o mesmo eixo do tempo: por exemplo, a inflação e a taxa de juro do BCE.",
  alternates: { canonical: "/comparar" },
};

export default function Comparar() {
  const ordem = new Map(TEMAS.map((t, k) => [t.id, k]));
  // Todos os indicadores do site: os de página própria e os do INE, do Eurostat, do Banco de
  // Portugal e de outras fontes (a série de Portugal, da cópia guardada; ver lib/chaves.ts)
  const outro = (tipo: TipoIndicador, i: { c: string; t: string; tema: string }) =>
    ({ slug: chaveDe(tipo, i.c), nome: i.t, tema: i.tema, temaNome: NOME_TEMA[i.tema] ?? i.tema, vistas: ["Valores"] });
  const opcoes: Opcao[] = [
    ...paginas().map(({ slug, ficheiro: f }) => ({ slug, nome: f.nome, tema: f.tema, temaNome: NOME_TEMA[f.tema] ?? f.tema, vistas: vistasDe(f).map((v) => v.rotulo) })),
    ...itensINEForaDoSite().map((i) => outro("ine", i)),
    ...itensEurostat().map((i) => outro("eurostat", i)),
    ...itensBPortugal().map((i) => outro("bportugal", i)),
    ...itensFontes().map((i) => outro("fontes", i)),
  ].sort((a, b) => (ordem.get(a.tema) ?? 99) - (ordem.get(b.tema) ?? 99) || compararNomes(a.nome, b.nome));
  return (
    <Pagina>
      <div className="pagina-comparar">
        <nav aria-label="Localização" className="caminho">
          <Link href="/">Portugal</Link>
        </nav>
        <header className="tema-cabeca">
          <IconeTema tema="comparar" tamanho={72} classe="tema-icone" />
          <h1>Comparar indicadores</h1>
          <p className="tema-resumo">
            Dois indicadores com o mesmo eixo do tempo, num só gráfico ou cada um no seu.
            <Info sobre="a comparação">
              Com unidades diferentes, o segundo lê-se no eixo da direita. Pode escolher o mesmo indicador duas vezes, visto de
              maneiras diferentes (por exemplo, o preço da gasolina com e sem impostos). Coincidir no tempo não quer dizer que um
              seja a causa do outro.
            </Info>
          </p>
        </header>
        <Comparador opcoes={opcoes} inicialA="inflacao" inicialB="taxa-de-juro-do-bce" />
      </div>
    </Pagina>
  );
}
