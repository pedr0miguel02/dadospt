/**
 * Página de um concelho ou distrito: todos os indicadores com valor para esse território, por tema,
 * com o período, a evolução nos períodos publicados, a posição entre todos (1.º = o valor mais alto)
 * e o valor do país.
 */
import Link from "@/components/Ligacao";

import { partesDoValor } from "@/lib/formato";
import { periodoLongo } from "@/lib/periodos";
import { porTema, type ValorTerritorio } from "@/lib/territorio";

import { IconeTema } from "./IconeTema";
import { Recolher } from "./Recolher";
import { LinhaEvolucao } from "./LinhaEvolucao";
import { TituloSeccao } from "@/components/TituloSeccao";

function Valor({ v, valor }: { v: ValorTerritorio; valor: number }) {
  const p = partesDoValor(valor, v.unidade, v.casas);
  return (
    <>
      <span className="numero">{p.numero}</span>
      {p.sufixo && <span className="unidade">{p.sufixo.startsWith("%") ? `\u00a0${p.sufixo}` : ` ${p.sufixo}`}</span>}
    </>
  );
}

export function PerfilTerritorio({ valores, nomeTerritorio }: {
  valores: ValorTerritorio[];
  nomeTerritorio: string;
}) {
  return (
    <div className="perfil">
      {porTema(valores).map((g) => (
        <section key={g.tema} className="perfil-tema" aria-labelledby={`perfil-${g.tema}`}>
          <TituloSeccao base="" id={`perfil-${g.tema}`} ler={<>Cada linha é um indicador. À esquerda está o valor do território e à direita o do país. A linha pequena mostra a evolução e o ponto na régua indica a posição entre os territórios do mesmo tipo. O 1.º lugar corresponde ao valor mais alto, que nem sempre é o melhor.</>}><IconeTema tema={g.tema} tamanho={22} classe="perfil-icone" />{g.temaNome}</TituloSeccao>
          <Recolher quantos={g.itens.length} nome={g.temaNome}>
          <table className="perfil-tabela">
            <thead>
              <tr>
                <th scope="col">Indicador</th>
                <th scope="col" className="perfil-num">{nomeTerritorio}</th>
                <th scope="col" className="perfil-evolucao">Evolução</th>
                <th scope="col" className="perfil-pos">Posição</th>
                <th scope="col" className="perfil-num">País</th>
              </tr>
            </thead>
            <tbody>
              {g.itens.map((v) => {
                // Posição num traço: à direita os valores mais altos
                const onde = v.de > 1 ? (v.de - v.posicao) / (v.de - 1) : 0.5;
                return (
                  <tr key={v.indicador.id}>
                    <th scope="row">
                      <Link href={v.indicador.href}>{v.indicador.nome}</Link>
                      <span className="perfil-periodo">
                        {periodoLongo(v.periodo, v.frequencia).replace(/^./, (c) => c.toUpperCase())}
                        {v.soma ? ". Soma dos concelhos, calculada pelo Lusómetro" : ""}
                      </span>
                    </th>
                    <td className="perfil-num perfil-valor" data-rotulo={nomeTerritorio}><Valor v={v} valor={v.valor} /></td>
                    {v.evolucao.length >= 4
                      ? <td className="perfil-evolucao" data-rotulo="Evolução"><LinhaEvolucao pontos={v.evolucao} frequencia={v.frequencia} unidade={v.unidade} casas={v.casas} /></td>
                      : <td className="perfil-evolucao perfil-evolucao-vazia" />}
                    <td className="perfil-pos" data-rotulo="Posição">
                      <span className="perfil-traco" aria-hidden="true"><span style={{ left: `${onde * 100}%` }} /></span>
                      <span>{v.posicao}.º de {v.de}</span>
                    </td>
                    <td className="perfil-num perfil-pais" data-rotulo={v.continente ? "Continente" : "País"}>
                      {v.total !== null ? <><Valor v={v} valor={v.total} />{v.continente && <span className="perfil-continente"> (continente)</span>}</> : <span className="perfil-sem">Sem valor</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </Recolher>
        </section>
      ))}
    </div>
  );
}
