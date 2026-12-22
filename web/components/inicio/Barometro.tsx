/**
 * O barómetro dos indicadores: um quadrado por indicador, à direita do eixo os que melhoraram face ao valor anterior comparável e à
 * esquerda os que pioraram, tema a tema. O valor aparece junto ao cursor; carregar abre a página do indicador.
 */
import { IconeTema } from "@/components/IconeTema";
import Link from "@/components/Ligacao";
import type { Resumo } from "@/lib/dados";
import { dadosLadrilho, estadoDe } from "@/lib/ladrilho";
import { periodoLongo } from "@/lib/periodos";

export function Barometro({ temas, totais }: { temas: { tema: { id: string; nome: string }; itens: Resumo[] }[]; totais: Record<string, number> }) {
  const linhas = temas.map(({ tema, itens }) => {
    const de = (e: string) => itens.filter((r) => estadoDe(r) === e);
    return { tema, piorou: de("piorou"), melhorou: de("melhorou"), resto: itens.filter((r) => !["piorou", "melhorou"].includes(estadoDe(r))) };
  });
  const n = (k: "piorou" | "melhorou" | "resto") => linhas.reduce((a, l) => a + l[k].length, 0);
  const quadrado = (r: Resumo, e: string) => {
    const l = dadosLadrilho(r);
    return (
      <li key={r.slug}>
        <Link href={`/indicadores/${r.slug}`} data-e={e} data-dica={`${r.nome}: ${l.numero}${l.sufixo ? ` ${l.sufixo}` : ""}${l.variacao ? ` (${l.variacao})` : ""}, ${periodoLongo(r.ultimo[0], r.freq)}`}>
          <span className="sr-only">{r.nome}</span>
        </Link>
      </li>
    );
  };
  return (
    <div className="bmt">
      <p className="bmt-resumo"><span data-e="piorou"><b>{n("piorou")}</b> pioraram</span><span data-e="melhorou"><b>{n("melhorou")}</b> melhoraram</span></p>
      <ol className="bmt-linhas">
        {linhas.map((l) => (
          <li key={l.tema.id} className="bmt-linha">
            <Link href={`/temas/${l.tema.id}`} className="bmt-tema"><IconeTema tema={l.tema.id} tamanho={20} /><span>{l.tema.nome}<small>{totais[l.tema.id] ?? l.piorou.length + l.melhorou.length + l.resto.length} indicadores</small></span></Link>
            <ul className="bmt-lado bmt-esq" aria-label={`Pioraram: ${l.piorou.length}`}>{l.piorou.map((r) => quadrado(r, "piorou"))}</ul>
            <ul className="bmt-lado" aria-label={`Melhoraram: ${l.melhorou.length}`}>{l.melhorou.map((r) => quadrado(r, "melhorou"))}</ul>
            <ul className="bmt-lado bmt-resto" aria-label={`Sem melhor nem pior: ${l.resto.length}`}>{l.resto.map((r) => quadrado(r, "outro"))}</ul>
          </li>
        ))}
      </ol>
      <p className="bmt-nota">Cada quadrado é um indicador, comparado com o último valor comparável. À direita, a cinzento, os {n("resto")} sem alteração ou em que subir não é melhor nem pior.</p>
    </div>
  );
}
