"use client";

/**
 * De onde vem a eletricidade, mês a mês: o mês escolhido (fonte a fonte) ao lado das camadas de todos os meses, que servem de régua; a
 * matriz de meses e anos de cada fonte; as estações do ano; os 27 no mesmo mês; e o que se compra e vende a Espanha. Tudo preso ao mesmo mês.
 */
import { useCallback, useEffect, useMemo, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { AreasEmpilhadas, type Camada } from "@/components/graficos/AreasEmpilhadas";
import { Circular } from "@/components/graficos/Circular";
import { Colunas3D } from "@/components/graficos/Colunas3D";
import { Info, Ler } from "@/components/Info";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type DadosEletricidade, FONTES_ELETRICAS, type FonteEletrica, type Mensal } from "@/lib/eletricidadeTipos";
import { useAnimado } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";
import { ListaEscolha } from "@/components/ListaEscolha";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const CURTOS = MESES.map((m) => m.slice(0, 3));
const p1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const n0 = (v: number) => Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" }).replace(/\s/g, "\u00a0");
const longo = (m: string) => `${MESES[Number(m.slice(5)) - 1]} de ${m.slice(0, 4)}`;
const curto = (m: string) => `${CURTOS[Number(m.slice(5)) - 1]}. ${m.slice(0, 4)}`;

/** Um desenho por fonte: reconhece-se sem ler. */
function IconeFonte({ id }: { id: string }) {
  const d: Record<string, React.ReactNode> = {
    RA100: <path d="M12 3.2c3.6 4.4 5.6 7.4 5.6 10.200a5.6 5.6 0 0 1-11.2 0c0-2.8 2-5.8 5.6-10.200z" />,
    RA300: <><path d="M12 11.500V21M9.8 21h4.4" /><path d="M12 9.500c-.6-2.8-.2-5.4 1.2-7 1.2 2 .8 4.8-1.2 7zM12.4 9.900c2.7 1 4.7 2.7 5.3 4.7-2.3 0-4.6-1.7-5.3-4.700zM11.5 9.900c-2 2-4.4 2.9-6.4 2.4 1.2-2 3.7-3 6.4-2.400z" /></>,
    RA400: <><circle cx="12" cy="12" r="4.2" /><path d="M12 2.800v2.400M12 18.800v2.400M2.8 12h2.400M18.8 12h2.400M5.5 5.500l1.7 1.700M16.8 16.800l1.7 1.700M5.5 18.500l1.7-1.700M16.8 7.200l1.7-1.7" /></>,
    CF_R: <path d="M5 19c0-8 5-13 14.5-14C19 14 14 19 7.5 17.500M5 20.500c1.5-4 4-6.5 8-8.5" />,
    RA200: <path d="M4 20h16M7.5 16c-1.6-2 1.6-3.4 0-5.600S9 6.6 7.5 4.400M12 16c-1.6-2 1.6-3.4 0-5.600s1.5-3.8 0-6M16.5 16c-1.6-2 1.6-3.4 0-5.600s1.5-3.8 0-6" />,
    N9000: <><circle cx="12" cy="12" r="1.7" /><ellipse cx="12" cy="12" rx="9" ry="3.7" /><ellipse cx="12" cy="12" rx="9" ry="3.7" transform="rotate(60 12 12)" /><ellipse cx="12" cy="12" rx="9" ry="3.7" transform="rotate(120 12 12)" /></>,
    G3000: <path d="M12 3c.6 3.6 5.2 5.6 5.2 10.400a5.2 5.2 0 0 1-10.4 0c0-2 1-3.4 2.2-4.6.3 1.6 1 2.4 1.9 2.800C10.4 8.6 10.6 5.6 12 3z" />,
    C0000: <path d="M4 15.5 7.5 8l6-2.500L20 10l-1.5 7.5-7 2.500zM7.5 8l4.5 4.500M12 12.500l8-2.500M12 12.5 11.5 20" />,
    O4000XBIO: <><rect x="6" y="3.8" width="12" height="16.4" rx="1.8" /><path d="M6 8.600h12M6 15.400h12" /></>,
  };
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{d[id] ?? <circle cx="12" cy="12" r="5" />}</svg>;
}

export function Eletricidade({ dados, nomes, frases }: { dados: DadosEletricidade; nomes: Record<string, string>; frases: React.ReactNode }) {
  const n = dados.meses.length;
  const [k, setK] = useState(n - 1);
  const [toca, setToca] = useState(false);
  const [vista, setVista] = useState<"ano" | "mes">("ano");
  const [unidade, setUnidade] = useState<"pc" | "gwh">("gwh");
  const [so, setSo] = useState<string | null>(null);
  const mudar = useCallback((q: number) => { setToca(false); setK(q); }, []);
  // Os meses de cada ano: a vista anual junta os meses já publicados
  const anos = useMemo(() => [...new Set(dados.meses.map((m) => m.slice(0, 4)))].map((a) => { const de = dados.meses.findIndex((m) => m.startsWith(a)); return { ano: a, de, ate: dados.meses.findLastIndex((m) => m.startsWith(a)) }; }), [dados.meses]);
  const j = anos.findIndex((a) => k >= a.de && k <= a.ate), noAno = vista === "ano", periodo = noAno ? anos[j] : { ano: "", de: k, ate: k };
  // Toca sempre ano a ano, devagar, para se ver cada fatia a crescer ou a encolher
  useEffect(() => {
    if (!toca) return;
    if (j >= anos.length - 1) { setToca(false); return; }
    const t = window.setTimeout(() => setK(anos[j + 1].ate), 2300);
    return () => window.clearTimeout(t);
  }, [toca, j, anos]);
  const junto = useCallback((id: string) => { let t = 0; for (let q = periodo.de; q <= periodo.ate; q++) t += dados.gwh[id]?.[q] ?? 0; return t; }, [dados, periodo.de, periodo.ate]);
  const fontes = useMemo(() => FONTES_ELETRICAS.filter((f) => dados.gwh[f.id]), [dados]);
  const camadas: Camada[] = useMemo(() => fontes.map((f, i) => ({ chave: f.id, nome: f.nome, cor: (i % 6) + 1, fundo: f.cor, valores: dados.gwh[f.id] })), [fontes, dados]);
  const rotulos = useMemo(() => dados.meses.map(curto), [dados.meses]);
  const [cima, L] = useLargura<HTMLDivElement>(1160);
  const largo = L > 960;
  const eixo = useMemo(() => dados.meses.map((m) => (m.endsWith("-01") && (largo || Number(m.slice(0, 4)) % 2) ? m.slice(0, 4) : null)), [dados.meses, largo]);
  const totalProduzido = junto("TOTAL") || 1;
  const parte = (id: string) => (noAno ? (junto(id) / totalProduzido) * 100 : dados.pc[id]?.[k] ?? 0);
  const ren = useAnimado(parte("RA000"), noAno ? 1500 : 420);
  const cheio = !noAno || periodo.ate - periodo.de === 11;
  const quando = noAno ? (cheio ? periodo.ano : `${periodo.ano}, até ${MESES[Number(dados.meses[periodo.ate].slice(5)) - 1]}`) : longo(dados.meses[k]);

  return (
    <div className="elt">
      <section className="elt-secao-fontes" aria-labelledby="elt-fontes">
      <TituloSeccao id="elt-fontes" ler={<>O círculo e a lista mostram a percentagem de cada fonte no período escolhido. No gráfico, cada cor é uma fonte e a altura é a quantidade produzida em cada mês. Escolha um mês no gráfico ou toque no botão para percorrer os anos.</>}>Produção de eletricidade por fonte, desde {dados.meses[0].slice(0, 4)}</TituloSeccao>
      <div className="elt-cima" ref={cima}>
        <div className="elt-mes">
          <div className="elt-mes-topo">
            <button type="button" className="elt-tocar" aria-label={toca ? "Parar" : "Ver a evolução"} onClick={() => { setVista("ano"); if (!toca && j >= anos.length - 1) setK(anos[0].ate); setToca(!toca); }}>
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">{toca ? <path d="M4 3h3.6v12H4zM10.4 3H14v12h-3.6z" /> : <path d="M4.5 2.6v12.8L15.2 9z" />}</svg>
            </button>
            <p>{quando}</p>
            <Seletor legenda="" valor={vista} onMudar={(v) => { setToca(false); setVista(v as "ano" | "mes"); }} opcoes={[{ valor: "ano", rotulo: "Ano" }, { valor: "mes", rotulo: "Mês" }]} />
          </div>
          <p className="elt-ren"><b>{p1(ren)} %</b><span>da eletricidade produzida em Portugal foi de origem renovável</span></p>
          <Circular altura={330} minimo={0.05} folga={98} duracao={noAno ? 1500 : 700} escolhida={so} aoEscolher={setSo} percentagem={(v) => `${p1(v * 100)}\u00a0%`} rotulo={`A eletricidade produzida em ${quando}, por fonte: ${fontes.filter((f) => junto(f.id)).map((f) => `${f.nome}, ${p1(parte(f.id))} %`).join("; ")}`}
            fatias={fontes.map((f) => ({ id: f.id, nome: f.nome, valor: junto(f.id), cor: f.cor, grupo: f.renovavel ? "renováveis" : "outras", dica: `${f.nome}: ${n0(junto(f.id))}\u00a0GWh\n${p1(parte(f.id))} % da produção` }))} />
          <ol className="elt-linha-anos" aria-label="Escolher o ano">
            {anos.map((a, q) => { let t = 0, r = 0; for (let z = a.de; z <= a.ate; z++) { t += dados.gwh.TOTAL?.[z] ?? 0; r += dados.gwh.RA000?.[z] ?? 0; } return <li key={a.ano}><button type="button" aria-pressed={q === j} style={{ "--r": r / (t || 1) } as React.CSSProperties} onClick={() => { setToca(false); setVista("ano"); setK(a.ate); }} data-dica={`${a.ano}: ${p1((r / (t || 1)) * 100)} % de renováveis`}><i aria-hidden="true" /><span>{a.ano.slice(2)}</span></button></li>; })}
          </ol>
        </div>
        <div className="elt-camadas">
          <div className="elt-comandos">
            <Seletor legenda="Mostrar" valor={unidade} onMudar={(v) => setUnidade(v as "pc" | "gwh")} opcoes={[{ valor: "gwh", rotulo: "Quantidade" }, { valor: "pc", rotulo: "Em 100 %" }]} />
            {so && <button type="button" className="elt-todas" onClick={() => setSo(null)}>Ver todas as fontes</button>}
          </div>
          <AreasEmpilhadas anos={rotulos} camadas={camadas} atual={k} faixa={noAno ? [periodo.de, periodo.ate] : undefined} aoMudar={mudar} escolhida={so} aoEscolher={setSo} peso={unidade === "pc"} formatar={(v) => `${n0(v)}\u00a0GWh`} rotulo="Eletricidade produzida em cada mês, por fonte" altura={largo ? 560 : 340} eixo={eixo} />
          <ul className="elt-fontes">
            {fontes.map((f) => {
              const g = junto(f.id), pc = parte(f.id);
              return (
                <li key={f.id} style={{ "--c": f.cor } as React.CSSProperties} data-zero={!g || undefined}>
                  <button type="button" aria-pressed={so === f.id} onClick={() => setSo(so === f.id ? null : f.id)} data-dica={`${f.nome}, ${quando}: ${n0(g)}\u00a0GWh\n${p1(pc)} % da produção`}>
                    <IconeFonte id={f.id} /><span>{f.nome}</span><b>{g ? `${p1(pc)} %` : "0 %"}</b><small>{n0(g)}&nbsp;GWh</small>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      </section>

      {frases}

      <Matriz dados={dados} fontes={fontes} k={k} aoMudar={mudar} />
      <Relevo dados={dados} k={k} aoMudar={mudar} />
      <Estacoes dados={dados} fontes={fontes} k={k} />
      <Paises dados={dados} nomes={nomes} />
      <Trocas dados={dados} k={k} aoMudar={mudar} />
    </div>
  );
}

const PESO: Record<string, string> = { RA000: "das renováveis", RA300: "do vento", RA400: "do sol", RA100: "da água", N9000: "do nuclear", G3000: "do gás natural", C0000: "do carvão" };

/** Uma linha por mês do ano e uma coluna por ano: o mais escuro é o mês em que a fonte pesou mais. */
function Matriz({ dados, fontes, k, aoMudar }: { dados: DadosEletricidade; fontes: FonteEletrica[]; k: number; aoMudar: (k: number) => void }) {
  const [id, setId] = useState("RA000");
  const opcoes = [{ id: "RA000", nome: "Renováveis", escura: "#0b4d3b", cor: "var(--elt-ren)" }, ...fontes.filter((f) => ["RA100", "RA300", "RA400", "G3000", "C0000"].includes(f.id))];
  const o = opcoes.find((x) => x.id === id)!;
  const v = dados.pc[id], cheios = v.filter((x): x is number => x !== null), lo = Math.min(...cheios), hi = Math.max(...cheios);
  const anos = [...new Set(dados.meses.map((m) => m.slice(0, 4)))];
  const onde = new Map(dados.meses.map((m, i) => [m, i]));
  // Sempre a escurecer; salta os tons do meio, onde nem a letra branca nem a escura se leem bem
  const tom = (x: number) => { const u = (x - lo) / (hi - lo || 1); return u < 0.6 ? 6 + u * 88 : 67 + (u - 0.6) * 82; };
  return (
    <section aria-labelledby="elt-meses">
      <TituloSeccao id="elt-meses">Percentagem {PESO[id]} em cada mês, desde {anos[0]}<Info sobre="os quadrados"><Ler>Cada quadrado é um mês: a percentagem da fonte na eletricidade produzida em Portugal. Quanto mais escuro, maior a percentagem. Escolha um quadrado para ver os valores desse mês.</Ler></Info></TituloSeccao>
      <div className="elt-escolha" role="radiogroup" aria-label="Fonte">
        {opcoes.map((x) => <button key={x.id} type="button" role="radio" aria-checked={x.id === id} style={{ "--c": x.cor } as React.CSSProperties} onClick={() => setId(x.id)}><i />{x.nome}</button>)}
      </div>
      <div className="elt-matriz" style={{ "--n": anos.length, "--e": o.escura } as React.CSSProperties}>
        <span />{anos.map((a) => <b key={a}><span>{a}</span></b>)}
        {MESES.map((m, i) => (
          <div key={m} className="elt-matriz-linha">
            <span><span>{m}</span><abbr title={m}>{CURTOS[i]}</abbr></span>
            {anos.map((a) => {
              const q = onde.get(`${a}-${String(i + 1).padStart(2, "0")}`), x = q === undefined ? null : v[q];
              if (q === undefined || x === null) return <i key={a} />;
              const t = tom(x);
              return <button key={a} type="button" className={q === k ? "ativo" : undefined} data-clara={t < 60 || undefined} style={{ "--t": `${t}%`, "--d": `${(i + Number(a) - Number(anos[0])) * 14}ms` } as React.CSSProperties} data-dica={`${o.nome}, ${m} de ${a}: ${p1(x)} %`} aria-label={`${m} de ${a}: ${p1(x)} %`} onClick={() => aoMudar(q)}>{Math.round(x)}</button>;
            })}
          </div>
        ))}
      </div>
      <p className="elt-regua" aria-hidden="true" style={{ "--e": o.escura } as React.CSSProperties}><span>{p1(lo)} %</span><i /><span>{p1(hi)} %</span></p>
    </section>
  );
}

/** Da mais baixa à mais alta, para as colunas a três dimensões (as cores de cada fonte, do claro ao escuro). */
const TONS: Record<string, string[]> = { RA400: ["#fbe6b4", "#f3b63a", "#c97a06"], RA300: ["#c9ece8", "#43b7ad", "#0b6a66"], RA100: ["#cfe0f8", "#4d8be0", "#123f86"], G3000: ["#e1e6ec", "#97a3b2", "#4a5667"], C0000: ["#dfe2e7", "#7d8795", "#20262f"] };
const COMECO: Record<string, string> = { RA400: "Produção solar", RA300: "Produção eólica", RA100: "Produção hídrica", G3000: "Produção a gás natural", C0000: "Produção a carvão" };

/** A mesma fonte com a estação do ano num lado e os anos no outro: vê-se ao mesmo tempo o que sobe no verão e o que cresce de ano para ano. */
function Relevo({ dados, k, aoMudar }: { dados: DadosEletricidade; k: number; aoMudar: (k: number) => void }) {
  const [id, setId] = useState("RA400"), v = dados.gwh[id], anos = useMemo(() => [...new Set(dados.meses.map((m) => m.slice(0, 4)))], [dados.meses]), onde = useMemo(() => new Map(dados.meses.map((m, i) => [m, i])), [dados.meses]), chave = (l: number, c: number) => `${anos[l]}-${String(c + 1).padStart(2, "0")}`;
  const valores = useMemo(() => anos.map((a) => MESES.map((_, c) => { const i = onde.get(`${a}-${String(c + 1).padStart(2, "0")}`); return i === undefined ? null : (v[i] ?? null); })), [anos, onde, v]);
  const topo = v.reduce<number>((m, x, i) => ((x ?? -1) > (v[m] ?? -1) ? i : m), 0), mes = dados.meses[topo], antigo = dados.meses.findIndex((m) => m.slice(5) === mes.slice(5)), escolhidoMes = dados.meses[k], sel: [number, number] = [anos.indexOf(escolhidoMes.slice(0, 4)), Number(escolhidoMes.slice(5)) - 1];
  return (
    <section className="c3d-seccao" aria-labelledby="elt-relevo">
      <TituloSeccao id="elt-relevo">{COMECO[id]} em cada mês e ano<Info sobre="estas colunas"><Ler>Cada coluna é um mês, e a altura é a eletricidade produzida em Portugal com esta fonte, em gigawatts-hora. Num eixo estão os meses e no outro os anos, para comparar as estações do ano e a evolução entre anos. Arraste para rodar o gráfico e escolha uma coluna para ver esse mês em toda a página.</Ler></Info></TituloSeccao>
      <div className="elt-escolha" role="radiogroup" aria-label="Fonte">{FONTES_ELETRICAS.filter((f) => TONS[f.id] && dados.gwh[f.id]).map((f) => <button key={f.id} type="button" role="radio" aria-checked={f.id === id} style={{ "--c": f.cor } as React.CSSProperties} onClick={() => setId(f.id)}><i />{f.nome}</button>)}</div>
      <p className="c3d-frase">O mês mais alto foi <b>{longo(mes)}</b>, com <b>{n0(v[topo] ?? 0)}&nbsp;GWh</b>.{antigo !== topo && v[antigo] !== null && <> Em {longo(dados.meses[antigo])} foram <b>{n0(v[antigo] ?? 0)}</b>.</>}</p>
      <Colunas3D linhas={anos} colunas={CURTOS} valores={valores} cores={TONS[id]} realce={id === "RA400" ? "#1764f2" : "#ffc72e"} escolhida={sel} aoEscolher={(l, c) => { const i = onde.get(chave(l, c)); if (i !== undefined) aoMudar(i); }} formatar={(x) => `${n0(x)}\u00a0GWh`} nome={(l, c) => `${MESES[c]} de ${anos[l]}`} rotulo={`${COMECO[id]}: eletricidade produzida em cada mês desde ${anos[0]}. O mês mais alto foi ${longo(mes)}, com ${n0(v[topo] ?? 0)} GWh.`} />
    </section>
  );
}

/** Água, vento, sol e gás ao longo do ano: uma linha por ano, na mesma escala. */
function Estacoes({ dados, fontes, k }: { dados: DadosEletricidade; fontes: FonteEletrica[]; k: number }) {
  const anoDoMes = dados.meses[k].slice(0, 4);
  // O ano em que se carregou fica escolhido, até se mudar o mês da página
  const [escolhido, setEscolhido] = useState<{ ano: string; mes: string } | null>(null);
  const ano = escolhido?.mes === anoDoMes ? escolhido.ano : anoDoMes;
  const anos = useMemo(() => [...new Set(dados.meses.map((m) => m.slice(0, 4)))], [dados.meses]);
  const l = fontes.filter((f) => ["RA100", "RA300", "RA400", "G3000"].includes(f.id));
  const topo = Math.ceil(Math.max(...l.flatMap((f) => dados.gwh[f.id].map((v) => v ?? 0))) / 500) * 500;
  const W = 300, H = 170, x = (m: number) => (m / 11) * W, y = (v: number) => H - (v / topo) * H;
  const linha = (v: Mensal, a: string) => {
    let d = "";
    dados.meses.forEach((m, i) => { if (m.slice(0, 4) !== a || v[i] === null) return; d += `${d ? "L" : "M"}${x(Number(m.slice(5)) - 1).toFixed(1)} ${y(v[i]!).toFixed(1)}`; });
    return d;
  };
  return (
    <section aria-labelledby="elt-estacoes">
      <TituloSeccao id="elt-estacoes">Produção mensal por fonte, em {ano}<Info sobre="as linhas"><Ler>Cada quadro é uma fonte de eletricidade, de janeiro a dezembro. A linha forte é o ano escolhido e as claras são os outros anos. Quando a linha forte está acima das outras, a produção foi superior à dos outros anos.</Ler>Uma linha por ano, de janeiro a dezembro, em gigawatts-hora e na mesma escala nos quatro quadros. A linha forte é o ano escolhido.</Info></TituloSeccao>
      <ul className="elt-anos" aria-label="Escolher o ano">
        {anos.map((a) => <li key={a}><button type="button" aria-pressed={a === ano} onClick={() => setEscolhido({ ano: a, mes: anoDoMes })}>{a}</button></li>)}
      </ul>
      <div className="elt-quadros">
        {l.map((f) => {
          const v = dados.gwh[f.id], pontos = dados.meses.flatMap((m, i) => (m.slice(0, 4) === ano && v[i] !== null ? [{ m: Number(m.slice(5)) - 1, v: v[i]! }] : []));
          const alto = pontos.reduce((a, b) => (b.v > a.v ? b : a), pontos[0]);
          return (
            <figure key={f.id} style={{ "--c": f.cor } as React.CSSProperties}>
              <figcaption><IconeFonte id={f.id} /><b>{f.nome}</b>{alto && <span>mais em {MESES[alto.m]}: {n0(alto.v)}&nbsp;GWh</span>}</figcaption>
              <div className="elt-quadro">
                {[0, topo / 2, topo].map((t) => <span key={t} className="elt-grelha" style={{ bottom: `${(t / topo) * 100}%` }}>{t ? <b>{n0(t)}</b> : ""}</span>)}
                <svg data-denso viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
                  {anos.filter((a) => a !== ano).map((a) => <path key={a} d={linha(v, a)} className="outro" vectorEffect="non-scaling-stroke" />)}
                  <path d={linha(v, ano)} className="este" vectorEffect="non-scaling-stroke" />
                </svg>
                {pontos.map((q) => <i key={q.m} style={{ left: `${(q.m / 11) * 100}%`, bottom: `${(q.v / topo) * 100}%` }} data-dica={`${f.nome}, ${MESES[q.m]} de ${ano}: ${n0(q.v)}\u00a0GWh`} />)}
              </div>
              <p aria-hidden="true">{["jan", "abr", "jul", "out", "dez"].map((m, i) => <span key={m} style={{ left: `${([0, 3, 6, 9, 11][i] / 11) * 100}%` }}>{m}</span>)}</p>
            </figure>
          );
        })}
      </div>
    </section>
  );
}

const ORDENS = [["RA000", "Renováveis"], ["RA300", "Vento"], ["RA400", "Sol"], ["RA100", "Água"], ["N9000", "Nuclear"], ["G3000", "Gás"], ["C0000", "Carvão"]] as const;

/** Os 27 e a União no mesmo mês, cada um a somar 100 %: trocam de lugar conforme a fonte escolhida. */
function Paises({ dados, nomes }: { dados: DadosEletricidade; nomes: Record<string, string> }) {
  const { meses, valores } = dados.paises;
  const comDados = meses.map((_, i) => Object.values(valores).filter((v) => typeof v.RA000?.[i] === "number").length);
  const [j, setJ] = useState(() => { let i = meses.length - 1; while (i > 0 && comDados[i] < 25) i--; return i; });
  const [por, setPor] = useState<string>("RA000");
  const l = Object.entries(valores).filter(([, v]) => typeof v.RA000?.[j] === "number").map(([g, v]) => ({ g, v, x: v[por]?.[j] ?? 0 })).sort((a, b) => b.x - a.x || (b.v.RA000[j]! - a.v.RA000[j]!));
  const lugar = new Map(l.map((p, i) => [p.g, i]));
  const semUE = l.filter((p) => p.g !== "EU"), pt = semUE.findIndex((p) => p.g === "PT") + 1;
  const legenda = FONTES_ELETRICAS.filter((f) => f.id !== "RA500_5160" && f.id !== "X9900" && l.some((p) => (p.v[f.id]?.[j] ?? 0) > 0.5));
  return (
    <section aria-labelledby="elt-paises">
      <TituloSeccao id="elt-paises" ler={<>Cada barra representa a eletricidade produzida num país nesse mês, dividida por fonte. As renováveis estão à esquerda, em cores mais vivas; o nuclear, o gás e o carvão estão em cores claras. O número é a percentagem de renováveis.</>}>Percentagem {PESO[por]} nos 27 países da União, em {longo(meses[j])}</TituloSeccao>
      <div className="elt-comandos">
        <Seletor legenda="Ordenar por" valor={por} onMudar={setPor} opcoes={ORDENS.map(([valor, rotulo]) => ({ valor, rotulo }))} />
        <label className="elt-escolhe-mes">Mês <ListaEscolha rotulo="Mês" valor={String(j)} onEscolher={(v) => setJ(Number(v))} opcoes={meses.flatMap((m, i) => (comDados[i] >= 15 ? [{ valor: String(i), rotulo: `${longo(m)}${comDados[i] < 28 ? ` (${comDados[i] - (typeof valores.EU?.RA000?.[i] === "number" ? 1 : 0)} países)` : ""}` }] : [])).reverse()} /></label>
      </div>
      {pt > 0 && <p className="elt-lugar">Portugal é o <b>{pt}.º</b> dos {semUE.length} com maior peso {PESO[por]}.</p>}
      <ul className="elt-chave">{legenda.map((f) => <li key={f.id}><i style={{ background: f.cor }} />{f.nome}</li>)}</ul>
      <ol className="elt-paises" style={{ height: `calc(${l.length} * var(--h))` }}>
        {Object.keys(valores).map((g) => {
          const v = valores[g], p = lugar.get(g), ha = p !== undefined;
          return (
            <li key={g} className={g === "PT" ? "pt" : g === "EU" ? "ue" : undefined} style={{ transform: `translateY(calc(${p ?? l.length} * var(--h)))` }} data-fora={!ha || undefined} aria-hidden={!ha || undefined}>
              <span><BandeiraPais pais={g} largura={22} /><em>{g === "EU" ? "União Europeia" : nomes[g] ?? g}</em></span>
              <span className="elt-barra">
                {FONTES_ELETRICAS.map((f) => { const x = v[f.id]?.[j] ?? 0; return x > 0.05 ? <i key={f.id} style={{ width: `${x}%`, background: f.cor }} data-apagada={(por !== "RA000" && por !== f.id) || (por === "RA000" && !f.renovavel) || undefined} data-dica={`${g === "EU" ? "União Europeia" : nomes[g] ?? g}, ${f.nome.toLowerCase()}: ${p1(x)} %`} /> : null; })}
              </span>
              <b>{p1(v[por]?.[j] ?? 0)} %</b>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Importar e exportar: para cima o que entra, para baixo o que sai. */
function Trocas({ dados, k, aoMudar }: { dados: DadosEletricidade; k: number; aoMudar: (k: number) => void }) {
  const [caixa, L] = useLargura<HTMLDivElement>(1100);
  const { importada: im, exportada: ex, consumo } = dados.trocas;
  const n = dados.meses.length, w = L / n, g = Math.max(1, w * 0.22);
  const cima = Math.max(...im.map((v) => v ?? 0)), baixo = Math.max(...ex.map((v) => v ?? 0)), A = 250, u = A / (cima + baixo), zero = cima * u;
  const [i, e, c] = [im[k] ?? 0, ex[k] ?? 0, consumo[k] ?? 0], saldo = i - e;
  const ir = (ev: React.PointerEvent<SVGSVGElement>) => { const r = ev.currentTarget.getBoundingClientRect(); aoMudar(Math.max(0, Math.min(n - 1, Math.floor(((ev.clientX - r.left) / r.width) * n)))); };
  return (
    <section aria-labelledby="elt-trocas">
      <TituloSeccao id="elt-trocas">Trocas de eletricidade com Espanha<Info sobre="as trocas"><Ler>Cada coluna é um mês. A parte de cima são as importações e a de baixo as exportações. Quando a parte de cima é maior, Portugal importou mais do que exportou nesse mês.</Ler>A rede portuguesa só tem ligações a Espanha. O consumo é a eletricidade que ficou disponível no mercado interno.</Info></TituloSeccao>
      <p className="elt-trocas-frase" aria-live="polite">
        Em {longo(dados.meses[k])}, entraram <b className="im">{n0(i)}&nbsp;GWh</b> e saíram <b className="ex">{n0(e)}&nbsp;GWh</b>: Portugal {saldo >= 0 ? "comprou" : "vendeu"} mais {n0(Math.abs(saldo))}&nbsp;GWh do que {saldo >= 0 ? "vendeu" : "comprou"}. Consumiram-se {n0(c)}&nbsp;GWh.
      </p>
      <div ref={caixa} className="elt-trocas" data-sem-dica>
        <svg data-denso width={L} height={A + 26} viewBox={`0 0 ${L} ${A + 26}`} role="img" aria-label="Eletricidade importada e exportada em cada mês" onPointerMove={ir} onPointerDown={ir}>
          <rect x={k * w} width={w} y={0} height={A} className="foco" />
          {dados.meses.map((m, q) => (
            <g key={m} className={q === k ? "ativo" : undefined}>
              <rect x={q * w + g / 2} width={w - g} y={zero - (im[q] ?? 0) * u} height={(im[q] ?? 0) * u} className="im" rx={1.5} />
              <rect x={q * w + g / 2} width={w - g} y={zero} height={(ex[q] ?? 0) * u} className="ex" rx={1.5} />
              {m.endsWith("-01") && <text x={Math.min(q * w, L - 28)} y={A + 20}>{m.slice(0, 4)}</text>}
            </g>
          ))}
          <line x1={0} x2={L} y1={zero} y2={zero} />
        </svg>
      </div>
      <ul className="elt-chave"><li><i className="im" />Importada</li><li><i className="ex" />Exportada</li></ul>
    </section>
  );
}
