"use client";

/**
 * As urgências: um risco por dia desde novembro de 2016, com o dia escolhido por extenso e a espera de cada região em relógios; as
 * cores da triagem de Manchester ao longo dos anos e em cada hospital; e os tipos de urgência.
 */
import { useEffect, useMemo, useState } from "react";

import { AreasEmpilhadas } from "@/components/graficos/AreasEmpilhadas";
import { CodigoDias } from "@/components/graficos/CodigoDias";
import { Distribuicao, type Vista } from "@/components/graficos/Distribuicao";
import { MiniAreas } from "@/components/graficos/MiniAreas";
import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { acimaDe, diaSemana, extenso, indiceDe, isoDe } from "@/lib/dias";
import { caixa, type Grupo } from "@/lib/distribuicao";
import { CORES_URG, type DadosUrgencias, type Dias, type Medida, MEDIDAS_URG, minutos, nomeUrg, REGIOES_URG, TIPOS_URG } from "@/lib/urgenciasTipos";
import { useAnimado } from "@/lib/useAnimado";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" });
const n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const soma = (l: number[]) => l.reduce((a, b) => a + b, 0);
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function Urgencias({ d, inicio, pais, ultimos, ate, frases }: { d: DadosUrgencias; inicio: string; pais: Dias; ultimos: Record<string, number | null>; ate: Record<string, string>; frases: React.ReactNode }) {
  return (
    <div className="urg">
      <Dia inicio={inicio} pais={pais} ultimos={ultimos} ate={ate} />
      <Cores d={d} />
      <Hospitais d={d} />
      <Tipos d={d} />
      {frases}
    </div>
  );
}

function Dia({ inicio, pais, ultimos, ate }: { inicio: string; pais: Dias; ultimos: Record<string, number | null>; ate: Record<string, string> }) {
  const [medida, setMedida] = useState<Medida>("espera");
  const [regiao, setRegiao] = useState("pt");
  const [todas, setTodas] = useState<Record<string, Dias>>({ pt: pais });
  const [esperas, setEsperas] = useState<Record<string, (number | null)[]> | null>(null);
  const fim = pais.episodios.length - 1;
  const [dia, setDia] = useState(() => { let k = fim; while (k > 0 && pais.espera[k] === null) k--; return k; });
  const m = MEDIDAS_URG.find((x) => x.id === medida)!, atual = todas[regiao] ?? pais, iso = isoDe(inicio, dia), nomeR = REGIOES_URG.find((r) => r[0] === regiao)![1];
  useEffect(() => { if (!todas[regiao]) fetch(`/dados/urgencias/${regiao}.json`).then((r) => r.json()).then((x: Dias) => setTodas((t) => ({ ...t, [regiao]: x }))).catch(() => {}); }, [regiao, todas]);
  const escolher = (k: number) => { if (k < 0 || k > fim) return; setDia(k); if (!esperas) fetch("/dados/urgencias/esperas.json").then((r) => r.json()).then(setEsperas).catch(() => {}); };
  const onde = regiao === "pt" ? "no Continente" : regiao === "norte" || regiao === "centro" ? `no ${nomeR}` : regiao === "lisboa" ? `em ${nomeR}` : `no ${nomeR}`;
  return (<>
    <section aria-labelledby="urg-dia">
      <TituloSeccao id="urg-dia">{m.titulo}, {onde}<Info sobre={m.nome.toLowerCase()}><Ler>Cada linha é um ano e cada risco é um dia, de janeiro a dezembro. Quanto mais escuro, maior o valor; os valores mais altos estão a vermelho. Toque num dia para ver os detalhes.</Ler>{m.info} O portal publica estes valores desde novembro de 2016, com um ou dois dias de atraso, e corrige-os nas semanas seguintes.</Info></TituloSeccao>
      <div className="urg-comandos" data-sem-imagem>
        <Seletor legenda="Mostrar" valor={medida} onMudar={(v) => setMedida(v as Medida)} opcoes={MEDIDAS_URG.map((x) => ({ valor: x.id, rotulo: x.botao }))} />
        <Seletor legenda="Onde" valor={regiao} onMudar={setRegiao} opcoes={REGIOES_URG.map(([v, r]) => ({ valor: v, rotulo: v === "lisboa" ? "Lisboa" : r }))} />
      </div>
      <CodigoDias inicio={inicio} valores={atual[medida]} dia={dia} aoEscolher={escolher} formatar={m.formatar} rotulo={`${m.nome}, um valor por dia desde ${extenso(inicio)}`} legenda={m.legenda} />
      <div className="urg-dia">
        <div className="urg-dia-cabeca">
          <h3>{diaSemana(iso)[0].toUpperCase()}{diaSemana(iso).slice(1)}, {extenso(iso)}</h3>
          <div data-sem-imagem>
            <button type="button" onClick={() => escolher(dia - 1)} disabled={dia <= 0} aria-label="Dia anterior">‹</button>
            <input type="date" aria-label="Escolher o dia" min={inicio} max={isoDe(inicio, fim)} value={iso} onChange={(e) => { if (e.target.value) escolher(indiceDe(inicio, e.target.value)); }} />
            <button type="button" onClick={() => escolher(dia + 1)} disabled={dia >= fim} aria-label="Dia seguinte">›</button>
          </div>
        </div>
        <ul className="urg-tracos">
          {MEDIDAS_URG.map((x) => { const v = atual[x.id][dia]; return <li key={x.id}><span>{x.nome}</span><b>{v === null || v === undefined ? "Sem dados" : <Rolo texto={x.formatar(v)} sempre />}</b>{v != null && <Traco parte={acimaDe(atual[x.id], v)} />}</li>; })}
        </ul>
        <h4>Tempo de espera pelo médico em cada região, nesse dia</h4>
        <div className="urg-relogios">
          {REGIOES_URG.map(([id, nome]) => <Relogio key={id} nome={nome} v={dia === fim || !esperas ? (dia === fim ? ultimos[id] : id === "pt" ? pais.espera[dia] : (todas[id]?.espera[dia] ?? null)) : (esperas[id]?.[dia] ?? null)} />)}
        </div>
        {REGIOES_URG.filter(([id]) => ate[id] < iso).map(([id, nome]) => <p key={id} className="urg-falta">O portal não publica o tempo de espera {id === "pt" ? "do Continente" : id === "lisboa" ? `de ${nome}` : `do ${nome}`} depois de {extenso(ate[id])}.</p>)}
      </div>
    </section>
    <Meses inicio={inicio} valores={atual[medida]} m={m} onde={onde} dia={dia} aoEscolher={escolher} />
  </>);
}

const dos = (m: Medida) => (m === "espera" ? "a espera" : m === "episodios" ? "o número de episódios" : m === "leves" ? "a percentagem de casos pouco urgentes" : "a percentagem de internados");
/** Os mesmos dias, juntos por mês do ano: uma caixa por mês, com a metade dos dias que fica ao centro. */
function Meses({ inicio, valores, m, onde, dia, aoEscolher }: { inicio: string; valores: (number | null)[]; m: (typeof MEDIDAS_URG)[number]; onde: string; dia: number; aoEscolher: (k: number) => void }) {
  const [vista, setVista] = useState<Vista>("caixas");
  const grupos = useMemo((): Grupo[] => { const g: Grupo[] = MESES.map((n, i) => ({ id: String(i), nome: n[0].toUpperCase() + n.slice(1), itens: [] })); valores.forEach((v, k) => { if (v === null) return; const iso = isoDe(inicio, k); g[Number(iso.slice(5, 7)) - 1].itens.push({ id: String(k), nome: extenso(iso), v }); }); return g.filter((x) => x.itens.length); }, [inicio, valores]);
  const ord = [...grupos].map((g) => ({ n: g.nome.toLowerCase(), v: caixa(g.itens)!.med })).sort((x, y) => y.v - x.v), alto = ord[0], baixo = ord[ord.length - 1];
  if (!alto || !baixo) return null;
  return (
    <section aria-labelledby="urg-meses">
      <TituloSeccao id="urg-meses">{alto.n[0].toUpperCase() + alto.n.slice(1)} é o mês com {m.id === "espera" ? "a maior espera" : m.id === "episodios" ? "mais atendimentos" : m.id === "leves" ? "a maior percentagem de casos pouco urgentes" : "a maior percentagem de internados"} e {baixo.n} o mês com {m.id === "episodios" ? "menos" : "a menor"}<Info sobre="estas caixas"><Ler>Cada linha reúne todos os dias desse mês, em todos os anos. A caixa contém a metade central dos dias e o traço preto é a mediana. Quanto mais à direita, maior o valor. Os pontos isolados são dias com valores excecionais.</Ler>Todos os dias desde {extenso(inicio)}, agrupados por mês. As linhas vão até aos valores mais afastados dentro do habitual. O indicador é {dos(m.id)}, {onde}. O ponto amarelo é o dia escolhido.</Info></TituloSeccao>
      <div className="urg-comandos" data-sem-imagem><Seletor legenda="Ver em" valor={vista} onMudar={(v) => setVista(v as Vista)} opcoes={[{ valor: "caixas", rotulo: "Caixas" }, { valor: "violinos", rotulo: "Violinos" }]} /></div>
      <Distribuicao key={vista} grupos={grupos} vista={vista} formatar={m.formatar} comUnidade={m.formatar} itens="dias" umItem="dia" rotulo={`${m.nome} ${onde}, em cada mês do ano`} destaque={String(dia)} aoEscolher={(id) => aoEscolher(Number(id))} />
    </section>
  );
}

function Traco({ parte }: { parte: number }) {
  return <em><i style={{ left: `${parte}%` }} /><small>{parte >= 99.95 ? "O valor mais alto da série" : `Mais do que em ${n0(Math.floor(parte))} % dos dias desde 2016`}</small></em>;
}

/** Uma volta são 60 minutos: quem espera hora e meia dá uma volta e meia. */
function Relogio({ nome, v }: { nome: string; v: number | null }) {
  const a = useAnimado(v ?? 0, 800), R = 41, voltas = Math.floor(a / 60), resto = ((a % 60) / 60) * 360;
  const arco = (g: number, r: number) => { const x = (q: number) => 50 + r * Math.sin((q * Math.PI) / 180), y = (q: number) => 50 - r * Math.cos((q * Math.PI) / 180); const f = Math.min(g, 359.9); return `M50 50L50 ${50 - r}A${r} ${r} 0 ${f > 180 ? 1 : 0} 1 ${x(f).toFixed(2)} ${y(f).toFixed(2)}Z`; };
  return (
    <figure className="urg-relogio" data-dica={`${nome}\n${v === null ? "Sem dados nesse dia" : `Espera média: ${minutos(v)}`}`}>
      <svg data-denso viewBox="0 0 100 100" aria-hidden="true">
        <circle cx={50} cy={50} r={47} className="aro" />
        {voltas > 0 && <circle cx={50} cy={50} r={R} className={`v${Math.min(voltas, 3)}`} />}
        {resto > 0.5 && v !== null && <path d={arco(resto, R)} className={`v${Math.min(voltas + 1, 3)}`} />}
        {Array.from({ length: 12 }, (_, i) => <line key={i} x1={50} x2={50} y1={3} y2={i % 3 ? 7 : 10} transform={`rotate(${i * 30} 50 50)`} />)}
        <circle cx={50} cy={50} r={21} className="miolo" /><text x={50} y={v === null ? 54 : 52} textAnchor="middle">{v === null ? "s/d" : Math.round(a)}</text>{v !== null && <text x={50} y={61} textAnchor="middle" className="u">min</text>}
      </svg>
      <figcaption>{nome}</figcaption>
    </figure>
  );
}

function Cores({ d }: { d: DadosUrgencias }) {
  const anos = Object.keys(d.cores.anos), [k, setK] = useState(anos.length - 1), [so, setSo] = useState<string | null>(null), v = d.cores.anos[anos[k]], t = soma(v), c = d.cores.curso;
  // De baixo para cima, do menos para o mais urgente: o vermelho fica no topo
  const camadas = useMemo(() => CORES_URG.map((x, i) => ({ chave: String(i), nome: x.nome, cor: 0, fundo: x.cor, valores: anos.map((a) => d.cores.anos[a][i]) })).reverse(), [d]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section aria-labelledby="urg-cores">
      <TituloSeccao id="urg-cores">Atendimentos por cor da triagem, de {anos[0]} a {anos[anos.length - 1]}<Info sobre="as cores"><Ler>Em cada ano, a altura de cada cor é a percentagem de atendimentos com essa classificação. Todas somam 100 %. À direita, a percentagem e o número de casos do ano escolhido.</Ler>À chegada, um enfermeiro atribui uma cor a cada pessoa, pelo sistema de triagem de Manchester. Cada cor tem um tempo-alvo até ao médico: imediato, 10, 60, 120 e 240 minutos. A branca aplica-se a situações sem classificação de urgência, como um regresso programado. Alguns serviços, como os pediátricos e os obstétricos, nem sempre usam este sistema.</Info></TituloSeccao>
      <div className="urg-cores">
        <AreasEmpilhadas anos={anos} camadas={camadas} atual={k} aoMudar={setK} escolhida={so} aoEscolher={setSo} peso formatar={n0} rotulo="Atendimentos em urgência por cor da triagem de Manchester" altura={400} />
        <ul>
          <li className="cab"><span>{anos[k]}</span><b>{n0(t)}</b></li>
          {CORES_URG.map((x, i) => (
            <li key={x.nome}><button type="button" aria-pressed={so === String(i)} className={so && so !== String(i) ? "fora" : undefined} onClick={() => setSo(so === String(i) ? null : String(i))}>
              <i style={{ background: x.cor }} /><span>{x.nome}<small>{x.classe}{x.alvo ? `, ${x.alvo === "imediato" ? "atendimento imediato" : `até ${x.alvo}`}` : ""}</small></span><b>{n1((v[i] / t) * 100)} %<small>{n0(v[i])}</small></b>
            </button></li>
          ))}
        </ul>
      </div>
      {c && <p className="urg-curso">De janeiro a {MESES[Number(c.mes.slice(5)) - 1]} de {c.mes.slice(0, 4)}: <b>{n0(soma(c.agora))}</b> atendimentos, em comparação com {n0(soma(c.antes))} nos mesmos meses de {Number(c.mes.slice(0, 4)) - 1}. Verdes, azuis e brancas foram {n1((soma(c.agora.slice(3, 6)) / soma(c.agora)) * 100)} %, em comparação com {n1((soma(c.antes.slice(3, 6)) / soma(c.antes)) * 100)} %.</p>}
    </section>
  );
}

const ORDENS = { total: (c: number[]) => soma(c), graves: (c: number[]) => (c[0] + c[1]) / soma(c), leves: (c: number[]) => (c[3] + c[4] + c[5]) / soma(c) };
function Hospitais({ d }: { d: DadosUrgencias }) {
  const [ordem, setOrdem] = useState<keyof typeof ORDENS>("total"), [tudo, setTudo] = useState(false);
  const l = [...d.hospitais].filter((h) => soma(h.cores) > 0).sort((a, b) => ORDENS[ordem](b.cores) - ORDENS[ordem](a.cores)), max = Math.max(...l.map((h) => soma(h.cores)));
  return (
    <section aria-labelledby="urg-hosp">
      <TituloSeccao id="urg-hosp">Triagem em cada hospital, em {d.anoHospitais}<Info sobre="a comparação entre hospitais"><Ler>Cada barra é um hospital e as cores são as da triagem: o comprimento é a percentagem de atendimentos com essa cor. A barra escura à direita é o número total de atendimentos.</Ler>Os hospitais não recebem os mesmos doentes: uma urgência central recebe os casos graves de toda a região e, onde há mais centros de saúde abertos, chegam menos casos ligeiros. Os atendimentos sem triagem de Manchester correspondem habitualmente às urgências pediátrica e obstétrica.</Info></TituloSeccao>
      <div className="urg-comandos" data-sem-imagem><Seletor legenda="Ordenar por" valor={ordem} onMudar={(v) => setOrdem(v as keyof typeof ORDENS)} opcoes={[{ valor: "total", rotulo: "Atendimentos" }, { valor: "graves", rotulo: "Vermelhas e laranja" }, { valor: "leves", rotulo: "Verdes, azuis e brancas" }]} /></div>
      <p className="urg-chave">{CORES_URG.map((x) => <span key={x.nome}><i style={{ background: x.cor }} />{x.nome}</span>)}</p>
      <ol className="urg-hosp">
        {(tudo ? l : l.slice(0, 20)).map((h) => {
          const t = soma(h.cores);
          return (
            <li key={h.nome}>
              <span>{nomeUrg(h.nome)}</span>
              <p>{h.cores.map((v, i) => (v ? <i key={i} style={{ width: `${(v / t) * 100}%`, background: CORES_URG[i].cor }} data-dica={`${nomeUrg(h.nome)}\n${CORES_URG[i].nome} (${CORES_URG[i].classe.toLowerCase()}): ${n1((v / t) * 100)} %\n${n0(v)} atendimentos`} /> : null))}</p>
              <b data-dica={`${nomeUrg(h.nome)}\n${n0(t)} atendimentos em ${d.anoHospitais}`}><i style={{ width: `${(t / max) * 100}%` }} /><em>{n0(t)}</em></b>
            </li>
          );
        })}
      </ol>
      {l.length > 20 && <button type="button" className="urg-mais" onClick={() => setTudo(!tudo)} data-sem-imagem>{tudo ? "Mostrar só 20" : `Mostrar os ${l.length}`}</button>}
    </section>
  );
}

function Tipos({ d }: { d: DadosUrgencias }) {
  const anos = Object.keys(d.tipos.anos), cores = ["var(--cat-1)", "var(--cat-4)", "var(--cat-6)", "var(--cat-5)"];
  return (
    <section aria-labelledby="urg-tipos">
      <TituloSeccao id="urg-tipos">Atendimentos por tipo de urgência<Info sobre="os tipos de urgência"><Ler>Cada gráfico é um tipo de urgência e mostra os atendimentos por ano. Cada gráfico tem a sua escala e mostra a evolução de um tipo de urgência. Os gráficos não são comparáveis entre si.</Ler>A urgência psiquiátrica só é contada em separado nos poucos hospitais em que está separada da geral.</Info></TituloSeccao>
      <MiniAreas anos={anos} unidade="atendimentos" itens={TIPOS_URG.map((nome, i) => ({ nome, cor: cores[i], valores: anos.map((a) => d.tipos.anos[a][i]) }))} />
    </section>
  );
}
