/**
 * Os concelhos de um distrito ou região lado a lado: uma linha por concelho, uma coluna por indicador, e a cor de cada quadrado
 * diz se o valor é dos mais altos ou dos mais baixos entre todos os concelhos do país (cinco grupos iguais). Só valores
 * publicados. Desenhado no servidor.
 */
import Link from "@/components/Ligacao";
import { lerMapa } from "@/lib/dados";
import { numero } from "@/lib/formato";
import { compararNomes } from "@/lib/ordem";
import { periodoCurto } from "@/lib/periodos";

import "./territorio.css";

/** Os indicadores da matriz: medidas por habitante, preços e taxas, que se comparam entre concelhos de tamanhos diferentes. */
export const COLUNAS_MATRIZ: { id: string; nome: string; unidade: string; slug: string }[] = [
  { id: "pt.populacao.envelhecimento", nome: "Idosos por 100 jovens", unidade: "", slug: "envelhecimento" },
  { id: "pt.populacao.saldo-migratorio", nome: "Crescimento migratório", unidade: "%", slug: "" },
  { id: "pt.rendimentos.ganho-medio", nome: "Ganho médio mensal", unidade: "€", slug: "" },
  { id: "pt.habitacao.vendas-m2", nome: "Casas vendidas", unidade: "€/m²", slug: "" },
  { id: "pt.habitacao.rendas.novos-contratos", nome: "Rendas novas", unidade: "€/m²", slug: "" },
  { id: "pt.saude.medicos", nome: "Médicos por mil hab.", unidade: "", slug: "" },
  { id: "pt.educacao.conclusao-secundario", nome: "Conclusão do secundário", unidade: "%", slug: "" },
  { id: "ine.0012260", nome: "Crimes por mil hab.", unidade: "", slug: "" },
  { id: "pt.protecao-social.rsi", nome: "RSI por mil hab.", unidade: "", slug: "" },
  { id: "pt.economia.turismo", nome: "Dormidas por 100 hab.", unidade: "", slug: "" },
];

export function MatrizConcelhos({ concelhos, rotulo }: { concelhos: { codigo: string; nome: string; slug: string }[]; rotulo: string }) {
  const colunas = COLUNAS_MATRIZ.flatMap((c) => {
    const m = lerMapa(c.id);
    if (!m) return [];
    const p = [...m.periodos].reverse().find((x) => concelhos.filter((k) => m.valores[x]?.[k.codigo] !== undefined).length >= concelhos.length / 2);
    if (!p) return [];
    const vs = m.valores[p];
    const ordem = Object.values(vs).sort((a, b) => a - b);
    // O grupo (1 a 5) do valor entre todos os concelhos do país com valor
    const classe = (v: number) => Math.min(5, Math.floor((ordem.filter((x) => x < v).length / ordem.length) * 5) + 1);
    return [{ ...c, m, p, vs, classe }];
  });
  if (!colunas.length) return null;
  const linhas = [...concelhos].sort((a, b) => compararNomes(a.nome, b.nome));
  return (
    <>
      <div className="mz-rolo" tabIndex={0} role="region" aria-label={rotulo}>
        <table className="mt-matriz">
          <caption className="sr-only">{rotulo}</caption>
          <thead>
            <tr><th scope="col">Concelho</th>{colunas.map((c) => <th key={c.id} scope="col">{c.nome}<small>{[c.unidade, periodoCurto(c.p, c.m.frequencia)].filter(Boolean).join(", ")}</small></th>)}</tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.codigo}>
                <th scope="row"><Link href={`/concelhos/${l.slug}`}>{l.nome}</Link></th>
                {colunas.map((c) => { const v = c.vs[l.codigo]; return <td key={c.id} className={v === undefined ? "vazio" : `mt-q${c.classe(v)}`}>{v === undefined ? "—" : numero(v, Math.min(c.m.casas, Math.abs(v) >= 100 ? 0 : 1))}</td>; })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mc-legenda"><span>Entre os valores mais baixos do país</span>{[1, 2, 3, 4, 5].map((q) => <i key={q} className={`mt-q${q}`} />)}<span>entre os mais altos</span></p>
    </>
  );
}
