"use client";

/** Página de cada concelho: o consumo de eletricidade por mês, o autoconsumo, os postos de carregamento e as interrupções. */
import { useState } from "react";

import { Aldeia, LinhaConsumo, Mostradores, Pilhas, RelogioAno } from "@/components/energia/pecas";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { duracao, face, FONTE_EREDES, MES, mesLongo, num, porDia, potencia, trimestre, vezes } from "@/lib/energiaConcelhosTipos";
import type { energiaDoConcelho } from "@/lib/energiaConcelhos";

import "@/components/energia/energia.css";
import "./mais.css";

export function EnergiaConcelho({ d, nome }: { d: NonNullable<ReturnType<typeof energiaDoConcelho>>; nome: string }) {
  const { eu, pais, cal, posicoes } = d, max = eu.i.indexOf(Math.max(...eu.i)), min = eu.i.indexOf(Math.min(...eu.i)), [k, setK] = useState(max), [a, b] = cal.tipico, s = eu.s.length - 1, p = eu.p.length - 1, c = eu.m.length - 1, ano = cal.cortes[c];
  return (
    <section className="ct-camara mco-energia" aria-labelledby="eletricidade-concelho">
      <TituloSeccao base="" id="eletricidade-concelho" fonte={FONTE_EREDES}>
        Eletricidade no concelho
        <Info sobre="a eletricidade no concelho"><Ler>No círculo, cada barra é um mês do ano: quanto mais comprida, maior o consumo por dia. A linha tracejada é a média do ano e os traços brancos são os valores do continente. As cem casas são cem contratos de eletricidade e as que têm painel no telhado são as instalações de autoconsumo. Cada pilha é um trimestre e fica mais cheia com mais pontos de ligação. Em cada relógio, a parte escura é o tempo sem eletricidade nesse ano (uma volta são 12 horas) e o traço laranja é a média do continente.</Ler>O consumo é o faturado em baixa tensão: habitações, comércio, pequenas empresas e iluminação das ruas. O valor de cada mês é a média entre {a} e {b}. O tempo sem eletricidade é a duração média das interrupções com mais de 3 minutos por cliente e não inclui os acontecimentos classificados como excecionais pelo regulador, entre eles o apagão de 28 de abril de 2025. A fonte só cobre o continente.</Info>
      </TituloSeccao>
      <div className="enc-noite mco-noite">
        <RelogioAno i={eu.i} pais={pais.i} k={k} setK={setK} nome={nome} />
        <div className="enc-lado">
          <h3>Consumo ao longo do ano</h3>
          <p className="enc-frase" aria-live="polite">Em {MES[k]}, o consumo por dia fica <b>{face(eu.i[k])} média do ano</b>.</p>
          <dl className="enc-dados"><div><dt>Média por dia</dt><dd>{porDia(eu.d)}</dd></div><div><dt>Mês de maior consumo</dt><dd>{MES[max]}</dd></div><div><dt>Mês de menor consumo</dt><dd>{MES[min]}</dd></div></dl>
          <h4>Consumo por dia em cada mês desde {mesLongo(cal.consumo, 0)}</h4>
          <LinhaConsumo l={eu.l} de={cal.consumo} nome={nome} />
        </div>
      </div>
      <div className="mco-duas mco-iguais">
        <div className="enc-lado">
          <h3>Painéis solares para autoconsumo</h3>
          <p className="enc-grande"><b><Rolo texto={num(eu.r[s], 1)} sempre /></b><span>instalações por 100 contratos de eletricidade no fim de {mesLongo(cal.autoconsumo, s)}. {posicoes.sol} No continente são {num(pais.r[s], 1)}.</span></p>
          <Aldeia v={eu.r[s]} nome={nome} />
          <p className="enc-nota">{num(eu.s[s])} {eu.s[s] === 1 ? "instalação" : "instalações"}, com {potencia(eu.w)} de potência. Eram {num(eu.s[0])} em {mesLongo(cal.autoconsumo, 0)}.</p>
        </div>
        <div className="enc-lado">
          <h3>Postos de carregamento de veículos elétricos</h3>
          <p className="enc-grande"><b><Rolo texto={num(eu.p[p])} sempre /></b><span>{eu.p[p] === 1 ? "ponto de ligação" : "pontos de ligação"} no {trimestre(cal.postos[p])}, ou {num(eu.h[p], 1)} por 10 mil habitantes. {posicoes.postos} No continente são {num(pais.h[p], 1)}.</span></p>
          <Pilhas v={eu.p} postos={cal.postos} k={p} />
        </div>
      </div>
      <div className="enc-lado mco-cortes">
        <h3>Tempo sem eletricidade</h3>
        <p className="enc-grande"><b className="enc-tempo">{duracao(eu.m[c])}</b><span>por cliente em {ano}, em {vezes(eu.f[c])}. {posicoes.cortes} A média do continente é {duracao(pais.m[c])}.</span></p>
        <Mostradores m={eu.m} f={eu.f} pais={pais.m} anos={cal.cortes} k={null} nome={nome} />
      </div>
      <p className="ranking-nota">Fonte: E-REDES, a empresa que explora a rede de distribuição de eletricidade no continente (<a href="https://e-redes.opendatasoft.com/pages/homepage/">Portal de Dados Abertos</a>, CC BY 4.0), e INE (população). Todos os concelhos em <Link href="/eletricidade#consumo-por-concelho">Eletricidade</Link>.</p>
    </section>
  );
}
