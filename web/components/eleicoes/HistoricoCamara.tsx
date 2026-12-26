/**
 * Página de cada concelho: quem ganhou a Câmara Municipal em cada eleição autárquica, com a
 * percentagem, os vereadores de cada candidatura e a participação.
 */
import { deLugar } from "@/lib/lugares";
import Link from "@/components/Ligacao";

import { historicoCamara } from "@/lib/eleicoes";
import { candidaturas, maioriaAbsoluta, participacao, totalMandatos } from "@/lib/eleicoesCalc";
import { cssCores } from "@/lib/partidos";

import { Simbolos, pct } from "./Pecas";
import { Recolher } from "@/components/Recolher";
import { TituloSeccao } from "@/components/TituloSeccao";

export function HistoricoCamara({ codigo, nome }: { codigo: string; nome: string }) {
  const anos = historicoCamara(codigo).reverse();
  if (anos.length === 0) return null;
  return (
    <section className="ele-historico" id="eleicoes" aria-labelledby="ele-historico-titulo">
      <style>{cssCores()}</style>
      <TituloSeccao base="" id="ele-historico-titulo" ler={<>Cada linha é uma eleição e cada quadrado é um vereador eleito, com a cor do partido.</>}>Eleições para a Câmara Municipal</TituloSeccao>
      <p className="ele-nota">
        A lista mais votada elege o presidente da Câmara. Percentagens sobre o total de votantes, como nos resultados do MAI; cada quadrado é um vereador.
      </p>
      <Recolher quantos={anos.length} nome={nome} texto={`Ver as ${anos.length} eleições desde ${anos[anos.length - 1].data.slice(0, 4)}`}>
      <ol className="ele-historico-lista">
        {anos.map(({ id, data, pagina, resultado }) => {
          const cands = candidaturas(resultado);
          const v = cands[0];
          const n = totalMandatos(resultado);
          const part = participacao(resultado);
          const denom = v.nome;
          return (
            <li key={id} className="ele-historico-ano">
              <p className="ele-historico-data"><a href={pagina}>{data.slice(0, 4)}</a></p>
              <div className="ele-historico-vencedor">
                <p>
                  <Simbolos ids={v.partidos.map((q) => q.id)} cores={v.cores} />
                  <strong>{v.sigla}</strong> <span className="numero">{pct(v.pct)} %</span>
                  {n > 0 && <span className="ele-historico-maioria">{maioriaAbsoluta(resultado) ? "maioria absoluta" : "sem maioria absoluta"}</span>}
                </p>
                {denom && denom !== v.sigla && <p className="ele-nome">{denom}</p>}
              </div>
              <ul className="ele-vereadores" hidden={n === 0} aria-label={`${n} vereadores: ${cands.filter((c) => c.mandatos).map((c) => `${c.sigla} ${c.mandatos}`).join(", ")}`}>
                {cands.filter((c) => c.mandatos).flatMap((c) =>
                  Array.from({ length: c.mandatos }, (_, k) => (
                    <li key={`${c.sigla}-${k}`} style={{ background: c.cor }} title={c.sigla} />
                  )),
                )}
              </ul>
              <p className="ele-historico-outros">
                {n > 0 ? cands.filter((c) => c.mandatos).map((c) => `${c.sigla} ${c.mandatos}`).join(", ") : "Mandatos não disponíveis na página oficial desta eleição"}
              </p>
              <p className="ele-historico-part">{part !== null ? <>Participação <span className="numero">{pct(part)} %</span></> : null}</p>
            </li>
          );
        })}
      </ol>
      </Recolher>
      <p className="ele-mais">
        <Link href={`/eleicoes/autarquicas?concelho=${codigo}`}>Todos os resultados {deLugar(nome)}, também na Assembleia Municipal</Link>
      </p>
      <p className="ranking-nota">Fonte: Ministério da Administração Interna, resultados do escrutínio provisório das eleições autárquicas.</p>
    </section>
  );
}
