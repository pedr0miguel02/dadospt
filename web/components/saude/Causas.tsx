"use client";

/**
 * De que se morre em cada idade: uma coluna por grupo de idades, dividida pelas causas. Passar por uma causa isola-a; carregar nela
 * abre-a ao lado, com a evolução e o que a compõe. Pode ver-se a parte de cada causa ou o número de óbitos, em todos, homens ou mulheres.
 */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { LinhaAnos } from "@/components/graficos/LinhaAnos";
import { Seletor } from "@/components/Seletor";
import { COR_CAUSA, type DadosCausas } from "@/lib/causasMorteTipos";
import { useAnimadoLista } from "@/lib/useAnimado";

import "./causas.css";

type Sexo = "T" | "M" | "F";
const n0 = (v: number) => Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, " ");
const pct = (v: number) => `${v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: v < 10 ? 1 : 0 })} %`;
const soma = (l: number[]) => l.reduce((a, b) => a + b, 0);

export function Causas({ dados, resumo = false }: { dados: DadosCausas; resumo?: boolean }) {
  const [sexo, setSexo] = useState<Sexo>("T");
  const [modo, setModo] = useState<"parte" | "numero">("parte");
  const [em, setEm] = useState<string | null>(null);
  const [id, setId] = useState("circulacao");
  const nI = dados.idades.length;
  const de = (c: { M: number[]; F: number[] }, i: number) => (sexo === "M" ? c.M[i] : sexo === "F" ? c.F[i] : c.M[i] + c.F[i]);
  const totais = dados.idades.map((_, i) => de(dados.total, i));
  const max = Math.max(...totais);
  // A ordem é a do total de todos os óbitos, sempre a mesma; as causas vagas ficam no topo
  const grupos = useMemo(() => {
    const fim = new Set(["mal-definidas", "outras"]);
    return [...dados.grupos].sort((a, b) => Number(fim.has(a.id)) - Number(fim.has(b.id)) || soma(b.M) + soma(b.F) - soma(a.M) - soma(a.F));
  }, [dados]);
  const alvo = useMemo(() => grupos.flatMap((g) => dados.idades.map((_, i) => (de(g, i) / (modo === "parte" ? Math.max(totais[i], 1) : max)) * 100)), [grupos, sexo, modo]); // eslint-disable-line react-hooks/exhaustive-deps
  const vivos = useAnimadoLista(alvo, 520);
  const g = grupos.find((x) => x.id === id)!;
  // Em todos, o total do ano é o que o Eurostat publica: a soma das idades não tem os óbitos de idade desconhecida (dois ou três por causa)
  const doSexo = (c: { anos: number[]; M: number[]; F: number[] }) => (sexo === "M" ? soma(c.M) : sexo === "F" ? soma(c.F) : c.anos.at(-1) || soma(c.M) + soma(c.F));
  const totalSexo = doSexo(dados.total);
  const maxG = Math.max(...grupos.map(doSexo));
  const partes = g.partes.map((p) => ({ n: p.n, v: doSexo(p) })).filter((p) => p.v > 0).sort((a, b) => b.v - a.v);
  const resto = doSexo(g) - soma(partes.map((p) => p.v));
  const ult = dados.anos.at(-1)!;
  const idadePico = (() => { let k = 0; dados.idades.forEach((_, i) => { if (totais[i] > 100 && de(g, i) / totais[i] > de(g, k) / Math.max(totais[k], 1)) k = i; }); return k; })();
  return (
    <div className="cau" data-resumo={resumo || undefined}>
      <div className="cau-comandos">
        <Seletor legenda="Quem" valor={sexo} onMudar={(v) => setSexo(v as Sexo)} opcoes={[{ valor: "T", rotulo: "Todos" }, { valor: "M", rotulo: "Homens" }, { valor: "F", rotulo: "Mulheres" }]} />
        <Seletor legenda="Mostrar" valor={modo} onMudar={(v) => setModo(v as "parte" | "numero")} opcoes={[{ valor: "parte", rotulo: "Em cada 100 óbitos" }, { valor: "numero", rotulo: "Número de óbitos" }]} />
      </div>
      <div className="cau-corpo">
        <div className="cau-colunas" role="img" aria-label={`Causas de morte por idade em ${ult}`} onPointerLeave={() => setEm(null)}>
          {dados.idades.map((idade, i) => (
            <div key={idade} className="cau-coluna">
              <div className="cau-pilha">
                {grupos.map((c, q) => (
                  <i key={c.id} className={(em ?? null) && em !== c.id ? "fora" : undefined} style={{ height: `${vivos[q * nI + i]}%`, background: COR_CAUSA[c.id] }} onPointerEnter={() => setEm(c.id)} onClick={() => setId(c.id)}
                    data-dica={`${c.n}, ${idade} ${idade.startsWith("Menos") ? "ano" : "anos"}\n${n0(de(c, i))} óbitos, ${pct((de(c, i) / Math.max(totais[i], 1)) * 100)} dos desta idade`} />
                ))}
              </div>
              <small>{idade.replace("Menos de 1", "<1").replace(" ou mais", "+").replace(/^(\d+)–\d+$/, "$1")}</small>
            </div>
          ))}
        </div>
        <ol className="cau-lista">
          {grupos.map((c) => (
            <li key={c.id}>
              <button type="button" aria-pressed={id === c.id} className={em && em !== c.id ? "fora" : undefined} onPointerEnter={() => setEm(c.id)} onPointerLeave={() => setEm(null)} onClick={() => setId(c.id)}>
                <i style={{ background: COR_CAUSA[c.id] }} aria-hidden="true" /><span>{c.n}</span><b>{n0(doSexo(c))}</b>
                <em aria-hidden="true"><em style={{ width: `${(doSexo(c) / maxG) * 100}%`, background: COR_CAUSA[c.id] }} /></em>
              </button>
            </li>
          ))}
        </ol>
      </div>
      {!resumo && (
        <section className="cau-ficha" style={{ "--cau-cor": COR_CAUSA[g.id] } as React.CSSProperties} aria-live="polite">
          <header>
            <h2>{g.n}<Info rotulo="Como se lê este gráfico"><Ler>A linha a cores é o número de óbitos por este grupo de doenças em cada ano; as outras linhas são as principais doenças do grupo. As barras mostram a distribuição no último ano. Passe o rato ou toque para ver o valor de cada ano.</Ler></Info></h2>
            <p><b>{n0(doSexo(g))}</b> óbitos {sexo === "M" ? "de homens " : sexo === "F" ? "de mulheres " : ""}em {ult}, {pct((doSexo(g) / totalSexo) * 100)} do total. {totais[idadePico] > 100 && <>Representa {pct((de(g, idadePico) / totais[idadePico]) * 100)} dos óbitos {idadePico === 0 ? "antes do primeiro ano" : idadePico === nI - 1 ? "aos 95 ou mais anos" : `dos ${dados.idades[idadePico].replace("–", " aos ")} anos`}, o grupo de idades com a percentagem mais alta.</>}</p>
          </header>
          <div className="cau-ficha-corpo">
            <div><h3>Óbitos por ano, homens e mulheres</h3><LinhaAnos anos={dados.anos} linhas={[{ nome: g.n, valores: g.anos, cor: COR_CAUSA[g.id] }, ...g.partes.slice(0, 3).map((p, i) => ({ nome: p.n, valores: p.anos, cor: ["var(--tinta)", "var(--tinta-2)", "var(--tinta-3)"][i], fina: true }))]} formatar={n0} rotulo={g.n} altura={230} /></div>
            {partes.length > 0 && (
              <div><h3>Doenças incluídas, em {ult}</h3>
                <ol className="cau-partes">
                  {[...partes, ...(resto > 0 ? [{ n: "Outras", v: resto }] : [])].map((p) => <li key={p.n} data-dica={`${p.n}: ${n0(p.v)} óbitos`}><span>{p.n}</span><i><i style={{ width: `${(p.v / Math.max(...partes.map((x) => x.v), resto)) * 100}%` }} /></i><b>{n0(p.v)}</b></li>)}
                </ol>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
