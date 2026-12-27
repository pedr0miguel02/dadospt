"use client";

/** O mês em números: uma folha de calendário com os mesmos dezoito indicadores em todos os meses, e as variações por ordem. */
import { useState } from "react";

import { IconeTema } from "@/components/IconeTema";
import { Info, Ler } from "@/components/Info";
import Link from "@/components/Ligacao";
import { ListaPendente } from "@/components/ListaPendente";
import { Rolo } from "@/components/Rolo";
import { TituloSeccao } from "@/components/TituloSeccao";
import { partesDoValor } from "@/lib/formato";
import { type DadosMes, dizerVariacao, MESES_ANO, nomeMes, recorde, type SerieMes, variacao } from "@/lib/mesTipos";
import { useVisto } from "@/lib/useVisto";

const curto = (u: string) => u.replace("mil milhões de €", "mil M€").replace("milhões de €", "M€").replace("% da população ativa", "%").replace("% da eletricidade produzida", "%").replace("desempregados inscritos", "pessoas").replace(/^milhões de (passageiros|dormidas|pessoas)$/, "milhões").replace(/^(nascimentos|óbitos|empresas|pessoas|fogos)$/, "").replace("€ por mês", "€");
const sinal = (d: number, s: SerieMes) => (Math.abs(d) < (s.taxa && s.casas > 1 ? 0.005 : 0.05) ? 0 : Math.sign(d));

/** Os últimos treze meses, em colunas; a do mês escolhido a cheio. */
function Mini({ s, k }: { s: SerieMes; k: number }) {
  const l = Array.from({ length: 13 }, (_, i) => s.v[k - 12 + i] ?? null), x = l.filter((v): v is number => v !== null); if (x.length < 6) return null;
  const hi = Math.max(...x, 0), min = Math.min(...x), lo = min < 0 ? min : Math.max(0, min - (hi - min) * 0.9), h = (v: number) => ((v - lo) / (hi - lo || 1)) * 26;
  return <svg viewBox="0 0 104 28" className="mes-mini" aria-hidden="true">{l.map((v, i) => v !== null && <rect key={i} x={i * 8} width={6} rx={1.5} y={27 - Math.max(1.5, h(v))} height={Math.max(1.5, h(v))} data-1={i === 12 || undefined} data-0={i === 0 || undefined} />)}</svg>;
}

export function Folha({ d }: { d: DadosMes }) {
  const [k, setK] = useState(d.ultimo), [lado, setLado] = useState(1), [ref, visto] = useVisto<HTMLDivElement>(0.05), mes = d.meses[k], ir = (n: number) => { const x = Math.max(12, Math.min(d.meses.length - 1, n)); if (x !== k) { setLado(x > k ? 1 : -1); setK(x); } }, faltam = d.series.filter((s) => s.v[k] === null).length;
  const niveis = d.series.flatMap((s) => { const v = s.taxa ? null : variacao(s, k); return v === null ? [] : [{ s, v }]; }).sort((a, b) => b.v - a.v), M = Math.max(10, ...niveis.map((x) => Math.abs(x.v))), anterior = `${mes.slice(5) === "" ? "" : MESES_ANO[Number(mes.slice(5)) - 1]} de ${Number(mes.slice(0, 4)) - 1}`, [rv, vistoV] = useVisto<HTMLUListElement>(0.1);
  const fontes = [...new Set(d.series.map((s) => s.fonte))].join(", ");
  return (
    <>
      <section className="pgn-seccao" aria-labelledby="mes-folha">
        <TituloSeccao id="mes-folha" fonte={fontes}>
          {nomeMes(mes).replace(/^./, (c) => c.toUpperCase())} em números
          <Info sobre="esta folha"><Ler>Cada quadrado é um indicador. O número grande é o valor do mês. Por baixo está a diferença para o mesmo mês do ano anterior: em percentagem nas quantidades e em pontos percentuais (p.p.) nas taxas. As colunas pequenas são os treze meses até ao escolhido: a primeira é o mesmo mês do ano anterior e a última, mais escura, é o mês escolhido.</Ler>A lista é a mesma em todos os meses e a ordem não depende dos valores. A folha abre no último mês em que quase todos os indicadores já foram publicados. As etiquetas «mais alto» e «mais baixo» comparam só os mesmos meses de cada ano, desde 2015.</Info>
        </TituloSeccao>
        <div className="mes-barra" data-sem-imagem="">
          <button type="button" onClick={() => ir(k - 1)} disabled={k <= 12} aria-label="Mês anterior"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4.500 7 10l5.500 5.500" /></svg></button>
          <ListaPendente rotulo="Mês" mostrarRotulo={false} procurar valor={mes} onMudar={(m) => ir(d.meses.indexOf(m))} opcoes={d.meses.map((m, i) => ({ valor: m, rotulo: nomeMes(m), grupo: m.slice(0, 4), i })).filter((x) => x.i >= 12 && d.series.some((s) => s.v[x.i] !== null)).reverse().map(({ valor, rotulo, grupo }) => ({ valor, rotulo, grupo }))} />
          <button type="button" onClick={() => ir(k + 1)} disabled={k >= d.meses.length - 1} aria-label="Mês seguinte"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.500 4.500 13 10l-5.500 5.500" /></svg></button>
          {faltam > 0 && <span>{faltam === 1 ? "Falta publicar um indicador" : `Faltam publicar ${faltam} indicadores`} deste mês.</span>}
        </div>
        <div className="mes-folha" ref={ref} data-visto={visto ? "" : undefined}>
          <div className="mes-argolas" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} />)}</div>
          <div className="mes-topo"><b>{MESES_ANO[Number(mes.slice(5)) - 1].replace(/^./, (c) => c.toUpperCase())}</b><span>{mes.slice(0, 4)}</span></div>
          <ul key={mes} className="mes-grelha" data-lado={lado}>{d.series.map((s, i) => { const v = s.v[k], q = variacao(s, k), t = v === null ? null : partesDoValor(v, s.unidade, s.casas), r = recorde(s, d.meses, k); return (
            <li key={s.slug} style={{ "--i": i } as React.CSSProperties}><Link href={`/indicadores/${s.slug}`} prefetch={false}>
              <span className="mes-nome"><IconeTema tema={s.tema} tamanho={22} />{s.nome}</span>
              {t ? <strong><Rolo texto={t.numero} sempre />{curto(t.sufixo) && <small>{curto(t.sufixo)}</small>}</strong> : <strong className="mes-falta">por publicar</strong>}
              <span className="mes-var" data-s={q === null ? undefined : sinal(q, s)}>{q === null ? (v === null ? " " : "sem comparação") : <><svg viewBox="0 0 12 12" aria-hidden="true"><path d={sinal(q, s) > 0 ? "M6 2l4.500 7h-9z" : sinal(q, s) < 0 ? "M6 10 1.500 3h9z" : "M1.500 5h9v2h-9z"} /></svg>{dizerVariacao(s, q)}</>}</span>
              <Mini s={s} k={k} />
              <em>{r ? `O ${r.tipo} num mês de ${MESES_ANO[Number(mes.slice(5)) - 1]} desde ${r.desde}` : ""}</em>
            </Link></li>); })}</ul>
        </div>
      </section>
      <section className="pgn-seccao" aria-labelledby="mes-variacoes">
        <TituloSeccao id="mes-variacoes" fonte={fontes}>
          Variação num ano, até {nomeMes(mes)}
          <Info sobre="estas barras"><Ler>Cada barra é a diferença, em percentagem, entre {nomeMes(mes)} e {anterior}. As barras para a direita são aumentos e as barras para a esquerda são descidas. O comprimento é o tamanho da mudança.</Ler>Um aumento pode ser bom ou mau conforme o indicador. A inflação, o desemprego e a eletricidade renovável não aparecem aqui porque já são percentagens.</Info>
        </TituloSeccao>
        {niveis.length > 1 ? <>
          <p className="pgn-frase" aria-live="polite">O maior aumento foi em <b>{niveis[0].s.nome.toLowerCase()}</b> ({dizerVariacao(niveis[0].s, niveis[0].v)}). {niveis.at(-1)!.v < 0 ? <>A maior descida foi em <b>{niveis.at(-1)!.s.nome.toLowerCase()}</b> ({dizerVariacao(niveis.at(-1)!.s, niveis.at(-1)!.v)}).</> : "Nenhum indicador desceu."}</p>
          <ul className="mes-barras" ref={rv} data-visto={vistoV ? "" : undefined}>{niveis.map(({ s, v }, i) => <li key={s.slug} style={{ "--w": Math.abs(v) / M, "--i": i } as React.CSSProperties} data-n={v < 0 || undefined}><span>{s.nome}</span><div><i /><b>{dizerVariacao(s, v)}</b></div></li>)}</ul>
        </> : <p className="pgn-frase">Ainda não há indicadores publicados que cheguem para comparar {nomeMes(mes)}.</p>}
      </section>
    </>
  );
}
