"use client";

/**
 * O balanço de uma câmara (ou a soma dos de todas): o que tem (ativo) e de onde isso vem (património líquido e
 * passivo), em duas barras do mesmo tamanho, e as linhas todas em cada ano. Com `tipo="resultados"`, a demonstração
 * dos resultados: os rendimentos e os gastos de cada ano.
 */
import { useEffect, useRef, useState } from "react";

import { SeletorPeriodo } from "@/components/SeletorPeriodo";
import { euros, percentagem } from "@/lib/euros";

type Valores = Record<string, (number | null)[]>;
interface Linha { cod: string; nome: string; total?: boolean }

const ATIVO: Linha[] = [
  { cod: "AT11", nome: "Ativo não corrente", total: true },
  { cod: "B01", nome: "Ativos fixos tangíveis" }, { cod: "B02", nome: "Propriedades de investimento" }, { cod: "B03", nome: "Ativos intangíveis" },
  { cod: "B04", nome: "Ativos biológicos" }, { cod: "B05", nome: "Participações financeiras" },
  { cod: "B06", nome: "Devedores por empréstimos bonificados e subsídios reembolsáveis" }, { cod: "B54", nome: "Clientes, contribuintes e utentes" },
  { cod: "B07", nome: "Acionistas, sócios e associados" }, { cod: "B08", nome: "Diferimentos" }, { cod: "B09", nome: "Outros ativos financeiros" },
  { cod: "B10", nome: "Ativos por impostos diferidos" }, { cod: "B56", nome: "Outras contas a receber" },
  { cod: "AT12", nome: "Ativo corrente", total: true },
  { cod: "B11", nome: "Inventários" }, { cod: "B12", nome: "Ativos biológicos" },
  { cod: "B13", nome: "Devedores por transferências e subsídios não reembolsáveis" }, { cod: "B14", nome: "Devedores por empréstimos bonificados e subsídios reembolsáveis" },
  { cod: "B15", nome: "Clientes, contribuintes e utentes" }, { cod: "B16", nome: "Estado e outros entes públicos" }, { cod: "B17", nome: "Acionistas, sócios e associados" },
  { cod: "B18", nome: "Outras contas a receber" }, { cod: "B19", nome: "Diferimentos" }, { cod: "B20", nome: "Ativos financeiros detidos para negociação" },
  { cod: "B21", nome: "Outros ativos financeiros" }, { cod: "B22", nome: "Ativos não correntes detidos para venda" }, { cod: "B23", nome: "Caixa e depósitos" },
  { cod: "AT1", nome: "Total do ativo", total: true },
];
const ORIGEM: Linha[] = [
  { cod: "PL1", nome: "Património líquido", total: true },
  { cod: "B24", nome: "Património ou capital" }, { cod: "B25", nome: "Ações ou quotas próprias" }, { cod: "B26", nome: "Outros instrumentos de capital próprio" },
  { cod: "B27", nome: "Prémios de emissão" }, { cod: "B28", nome: "Reservas" }, { cod: "B29", nome: "Resultados transitados" }, { cod: "B30", nome: "Ajustamentos em ativos financeiros" },
  { cod: "B31", nome: "Excedentes de revalorização" }, { cod: "B32", nome: "Outras variações no património líquido" }, { cod: "B33", nome: "Resultado líquido do período" },
  { cod: "B34", nome: "Dividendos antecipados" }, { cod: "B35", nome: "Interesses que não controlam" },
  { cod: "P11", nome: "Passivo não corrente", total: true },
  { cod: "B36", nome: "Provisões" }, { cod: "B37", nome: "Financiamentos obtidos" }, { cod: "B38", nome: "Fornecedores de investimentos" }, { cod: "B55", nome: "Fornecedores" },
  { cod: "B39", nome: "Responsabilidades por benefícios pós-emprego" }, { cod: "B40", nome: "Diferimentos" }, { cod: "B41", nome: "Passivos por impostos diferidos" }, { cod: "B42", nome: "Outras contas a pagar" },
  { cod: "P12", nome: "Passivo corrente", total: true },
  { cod: "B43", nome: "Credores por transferências e subsídios não reembolsáveis" }, { cod: "B44", nome: "Fornecedores" }, { cod: "B45", nome: "Adiantamentos de clientes, contribuintes e utentes" },
  { cod: "B46", nome: "Estado e outros entes públicos" }, { cod: "B47", nome: "Acionistas, sócios e associados" }, { cod: "B48", nome: "Financiamentos obtidos" },
  { cod: "B49", nome: "Fornecedores de investimentos" }, { cod: "B50", nome: "Outras contas a pagar" }, { cod: "B51", nome: "Diferimentos" },
  { cod: "B52", nome: "Passivos financeiros detidos para negociação" }, { cod: "B53", nome: "Outros passivos financeiros" },
  { cod: "P1", nome: "Total do passivo", total: true },
  { cod: "PL1P1", nome: "Total do património líquido e passivo", total: true },
];
const RESULTADOS: Linha[] = [
  { cod: "DR01", nome: "Impostos, contribuições e taxas" }, { cod: "DR02", nome: "Vendas" }, { cod: "DR03", nome: "Prestações de serviços e concessões" },
  { cod: "DR04", nome: "Transferências e subsídios correntes obtidos" }, { cod: "DR05", nome: "Resultados de entidades controladas, associadas e empreendimentos conjuntos" },
  { cod: "DR06", nome: "Variações nos inventários da produção" }, { cod: "DR07", nome: "Trabalhos para a própria entidade" },
  { cod: "DR08", nome: "Custo das mercadorias vendidas e das matérias consumidas" }, { cod: "DR09", nome: "Fornecimentos e serviços externos" }, { cod: "DR10", nome: "Gastos com pessoal" },
  { cod: "DR11", nome: "Transferências e subsídios concedidos" }, { cod: "DR12", nome: "Prestações sociais" }, { cod: "DR13", nome: "Imparidade de inventários e ativos biológicos" },
  { cod: "DR14", nome: "Imparidade de dívidas a receber" }, { cod: "DR15", nome: "Provisões" }, { cod: "DR16", nome: "Imparidade de investimentos não depreciáveis" },
  { cod: "DR17", nome: "Aumentos e reduções de justo valor" }, { cod: "DR18", nome: "Outros rendimentos" }, { cod: "DR19", nome: "Outros gastos" },
  { cod: "DRX01", nome: "Resultado antes de depreciações e resultados financeiros", total: true },
  { cod: "DR20", nome: "Depreciações e amortizações" }, { cod: "DR21", nome: "Imparidade de investimentos depreciáveis" },
  { cod: "DRX02", nome: "Resultado operacional", total: true },
  { cod: "DR22", nome: "Juros e rendimentos similares obtidos" }, { cod: "DR23", nome: "Juros e gastos similares suportados" },
  { cod: "DRX03", nome: "Resultado antes de impostos", total: true },
  { cod: "DR24", nome: "Imposto sobre o rendimento" },
  { cod: "DRX04", nome: "Resultado líquido do período", total: true },
];

/** As partes de cada barra do balanço: somam o total publicado. */
const PARTES_ATIVO: [string, string, (g: (c: string) => number) => number][] = [
  ["bl-a1", "Ativos fixos tangíveis", (g) => g("B01")],
  ["bl-a2", "Outro ativo não corrente", (g) => g("AT11") - g("B01")],
  ["bl-a3", "Caixa e depósitos", (g) => g("B23")],
  ["bl-a4", "Outro ativo corrente", (g) => g("AT12") - g("B23")],
];
const PARTES_ORIGEM: [string, string, (g: (c: string) => number) => number][] = [
  ["bl-o1", "Património líquido", (g) => g("PL1")],
  ["bl-o2", "Passivo não corrente", (g) => g("P11")],
  ["bl-o3", "Passivo corrente", (g) => g("P12")],
];

function Quadro({ linhas, anos, valores, atual, legenda }: { linhas: Linha[]; anos: string[]; valores: Valores; atual: number; legenda: string }) {
  const comValores = linhas.filter((l) => l.total || valores[l.cod]?.some((v) => v));
  // Num ecrã estreito, o quadro abre nos anos mais recentes (a primeira coluna fica sempre à vista)
  const rolo = useRef<HTMLDivElement>(null);
  useEffect(() => { if (rolo.current) rolo.current.scrollLeft = rolo.current.scrollWidth; }, []);
  return (
    <div ref={rolo} className="bl-rolo" tabIndex={0} role="region" aria-label={legenda}>
      <table className="bl-quadro">
        <caption className="sr-only">{legenda}</caption>
        <thead>
          <tr><th scope="col">{legenda}</th>{anos.map((a, i) => <th key={a} scope="col" className={i === atual ? "ativo" : undefined}>{a}</th>)}</tr>
        </thead>
        <tbody>
          {comValores.map((l) => (
            <tr key={l.cod} className={l.total ? "bl-total" : undefined}>
              <th scope="row">{l.nome}</th>
              {anos.map((a, i) => {
                const v = valores[l.cod]?.[i] ?? null;
                return <td key={a} className={`${i === atual ? "ativo" : ""}${(v ?? 0) < 0 ? " bl-negativo" : ""}`}>{v === null ? "—" : euros(v)}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Barra({ titulo, total, partes, max }: { titulo: string; total: number; partes: { classe: string; nome: string; valor: number }[]; max: number }) {
  // Um património líquido negativo não cabe na barra: fica só no quadro, com a barra do passivo inteira
  const positivas = partes.filter((p) => p.valor > 0);
  return (
    <div className="bl-lado">
      <p className="bl-lado-titulo"><span>{titulo}</span> <b>{euros(total)}</b></p>
      <div className="bl-barra" style={{ width: `${(positivas.reduce((t, p) => t + p.valor, 0) / max) * 100}%` }} aria-hidden="true">
        {positivas.map((p) => <span key={p.nome} className={p.classe} style={{ flexGrow: p.valor }} title={`${p.nome}: ${euros(p.valor)}`} />)}
      </div>
      <ul className="bl-legenda">
        {partes.filter((p) => p.valor !== 0).map((p) => (
          <li key={p.nome}><i className={p.classe} aria-hidden="true" /><span>{p.nome}</span> <b>{euros(p.valor)}</b> {p.valor > 0 && <small>{percentagem((p.valor / total) * 100)}</small>}</li>
        ))}
      </ul>
    </div>
  );
}

export function BalancoCamara({ anos, valores, todas = false }: { anos: string[]; valores: Valores; todas?: boolean }) {
  const comDados = anos.map((a, i) => ({ a, i })).filter(({ i }) => valores.AT1?.[i]);
  const [ano, setAno] = useState(comDados[comDados.length - 1]?.a ?? anos[anos.length - 1]);
  const [aberto, setAberto] = useState(false);
  const k = anos.indexOf(ano);
  const g = (c: string) => valores[c]?.[k] ?? 0;
  const partes = (ps: typeof PARTES_ATIVO) => ps.map(([classe, nome, f]) => ({ classe, nome, valor: f(g) }));
  const a = partes(PARTES_ATIVO);
  const o = partes(PARTES_ORIGEM);
  const max = Math.max(...[a, o].map((ps) => ps.reduce((t, p) => t + Math.max(p.valor, 0), 0)), 1);
  return (
    <div className="bl">
      <div className="arv-controlos"><SeletorPeriodo legenda="Fim de" opcoes={comDados.map(({ a: x }) => ({ valor: x, rotulo: x }))} valor={ano} onMudar={setAno} /></div>
      <div className="bl-caixa" aria-live="polite">
        <Barra titulo={`O que ${todas ? "as câmaras têm" : "a câmara tem"} (ativo)`} total={g("AT1")} partes={a} max={max} />
        <Barra titulo="De onde vem (património líquido e passivo)" total={g("PL1P1")} partes={o} max={max} />
      </div>
      {Math.abs(g("AT1") - g("PL1P1")) > 5 && <p className="ele-nota">Neste ano, os dois totais publicados pela DGAL não coincidem.</p>}
      {aberto && (
        <>
          <Quadro linhas={ATIVO} anos={anos} valores={valores} atual={k} legenda="Ativo" />
          <Quadro linhas={ORIGEM} anos={anos} valores={valores} atual={k} legenda="Património líquido e passivo" />
        </>
      )}
      <button type="button" className="oe-mais" data-sem-imagem="" aria-expanded={aberto} onClick={() => setAberto((x) => !x)}>
        {aberto ? "Esconder as linhas do balanço" : `Ver todas as linhas, de ${anos[0]} a ${anos[anos.length - 1]}`}
      </button>
    </div>
  );
}

export function ResultadosCamara({ anos, valores }: { anos: string[]; valores: Valores }) {
  return <Quadro linhas={RESULTADOS} anos={anos} valores={valores} atual={anos.length - 1} legenda="Demonstração dos resultados" />;
}
