"use client";

/** Os benefícios fiscais por imposto, em blocos que se abrem nos benefícios de cada um. */
import { Blocos } from "@/components/graficos/Blocos";
import type { DadosBeneficios } from "@/lib/dinheiroTipos";
import { euros } from "@/lib/euros";

const NOME: Record<string, string> = { IEC: "Combustíveis, tabaco e álcool", ISV: "Imposto sobre veículos (ISV)", IRC: "IRC", IMT: "IMT (compra de imóveis)", IS: "Imposto do selo", IUC: "IUC (circulação)", IVA: "IVA", IMI: "IMI" };
const COR: Record<string, string> = { IRC: "var(--cat-1)", ISV: "var(--cat-3)", IS: "var(--cat-4)", IEC: "var(--s-castanho)", IMT: "var(--cat-2)", IVA: "var(--cat-6)", IMI: "var(--s-oliva)", IUC: "var(--tinta-3)" };

export function BlocosBeneficios({ dados }: { dados: DadosBeneficios }) {
  return (
    <Blocos
      formatar={euros} rotulo="Benefícios fiscais por imposto"
      blocos={dados.beneficios.map((b) => ({
        id: b.sigla, nome: NOME[b.sigla] ?? b.sigla, valor: b.total, cor: COR[b.sigla] ?? "var(--cat-0)", clara: false, detalhe: `${b.itens.length} benefícios`,
        filhos: b.itens.map(([nome, valor, grupo]) => ({ nome, valor, detalhe: grupo })), nomeResto: "Os outros benefícios",
      }))}
    />
  );
}
