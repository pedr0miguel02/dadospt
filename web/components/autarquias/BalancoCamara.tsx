"use client";

/**
 * O balanço de uma câmara (ou a soma dos de todas): o que tem (ativo) e de onde isso vem (património líquido e
 * passivo), em dois blocos do mesmo tamanho divididos pelas linhas do balanço, e o quadro com todos os anos. E a
 * demonstração dos resultados, em cascata: dos rendimentos, tirando os gastos, até ao resultado do ano.
 */
import { Cabe } from "@/components/Cabe";
import { useEffect, useRef, useState } from "react";

import { Cascata, type Degrau } from "@/components/graficos/Cascata";
import { SeletorPeriodo } from "@/components/SeletorPeriodo";
import { mapaArvore } from "@/lib/desenho";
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

interface Bloco { chave: string; nome: string; valor: number; classe: string }

/** Um lado do balanço como mapa de árvore: a área de cada retângulo é o valor da linha. */
function BlocoBalanco({ titulo, total, itens, grupos }: { titulo: string; total: number; itens: Bloco[]; grupos: Bloco[] }) {
  const rs = mapaArvore(itens, 115, 100);
  return (
    <div className="bl-bloco">
      <p className="bl-lado-titulo"><span>{titulo}</span> <b>{euros(total)}</b></p>
      <div className="bl-mapa" role="img" aria-label={itens.filter((i) => i.valor > 0).map((i) => `${i.nome}: ${euros(i.valor)}`).join("; ")}>
        {rs.map(({ x, y, l, a, item }) => {
          const cabe = l * a > 300 && l > 17 && a > 11;
          return (
            <div key={item.chave} className={`bl-ret ${item.classe}${l * a < 1100 ? " pequeno" : ""}`} style={{ left: `${(x / 115) * 100}%`, top: `${y}%`, width: `${(l / 115) * 100}%`, height: `${a}%` }} title={`${item.nome}: ${euros(item.valor)}`}>
              {cabe ? <Cabe><i>{item.nome}</i><b>{euros(item.valor)}</b><small>{percentagem((item.valor / total) * 100)}</small></Cabe> : <span />}
            </div>
          );
        })}
      </div>
      <ul className="bl-legenda">
        {grupos.filter((g) => g.valor !== 0).map((g) => <li key={g.chave}><i className={g.classe} aria-hidden="true" /><span>{g.nome}</span> <b>{euros(g.valor)}</b> {g.valor > 0 && <small>{percentagem((g.valor / total) * 100)}</small>}</li>)}
      </ul>
    </div>
  );
}

/** As linhas positivas de um grupo; se houver negativas (que não têm área), fica só o total do grupo. */
function linhasDe(linhas: Linha[], de: string, g: (c: string) => number, classe: string): Bloco[] {
  const i = linhas.findIndex((l) => l.cod === de);
  const fim = linhas.findIndex((l, j) => j > i && l.total);
  const partes = linhas.slice(i + 1, fim).map((l) => ({ chave: l.cod, nome: l.nome, valor: g(l.cod), classe })).filter((p) => p.valor !== 0);
  return partes.some((p) => p.valor < 0) || !partes.length ? [{ chave: de, nome: linhas[i].nome, valor: g(de), classe }] : partes;
}

export function BalancoCamara({ anos, valores, todas = false }: { anos: string[]; valores: Valores; todas?: boolean }) {
  const comDados = anos.map((a, i) => ({ a, i })).filter(({ i }) => valores.AT1?.[i]);
  const [ano, setAno] = useState(comDados[comDados.length - 1]?.a ?? anos[anos.length - 1]);
  const [aberto, setAberto] = useState(false);
  const k = anos.indexOf(ano);
  const g = (c: string) => valores[c]?.[k] ?? 0;
  const ativo = [...linhasDe(ATIVO, "AT11", g, "bl-nc"), ...linhasDe(ATIVO, "AT12", g, "bl-c")];
  // O património líquido mostra-se inteiro: as suas parcelas (reservas, resultados de outros anos) não dizem de quem é o dinheiro
  const origem = [{ chave: "PL1", nome: "Património líquido", valor: g("PL1"), classe: "bl-pl" }, ...linhasDe(ORIGEM, "P11", g, "bl-pn"), ...linhasDe(ORIGEM, "P12", g, "bl-pc")];
  return (
    <div className="bl">
      <div className="arv-controlos"><SeletorPeriodo legenda="Fim de" opcoes={comDados.map(({ a: x }) => ({ valor: x, rotulo: x }))} valor={ano} onMudar={setAno} /></div>
      <div className="bl-blocos" aria-live="polite">
        <BlocoBalanco
          titulo={`O que ${todas ? "as câmaras têm" : "a câmara tem"} (ativo)`} total={g("AT1")} itens={ativo}
          grupos={[{ chave: "AT11", nome: "Não corrente", valor: g("AT11"), classe: "bl-nc" }, { chave: "AT12", nome: "Corrente", valor: g("AT12"), classe: "bl-c" }]}
        />
        <BlocoBalanco
          titulo="Origem dos recursos (património líquido e passivo)" total={g("PL1P1")} itens={origem}
          grupos={[{ chave: "PL1", nome: "Património líquido", valor: g("PL1"), classe: "bl-pl" }, { chave: "P11", nome: "Passivo não corrente", valor: g("P11"), classe: "bl-pn" }, { chave: "P12", nome: "Passivo corrente", valor: g("P12"), classe: "bl-pc" }]}
        />
      </div>
      {Math.abs(g("AT1") - g("PL1P1")) > 5 && <p className="ele-nota">Neste ano, os dois totais publicados pela DGAL não coincidem.</p>}
      {aberto && (
        <>
          <Quadro linhas={ATIVO} anos={anos} valores={valores} atual={k} legenda="Ativo" />
          <Quadro linhas={ORIGEM} anos={anos} valores={valores} atual={k} legenda="Património líquido e passivo" />
        </>
      )}
      <button type="button" className="oe-mais" data-sem-imagem="" aria-expanded={aberto} onClick={() => setAberto((x) => !x)}>
        {aberto ? "Ocultar as linhas do balanço" : `Ver todas as linhas, de ${anos[0]} a ${anos[anos.length - 1]}`}
      </button>
    </div>
  );
}

/** As linhas da demonstração dos resultados juntas em degraus: cada degrau é a soma das linhas publicadas que o formam. */
const DEGRAUS: [string, string[]][] = [
  ["Impostos, contribuições e taxas", ["DR01"]], ["Transferências e subsídios obtidos", ["DR04"]], ["Vendas e serviços", ["DR02", "DR03"]],
  ["Outros rendimentos", ["DR18", "DR07", "DR22"]], ["Pessoal", ["DR10"]], ["Fornecimentos e serviços externos", ["DR09"]], ["Mercadorias e matérias consumidas", ["DR08"]],
  ["Transferências e subsídios concedidos", ["DR11", "DR12"]], ["Outros gastos", ["DR19"]], ["Imparidades, provisões e outros ajustes", ["DR05", "DR06", "DR13", "DR14", "DR15", "DR16", "DR17"]],
  ["Depreciações e amortizações", ["DR20", "DR21"]], ["Juros suportados", ["DR23"]], ["Imposto sobre o rendimento", ["DR24"]],
];

export function ResultadosCamara({ anos, valores }: { anos: string[]; valores: Valores }) {
  const comDados = anos.filter((_, i) => valores.DRX04?.[i] != null);
  const [ano, setAno] = useState(comDados[comDados.length - 1] ?? anos[anos.length - 1]);
  const [aberto, setAberto] = useState(false);
  const k = anos.indexOf(ano);
  const g = (c: string) => valores[c]?.[k] ?? 0;
  const degraus: Degrau[] = [...DEGRAUS.map(([nome, cs]) => ({ nome, valor: cs.reduce((t, c) => t + g(c), 0) })).filter((d) => d.valor !== 0), { nome: "Resultado líquido do ano", valor: g("DRX04"), total: true }];
  return (
    <div className="bl">
      <div className="arv-controlos"><SeletorPeriodo legenda="Ano" opcoes={comDados.map((a) => ({ valor: a, rotulo: a }))} valor={ano} onMudar={setAno} /></div>
      <div className="bl-cascata"><Cascata degraus={degraus} formatar={euros} rotulo={`Dos rendimentos ao resultado de ${ano}`} /></div>
      {aberto && <Quadro linhas={RESULTADOS} anos={anos} valores={valores} atual={k} legenda="Demonstração dos resultados" />}
      <button type="button" className="oe-mais" data-sem-imagem="" aria-expanded={aberto} onClick={() => setAberto((x) => !x)}>
        {aberto ? "Ocultar o quadro" : `Ver o quadro completo, de ${anos[0]} a ${anos[anos.length - 1]}`}
      </button>
    </div>
  );
}
