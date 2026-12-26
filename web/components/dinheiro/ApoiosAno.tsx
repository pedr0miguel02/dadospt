"use client";

/** Os apoios públicos de um ano: as colunas dos anos (para escolher), quem dá em blocos que se abrem, e os maiores apoios com a finalidade. */
import { TituloSeccao } from "@/components/TituloSeccao";
import { useEffect, useMemo, useState } from "react";

import { Blocos, type BlocoAberto } from "@/components/graficos/Blocos";
import { Seletor } from "@/components/Seletor";
import type { AnoApoios, ResumoAno } from "@/lib/dinheiroTipos";
import { euros } from "@/lib/euros";
import { dataLonga } from "@/lib/periodos";

const TIPOS = [
  { id: "estado", nome: "Organismos do Estado", cor: "var(--cat-1)" },
  { id: "camaras", nome: "Câmaras municipais", cor: "var(--cat-2)" },
  { id: "regioes", nome: "Madeira e Açores", cor: "var(--cat-4)" },
  { id: "freguesias", nome: "Freguesias", cor: "var(--cat-5)" },
];
const n0 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, " ");

export function ApoiosAno({ anos, inicial }: { anos: ResumoAno[]; inicial: AnoApoios }) {
  const [ano, setAno] = useState(inicial.ano);
  const [guardados, setGuardados] = useState<Record<string, AnoApoios>>({ [inicial.ano]: inicial });
  const [aberto, setAberto] = useState<string | null>(null);
  const [lista, setLista] = useState<"recebe" | "maiores">("recebe");
  const [mais, setMais] = useState(false);
  const d = guardados[ano];
  const visto = d ?? inicial;
  const r = anos.find((a) => a.ano === ano)!;
  useEffect(() => {
    if (guardados[ano]) return;
    let vivo = true;
    fetch(`/dados/temas/apoios-${ano}.json`).then((x) => (x.ok ? x.json() : null)).then((x) => { if (vivo && x) setGuardados((g) => ({ ...g, [ano]: x })); }).catch(() => undefined);
    return () => { vivo = false; };
  }, [ano, guardados]);
  const max = Math.max(...anos.map((a) => a.total));
  const blocos: BlocoAberto[] = useMemo(() => {
    const l: BlocoAberto[] = visto.dadores.map((x) => ({
      id: x.nome, nome: x.nome, valor: x.valor, cor: TIPOS.find((t) => t.id === x.tipo)?.cor ?? "var(--cat-1)", detalhe: `${n0(x.n)} apoios`,
      filhos: x.recebe.map((q) => ({ nome: q.nome, valor: q.valor })), nomeResto: "Todos os outros apoios desta entidade",
    }));
    const resto = visto.total - visto.dadores.reduce((s, x) => s + x.valor, 0);
    if (resto > 0) l.push({ id: "resto", nome: "Todas as outras entidades", valor: resto, cor: "var(--tinta-3)" });
    return l;
  }, [visto]);
  const linhas = lista === "recebe" ? visto.recebe.map((x) => ({ nome: x.nome, valor: x.valor, nota: `${n0(x.n)} ${x.n === 1 ? "apoio" : "apoios"}. ${x.de.length > 1 ? "Entidades com mais apoios concedidos" : "Entidade"}: ${x.de[0]?.nome ?? ""}`, dica: x.de.map((q) => `${q.nome}: ${euros(q.valor)}`).join("\n") }))
    : visto.maiores.map((x) => ({ nome: x.nome, valor: x.valor, nota: `${x.para ? `${x.para}. ` : ""}${x.de}${x.data ? `, decidido a ${dataLonga(x.data)}` : ""}`, dica: `${x.nome}: ${euros(x.valor)}` }));
  const maxL = Math.max(...linhas.map((l) => l.valor), 1);
  return (
    <>
      <section className="apo-topo" aria-label="Apoios por ano">
        <div className="apo-frase">
          <p className="apo-grande">{euros(r.total)}</p>
          <p>em {n0(r.n)} apoios a {n0(r.beneficiarios)} pessoas e entidades, em {ano}.</p>
          <ul className="apo-legenda">
            {TIPOS.map((t) => <li key={t.id}><i style={{ background: t.cor }} aria-hidden="true" />{t.nome}<b>{euros(r.tipos[t.id] ?? 0)}</b></li>)}
          </ul>
        </div>
        <div className="apo-colunas" role="radiogroup" aria-label="Ano">
          {anos.map((a) => (
            <button key={a.ano} type="button" role="radio" aria-checked={a.ano === ano} className="apo-coluna" onClick={() => { setAno(a.ano); setAberto(null); }}>
              <span className="apo-poste">
                <b style={{ bottom: `${(a.total / max) * 88}%` }}>{euros(a.total).replace(/\s*mil\sM€/, "")}</b>
                <span className="apo-pilha" style={{ height: `${(a.total / max) * 88}%` }}>
                  {[...TIPOS].reverse().map((t) => <i key={t.id} style={{ flexGrow: a.tipos[t.id] ?? 0, background: t.cor }} data-dica={`${t.nome}, ${a.ano}: ${euros(a.tipos[t.id] ?? 0)}`} />)}
                </span>
              </span>
              <small>{a.ano}</small>
            </button>
          ))}
        </div>
      </section>
      <section aria-labelledby="apo-quem" className={d ? undefined : "apo-espera"}>
        <TituloSeccao id="apo-quem" ler={<>Cada retângulo grande é uma entidade que concede apoios e a sua área é proporcional ao valor. Os retângulos interiores são os seus maiores apoios.</>}>Entidades que concedem apoios, em {visto.ano}</TituloSeccao>
        <Blocos key={visto.ano} blocos={blocos} formatar={euros} rotulo="Entidades públicas, pelo valor dos apoios concedidos" aberto={aberto} aoAbrir={setAberto} />
      </section>
      <section aria-labelledby="apo-recebe" className={d ? undefined : "apo-espera"}>
        <div className="apo-cabeca">
          <TituloSeccao id="apo-recebe" ler={<>Cada barra é uma entidade e o comprimento é o que recebeu nesse ano.</>}>{lista === "recebe" ? "Principais beneficiários" : "Maiores apoios"}, em {visto.ano}</TituloSeccao>
          <Seletor legenda="Mostrar" valor={lista} onMudar={(v) => { setLista(v as "recebe" | "maiores"); setMais(false); }} opcoes={[{ valor: "recebe", rotulo: "Por entidade" }, { valor: "maiores", rotulo: "Por apoio" }]} />
        </div>
        <ol className="din-lista larga">
          {linhas.slice(0, mais ? 40 : 8).map((l, i) => (
            <li key={`${lista}-${i}`} data-dica={l.dica || undefined}>
              <span className="din-nome">{l.nome}</span><b>{euros(l.valor)}</b>
              <i aria-hidden="true"><i style={{ width: `${(l.valor / maxL) * 100}%` }} /></i><small>{l.nota}</small>
            </li>
          ))}
        </ol>
        {!mais && linhas.length > 8 && <button type="button" className="din-mais" onClick={() => setMais(true)}>Mostrar as 40 primeiras</button>}
      </section>
    </>
  );
}
