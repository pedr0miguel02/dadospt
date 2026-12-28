"use client";

/** O mês em resumo, no ecrã de uma caixa automática desenhada de raiz: as teclas dos lados escolhem a operação e o talão sai com os valores. */
import { useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosPagamentos, diasDoMes, eur, nomeMes, num, type Operacao, pct } from "@/lib/pagamentos";
import { useVisto } from "@/lib/useVisto";

const TECLAS: { id: Operacao; nome: string; uma: string; varias: string }[] = [
  { id: "compras", nome: "Compras com cartão", uma: "compra", varias: "compras com cartão" },
  { id: "levantamentos", nome: "Levantamentos", uma: "levantamento", varias: "levantamentos em numerário" },
  { id: "comprasEstrangeiros", nome: "Compras com cartões estrangeiros", uma: "compra", varias: "compras em Portugal com cartões estrangeiros" },
  { id: "transferencias", nome: "Transferências a crédito", uma: "transferência", varias: "transferências a crédito" },
  { id: "imediatas", nome: "Transferências imediatas", uma: "transferência", varias: "transferências imediatas" },
  { id: "debitos", nome: "Débitos diretos", uma: "cobrança", varias: "cobranças por débito direto" },
];

export function Caixa({ d, fonte }: { d: DadosPagamentos; fonte: string }) {
  const u = d.meses.length - 1, [op, setOp] = useState<Operacao>("compras"), [i, setI] = useState(u), [ref, visto] = useVisto<HTMLDivElement>(0.3);
  const t = TECLAS.find((x) => x.id === op)!, s = d.operacoes[op], q = s.q[i], v = s.v[i], m = d.meses[i], h = i - 12, qa = h >= 0 ? s.q[h] : null, va = h >= 0 ? s.v[h] : null, porDia = q === null ? null : (q * 1000) / diasDoMes(m), grande = porDia !== null && porDia >= 1e6;
  const muda = (a: number, b: number) => `${a >= b ? "+" : "−"}${pct(Math.abs(a / b - 1) * 100)}`;
  const tecla = (x: (typeof TECLAS)[number]) => <button key={x.id} type="button" className="mpg-tecla" aria-pressed={x.id === op} onClick={() => setOp(x.id)}><i aria-hidden="true" /><span>{x.nome}</span></button>;
  return (
    <section className="mpg-seccao" aria-labelledby="mpg-caixa">
      <TituloSeccao id="mpg-caixa" fonte={fonte}>
        Operações de pagamento em cada mês
        <Info sobre="estes valores"><Ler>As teclas dos lados escolhem o tipo de operação e as setas mudam o mês. O ecrã mostra a média por dia. O talão mostra os totais do mês e a diferença para o mesmo mês do ano anterior.</Ler>São as operações processadas no SICOI, o sistema de compensação interbancária gerido pelo Banco de Portugal. As transferências entre contas do mesmo banco e as compras feitas fora deste sistema não estão incluídas. No final de 2024, as transferências feitas em caixas automáticas e por MB WAY começaram a passar para o sistema de transferências imediatas: uma parte do aumento destas resulta dessa mudança.</Info>
      </TituloSeccao>
      <div className="mpg-maquina" ref={ref}>
        <div className="mpg-frente">
          <div className="mpg-lado" role="group" aria-label="Tipo de operação">{TECLAS.slice(0, 3).map(tecla)}</div>
          <div className="mpg-ecra" aria-live="polite">
            <p className="mpg-op">{t.nome}</p>
            <p className="mpg-num"><Rolo texto={porDia === null ? "–" : grande ? num(porDia / 1e6, 1) : num(porDia / 1000)} sempre /><span>{porDia === null ? "sem dados neste mês" : `${grande ? "milhões" : "mil"} por dia`}</span></p>
            <p className="mpg-media">{q !== null && v !== null ? <>Valor médio por {t.uma}<b>{eur((v * 1000) / q)}</b></> : "Série publicada a partir de setembro de 2018"}</p>
            <div className="mpg-mes" data-sem-imagem><button type="button" aria-label="Mês anterior" disabled={i <= 0} onClick={() => setI(i - 1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button><span>{nomeMes(m)}</span><button type="button" aria-label="Mês seguinte" disabled={i >= u} onClick={() => setI(i + 1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button></div>
          </div>
          <div className="mpg-lado" data-dir role="group" aria-label="Tipo de operação, continuação">{TECLAS.slice(3).map(tecla)}</div>
        </div>
        <div className="mpg-saida">
          <div className="mpg-ranhura" aria-hidden="true" />
          <div className="mpg-corte"><div className="mpg-talao" key={`${op}${i}`} data-visto={visto ? "" : undefined}>
            <p><b>{t.varias.replace(/^./, (c) => c.toUpperCase())}</b>{nomeMes(m)}</p>
            {q !== null && v !== null ? <dl>
              <div><dt>Número de operações</dt><dd>{num(q * 1000)}</dd></div>
              <div><dt>Valor total</dt><dd>{num(v)} milhões de €</dd></div>
              <div><dt>Valor médio</dt><dd>{eur((v * 1000) / q)}</dd></div>
              {qa !== null && va !== null && <><div><dt>Variação anual do número</dt><dd>{muda(q, qa)}</dd></div><div><dt>Variação anual do valor</dt><dd>{muda(v, va)}</dd></div></>}
            </dl> : <p>Sem dados neste mês.</p>}
          </div></div>
        </div>
      </div>
    </section>
  );
}
