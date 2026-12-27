"use client";

/** Hábitos de saúde: cem pessoas que se arrumam pela resposta, a comparação entre grupos, os cigarros por idade e as regiões. */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { Info, Ler } from "@/components/Info";
import { ListaPendente } from "@/components/ListaPendente";
import { CORPO_HOMEM, CORPO_MULHER } from "@/components/Pictogramas";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { chaveDe, type DadosHabitos, type Escola, ESCOLAS, f1, HABITOS, IDADES, REGIOES, type Sexo, SEXOS } from "@/lib/habitos";
import { useLargura } from "@/lib/useLargura";
import { useVisto } from "@/lib/useVisto";

const quem = (s: Sexo, e: Escola) => { const g = s === "1" ? "homens" : s === "2" ? "mulheres" : "pessoas"; return `${g}${e === "T" ? "" : ` com o ensino ${ESCOLAS.find((x) => x[0] === e)![1].toLowerCase()}`}`; };

/** Cem pessoas; cada uma vai para a coluna da resposta que representa. */
export function Pessoas({ d, fonte }: { d: DadosHabitos; fonte: string }) {
  const [id, setId] = useState("tabaco"), [s, setS] = useState<Sexo>("T"), [e, setE] = useState<Escola>("T"), h = d.habitos.find((x) => x.id === id)!, I = HABITOS.find((x) => x.id === id)!, [ano, setAno] = useState(d.ano), k = Math.max(0, h.anos.includes(ano) ? h.anos.indexOf(ano) : h.anos.length - 1), [caixa, L] = useLargura<HTMLDivElement>(1160), [ref, visto] = useVisto<HTMLDivElement>(0.12);
  const v = h.v[s][e][k], n = v.length, resto = Math.max(0, 100 - v.reduce<number>((a, b) => a + (b ?? 0), 0)), falta = v.some((x) => x === null), t = chaveDe(h, I, s, e, k), geral = chaveDe(h, I, "T", "T", k);
  /** Pessoas inteiras em cada resposta (maior resto); a última coluna são as que não responderam. */
  const c = useMemo(() => { const x = [...v.map((y) => y ?? 0), resto], r = x.map(Math.floor), f = 100 - r.reduce((a, b) => a + b, 0); x.map((y, i) => [y - Math.floor(y), i] as const).sort((a, b) => b[0] - a[0]).slice(0, f).forEach(([, i]) => { r[i] += 1; }); return r; }, [v, resto]);
  const estreito = L < 640, w = L / n, por = Math.max(3, Math.floor((w - (estreito ? 6 : 18)) / (estreito ? 13 : 23))), pw = (w - (estreito ? 6 : 18)) / por, pessoa = Math.min(pw * 0.86, estreito ? 13 : 21), ph = pessoa * 2, max = Math.max(...d.habitos.flatMap((x) => (x.v.T.T[0].length === n ? [Math.max(...x.v.T.T.flat().map((y) => y ?? 0))] : []))), A = Math.ceil((Math.max(max, ...c) + 4) / por) * (ph + 3) + 6;
  const lugares: { x: number; y: number; g: number }[] = []; c.slice(0, n).forEach((q, g) => { for (let j = 0; j < q; j++) lugares.push({ x: g * w + (estreito ? 3 : 0) + (j % por) * pw, y: A - (Math.floor(j / por) + 1) * (ph + 3), g }); });
  return (
    <section className="pgn-seccao" aria-labelledby="hab-pessoas">
      <TituloSeccao id="hab-pessoas" fonte={fonte}>
        {I.titulo} em {h.anos[k]}
        <Info sobre="estas pessoas"><Ler>As figuras são cem pessoas que representam toda a população. Cada uma está na coluna da resposta que deu. Mudando o hábito, o sexo, a escolaridade ou o ano, as pessoas mudam de coluna. A percentagem exata está por baixo de cada coluna.</Ler>São as respostas de uma amostra da população com {id === "peso" ? 18 : 15} ou mais anos que vive em Portugal, sobre si própria. {I.nota}{resto >= 0.5 ? ` Em cada cem pessoas, ${resto < 1 ? "menos de uma" : `cerca de ${Math.round(resto)}`} não ${Math.round(resto) > 1 ? "responderam" : "respondeu"}${falta ? " ou deu uma resposta que o INE não publica por ter poucas pessoas" : ""}.` : ""}</Info>
      </TituloSeccao>
      <div className="pgn-escolhas hab-escolhas">
        <div data-sem-imagem=""><ListaPendente rotulo="Hábito" valor={id} onMudar={setId} opcoes={HABITOS.map((x) => ({ valor: x.id, rotulo: x.nome, grupo: x.grupo }))} /></div>
        <Seletor legenda="Sexo" valor={s} onMudar={(x) => setS(x as Sexo)} opcoes={SEXOS.map(([valor, rotulo]) => ({ valor, rotulo }))} />
        <Seletor legenda="Escolaridade" valor={e} onMudar={(x) => setE(x as Escola)} opcoes={ESCOLAS.map(([valor, rotulo]) => ({ valor, rotulo }))} />
        {h.anos.length > 1 && <Seletor legenda="Ano" valor={String(h.anos[k])} onMudar={(x) => setAno(Number(x))} opcoes={h.anos.map((a) => ({ valor: String(a), rotulo: String(a) }))} />}
      </div>
      <p className="pgn-frase" aria-live="polite">{t === null ? <>O INE não publica todas as respostas das {quem(s, e)} em {h.anos[k]}, por serem poucas pessoas na amostra.</> : <>Em {h.anos[k]}, <b>{f1(t)}</b> {s === "1" ? "dos" : "das"} {quem(s, e)} {I.resumo}.{(s !== "T" || e !== "T") && geral !== null && <> Em toda a população são {f1(geral)}.</>}</>}</p>
      <div ref={ref}><div ref={caixa} className="hab-gente" data-visto={visto ? "" : undefined}>
        <svg viewBox={`0 0 ${L} ${A}`} width={L} height={A} role="img" aria-label={I.respostas.map((r, i) => `${r}: ${v[i] === null ? "sem valor" : f1(v[i]!)}`).join("; ")}>
          {I.respostas.map((r, i) => <rect key={i} x={i * w} width={w - (estreito ? 3 : 12)} y={0} height={A} rx={estreito ? 6 : 12} className="hab-coluna" data-chave={I.chave.includes(i) || undefined} data-dica={`${r}\n${v[i] === null ? "Sem valor publicado" : f1(v[i]!)}`} />)}
          {Array.from({ length: 100 }, (_, i) => { const q = lugares[i], z = q ?? { x: L - pessoa, y: A + 20, g: -1 }; return <g key={i} className="hab-p" data-fora={q ? undefined : ""} data-chave={q && I.chave.includes(q.g) ? "" : undefined} style={{ transform: `translate(${(z.x + (pw - pessoa) / 2 + (estreito ? 0 : 3)).toFixed(1)}px, ${z.y.toFixed(1)}px) scale(${(pessoa / 24).toFixed(3)})`, "--i": i } as React.CSSProperties}><circle cx={12} cy={5.6} r={4.9} /><path d={s === "1" || (s === "T" && i % 2) ? CORPO_HOMEM : CORPO_MULHER} /></g>; })}
        </svg>
        <ol className="hab-respostas" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>{I.respostas.map((r, i) => <li key={i} data-chave={I.chave.includes(i) || undefined}><b>{v[i] === null ? "–" : f1(v[i]!)}</b><span>{r}</span></li>)}</ol>
      </div></div>
    </section>
  );
}

/** Os dezassete hábitos, um por linha: um ponto por grupo, na percentagem de cada um. */
export function Comparar({ d, fonte }: { d: DadosHabitos; fonte: string }) {
  const [por, setPor] = useState("sexo"), [ref, visto] = useVisto<HTMLUListElement>(0.06);
  const linhas = HABITOS.map((I) => { const h = d.habitos.find((x) => x.id === I.id)!, u = h.anos.length - 1, pts: [string, string, number | null][] = por === "sexo" ? [["Homens", "0", chaveDe(h, I, "1", "T", u)], ["Mulheres", "1", chaveDe(h, I, "2", "T", u)]] : por === "escola" ? [["Ensino básico", "2", chaveDe(h, I, "T", "2", u)], ["Ensino secundário", "3", chaveDe(h, I, "T", "3", u)], ["Ensino superior", "4", chaveDe(h, I, "T", "4", u)]] : h.anos.map((a, i) => [String(a), a === 2014 ? "2" : a === 2019 ? "3" : "4", chaveDe(h, I, "T", "T", i)]); return { I, pts: pts.filter((x): x is [string, string, number] => x[2] !== null) }; }).filter((l) => l.pts.length > 1).map((l) => { const v = l.pts.map((x) => x[2]); return { ...l, a: Math.min(...v), b: Math.max(...v) }; }).sort((x, y) => (y.b - y.a) - (x.b - x.a));
  const chaves: [string, string][] = por === "sexo" ? [["0", "Homens"], ["1", "Mulheres"]] : por === "escola" ? [["2", "Ensino básico"], ["3", "Ensino secundário"], ["4", "Ensino superior"]] : [["2", "2014"], ["3", "2019"], ["4", String(d.ano)]], M = Math.ceil(Math.max(...linhas.map((l) => l.b)) / 10) * 10, l0 = linhas[0], maior = [...l0.pts].sort((x, y) => y[2] - x[2]);
  return (
    <section className="pgn-seccao" aria-labelledby="hab-comparar">
      <TituloSeccao id="hab-comparar" fonte={fonte}>
        {por === "sexo" ? `Diferenças entre homens e mulheres em ${d.ano}` : por === "escola" ? `Diferenças por escolaridade em ${d.ano}` : `Mudanças até ${d.ano}`}
        <Info sobre="este gráfico"><Ler>Cada linha é um hábito e cada ponto é um grupo de pessoas. A posição do ponto é a percentagem do grupo que tem esse hábito, de 0 % à esquerda até {M} % à direita. Quanto mais afastados os pontos, maior a diferença. Os hábitos com mais diferença estão no cimo.</Ler>Em cada hábito compara‑se a resposta escrita na linha. {por === "ano" ? "Os hábitos que só têm dados de 2025 não aparecem. No tabaco, o INE assinala uma quebra de série em 2025." : "Só aparecem os hábitos com valores publicados para os grupos comparados. A escolaridade está ligada à idade: as pessoas mais velhas têm, em média, menos anos de escola."}</Info>
      </TituloSeccao>
      <div className="pgn-escolhas"><Seletor legenda="Comparar" valor={por} onMudar={setPor} opcoes={[{ valor: "sexo", rotulo: "Homens e mulheres", curto: "Sexo" }, { valor: "escola", rotulo: "Escolaridade", curto: "Escolaridade" }, { valor: "ano", rotulo: "Anos" }]} /></div>
      <p className="pgn-frase" aria-live="polite">A maior diferença está em «<b>{l0.I.curto.toLowerCase()}</b>»: {f1(maior[0][2])} ({maior[0][0].toLowerCase()}) e {f1(maior.at(-1)![2])} ({maior.at(-1)![0].toLowerCase()}).</p>
      <ul className="pgn-chave">{chaves.map(([c, n]) => <li key={c}><i data-g={c} className="hab-bola" />{n}</li>)}</ul>
      <ul className="hab-linhas" ref={ref} data-visto={visto ? "" : undefined}>{linhas.map(({ I, pts, a, b }, i) => <li key={I.id} style={{ "--i": i } as React.CSSProperties}><span>{I.curto}</span><div><u style={{ left: `${((a / M) * 100).toFixed(2)}%`, width: `${(((b - a) / M) * 100).toFixed(2)}%` }} />{pts.map(([n, c, v]) => <i key={c} data-g={c} style={{ left: `${((v / M) * 100).toFixed(2)}%` }} data-dica={`${n}\n${f1(v)}`} />)}<b data-l="" style={{ left: `${((a / M) * 100).toFixed(2)}%` }}>{Math.round(a)}</b><b style={{ left: `${((b / M) * 100).toFixed(2)}%` }}>{Math.round(b)}</b></div></li>)}</ul>
    </section>
  );
}

/** Um cigarro por grupo de idades: o comprimento é a percentagem de pessoas que fumam. */
export function Cigarros({ d, fonte }: { d: DadosHabitos; fonte: string }) {
  const F = d.idade, [s, setS] = useState<Sexo>("T"), [k, setK] = useState(F.anos.length - 1), v = F.v[s][k], m = Math.max(...Object.values(F.v).flat(2).map((x) => x ?? 0)), [ref, visto] = useVisto<HTMLDivElement>(0.2), maior = v.reduce<number>((a, x, i) => ((x ?? 0) > (v[a] ?? 0) ? i : a), 0), g = s === "1" ? "Homens" : s === "2" ? "Mulheres" : "Pessoas", R = d.regioes.fuma, reg = Object.entries(R).filter((x): x is [string, number] => x[1] !== null).sort((a, b) => b[1] - a[1]), mr = reg[0][1];
  return (
    <section className="pgn-seccao" aria-labelledby="hab-cigarros">
      <TituloSeccao id="hab-cigarros" fonte={fonte}>
        {g} que fumam, por idade, em {F.anos[k]}
        <Info sobre="estes cigarros"><Ler>Cada cigarro é um grupo de idades. Quanto mais comprido, maior a percentagem de pessoas desse grupo que fuma. A ponta acesa marca o valor.</Ler>Conta quem fuma todos os dias e quem fuma às vezes. O INE assinala uma quebra de série em 2025: os valores não são diretamente comparáveis com os de 2014 e de 2019.</Info>
      </TituloSeccao>
      <div className="pgn-escolhas"><Seletor legenda="Mostrar" valor={s} onMudar={(x) => setS(x as Sexo)} opcoes={SEXOS.map(([valor, rotulo]) => ({ valor, rotulo }))} /><Correr anos={F.anos} k={k} setK={setK} ms={1600} /></div>
      <p className="pgn-frase" aria-live="polite">Em {F.anos[k]}, o grupo com mais fumadores foi o dos <b>{IDADES[maior].replace(" ou mais", " ou mais")} anos</b>, com {f1(v[maior]!)}.</p>
      <div className="hab-cigarros" ref={ref} data-visto={visto ? "" : undefined}>{IDADES.map((n, i) => <div key={n} style={{ "--w": (v[i] ?? 0) / m, "--i": i } as React.CSSProperties} data-dica={`${n} anos\n${v[i] === null ? "Sem valor publicado" : f1(v[i]!)}`}><span>{n}</span><div>{v[i] !== null && <i><u /><em /><s /></i>}<b>{v[i] === null ? "sem valor publicado" : f1(v[i]!)}</b></div></div>)}</div>
      <h3 className="pgn-sub">Pessoas que fumam em cada região, em {d.ano}</h3>
      <ul className="hab-regioes">{reg.map(([c, x], i) => <li key={c} style={{ "--w": x / mr, "--i": i } as React.CSSProperties}><span>{REGIOES[c]}</span><div><i /><b>{f1(x)}</b></div></li>)}</ul>
    </section>
  );
}
