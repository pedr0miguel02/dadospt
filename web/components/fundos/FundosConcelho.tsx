/**
 * Página de cada concelho: os fundos europeus aprovados e pagos no concelho (PRR e Portugal 2030).
 */
import Link from "@/components/Ligacao";

import { dadosFundos, fundosDoConcelho } from "@/lib/fundos";
import { dataLonga } from "@/lib/periodos";
import { TituloSeccao } from "@/components/TituloSeccao";

const eur = (v: number) => (v >= 1e9
  ? `${(v / 1e9).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 2 })}\u00a0mil\u00a0M€`
  : v >= 1e6
  ? `${(v / 1e6).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 1 })} M€`
  : `${Math.round(v / 1e3).toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, " ")} mil €`);
const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, " ");

function Linha({ nome, aprovado, pago, contagem, max }: { nome: string; aprovado: number; pago: number; contagem: string; max: number }) {
  return (
    <li>
      <span className="fu-cc-nome">{nome}<small>{contagem}</small></span>
      <span className="fu-barra" aria-hidden="true"><span style={{ width: `${(aprovado / max) * 100}%` }}><span style={{ width: `${aprovado > 0 ? Math.min(pago / aprovado, 1) * 100 : 0}%` }} /></span></span>
      <span className="fu-cc-valor">{eur(aprovado)} aprovados<small>{eur(pago)} pagos</small></span>
    </li>
  );
}

export function FundosConcelho({ codigo }: { codigo: string }) {
  const f = fundosDoConcelho(codigo);
  const d = dadosFundos();
  if (!f || !d) return null;
  const max = Math.max(f.prr?.aprovado ?? 0, f.pt2030?.aprovado ?? 0, 1);
  return (
    <section className="ct-camara fu-concelho" aria-labelledby="fu-concelho-titulo">
      <TituloSeccao base="" id="fu-concelho-titulo" ler={<>A barra completa é o montante aprovado para projetos no concelho. A parte escura é o montante já pago.</>}>Fundos europeus no concelho</TituloSeccao>
      <p className="ele-nota">Montante aprovado e, na parte escura da barra, montante já pago.</p>
      <ul className="fu-cc-lista">
        {f.prr && <Linha nome="Plano de Recuperação e Resiliência" aprovado={f.prr.aprovado} pago={f.prr.pago} contagem={`${n(f.prr.projetos)} projetos, até ${dataLonga(d.prr.data)}`} max={max} />}
        {f.pt2030 && <Linha nome="Portugal 2030" aprovado={f.pt2030.aprovado} pago={f.pt2030.pago} contagem={`${n(f.pt2030.operacoes)} operações, fundo europeu até ${dataLonga(d.pt2030.data)}`} max={max} />}
      </ul>
      <p className="ranking-nota">
        Fontes: Recuperar Portugal e Agência para o Desenvolvimento e Coesão (dados.gov.pt). No PRR, os projetos com vários concelhos
        repartem-se pelas percentagens publicadas. Todos os concelhos nos <Link href="/fundos-europeus">fundos europeus</Link>.
      </p>
    </section>
  );
}
