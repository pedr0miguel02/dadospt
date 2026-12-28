"use client";

/**
 * Os internamentos: o mesmo motivo em três colunas (quem entra, quem ocupa as camas, quem morre), ligadas por faixas que mostram como
 * o peso muda de uma para a outra. O motivo escolhido abre o seu calendário, as idades e o que se trata sem ficar internado; por baixo,
 * o peso de cada motivo em cada hospital.
 */
import { useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosInternamentos, MEDIDAS, MESES_CURTOS, MESES_LONGOS, MOTIVO, nomeHospital, NOMES_IDADE, porDia, type Quem, somar } from "@/lib/internamentosTipos";
import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";

import "@/components/graficos/graficos.css";
import { ListaEscolha } from "@/components/ListaEscolha";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" });
const n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pct = (v: number) => (v > 0 && v < 0.05 ? "< 0,1 %" : `${n1(v)} %`);
const soma = (l: number[]) => l.reduce((a, b) => a + b, 0);

export function Internamentos({ d, transplantes, frases }: { d: DadosInternamentos; transplantes?: React.ReactNode; frases: React.ReactNode }) {
  const [ano, setAno] = useState(d.anos[d.anos.length - 1]);
  const [quem, setQuem] = useState<Quem>("T");
  const [idade, setIdade] = useState<number | null>(null);
  const [motivo, setMotivo] = useState(() => d.capitulos.findIndex((c) => c[0] === 10));
  const linhas = useMemo(() => somar(d, ano, quem, idade), [d, ano, quem, idade]);
  const de = quem === "T" ? (idade === null ? "" : idade === 0 ? " de bebés com menos de 1 ano" : ` de pessoas ${idade === 6 ? "com 65 ou mais anos" : `dos ${NOMES_IDADE[idade]} anos`}`) : `${quem === "F" ? " de mulheres" : " de homens"}${idade === null ? "" : idade === 0 ? " com menos de 1 ano" : idade === 6 ? " com 65 ou mais anos" : ` dos ${NOMES_IDADE[idade]} anos`}`;
  const info = MOTIVO[d.capitulos[motivo][0]];
  return (
    <div className="int" style={{ "--int-cor": info.cor } as React.CSSProperties}>
      <section aria-labelledby="int-fluxo">
        <TituloSeccao id="int-fluxo">Internamentos, dias de cama e óbitos por motivo, em {ano}<Info sobre="estas três colunas"><Ler>Cada coluna reparte 100 % pelos motivos do internamento, que são os capítulos do diagnóstico principal. A mesma cor é o mesmo motivo: uma faixa mais larga na segunda coluna indica internamentos mais longos do que a média; mais larga na terceira, uma mortalidade superior à média. O motivo do internamento não é a causa de morte do certificado de óbito.</Ler></Info></TituloSeccao>
        <div className="int-comandos" data-sem-imagem>
          <Seletor legenda="Ano" valor={ano} onMudar={setAno} opcoes={d.anos.map((a) => ({ valor: a, rotulo: a }))} />
          <Seletor legenda="Quem" valor={quem} onMudar={(v) => setQuem(v as Quem)} opcoes={[{ valor: "T", rotulo: "Todos" }, { valor: "F", rotulo: "Mulheres" }, { valor: "M", rotulo: "Homens" }]} />
          <Seletor legenda="Idade" valor={idade === null ? "" : String(idade)} onMudar={(v) => setIdade(v === "" ? null : Number(v))} opcoes={[{ valor: "", rotulo: "Todas" }, ...NOMES_IDADE.map((n, i) => ({ valor: String(i), rotulo: i === 0 ? "< 1" : i === 6 ? "65 +" : n.replace(" a ", "–") }))]} />
        </div>
        <Fluxo d={d} linhas={linhas} motivo={motivo} aoEscolher={setMotivo} de={de} rotulo={`Os motivos dos internamentos${de}, em ${ano}`} />
      </section>
      <Motivo d={d} ano={ano} motivo={motivo} linhas={linhas} de={de} />
      <Calendario d={d} ano={ano} motivo={motivo} aoEscolher={setMotivo} />
      <Hospitais d={d} ano={ano} />
      {transplantes}
      {frases}
    </div>
  );
}

function Fluxo({ d, linhas, motivo, aoEscolher, rotulo, de }: { de: string; d: DadosInternamentos; linhas: number[][]; motivo: number; aoEscolher: (m: number) => void; rotulo: string }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1100);
  const [foco, setFoco] = useState<number | null>(null);
  const estreito = W < 640, curto = W < 1010, A = estreito ? 560 : 610, topo = 62, larg = estreito ? 14 : 30, lado = estreito ? 0 : Math.min(274, Math.max(182, W * 0.236)), espaco = 3, n = linhas.length;
  const totais = MEDIDAS.map((m) => soma(linhas.map((l) => l[m.i])));
  // Posição e altura de cada motivo em cada coluna, do maior para o menor
  const alvo = useMemo(() => {
    const out = new Array<number>(n * 6).fill(0);
    MEDIDAS.forEach((m, c) => {
      const ord = linhas.map((l, i) => [i, totais[c] ? l[m.i] / totais[c] : 0] as const).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
      const util = A - espaco * Math.max(0, ord.length - 1);
      let y = topo;
      for (const [i, p] of ord) { out[i * 6 + c * 2] = y; out[i * 6 + c * 2 + 1] = p * util; y += p * util + espaco; }
      linhas.forEach((l, i) => { if (!l[m.i]) { out[i * 6 + c * 2] = topo + A; out[i * 6 + c * 2 + 1] = 0; } });
    });
    return out;
  }, [linhas, A]); // eslint-disable-line react-hooks/exhaustive-deps
  const v = useAnimadoLista(alvo, 700), xs = [lado, (W - larg) / 2, W - lado - larg], aceso = foco ?? motivo;
  const faixa = (i: number, c: number) => {
    const x0 = xs[c] + larg, x1 = xs[c + 1], m = (x0 + x1) / 2, y0 = v[i * 6 + c * 2], h0 = v[i * 6 + c * 2 + 1], y1 = v[i * 6 + c * 2 + 2], h1 = v[i * 6 + c * 2 + 3];
    return `M${x0} ${y0.toFixed(1)}C${m} ${y0.toFixed(1)} ${m} ${y1.toFixed(1)} ${x1} ${y1.toFixed(1)}V${(y1 + h1).toFixed(1)}C${m} ${(y1 + h1).toFixed(1)} ${m} ${(y0 + h0).toFixed(1)} ${x0} ${(y0 + h0).toFixed(1)}Z`;
  };
  const parte = (i: number, c: number) => (totais[c] ? (linhas[i][MEDIDAS[c].i] / totais[c]) * 100 : 0);
  return (
    <div ref={caixa} className="int-fluxo" onPointerLeave={() => setFoco(null)}>
      <svg data-denso width={W} height={topo + A + 4} viewBox={`0 0 ${W} ${topo + A + 4}`} role="group" aria-label={rotulo}>
        {MEDIDAS.map((m, c) => (
          <g key={m.titulo} className="cabeca" textAnchor={c === 0 ? "start" : c === 1 ? "middle" : "end"}>
            <text x={c === 0 ? (estreito ? 0 : lado) : c === 1 ? W / 2 : estreito ? W : W - lado} y={18}>{W < 1160 ? m.curto : m.titulo}</text>
            <text className="sub" x={c === 0 ? (estreito ? 0 : lado) : c === 1 ? W / 2 : estreito ? W : W - lado} y={39}>{n0(totais[c])}{W < 1160 ? "" : ` ${m.unidade}`}</text>
          </g>
        ))}
        {linhas.map((_, i) => {
          const cod = d.capitulos[i][0], m = MOTIVO[cod];
          if (!linhas[i][0] && !linhas[i][1]) return null;
          const dica = `${m.nome}\n${MEDIDAS.map((x, c) => `${n0(linhas[i][x.i])} ${x.unidade} (${pct(parte(i, c))})`).join("\n")}`;
          return (
            <g key={cod} className={`motivo${i === aceso ? " forte" : ""}`} style={{ "--c": m.cor } as React.CSSProperties} data-dica={dica} tabIndex={0} role="button" aria-pressed={i === motivo} aria-label={dica.replace(/\n/g, ", ")}
              onPointerEnter={(e) => { if (e.pointerType === "mouse") setFoco(i); }} onClick={() => aoEscolher(i)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); aoEscolher(i); } }}>
              <path d={faixa(i, 0)} /><path d={faixa(i, 1)} />
              {xs.map((x, c) => <rect key={c} x={x} y={v[i * 6 + c * 2]} width={larg} height={Math.max(v[i * 6 + c * 2 + 1], linhas[i][MEDIDAS[c].i] ? 0.6 : 0)} rx={2} />)}
            </g>
          );
        })}
        <g className="motivo aceso cima" style={{ "--c": MOTIVO[d.capitulos[aceso][0]].cor } as React.CSSProperties} aria-hidden="true"><path d={faixa(aceso, 0)} /><path d={faixa(aceso, 1)} /></g>
        <g className="nomes" aria-hidden="true">
          {[0, 1, 2].flatMap((c) => linhas.map((_, i) => {
            const h = v[i * 6 + c * 2 + 1], y = v[i * 6 + c * 2] + h / 2, m = MOTIVO[d.capitulos[i][0]], vis = h >= (estreito ? 15 : 13) || (i === aceso && !estreito && h > 0);
            if (!vis || (c === 1 && estreito && i !== aceso)) return null;
            const cls = i === aceso ? "aceso" : undefined;
            if (c === 1) return <text key={`${c}${i}`} className={cls} x={xs[1] + larg + 7} y={y + 4}>{n1(parte(i, 1))}</text>;
            if (estreito) return <text key={`${c}${i}`} className={cls} x={c === 0 ? larg + 6 : W - larg - 6} y={y + 4} textAnchor={c === 0 ? "start" : "end"}><tspan className="v">{n1(parte(i, c))}</tspan>{i === aceso || h > 17 ? ` ${m.nome.split(/,| e /)[0]}` : ""}</text>;
            return c === 0
              ? <text key={`${c}${i}`} className={cls} x={xs[0] - 10} y={y + 4} textAnchor="end">{curto ? m.nome.split(/,| e /)[0] : m.nome} <tspan className="v">{n1(parte(i, 0))}</tspan></text>
              : <text key={`${c}${i}`} className={cls} x={xs[2] + larg + 10} y={y + 4}><tspan className="v">{n1(parte(i, 2))}</tspan> {curto ? m.nome.split(/,| e /)[0] : m.nome}</text>;
          }))}
        </g>
        {!totais[2] && <text className="vazio" x={xs[2]} y={topo + 40} textAnchor="end">Sem óbitos</text>}
      </svg>
      <p className="int-ajuda">Em cada 100 internamentos{de}, dias de cama e óbitos. <span data-sem-imagem>Escolha um motivo para ver a distribuição por mês, por idade e os casos tratados sem internamento.</span></p>
    </div>
  );
}

function Motivo({ d, ano, motivo, linhas, de }: { d: DadosInternamentos; ano: string; motivo: number; linhas: number[][]; de: string }) {
  const [cod, oficial] = d.capitulos[motivo], m = MOTIVO[cod], l = linhas[motivo];
  const idades = NOMES_IDADE.map((nome, i) => ({ nome, h: d.cubo[ano].M?.[i][motivo][0] ?? 0, f: d.cubo[ano].F?.[i][motivo][0] ?? 0 }));
  const max = Math.max(1, ...idades.flatMap((x) => [x.h, x.f]));
  const amb = d.anos.map((a) => { const t = somar(d, a, "T", null)[motivo]; return { ano: a, i: t[0], a: t[3] }; }), maxA = Math.max(1, ...amb.map((x) => x.i + x.a));
  return (
    <section className="int-motivo" aria-labelledby="int-motivo" aria-live="polite">
      <TituloSeccao id="int-motivo">{m.nome}, em {ano}<Info sobre="este motivo"><Ler>No gráfico circular, cada pétala é um mês: quanto mais comprida, mais internamentos por dia. As barras são os grupos de idade, com os homens à esquerda e as mulheres à direita. A parte às riscas são os casos tratados no próprio dia, sem internamento.</Ler>Na classificação internacional de doenças, este capítulo chama-se «{oficial}».{cod === 21 ? " Inclui os recém-nascidos saudáveis e os tratamentos programados, como a quimioterapia e a diálise." : cod === 22 ? " Inclui a covid-19." : cod === 18 ? " Inclui os internamentos sem diagnóstico atribuído a outro capítulo." : ""}</Info></TituloSeccao>
      <p className="int-frase"><b>{n0(l[0])}</b> internamentos{de}, com <b>{n0(l[1])}</b> dias de cama e <b>{n0(l[2])}</b> óbitos. Mais <b>{n0(l[3])}</b> episódios de ambulatório, sem internamento.</p>
      <div className="int-corpo">
        <div className="int-bloco"><h3>Distribuição por mês</h3><Rosa valores={porDia(d, motivo, ano)} grande ano={ano} totais={d.meses[motivo].slice(d.anos.indexOf(ano) * 12, d.anos.indexOf(ano) * 12 + 12)} /></div>
        <div className="int-bloco"><h3>Distribuição por idade</h3>
          <div className="int-sino">
            <p className="cab"><span>Homens</span><span /><span>Mulheres</span></p>
            {idades.map((x) => (
              <div key={x.nome} className="linha" data-dica={`${x.nome}${x.nome.includes("ano") ? "" : " anos"}\nHomens: ${n0(x.h)}\nMulheres: ${n0(x.f)}`}>
                <span className="h"><em>{n0(x.h)}</em><i style={{ width: `${(x.h / max) * 100}%` }} /></span><b>{x.nome.replace("Menos de 1 ano", "< 1")}</b><span className="m"><i style={{ width: `${(x.f / max) * 100}%` }} /><em>{n0(x.f)}</em></span>
              </div>
            ))}
          </div>
        </div>
        <div className="int-bloco"><h3>Internamento e ambulatório</h3>
          <div className="int-amb">
            {amb.map((x) => (
              <div key={x.ano} className={x.ano === ano ? "linha aceso" : "linha"} data-dica={`${x.ano}\nInternamentos: ${n0(x.i)}\nAmbulatório: ${n0(x.a)}`}>
                <span>{x.ano}</span><p><i style={{ width: `${(x.i / maxA) * 100}%` }} /><i className="amb" style={{ width: `${(x.a / maxA) * 100}%` }} /></p><b><Rolo texto={pct((x.a / Math.max(1, x.i + x.a)) * 100)} sempre /></b>
              </div>
            ))}
            <p className="int-legenda"><span><i />Internamentos</span><span><i className="amb" />Ambulatório e percentagem do total</span></p>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Doze pétalas, uma por mês: o comprimento é o número de internamentos por dia. Um motivo igual o ano inteiro desenha um círculo. */
function Rosa({ valores, grande = false, ano, totais }: { valores: number[]; grande?: boolean; ano?: string; totais?: number[] }) {
  const v = useAnimadoLista(valores, 600), max = Math.max(0.001, ...valores), C = grande ? 150 : 50, R0 = grande ? 26 : 9, R = grande ? 116 : 40;
  const pt = (r: number, g: number) => { const a = ((g - 90) * Math.PI) / 180; return `${(C + r * Math.cos(a)).toFixed(1)} ${(C + r * Math.sin(a)).toFixed(1)}`; };
  const alto = valores.indexOf(Math.max(...valores)), baixo = valores.indexOf(Math.min(...valores)), casas = max < 10 ? n1 : n0;
  return (
    <svg data-denso className={grande ? "int-rosa grande" : "int-rosa"} viewBox={`0 0 ${C * 2} ${C * 2}`} aria-hidden={!grande} role={grande ? "group" : undefined} aria-label={grande ? `Internamentos por dia em cada mês de ${ano}` : undefined}>
      {grande && [0.5, 1].map((k) => <circle key={k} cx={C} cy={C} r={R0 + (R - R0) * k} className="anel" />)}
      {v.map((x, i) => {
        const r = R0 + (R - R0) * Math.max(0, x / max), a = i * 30 + 1.2, b = (i + 1) * 30 - 1.2;
        return <path key={i} d={`M${pt(R0, a)}L${pt(r, a)}A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${pt(r, b)}L${pt(R0, b)}A${R0} ${R0} 0 0 0 ${pt(R0, a)}Z`} style={{ fillOpacity: 0.35 + 0.65 * (x / max) }}
          data-dica={grande && totais ? `${MESES_LONGOS[i][0].toUpperCase()}${MESES_LONGOS[i].slice(1)} de ${ano}\n${casas(valores[i])} internamentos por dia\n${n0(totais[i])} no mês` : undefined} />;
      })}
      {grande && MESES_CURTOS.map((m, i) => { const [x, y] = pt(R + 17, i * 30 + 15).split(" "); return <text key={m} x={x} y={Number(y) + 4} textAnchor="middle" className={i === alto || i === baixo ? "forte" : undefined}>{m}</text>; })}
      {grande && <><text x={C} y={C - 1} textAnchor="middle" className="centro">{casas(Math.max(...valores))}</text><text x={C} y={C + 12} textAnchor="middle" className="centro sub">por dia</text></>}
    </svg>
  );
}

function Calendario({ d, ano, motivo, aoEscolher }: { d: DadosInternamentos; ano: string; motivo: number; aoEscolher: (m: number) => void }) {
  // Do mais sazonal para o mais regular: a distância entre o mês mais cheio e o mais vazio, face ao mais cheio
  const l = d.capitulos.map((_, i) => ({ i, v: porDia(d, i, ano) })).map((x) => ({ ...x, s: 1 - Math.min(...x.v) / Math.max(0.001, ...x.v) })).sort((a, b) => b.s - a.s);
  return (
    <section aria-labelledby="int-meses">
      <TituloSeccao id="int-meses">Internamentos por mês e motivo, em {ano}<Info sobre="as pétalas"><Ler>Cada pétala é um mês, de janeiro, no topo, a dezembro, no sentido dos ponteiros do relógio. O comprimento é o número médio de internamentos por dia, à escala do mês com o valor mais alto desse motivo. Os motivos estão ordenados do que mais varia ao longo do ano para o mais regular.</Ler></Info></TituloSeccao>
      <ul className="int-rosas">
        {l.map(({ i, v }) => {
          const m = MOTIVO[d.capitulos[i][0]], alto = v.indexOf(Math.max(...v)), baixo = v.indexOf(Math.min(...v));
          return <li key={i}><button type="button" aria-pressed={i === motivo} style={{ "--c": m.cor } as React.CSSProperties} onClick={() => aoEscolher(i)} data-dica={`${m.nome}\nValor mais alto: ${MESES_LONGOS[alto]}, ${(v[alto] < 10 ? n1 : n0)(v[alto])} por dia\nValor mais baixo: ${MESES_LONGOS[baixo]}, ${(v[baixo] < 10 ? n1 : n0)(v[baixo])} por dia`}><Rosa valores={v} /><span>{m.nome}</span><small>{MESES_CURTOS[alto]} / {MESES_CURTOS[baixo]}</small></button></li>;
        })}
      </ul>
      <p className="int-ajuda">Por baixo de cada motivo estão os meses com o valor mais alto e mais baixo.</p>
    </section>
  );
}

const MARCAS = [1, 5, 10, 20, 40, 60], TETO = 72;
function Hospitais({ d, ano }: { d: DadosInternamentos; ano: string }) {
  const [h, setH] = useState(() => Math.max(0, d.hospitais.findIndex((x) => /Coimbra/.test(x[0]) && /Unidade/.test(x[0]))));
  const [caixa, W] = useLargura<HTMLDivElement>(1000);
  const estreito = W < 640, lado = estreito ? 0 : 236, fim = estreito ? 12 : 70, alto = estreito ? 44 : 27, topo = 26;
  const p = d.porHospital[ano], tot = p.map((l) => soma(l.map((x) => x[0]))), pais = d.capitulos.map((_, i) => soma(p.map((l) => l[i][0]))), tp = soma(pais);
  const parte = (hh: number, i: number) => (tot[hh] ? (p[hh][i][0] / tot[hh]) * 100 : 0), noPais = (i: number) => (pais[i] / tp) * 100;
  const ord = [...d.capitulos.keys()].sort((a, b) => pais[b] - pais[a]).slice(0, 18);
  const x = (v: number) => lado + 8 + Math.sqrt(Math.min(v, TETO) / TETO) * (W - lado - fim - 8), y = (k: number) => topo + k * alto + (estreito ? 29 : alto / 2);
  const difs = ord.map((i) => [i, parte(h, i) - noPais(i)] as const).sort((a, b) => b[1] - a[1]), mais = difs[0], menos = difs[difs.length - 1];
  const chave = ord.map((i) => parte(h, i).toFixed(3)).join(" "), linha = useAnimadoLista(useMemo(() => chave.split(" ").map(Number), [chave]), 600).map(x);
  const lista = d.hospitais.map((n, i) => ({ i, nome: nomeHospital(n[0]), regiao: n[1].replace(/^Região de Saúde (do|de|da) /, "") })), regioes = [...new Set(lista.map((l) => l.regiao))];
  const nome = lista[h].nome;
  return (
    <section aria-labelledby="int-hosp">
      <TituloSeccao id="int-hosp">Motivos de internamento em cada hospital, em {ano}<Info sobre="este gráfico"><Ler>Em cada linha, cada ponto é um hospital ou uma unidade local de saúde, posicionado pela percentagem desse motivo nos seus internamentos. O traço é o valor do conjunto do continente. A escala é mais larga nas percentagens pequenas, onde está a maioria dos pontos. Os institutos de oncologia têm valores muito altos nos tumores.</Ler></Info></TituloSeccao>
      <div className="int-comandos">
        <label data-sem-imagem><span>Hospital</span><ListaEscolha rotulo="Hospital" valor={String(h)} onEscolher={(v) => setH(Number(v))} opcoes={regioes.flatMap((r) => lista.filter((l) => l.regiao === r).map((l) => ({ valor: String(l.i), rotulo: l.nome, grupo: r })))} /></label>
      </div>
      <p className="int-frase"><b>{nome}</b>: {n0(tot[h])} internamentos. Em comparação com o conjunto do continente, têm maior peso {MOTIVO[d.capitulos[mais[0]][0]].nome.toLowerCase()} ({pct(parte(h, mais[0]))}, em comparação com {pct(noPais(mais[0]))}) e menor peso {MOTIVO[d.capitulos[menos[0]][0]].nome.toLowerCase()} ({pct(parte(h, menos[0]))}, em comparação com {pct(noPais(menos[0]))}).</p>
      <div ref={caixa} className="int-hosp">
        <svg data-denso width={W} height={topo + ord.length * alto + 6} viewBox={`0 0 ${W} ${topo + ord.length * alto + 6}`} role="group" aria-label={`O peso de cada motivo nos internamentos de cada hospital, com ${nome} em destaque`}>
          {MARCAS.map((m) => <g key={m} className="marca"><line x1={x(m)} x2={x(m)} y1={topo - 6} y2={topo + ord.length * alto} /><text x={x(m)} y={12} textAnchor="middle">{m} %</text></g>)}
          <path className="fio" d={linha.map((a, k) => `${k ? "L" : "M"}${a.toFixed(1)} ${y(k)}`).join("")} />
          {ord.map((i, k) => {
            const m = MOTIVO[d.capitulos[i][0]];
            return (
              <g key={i} style={{ "--c": m.cor } as React.CSSProperties}>
                <text className="nome halo" x={estreito ? 8 : lado - 12} y={estreito ? y(k) - 13 : y(k) + 4} textAnchor={estreito ? "start" : "end"}>{m.nome}</text>
                {p.map((_, j) => (j === h ? null : <circle key={j} cx={x(parte(j, i))} cy={y(k)} r={estreito ? 3.4 : 4.4} data-dica={`${lista[j].nome}\n${m.nome}: ${pct(parte(j, i))}\n${n0(p[j][i][0])} internamentos`} onClick={() => setH(j)} />))}
                <line className="pais" x1={x(noPais(i))} x2={x(noPais(i))} y1={y(k) - 9} y2={y(k) + 9} data-dica={`Conjunto do Continente\n${m.nome}: ${pct(noPais(i))}`} />
                {!estreito && <text className="valor" x={W} y={y(k) + 4} textAnchor="end">{pct(parte(h, i))}</text>}
              </g>
            );
          })}
          {ord.map((i, k) => <circle key={i} className="eleito" cx={linha[k]} cy={y(k)} r={estreito ? 5.5 : 7} style={{ fill: MOTIVO[d.capitulos[i][0]].cor }} data-dica={`${nome}\n${MOTIVO[d.capitulos[i][0]].nome}: ${pct(parte(h, i))}\n${n0(p[h][i][0])} internamentos`} />)}
        </svg>
      </div>
      <p className="int-legenda"><span><i className="bola" />{nome}</span><span><i className="risco" />Conjunto do Continente</span><span><i className="outros" />Os outros hospitais</span></p>
    </section>
  );
}
