"use client";

/**
 * A abertura dos simuladores: um ordenado e uma casa, e o dinheiro a descer do que a empresa paga ao que sobra no fim do mês. As
 * contas são as dos próprios simuladores (salário, crédito, IMT, subsídio de desemprego); cada degrau leva ao simulador que o detalha.
 */
import { useMemo, useState } from "react";

import Link from "@/components/Ligacao";
import { numero } from "@/lib/formato";
import { calcularCompra } from "@/lib/imtCalc";
import { retencaoIRS, TAXA_SS, TAXA_SS_EMPRESA, type Perfil } from "@/lib/salarioCalc";
import { prestacaoCredito } from "@/lib/simuladoresCalc";
import type { TaxasIMT, TaxasSelo } from "@/lib/taxasLegaisTipos";
import { SALARIO_MINIMO, subsidioDesemprego } from "@/lib/trabalhoCalc";

import "./contasSalario.css";

const PARTE_FINANCIADA = 0.9, ANOS = 35;
const eur = (v: number) => `${numero(v, 0)}\u202f€`;
type Degrau = { id: string; nome: string; nota?: string; valor: number; de: number; ate: number; tipo: "total" | "sai" | "meu" | "sobra"; href?: string };

export function ContasSalario({ perfil, taxa, mesTaxa, imt, selo }: { perfil: Perfil; taxa: number; mesTaxa: string; imt: TaxasIMT; selo: TaxasSelo }) {
  const [bruto, setBruto] = useState(1500);
  const [casa, setCasa] = useState(180_000);

  const c = useMemo(() => {
    const empresa = bruto * TAXA_SS_EMPRESA, custo = bruto + empresa, ss = bruto * TAXA_SS, irs = retencaoIRS(bruto, perfil).valor;
    const liquido = bruto - ss - irs;
    const credito = casa * PARTE_FINANCIADA, prestacao = prestacaoCredito(credito, taxa, ANOS * 12), sobra = liquido - prestacao;
    const sd = subsidioDesemprego({ bruto, subsidios: true, idade: 40, meses: 36, anos20: 10, perfil, majoracao: false });
    const compra = calcularCompra({ valor: casa, tipo: "hpp", regioes: false, jovem: "nao", naoResidente: false, credito, prazoAnos: ANOS }, imt, selo);
    const degraus: Degrau[] = [
      { id: "custo", nome: "O que a empresa paga", valor: custo, de: 0, ate: custo, tipo: "total" },
      { id: "sse", nome: "Segurança Social da empresa", nota: `${numero(TAXA_SS_EMPRESA * 100, 2)} %`, valor: -empresa, de: bruto, ate: custo, tipo: "sai" },
      { id: "sst", nome: "Segurança Social do trabalhador", nota: `${numero(TAXA_SS * 100, 0)} %`, valor: -ss, de: bruto - ss, ate: bruto, tipo: "sai" },
      { id: "irs", nome: "IRS retido", nota: `${numero((irs / bruto) * 100, 1)} %`, valor: -irs, de: liquido, ate: bruto - ss, tipo: "sai", href: "/simuladores/irs" },
      { id: "liquido", nome: "Salário líquido", valor: liquido, de: 0, ate: liquido, tipo: "meu", href: "/simuladores/salario-liquido" },
      { id: "casa", nome: "Prestação da casa", nota: `${numero((prestacao / liquido) * 100, 0)} % do líquido`, valor: -prestacao, de: Math.max(0, sobra), ate: liquido, tipo: "sai", href: "/simuladores/credito-habitacao" },
      { id: "sobra", nome: sobra >= 0 ? "O que sobra" : "O que falta", valor: sobra, de: 0, ate: Math.abs(sobra), tipo: "sobra" },
    ];
    return { custo, degraus, sobra, sd, compra, entrada: casa - credito };
  }, [bruto, casa, perfil, taxa, imt, selo]);

  return (
    <div className="cts">
      <div className="cts-campos">
        <label className="cts-campo">
          <span>Salário bruto por mês</span>
          <output>{eur(bruto)}</output>
          <input type="range" data-sem-imagem="" className="sim-deslizar" min={SALARIO_MINIMO} max={6000} step={10} value={bruto} onChange={(e) => setBruto(Number(e.target.value))} aria-valuetext={eur(bruto)}
            style={{ "--p": `${((bruto - SALARIO_MINIMO) / (6000 - SALARIO_MINIMO)) * 100}%` } as React.CSSProperties} />
          <small data-sem-imagem=""><i>{eur(SALARIO_MINIMO)}, o salário mínimo</i><i>{eur(6000)}</i></small>
        </label>
        <label className="cts-campo">
          <span>Preço da casa</span>
          <output>{eur(casa)}</output>
          <input type="range" data-sem-imagem="" className="sim-deslizar" min={50_000} max={600_000} step={5000} value={casa} onChange={(e) => setCasa(Number(e.target.value))} aria-valuetext={eur(casa)}
            style={{ "--p": `${((casa - 50_000) / 550_000) * 100}%` } as React.CSSProperties} />
          <small data-sem-imagem=""><i>{eur(50_000)}</i><i>{eur(600_000)}</i></small>
        </label>
        <p className="cts-nota">
          Solteiro, sem filhos, no continente. Crédito de {numero(PARTE_FINANCIADA * 100, 0)} % do preço a {ANOS} anos, com a taxa média dos novos créditos em {mesTaxa}: {numero(taxa, 2)} %.
        </p>
      </div>

      <ol className="cts-cascata" data-falta={c.sobra < 0 || undefined}>
        {c.degraus.map((d) => {
          const corpo = (
            <>
              <span className="cts-nome">{d.nome}{d.nota && <small>{d.nota}</small>}</span>
              <span className="cts-pista" aria-hidden="true"><i style={{ left: `${(d.de / c.custo) * 100}%`, width: `${Math.max(0.4, ((d.ate - d.de) / c.custo) * 100)}%` }} /></span>
              <span className="cts-valor">{d.valor < 0 ? "−" : ""}{eur(Math.abs(d.valor))}</span>
            </>
          );
          return (
            <li key={d.id} data-tipo={d.tipo} data-dica={`${d.nome}: ${numero(Math.abs(d.valor), 2)} € por mês${d.nota ? `\n${d.nota}` : ""}`}>
              {d.href ? <Link href={d.href}>{corpo}</Link> : <span className="cts-linha">{corpo}</span>}
            </li>
          );
        })}
      </ol>

      <div className="cts-mais">
        <Link href="/simuladores/imt">
          <b>{eur(c.compra.total)}</b>
          <span>de IMT e imposto do selo ao comprar a casa, além dos {eur(c.entrada)} de entrada</span>
        </Link>
        <Link href="/simuladores/subsidio-de-desemprego">
          <b>{eur(c.sd.valor)}</b>
          <span>por mês de subsídio de desemprego, durante {numero(c.sd.dias / 30, 0)} meses, para quem tem 40 anos de idade e dez de descontos</span>
        </Link>
      </div>
    </div>
  );
}
