"use client";

/**
 * O desporto federado como um pavilhão: cada modalidade tem um campo com as suas marcações e a área dos seus praticantes, e o pavilhão cresce com o
 * total. A seguir, a modalidade escolhida, o lugar das mulheres em cada uma e o mapa dos distritos.
 */
import { useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { MapaValores } from "@/components/graficos/MapaValores";
import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { quota, soma, type DadosDesporto } from "@/lib/desportoTipos";
import { ROTULOS_CONCELHOS } from "@/lib/rotulosConcelhos";
import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";

import { CHAO, Marcas } from "./Campos";
import { ListaEscolha } from "@/components/ListaEscolha";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }), pc = (v: number) => `${Math.round(v)} %`;
type Tira = { ids: number[]; pe: boolean };
/** Parte o espaço em tiras, com os campos o mais quadrados possível, para o último ano; as mesmas tiras servem para todos. */
function tiras(v: number[], w: number, h: number): Tira[] {
  const fora: Tira[] = [], total = v.reduce((s, x) => s + x, 0), a = v.map((x) => (x / total) * w * h);
  let i = 0;
  while (i < v.length) {
    const pe = w >= h, lado = pe ? h : w, pior = (l: number[]) => { const s = l.reduce((p, x) => p + x, 0); return Math.max(...l.map((x) => Math.max((lado * lado * x) / (s * s), (s * s) / (lado * lado * x)))); };
    const ids = [i]; while (i + ids.length < v.length && pior([...ids, i + ids.length].map((k) => a[k])) <= pior(ids.map((k) => a[k]))) ids.push(i + ids.length);
    const s = ids.reduce((p, k) => p + a[k], 0); if (pe) w -= s / h; else h -= s / w;
    fora.push({ ids, pe }); i += ids.length;
  }
  return fora;
}
/** x, y, largura e altura de cada campo, seguidos. */
function dispor(t: Tira[], v: number[], x: number, y: number, w: number, h: number): number[] {
  const r = new Array<number>(v.length * 4).fill(0); let resto = v.reduce((s, z) => s + z, 0);
  for (const { ids, pe } of t) {
    const s = ids.reduce((p, k) => p + v[k], 0), f = resto ? s / resto : 0, g = pe ? w * f : h * f; let q = 0;
    for (const k of ids) { const p = s ? v[k] / s : 0; r.splice(k * 4, 4, pe ? x : x + q * w, pe ? y + q * h : y, pe ? g : w * p, pe ? h * p : g); q += p; }
    if (pe) { x += g; w -= g; } else { y += g; h -= g; } resto -= s;
  }
  return r;
}

export function Desporto({ d }: { d: DadosDesporto }) {
  const u = d.anos.length - 1, [k, setK] = useState(u), [sel, setSel] = useState("Futebol"), mods = useMemo(() => Object.keys(d.praticantes).filter((m) => m !== "Total" && m !== "Outras").sort((a, b) => soma(d.praticantes[b][u]) - soma(d.praticantes[a][u])).concat("Outras"), [d, u]), T = d.praticantes.Total;
  return (
    <>
      <section className="parlamento-seccao" aria-labelledby="dsp-pavilhao">
        <TituloSeccao id="dsp-pavilhao">
          {n0(soma(T[k]))} praticantes federados, em {d.anos[k]}
          <Info sobre="o pavilhão"><Ler>A área de cada campo é proporcional ao número de praticantes inscritos na federação dessa modalidade, e a do pavilhão, ao total. Uma pessoa inscrita em duas federações conta duas vezes. A prática desportiva sem inscrição numa federação, como a dos ginásios, não está incluída. O aumento da natação a partir de 2014 resulta do programa Portugal a Nadar, que passou a incluir os alunos das escolas de natação. Em 2020 e 2021, durante a pandemia, as inscrições diminuíram.</Ler></Info>
        </TituloSeccao>
        <Pavilhao d={d} mods={mods} k={k} sel={sel} setSel={setSel} />
        <Correr anos={d.anos} k={k} setK={setK} ms={750} />
        <p className="parlamento-nota">Fonte: INE, com dados do Instituto Português do Desporto e Juventude.</p>
      </section>
      <Modalidade d={d} mods={mods} m={sel} setM={setSel} k={k} setK={setK} />
      <Mulheres d={d} mods={mods} sel={sel} setSel={setSel} />
      <Distritos d={d} />
    </>
  );
}

function Pavilhao({ d, mods, k, sel, setSel }: { d: DadosDesporto; mods: string[]; k: number; sel: string; setSel: (m: string) => void }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1160), H = Math.round(W < 620 ? W * 1.5 : Math.min(W * 0.5, 580)), u = d.anos.length - 1, max = Math.max(...d.praticantes.Total.map((p) => soma(p)));
  const t = useMemo(() => tiras(mods.map((m) => soma(d.praticantes[m][u])), W, H), [d, mods, u, W, H]);
  const alvo = useMemo(() => { const f = Math.sqrt(soma(d.praticantes.Total[k]) / max), w = W * f, h = H * f; return dispor(t, mods.map((m) => soma(d.praticantes[m][k])), (W - w) / 2, (H - h) / 2, w, h); }, [t, d, mods, k, W, H, max]), r = useAnimadoLista(alvo, 620);
  return (
    <div ref={caixa} className="dsp-pavilhao">
      <svg data-denso width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Praticantes federados por modalidade em ${d.anos[k]}`}>
        {mods.map((m, i) => {
          const [x, y, w, h] = r.slice(i * 4, i * 4 + 4), v = soma(d.praticantes[m][k]), c = CHAO[m] ?? CHAO.Outras, W1 = Math.max(0, w - 3), H1 = Math.max(0, h - 3), fs = Math.min(19, Math.max(11, Math.sqrt(w * h) / 13)), cabe = W1 > m.length * fs * 0.58 + 12 && H1 > fs * 1.5, cabe2 = cabe && H1 > fs * 3;
          return (
            <svg key={m} x={x + 1.5} y={y + 1.5} width={W1} height={H1} className={`dsp-campo${m === sel ? " eleito" : ""}${c.escuro ? " escuro" : ""}`} onClick={() => setSel(m)} data-dica={`${m}\n${n0(v)} praticantes, ${pc((v / soma(d.praticantes.Total[k])) * 100)} do total\n${pc(quota(d.praticantes[m][k]))} são mulheres`}>
              <rect className="chao" width={W1} height={H1} fill={c.cor} />
              <Marcas m={m} w={W1} h={H1} />
              {cabe && <text x={W1 / 2} y={H1 / 2 + (cabe2 ? -fs * 0.12 : fs * 0.36)} textAnchor="middle" style={{ fontSize: fs }}>{m}{cabe2 && <tspan x={W1 / 2} dy="1.2em" className="n" style={{ fontSize: fs * 0.86 }}>{n0(v)}</tspan>}</text>}
              {m === sel && <rect className="aro" x={1.5} y={1.5} width={Math.max(0, W1 - 3)} height={Math.max(0, H1 - 3)} />}
            </svg>
          );
        })}
      </svg>
    </div>
  );
}

function Modalidade({ d, mods, m, setM, k, setK }: { d: DadosDesporto; mods: string[]; m: string; setM: (m: string) => void; k: number; setK: (k: number) => void }) {
  const [caixa, W] = useLargura<HTMLDivElement>(700), l = d.praticantes[m], u = d.anos.length - 1, A = 210, max = Math.max(...l.map((p) => soma(p))) * 1.08, passo = W / d.anos.length, c = CHAO[m] ?? CHAO.Outras, y = (v: number) => (v / max) * A, ult = <T,>(x: T[] | undefined) => x?.[x.length - 1];
  const quem: [string, string, string | null][] = [["Clubes", ult(d.clubes[m]) != null ? n0(ult(d.clubes[m])!) : "", `em ${ult(d.anosClubes)}`], ["Treinadores", soma(ult(d.treinadores[m]) ?? null) ? n0(soma(ult(d.treinadores[m])!)) : "", soma(ult(d.treinadores[m]) ?? null) ? `${pc(quota(ult(d.treinadores[m])!))} mulheres` : null], ["Árbitros e juízes", soma(ult(d.arbitros[m]) ?? null) ? n0(soma(ult(d.arbitros[m])!)) : "", soma(ult(d.arbitros[m]) ?? null) ? `${pc(quota(ult(d.arbitros[m])!))} mulheres` : null]];
  return (
    <section className="parlamento-seccao" aria-labelledby="dsp-mod">
      <TituloSeccao id="dsp-mod">{m}: {n0(soma(l[k]))} praticantes em {d.anos[k]}<Info sobre="a modalidade"><Ler>Cada coluna é um ano e a altura é o número de praticantes. A parte de baixo, mais escura, são as mulheres e a de cima os homens.</Ler>Praticantes inscritos na federação em cada ano, por sexo. O número de clubes, treinadores e árbitros é o do último ano publicado. Algumas federações não indicam o número de treinadores.</Info></TituloSeccao>
      <div className="dsp-escolha" data-sem-imagem><label><span>Modalidade</span><ListaEscolha rotulo="Modalidade" valor={m} onEscolher={setM} opcoes={mods.map((x) => ({ valor: x, rotulo: x }))} /></label></div>
      <div className="dsp-duas">
        <div ref={caixa} className="dsp-anos" style={{ "--c": c.cor } as React.CSSProperties}>
          <svg data-denso width={W} height={A + 24} viewBox={`0 0 ${W} ${A + 24}`} role="group" aria-label={`${m}: praticantes de ${d.anos[0]} a ${d.anos[u]}`}>
            {l.map((p, i) => { const [h, f] = p ?? [0, 0], x = passo * i + passo * 0.12, w = passo * 0.76; return <g key={d.anos[i]} className={i === k ? "agora" : undefined} onClick={() => setK(i)} data-dica={`${m}, ${d.anos[i]}\n${n0(h + f)} praticantes\n${n0(f)} mulheres, ${n0(h)} homens`}><rect className="alvo" x={passo * i} width={passo} y={0} height={A + 24} /><rect className="h" x={x} width={w} y={A - y(h + f)} height={y(h)} /><rect className="m" x={x} width={w} y={A - y(f)} height={y(f)} />{(i % (W < 480 ? 5 : 2) === 0 || i === k) && !(i !== k && Math.abs(i - k) < (passo < 34 ? 2 : 1)) && <text x={passo * (i + 0.5)} y={A + 18} textAnchor={i === 0 ? "start" : i === u ? "end" : "middle"} dx={i === 0 ? -passo / 2 : i === u ? passo / 2 : 0}>{d.anos[i]}</text>}</g>; })}
          </svg>
          <ul><li><i className="m" />Mulheres</li><li><i className="h" />Homens</li></ul>
        </div>
        <dl className="dsp-quem">
          <div><dt>Mulheres</dt><dd><Rolo texto={pc(quota(l[k]))} sempre /></dd><dd className="nota">dos praticantes em {d.anos[k]}</dd></div>
          {quem.map(([t, v, n]) => <div key={t}><dt>{t}</dt><dd>{v ? <Rolo texto={v} sempre /> : "Sem dados"}</dd>{n && v && <dd className="nota">{n}</dd>}</div>)}
        </dl>
      </div>
      <p className="parlamento-nota">Fonte: INE, com dados do Instituto Português do Desporto e Juventude.</p>
    </section>
  );
}

function Mulheres({ d, mods, sel, setSel }: { d: DadosDesporto; mods: string[]; sel: string; setSel: (m: string) => void }) {
  const u = d.anos.length - 1, l = mods.filter((m) => m !== "Outras").sort((a, b) => quota(d.praticantes[b][u]) - quota(d.praticantes[a][u])), T = d.praticantes.Total;
  return (
    <section className="parlamento-seccao" aria-labelledby="dsp-mulheres">
      <TituloSeccao id="dsp-mulheres">Percentagem de mulheres em cada modalidade<Info sobre="esta lista"><Ler>O círculo cheio é a percentagem de mulheres no último ano e o vazio a de 2004. Quanto mais à direita, maior a percentagem. O traço vertical é a média de todas as modalidades.</Ler>A percentagem de mulheres entre os praticantes de cada modalidade, no primeiro e no último ano. </Info></TituloSeccao>
      <p className="parlamento-nota">Mulheres em cada cem praticantes: {d.anos[0]} e {d.anos[u]}. No total, passaram de {pc(quota(T[0]))} para {pc(quota(T[u]))}.</p>
      <ol className="dsp-mulheres">{l.map((m) => { const a = quota(d.praticantes[m][0]), b = quota(d.praticantes[m][u]); return <li key={m}><button type="button" aria-pressed={m === sel} onClick={() => setSel(m)} data-dica={`${m}\n${d.anos[0]}: ${pc(a)}, ${n0(d.praticantes[m][0]![1])} mulheres\n${d.anos[u]}: ${pc(b)}, ${n0(d.praticantes[m][u]![1])} mulheres`}><span>{m}</span><i><u style={{ left: `${quota(T[u])}%` }} /><em className={b < a ? "desce" : undefined} style={{ left: `${Math.min(a, b)}%`, width: `${Math.abs(b - a)}%` }} /><s style={{ left: `${a}%` }} /><b style={{ left: `${b}%` }} /></i><strong>{pc(b)}</strong></button></li>; })}</ol>
      <ul className="dsp-chave"><li><s />{d.anos[0]}</li><li><b />{d.anos[u]}</li><li><u />Todas as modalidades, {d.anos[u]}</li></ul>
      <p className="parlamento-nota">Fonte: INE, com dados do Instituto Português do Desporto e Juventude.</p>
    </section>
  );
}

const DIST: Record<string, string> = { "01": "Aveiro", "02": "Beja", "03": "Braga", "04": "Bragança", "05": "Castelo Branco", "06": "Coimbra", "07": "Évora", "08": "Faro", "09": "Guarda", "10": "Leiria", "11": "Lisboa", "12": "Portalegre", "13": "Porto", "14": "Santarém", "15": "Setúbal", "16": "Viana do Castelo", "17": "Vila Real", "18": "Viseu", "2": "Açores", "3": "Madeira" };
const zona = (c: string) => (c.startsWith("3") ? "3" : c.startsWith("4") ? "2" : c.slice(0, 2)), LIM = { vezes: [1.7, 2, 2.4, 3], mulheres: [15, 20, 25, 30] };
function Distritos({ d }: { d: DadosDesporto }) {
  const anos = d.anosDistritos, [k, setK] = useState(anos.length - 1), [modo, setModo] = useState<"mulheres" | "vezes">("vezes"), val = (c: string) => { const l = d.distritos[c]; return modo === "vezes" ? (soma(l[0]) ? soma(l[k]) / soma(l[0]) : 0) : quota(l[k]); }, classe = (v: number) => LIM[modo].filter((x) => v > x).length, txt = (v: number) => (modo === "vezes" ? `${v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 })}` : pc(v));
  const valores = useMemo(() => Object.fromEntries(ROTULOS_CONCELHOS.map(([c]) => [c, val(zona(c))])), [k, modo, d]); // eslint-disable-line react-hooks/exhaustive-deps
  const l = Object.keys(DIST).sort((a, b) => val(b) - val(a)), max = modo === "vezes" ? Math.max(...Object.keys(DIST).map((c) => Math.max(...d.distritos[c].map((p) => soma(p) / soma(d.distritos[c][0]))))) : 45;
  return (
    <section className="parlamento-seccao" aria-labelledby="dsp-distritos">
      <TituloSeccao id="dsp-distritos">{modo === "vezes" ? `Crescimento do número de praticantes entre ${anos[0]} e ${anos[k]}` : `Mulheres em cada cem praticantes: ${anos[k]}`}<Info sobre="os distritos"><Ler>No mapa, quanto mais escuro o distrito, maior o crescimento do número de praticantes desde 2004. Um valor de 2 significa o dobro. A coluna da direita é o número de praticantes.</Ler>Praticantes por distrito, segundo a informação das federações ao Instituto Português do Desporto e Juventude. Não inclui os residentes no estrangeiro.</Info></TituloSeccao>
      <div className="dsp-escolha" data-sem-imagem><Seletor legenda="Mapa" valor={modo} onMudar={(v) => setModo(v as "mulheres" | "vezes")} opcoes={[{ valor: "vezes", rotulo: "Crescimento" }, { valor: "mulheres", rotulo: "Mulheres" }]} /></div>
      <div className="dsp-mapa">
        <div>
          <MapaValores valores={valores} classe={(c) => classe(valores[c])} rotulo="Mapa por distrito" dica={(c) => { const z = zona(c), p = d.distritos[z]; return `${z === "2" || z === "3" ? DIST[z] : `Distrito: ${DIST[z]}`}\n${n0(soma(p[k]))} praticantes em ${anos[k]}\n${n0(soma(p[0]))} em ${anos[0]}\n${pc(quota(p[k]))} são mulheres`; }}
            legenda={<p className="dsp-classes">{[0, 1, 2, 3, 4].map((i) => <span key={i}><i className={`mapa-${i + 1}`} />{i === 0 ? `Até ${LIM[modo][0].toLocaleString("pt-PT", { useGrouping: "always" })}` : i === 4 ? `Mais de ${LIM[modo][3].toLocaleString("pt-PT", { useGrouping: "always" })}` : `${LIM[modo][i - 1].toLocaleString("pt-PT", { useGrouping: "always" })} a ${LIM[modo][i].toLocaleString("pt-PT", { useGrouping: "always" })}`}{modo === "mulheres" ? " %" : ""}</span>)}</p>} />
          <Correr anos={anos} k={k} setK={setK} />
        </div>
        <ol className="dsp-lista"><li className="cabeca" aria-hidden="true"><span /><i /><b>{modo === "vezes" ? "vezes" : ""}</b><small>praticantes</small></li>{l.map((c) => { const v = val(c); return <li key={c} data-dica={`${DIST[c]}\n${n0(soma(d.distritos[c][k]))} praticantes em ${anos[k]}\n${n0(soma(d.distritos[c][0]))} em ${anos[0]}`}><span>{DIST[c]}</span><i><em className={`mapa-${classe(v) + 1}`} style={{ width: `${Math.min(100, (v / max) * 100)}%` }} /></i><b>{txt(v)}</b><small>{n0(soma(d.distritos[c][k]))}</small></li>; })}</ol>
      </div>
      <p className="parlamento-nota">Fonte: INE, com dados do Instituto Português do Desporto e Juventude.</p>
    </section>
  );
}
