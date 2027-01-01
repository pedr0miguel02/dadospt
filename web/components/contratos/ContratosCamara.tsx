/**
 * Página de cada concelho: os contratos públicos da câmara municipal em cada ano (Portal BASE).
 */
import Link from "@/components/Ligacao";

import { BarrasPeriodos } from "@/components/GraficosPeriodo";
import { contratosDoConcelho } from "@/lib/contratos";
import { dataLonga } from "@/lib/periodos";
import { TituloSeccao } from "@/components/TituloSeccao";

const eur = (v: number) => (v >= 999_950 ? `${(v / 1e6).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })}\u00a0M€` : `${Math.round(v / 1e3).toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, "\u00a0")}\u00a0mil\u00a0€`);
const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, "\u00a0");

export function ContratosCamara({ concelho, ficha }: { concelho: { nome: string; distrito: string }; ficha: string | null }) {
  const anos = contratosDoConcelho(concelho);
  if (anos.length < 2) return null;
    const ultimo = anos[anos.length - 1];
  return (
    <section className="ct-camara" aria-labelledby="ct-camara-titulo">
      <TituloSeccao base="" id="ct-camara-titulo" ler={<>Cada coluna é um ano e a altura é o valor dos contratos. A parte mais escura é a dos ajustes diretos, em que a câmara escolhe a empresa sem concurso público.</>}>Contratos públicos da Câmara Municipal</TituloSeccao>
      <p className="ele-nota">
        Assinados em {ultimo.ano}{ultimo.ate && <> e publicados até {dataLonga(ultimo.ate)}</>}: {n(ultimo.n)} {ultimo.n === 1 ? "contrato" : "contratos"}, {eur(ultimo.valor)} sem IVA, {Math.round((ultimo.ajuste_valor / Math.max(ultimo.valor, 1)) * 100)}&nbsp;% do valor em ajuste direto.
        A parte mais escura de cada barra é o ajuste direto.
      </p>
      <BarrasPeriodos
        periodos={anos.map((a) => ({
          curto: String(a.ano).slice(2),
          longo: String(a.ano),
          partes: [a.ajuste_valor, Math.max(a.valor - a.ajuste_valor, 0)],
          linhas: [
            { nome: "Valor", valor: eur(a.valor) },
            { nome: "Contratos", valor: n(a.n) },
            { nome: "Ajuste direto", valor: `${eur(a.ajuste_valor)}, ${Math.round((a.ajuste_valor / Math.max(a.valor, 1)) * 100)}\u00a0%`, cor: "gp-cor-azul" },
          ],
        }))}
        classes={["gp-azul", "gp-azul-claro"]}
        rotulo="Contratos públicos da câmara em cada ano, com o ajuste direto"
        altura={150}
      />
      {ficha && <p className="ele-mais" data-sem-imagem=""><Link href={`/contratos/lupa?nif=${ficha}`}>Análise dos contratos desta câmara: ajustes diretos, limites, concorrentes e empresas com mais contratos</Link></p>}
      <p className="ranking-nota">
        Fonte: IMPIC, Portal BASE (dados.gov.pt). Valores sem IVA, tal como a câmara os registou. Não incluem as empresas municipais nem as freguesias. Todos os concelhos nos <Link href="/contratos">contratos públicos</Link>.
      </p>
    </section>
  );
}
