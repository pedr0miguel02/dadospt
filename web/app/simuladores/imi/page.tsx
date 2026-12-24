import type { Metadata } from "next";
import Link from "@/components/Ligacao";
import { notFound } from "next/navigation";

import { IconeTema } from "@/components/IconeTema";
import { Pagina } from "@/components/Pagina";
import { SimuladorImi, type ConcelhoImi } from "@/components/simuladores/Imi";
import { OutrosSimuladores } from "@/components/simuladores/Outros";
import { dataCurta } from "@/lib/periodos";
import { dadosImi } from "@/lib/simuladores";
import type { TaxaImi } from "@/lib/simuladoresCalc";
import { concelhos as todosConcelhos, DISTRITOS } from "@/lib/territorio";
import { SetaMetodo } from "@/components/simuladores/SetaMetodo";

import { PartilharPagina } from "@/components/PartilharPagina";
import { ComPartilha } from "@/components/simuladores/PartilharResultado";
export const metadata: Metadata = {
  title: "IMI: simulador e taxas por concelho",
  description: "Simulador do IMI a partir do valor patrimonial tributário da caderneta predial, com as taxas de cada município desde 2003 num mapa. Dados da Autoridade Tributária.",
  alternates: { canonical: "/simuladores/imi" },
};

export default async function Imi() {
  const cartao = { titulo: "IMI: quanto se paga", endereco: "lusometro.pt/simuladores/imi", ficheiro: "simulador-imi" };
  const dados = dadosImi();
  if (!dados) notFound();
  const lista = await todosConcelhos();
  const nomeDistrito = new Map(DISTRITOS.map((d) => [d.codigo, d.nome]));
  const concelhos: ConcelhoImi[] = lista.map((c) => ({ codigo: c.codigo, nome: c.nome, distrito: nomeDistrito.get(c.distrito) ?? "" }));
  const anos = Object.keys(dados.anos).sort();
  // Para a página pesar menos: a taxa dos rústicos é 0,8 % (fixada na lei) e só se guarda quando é outra
  const taxas: Record<string, Record<string, TaxaImi>> = {};
  for (const a of anos) {
    taxas[a] = {};
    for (const [c, t] of Object.entries(dados.anos[a])) {
      const { rusticos, ...resto } = t;
      taxas[a][c] = rusticos !== undefined && rusticos !== 0.8 ? { ...resto, rusticos } : resto;
    }
  }
  const corrente = String(new Date().getFullYear());
  const incompleto = anos.includes(corrente) ? corrente : null;
  const ultimo = anos[anos.length - 1];
  return (
    <Pagina>
      <div className="pagina-sim">
        <div className="caminho-linha">
          <nav aria-label="Localização" className="caminho">
            <Link href="/">Portugal</Link>
            <span aria-hidden="true">/</span>
            <Link href="/simuladores" className="caminho-tema"><IconeTema tema="simuladores" tamanho={16} />Simuladores</Link>
          </nav>
          <PartilharPagina simulador={cartao} />
        </div>
        <header className="tema-cabeca">
          <IconeTema tema="imi" tamanho={72} classe="tema-icone" />
          <h1>IMI</h1>
          <p className="tema-resumo">
            Quanto se paga de Imposto Municipal sobre Imóveis: o simulador do IMI de {ultimo}, pago em {Number(ultimo) + 1}, a
            partir do valor patrimonial tributário (VPT) da caderneta predial, e as taxas que cada município fixou desde {anos[0]}.
          </p>
        </header>

        <ComPartilha simulador={cartao}><SimuladorImi anos={anos} taxas={taxas} concelhos={concelhos} incompleto={incompleto} fonte="Autoridade Tributária e Aduaneira" url={dados.url} /></ComPartilha>

        <details className="sim-secao sim-metodo">
          <summary><h2 id="sim-metodo">Como se calcula</h2><SetaMetodo /></summary>
          <div className="sim-notas-texto">
            <p>
              O IMI de um ano é o valor patrimonial tributário do prédio multiplicado pela taxa do município onde fica. Paga-o quem
              for dono do prédio a 31 de dezembro desse ano, e paga-se no ano seguinte: o IMI de {ultimo} paga-se em {Number(ultimo) + 1}.
            </p>
            <ul>
              <li>
                Os prédios rústicos pagam 0,8 %. Nos urbanos, a assembleia municipal fixa a taxa entre 0,3 % e 0,45 % (limites em
                vigor desde 2016) e comunica-a à Autoridade Tributária até 31 de dezembro; sem essa comunicação, aplica-se a taxa
                mínima (Código do IMI, artigo 112.º).
              </li>
              <li>
                Alguns municípios fixam taxas diferentes em certas freguesias. O simulador mostra-as nos três anos mais recentes;
                nos anteriores, usa a taxa geral do município.
              </li>
              <li>
                IMI familiar: os municípios podem aprovar uma dedução fixa para o prédio de habitação própria e permanente de quem
                tem dependentes a cargo (Código do IMI, artigo 112.º-A). O simulador usa os valores que a Autoridade Tributária
                indica para cada município, nos três anos mais recentes.
              </li>
              <li>
                Paga-se de uma vez, em maio, até 100 €; em maio e novembro, entre 100 € e 500 €; em maio, agosto e novembro,
                acima de 500 € (Código do IMI, artigo 120.º).
              </li>
            </ul>
            <h3>O que fica de fora</h3>
            <p>
              A estimativa não inclui isenções (como as de habitação própria e permanente), agravamentos (os prédios devolutos há
              mais de um ano ou em ruínas pagam o triplo), majorações ou reduções que o município aplique a certas zonas ou
              prédios, nem o adicional ao IMI. O valor certo está na nota de cobrança, que a Autoridade Tributária envia até ao fim
              de abril.
            </p>
            <p className="sim-fonte">
              Fonte: <a href={dados.url}>Autoridade Tributária e Aduaneira, Portal das Finanças</a> (taxas de IMI por município e
              ano), consultado em {dataCurta(dados.ultima_verificacao)}. As taxas reproduzem-se tal como publicadas, para fins não
              comerciais (ver <Link href="/fontes#licencas">licenças e reutilização</Link>).
            </p>
          </div>
        </details>

        <OutrosSimuladores atual="/simuladores/imi" />
      </div>
    </Pagina>
  );
}
