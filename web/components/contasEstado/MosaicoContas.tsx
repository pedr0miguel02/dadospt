"use client";

/** Um ano das contas do Estado em azulejos de mil milhões de euros: o que gastou ou o que recebeu, com a legenda por baixo. */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { LegendaMosaico, Mosaico, type ParteMosaico } from "@/components/graficos/Mosaico";
import { Seletor } from "@/components/Seletor";
import type { DadosContas } from "@/lib/contasEstadoTipos";
import { COR_FUNCAO_MZ, COR_GRUPO_MZ } from "@/lib/contasMosaico";
import { numero } from "@/lib/formato";

/** Só o que o mosaico precisa (a página inicial não leva a série toda). */
export type ContasMosaico = Pick<DadosContas, "anos" | "origens" | "funcoes" | "despesa" | "receita">;

export function MosaicoContas({ dados, k, titulo: Titulo = "h2", aoEscolher, children }: { dados: ContasMosaico; k: number; titulo?: "h2" | "h3"; aoEscolher?: (id: string) => void; children?: React.ReactNode }) {
  const [lado, setLado] = useState<"gastou" | "recebeu">("gastou");
  const [em, setEm] = useState<string | null>(null);
  const ano = dados.anos[k], gasto = lado === "gastou";
  const partes = useMemo((): ParteMosaico[] => {
    const l = gasto
      ? dados.funcoes.map((f) => ({ id: f.id, nome: f.nome, valor: f.e[k] / 1000, cor: COR_FUNCAO_MZ[f.id] ?? ("cinza" as const) })).sort((a, b) => b.valor - a.valor)
      // As receitas do mesmo grupo ficam juntas, com a mesma cor
      : (["contribuicoes", "consumo", "rendimento", "resto"] as const).flatMap((g) => dados.origens.filter((o) => o.grupo === g).map((o) => ({ id: o.id, nome: o.nome, valor: o.e[k] / 1000, cor: COR_GRUPO_MZ[g] })).sort((a, b) => b.valor - a.valor));
    return l.map((p) => ({ ...p, dica: `${p.nome}: ${numero(p.valor, 1)} mil milhões de euros em ${ano}` }));
  }, [dados, k, gasto, ano]);
  // O quadro tem sempre os azulejos do ano mais alto, de despesa ou de receita: não muda de tamanho de ano para ano
  const lugares = dados.anos.length > 1 ? Math.max(...dados.despesa.e, ...dados.receita.e) / 1000 : undefined;
  const total = (gasto ? dados.despesa : dados.receita).e[k] / 1000;
  return (
    <div className="mzc">
      <header className="mzc-topo">
        <Titulo className="mzc-titulo">Receitas e despesas do Estado<Info rotulo="Como se lê este gráfico"><Ler>Cada azulejo representa mil milhões de euros e cada cor é uma área da despesa. Quanto mais azulejos de uma cor, maior a despesa nessa área. Os botões alternam entre despesas e receitas.</Ler></Info></Titulo>
        <div>
          <p>Em {ano}, o Estado {lado} {numero(total, 1)} mil milhões de euros. Os valores de cada área estão também em mil milhões de euros.{lugares !== undefined && <> O número total de azulejos corresponde ao ano com o valor mais alto; os que faltam para esse valor aparecem apagados.</>}</p>
          <Seletor legenda="" valor={lado} onMudar={(v) => { setLado(v as "gastou" | "recebeu"); setEm(null); }} opcoes={[{ valor: "gastou", rotulo: "Gastou" }, { valor: "recebeu", rotulo: "Recebeu" }]} />
        </div>
      </header>
      <Mosaico partes={partes} peca={1} linhas={7} linhasTelemovel={dados.anos.length > 1 ? 16 : 12} lugares={lugares} destaque={em} aoPassar={setEm} rotulo={`Valores que o Estado ${lado} em ${ano}, em mil milhões de euros: ${partes.filter((p) => p.valor > 0).map((p) => `${p.nome} ${numero(p.valor, 1)}`).join(", ")}`} />
      <LegendaMosaico partes={partes} formatar={(v) => numero(v, 1)} destaque={em} aoPassar={setEm} aoEscolher={aoEscolher} />
      {children}
    </div>
  );
}
