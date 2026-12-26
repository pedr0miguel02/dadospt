"use client";

/** As votações que teriam outro resultado sem os votos dos portugueses: um interruptor tira-os e cada votação atravessa a linha. */
import { useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { num } from "@/lib/europeu";
import type { Decidida } from "@/lib/europeuDados";
import { dataLonga } from "@/lib/periodos";

export function Decidiram({ votos, nominais }: { votos: Decidida[]; nominais: number }) {
  const [sem, setSem] = useState(false), [todas, setTodas] = useState(false), N = 8, dif = (v: Decidida, s: boolean) => { const f = s ? v.f - v.pf : v.f, c = s ? v.c - v.pc : v.c; return v.absoluta ? f - 360.5 : f - c || -0.5; }, max = Math.max(...votos.flatMap((v) => [Math.abs(dif(v, true)), Math.abs(dif(v, false))]), 1);
  return (
    <section className="eur-decidiram" data-fundo="amarelo" aria-labelledby="eur-decisivos">
      <TituloSeccao id="eur-decisivos" fonte="Parlamento Europeu (dados abertos)">Votações decididas pelos votos portugueses<Info sobre="estas contas"><Ler>Cada barra é uma votação com um resultado muito próximo e o traço é o número de votos necessário para a aprovação. À direita do traço, a proposta foi aprovada; à esquerda, foi rejeitada. Escolha «Sem os portugueses» para ver qual seria o resultado.</Ler>O cálculo retira os votos dos eurodeputados portugueses e verifica se o resultado seria diferente. Nas votações que exigem a maioria dos deputados que compõem o Parlamento, considera-se metade mais um (cerca de 360 votos). Em votações tão divididas, o mesmo se aplica a outras delegações nacionais de dimensão semelhante.</Info></TituloSeccao>
      <p className="eur-frase">Em <b>{votos.length}</b> das {num(nominais)} votações nominais, o resultado teria sido o contrário sem eles. Quase todas são de alterações e pontos isolados dos textos.</p>
      <Seletor legenda="Contar os votos" valor={sem ? "sem" : "com"} onMudar={(v) => setSem(v === "sem")} opcoes={[{ valor: "com", rotulo: "Com os portugueses", curto: "Com eles" }, { valor: "sem", rotulo: "Sem os portugueses", curto: "Sem eles" }]} />
      <div className="eur-linha-cabeca" aria-hidden="true"><span>Rejeitada</span><span>Aprovada</span></div>
      <ol className="eur-corda">{(todas ? votos : votos.slice(0, N)).map((v, i) => { const d = dif(v, sem), f = sem ? v.f - v.pf : v.f, c = sem ? v.c - v.pc : v.c, passa = d > 0; return (
        <li key={i} style={{ "--i": i } as React.CSSProperties}>
          <div><strong>{v.titulo}</strong><small>{dataLonga(v.data)}{v.ref ? `, ${v.ref}` : ""}{v.autor && !/^(texto original|comissão)/i.test(v.autor) ? ` (${v.autor})` : ""}</small></div>
          <div className="eur-fio" data-passa={passa || undefined} data-dica={`Com os portugueses: ${v.f}–${v.c}\nSem eles: ${v.f - v.pf}–${v.c - v.pc}`}><i style={{ left: `calc(50% + ${(d / max).toFixed(3)} * (50% - 54px))` }}><b>{f}–{c}</b></i></div>
        </li>); })}
      </ol>
      {votos.length > N && !todas && <button type="button" className="eur-ver" data-sem-imagem="" onClick={() => setTodas(true)}>Mostrar as {votos.length}</button>}
    </section>
  );
}
