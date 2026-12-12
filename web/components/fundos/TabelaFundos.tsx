"use client";

/**
 * Os fundos europeus de cada concelho: procurar o concelho e ordenar pelo PRR ou pelo Portugal 2030.
 */
import { useMemo, useState } from "react";

import Link from "@/components/Ligacao";
import { ListaPendente } from "@/components/ListaPendente";

export interface LinhaFundos {
  nome: string;
  slug: string;
  prr: number;
  prrPago: number;
  prrProjetos: number;
  pt: number;
  ptPago: number;
  ptOperacoes: number;
}

const euros = (v: number) => {
  if (v >= 1e9) return `${(v / 1e9).toLocaleString("pt-PT", { maximumFractionDigits: 2 })} mil M€`;
  if (v >= 1e6) return `${(v / 1e6).toLocaleString("pt-PT", { maximumFractionDigits: 1 })} M€`;
  return `${Math.round(v / 1e3).toLocaleString("pt-PT").replace(/\s/g, " ")} mil €`;
};
const n = (x: number) => x.toLocaleString("pt-PT").replace(/\s/g, " ");
const semAcentos = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function TabelaFundos({ linhas }: { linhas: LinhaFundos[] }) {
  const [procura, setProcura] = useState("");
  const [ordem, setOrdem] = useState("prr");
  const [todas, setTodas] = useState(false);
  const lista = useMemo(() => {
    const q = semAcentos(procura.trim());
    const f = linhas.filter((l) => !q || semAcentos(l.nome).includes(q));
    if (ordem === "nome") return [...f].sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
    const chave = ordem as "prr" | "pt";
    return [...f].sort((a, b) => b[chave] - a[chave]);
  }, [linhas, procura, ordem]);
  const maxPrr = Math.max(...linhas.map((l) => l.prr), 1);
  const maxPt = Math.max(...linhas.map((l) => l.pt), 1);
  const visiveis = todas || procura ? lista : lista.slice(0, 20);
  return (
    <div className="ct-municipios">
      <div className="oe-filtros">
        <label className="ct-procura">
          <span className="sr-only">Procurar concelho</span>
          <input type="search" placeholder="Procurar concelho" value={procura} onChange={(e) => setProcura(e.target.value)} />
        </label>
        <ListaPendente
          rotulo="Ordenar"
          valor={ordem}
          onMudar={setOrdem}
          opcoes={[
            { valor: "prr", rotulo: "PRR aprovado" },
            { valor: "pt", rotulo: "Portugal 2030 aprovado" },
            { valor: "nome", rotulo: "Nome" },
          ]}
        />
      </div>
      <div className="fu-tabela-cabeca" aria-hidden="true">
        <span>Concelho</span><span>PRR</span><span>Portugal 2030</span>
      </div>
      <ol className="fu-mun-lista">
        {visiveis.map((l) => (
          <li key={l.slug}>
            <span className="fu-mun-nome"><Link href={`/concelhos/${l.slug}`}>{l.nome}</Link></span>
            <span className="fu-mun-prog">
              <span className="fu-mun-rotulo">PRR</span>
              <span className="fu-barra" aria-hidden="true"><span style={{ width: `${(l.prr / maxPrr) * 100}%` }}><span style={{ width: `${l.prr > 0 ? (l.prrPago / l.prr) * 100 : 0}%` }} /></span></span>
              <span className="fu-mun-valor">{euros(l.prr)}<small>{euros(l.prrPago)} pagos</small><small>{n(l.prrProjetos)} projetos</small></span>
            </span>
            <span className="fu-mun-prog">
              <span className="fu-mun-rotulo">Portugal 2030</span>
              <span className="fu-barra" aria-hidden="true"><span style={{ width: `${(l.pt / maxPt) * 100}%` }}><span style={{ width: `${l.pt > 0 ? Math.min(l.ptPago / l.pt, 1) * 100 : 0}%` }} /></span></span>
              <span className="fu-mun-valor">{euros(l.pt)}<small>{euros(l.ptPago)} pagos</small><small>{n(l.ptOperacoes)} operações</small></span>
            </span>
          </li>
        ))}
      </ol>
      {!todas && !procura && lista.length > 20 && (
        <button type="button" className="oe-mais" onClick={() => setTodas(true)}>Mostrar os {lista.length} concelhos</button>
      )}
    </div>
  );
}
