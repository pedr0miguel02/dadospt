"use client";

/**
 * Os censos de 1864 a 2021 em cada concelho: o mapa do ano em que cada um teve mais gente e da mudança de um censo para o outro, a pirâmide
 * das idades a mexer com os anos, cem pessoas pela instrução, o estado civil e o tamanho das famílias. O concelho vale para tudo.
 */
import { useEffect, useMemo, useState } from "react";

import { Correr } from "@/components/graficos/Correr";
import { MapaValores } from "@/components/graficos/MapaValores";
import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { enderecoAtual, guardarEndereco } from "@/lib/endereco";
import { baseCenso, cemPor, CIVIL, indiceMaximo, type LugarCensos, NIVEIS } from "@/lib/censosTipos";
import { deLugar, emLugar } from "@/lib/lugares";
import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";

import "@/components/graficos/graficos.css";
import { ListaEscolha } from "@/components/ListaEscolha";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }), n1 = (v: number) => v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 1, maximumFractionDigits: 1 });
const sinal = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${n1(Math.abs(v))} %`;

const mais = (v: number) => (Math.abs(v) < 0.05 ? "tantos como" : `${v > 0 ? "mais" : "menos"} ${n1(Math.abs(v))} % do que`);

export function Censos({ anos, grupos, pop, tamanho, nomes, pais, primeiro, frases }: { anos: number[]; grupos: string[]; pop: Record<string, (number | null)[]>; tamanho: (number | null)[]; nomes: [string, string][]; pais: LugarCensos; primeiro: { codigo: string; dados: LugarCensos }; frases: React.ReactNode }) {
  const nome = useMemo(() => new Map(nomes), [nomes]), [con, setCon] = useState(primeiro.codigo), [d, setD] = useState<{ c: string; x: LugarCensos }>({ c: primeiro.codigo, x: primeiro.dados });
  useEffect(() => { const c = new URLSearchParams(location.search).get("concelho"); if (c && nome.has(c)) setCon(c); }, [nome]);
  useEffect(() => {
    if (con === primeiro.codigo) { setD({ c: con, x: primeiro.dados }); return; }
    let vivo = true;
    fetch(`/dados/censos/${con}.json`).then((r) => r.json()).then((x: LugarCensos) => { if (vivo) setD({ c: con, x }); }).catch(() => {});
    return () => { vivo = false; };
  }, [con, primeiro]);
  const escolher = (c: string) => { if (!nome.has(c)) return; setCon(c); const u = enderecoAtual(); u.searchParams.set("concelho", c); guardarEndereco(u); };
  const lugar = <label className="cen-lugar" data-sem-imagem><span>Concelho</span><ListaEscolha rotulo="Concelho" valor={con} onEscolher={escolher} opcoes={nomes.map(([valor, rotulo]) => ({ valor, rotulo }))} /></label>;
  const n = nome.get(d.c) ?? "";
  return (
    <div className="cen">
      <Gente anos={anos} pop={pop} con={con} nome={nome} escolher={escolher} lugar={lugar} />
      <Idades anos={anos} grupos={grupos} x={d.x} pais={pais} n={n} lugar={lugar} />
      <Escola anos={anos} x={d.x} pais={pais} n={n} lugar={lugar} />
      <Civil anos={anos} x={d.x} pais={pais} n={n} lugar={lugar} />
      <Familias anos={anos} tamanho={tamanho} pais={pais} />
      {frases}
    </div>
  );
}

const EPOCAS: { ate: number; nome: string; cor: string }[] = [{ ate: 1930, nome: "1930 ou antes", cor: "#7a1220" }, { ate: 1940, nome: "1940", cor: "#b3261e" }, { ate: 1950, nome: "1950", cor: "#e0603a" }, { ate: 1960, nome: "1960", cor: "#eda35e" }, { ate: 2001, nome: "1970 a 2001", cor: "#c9d3d8" }, { ate: 2011, nome: "2011", cor: "#7fa3dc" }, { ate: 2021, nome: "2021", cor: "#1764f2" }];
const MUDA: { de: number; nome: string; cor: string }[] = [{ de: -Infinity, nome: "−20 % ou menos", cor: "#8f1622" }, { de: -20, nome: "−20 a −10", cor: "#d2553f" }, { de: -10, nome: "−10 a 0", cor: "#f0b89c" }, { de: 0, nome: "0 a 10", cor: "#b9cdee" }, { de: 10, nome: "10 a 20", cor: "#6b8fda" }, { de: 20, nome: "20 % ou mais", cor: "#1764f2" }];
type Quota = "velhos" | "fora" | "superior";
type Modo = "max" | "muda" | Quota;
// Os limites das classes são os mesmos em todos os censos, para o mapa escurecer ou clarear com os anos
const QUOTAS: Record<Quota, { opcao: string; titulo: string; frase: string; limites: number[]; cores: string[] }> = {
  velhos: { opcao: "65 anos ou mais", titulo: "População com 65 ou mais anos", frase: "dos habitantes tinham 65 anos ou mais", limites: [5, 10, 15, 20, 30, 40], cores: ["#f3e3cf", "#ecc9a0", "#e2a56c", "#d17d43", "#b1542a", "#83321a", "#4f1a0e"] },
  fora: { opcao: "Estrangeiros", titulo: "População de nacionalidade estrangeira", frase: "dos habitantes tinham outra nacionalidade", limites: [0.2, 0.5, 1, 2, 5, 10], cores: ["#e3efe9", "#c0dfd1", "#8fc8b1", "#55ab8b", "#258765", "#0f6047", "#063a2b"] },
  superior: { opcao: "Ensino superior", titulo: "População com ensino superior completo", frase: "dos habitantes tinham o ensino superior completo", limites: [1, 2, 5, 10, 15, 20], cores: ["#e2e8f6", "#c2cfee", "#95abdf", "#6485cd", "#3c60b4", "#22408e", "#11245c"] },
};
const classe = (v: number, l: number[]) => l.filter((x) => v >= x).length;
function Gente({ anos, pop, con, nome, escolher, lugar }: { anos: number[]; pop: Record<string, (number | null)[]>; con: string; nome: Map<string, string>; escolher: (c: string) => void; lugar: React.ReactNode }) {
  const [modo, setModo] = useState<Modo>("max"), [k, setK] = useState(anos.length - 1), [quotas, setQuotas] = useState<Record<Quota, Record<string, (number | null)[]>> | null>(null), u = anos.length - 1, q = modo === "max" || modo === "muda" ? null : QUOTAS[modo];
  useEffect(() => { if (!q || quotas) return; let vivo = true; fetch("/dados/censos/mapa.json").then((r) => r.json()).then((x) => { if (vivo) setQuotas(x); }).catch(() => {}); return () => { vivo = false; }; }, [q, quotas]);
  const tabela = q ? quotas?.[modo as Quota] : pop, vazio = useMemo(() => anos.map(() => null as number | null), [anos]), p = tabela?.[con] ?? vazio, n = nome.get(con) ?? "";
  // Os censos que têm este dado: a idade e a nacionalidade começam em 1890, a instrução em 1940
  const com = useMemo(() => (q ? anos.map((_, i) => i).filter((i) => tabela && Object.values(tabela).filter((l) => l[i] !== null).length > 100) : anos.map((_, i) => i).slice(1)), [q, tabela, anos]), i = modo === "max" ? u : com.includes(k) ? k : (com.filter((c) => c <= k).pop() ?? com[0] ?? u);
  const muda = (l: (number | null)[], j: number) => (l[j] && l[j - 1] ? (l[j]! / l[j - 1]! - 1) * 100 : null), m = indiceMaximo(p), v = q ? null : muda(p, i);
  const valores = useMemo(() => Object.fromEntries(Object.entries(tabela ?? {}).map(([c, l]) => [c, modo === "max" ? anos[indiceMaximo(l)] : modo === "muda" ? muda(l, i) : l[i]])), [tabela, modo, i, anos]);
  const cor = (z: number) => (q ? q.cores[classe(z, q.limites)] : modo === "max" ? EPOCAS.find((e) => z <= e.ate)!.cor : [...MUDA].reverse().find((e) => z >= e.de)!.cor);
  const legenda = q ? q.cores.map((c, j) => ({ cor: c, nome: j === 0 ? `Menos de ${q.limites[0].toLocaleString("pt-PT", { useGrouping: "always" })} %` : j === q.limites.length ? `${q.limites[j - 1]} % ou mais` : `${q.limites[j - 1].toLocaleString("pt-PT", { useGrouping: "always" })} a ${q.limites[j].toLocaleString("pt-PT", { useGrouping: "always" })}` })) : modo === "max" ? EPOCAS : MUDA;
  const [caixa, W] = useLargura<HTMLDivElement>(540), A = 250, max = Math.max(...p.map((z) => z ?? 0), q ? 1 : 0) * 1.08, x = (a: number) => 8 + ((a - anos[0]) / (anos[u] - anos[0])) * (W - 16), y = (z: number) => 14 + (1 - z / max) * (A - 14), pts = p.flatMap((z, j) => (z === null ? [] : [[x(anos[j]), y(z)]])), linha = pts.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join("L");
  const txt = (z: number) => (q ? `${n1(z)} %` : n0(z)), prim = p.findIndex((z) => z !== null), ox = Math.min(W - 4, Math.max(4, x(anos[m]))), oy = p[m] === null ? 0 : y(p[m]!) - 12;
  const titulo = q ? `${q.titulo}, em ${anos[i]}` : modo === "max" ? "Ano em que cada concelho teve mais população" : `Variação da população, de ${anos[i - 1]} a ${anos[i]}`;
  return (
    <section aria-labelledby="cen-gente">
      <TituloSeccao id="cen-gente">{titulo}<Info sobre="os concelhos de outros tempos"><Ler>A cor de cada concelho indica o ano do censo com a população mais alta: vermelho para os anos mais antigos e azul para os mais recentes. No gráfico ao lado, a linha mostra a população do concelho escolhido em cada censo. Os botões mudam o indicador do mapa.</Ler>Cada censo usa os limites dos concelhos nesse ano. Alguns foram criados mais recentemente, como a Amadora, Odivelas, a Trofa ou Vizela, o que reduziu a população dos concelhos vizinhos. O Montijo chamava-se Aldeia Galega do Ribatejo e Matosinhos chamava-se Bouças. As percentagens são calculadas sobre a população total do concelho no censo.</Info></TituloSeccao>
      <div className="cen-comandos">{lugar}<div data-sem-imagem><Seletor legenda="Mapa" valor={modo} onMudar={(z) => setModo(z as Modo)} opcoes={[{ valor: "max", rotulo: "Ano com mais população" }, { valor: "muda", rotulo: "Variação entre censos" }, ...(Object.keys(QUOTAS) as Quota[]).map((z) => ({ valor: z, rotulo: QUOTAS[z].opcao }))]} /></div></div>
      <div className="cen-duas">
        <div>
          <MapaValores valores={valores} cor={cor} rotulo={titulo} escolhido={con} aoEscolher={escolher} dica={(c, z) => (z === null ? (pop[c]?.[i] ? `Sem dados em ${anos[i]}` : "O concelho ainda não existia") : q ? `${n1(z)} % ${q.frase} em ${anos[i]}` : modo === "max" ? `População mais alta em ${z}: ${n0(pop[c][anos.indexOf(z)]!)}\nEm ${anos[u]}: ${n0(pop[c][u]!)}` : `${sinal(z)} entre ${anos[i - 1]} e ${anos[i]}\n${n0(pop[c][i - 1]!)} para ${n0(pop[c][i]!)}`)}
            legenda={<p className="cen-classes">{legenda.map((e) => <span key={e.nome}><i style={{ background: e.cor }} />{e.nome}</span>)}</p>} />
          {modo !== "max" && com.length > 0 && <Correr rotulo="Censo" anos={com.map((c) => anos[c])} k={Math.max(0, com.indexOf(i))} setK={(z) => setK(com[z])} />}
        </div>
        <div aria-live="polite">
          <h3 className="cen-nome">{n}</h3>
          <p className="cen-grande"><b>{p[i] === null ? "s/d" : <Rolo texto={txt(p[i]!)} sempre />}</b><span>{q ? `${q.frase} em ${anos[i]}` : <>habitantes em {anos[i]}{v !== null && <>, {mais(v)} em {anos[i - 1]}</>}</>}{p[m] !== null && (q ? <small>{m === i ? "É o valor mais alto de todos os censos." : `O mais alto foi em ${anos[m]}: ${txt(p[m]!)}.`}</small> : <small>{m === u ? `A população mais alta foi atingida em ${anos[u]}.` : `A população mais alta foi a de ${anos[m]}: ${n0(p[m]!)}. Em ${anos[u]} tinha menos ${n1((1 - p[u]! / p[m]!) * 100)} %.`}</small>)}</span></p>
          <div ref={caixa}>
            {pts.length > 0 && <svg data-denso className="cen-linha" style={{ "--cl": q ? q.cores[4] : "var(--cat-1)" } as React.CSSProperties} width={W} height={A + 24} viewBox={`0 0 ${W} ${A + 24}`} role="group" aria-label={`${q ? q.titulo : "População"} ${emLugar(n)} em cada censo`}>
              <line className="chao" x1={0} x2={W} y1={A} y2={A} /><path className="area" d={`M${pts[0][0].toFixed(1)} ${A}L${linha}L${pts[pts.length - 1][0].toFixed(1)} ${A}Z`} /><path className="traco" d={`M${linha}`} />
              {p.map((z, j) => z !== null && <g key={j} className="ponto" data-dica={`${anos[j]}\n${q ? `${n1(z)} % ${q.frase}` : `${n0(z)} habitantes${muda(p, j) !== null ? `\n${mais(muda(p, j)!)} em ${anos[j - 1]}` : ""}`}`} onClick={() => { if (modo === "max") setModo("muda"); setK(j); }}><rect x={x(anos[j]) - 12} y={0} width={24} height={A} /><circle cx={x(anos[j])} cy={y(z)} r={j === m ? 7 : j === i ? 6 : 3.5} className={j === m ? "max" : j === i ? "aqui" : undefined} /></g>)}
              <text x={ox} y={oy < 12 ? 11 : oy} textAnchor={ox > W - 60 ? "end" : ox < 60 ? "start" : "middle"} className="forte">{anos[m]}</text>
              <text x={x(anos[prim])} y={A + 18} textAnchor={prim ? "middle" : "start"}>{anos[prim]}</text><text x={W - 8} y={A + 18} textAnchor="end">{anos[u]}</text>
            </svg>}
          </div>
        </div>
      </div>
    </section>
  );
}

const partes = (z: [number[], number[]] | undefined) => { if (!z) return new Array(32).fill(0) as number[]; const t = [...z[0], ...z[1]].reduce((s, v) => s + v, 0) || 1; return [...z[0], ...z[1]].map((v) => (v / t) * 100); };
function Idades({ anos, grupos, x, pais, n, lugar }: { anos: number[]; grupos: string[]; x: LugarCensos; pais: LugarCensos; n: string; lugar: React.ReactNode }) {
  const com = useMemo(() => anos.filter((a) => pais.i[a]), [anos, pais]), [k, setK] = useState(com.length - 1), [caixa, W] = useLargura<HTMLDivElement>(1180), estreito = W < 640, a = String(com[k]), q = x.i[a];
  const alvo = useMemo(() => partes(q), [q]), alvoP = useMemo(() => partes(pais.i[a]), [pais, a]), v = useAnimadoLista(alvo, 650), vp = useAnimadoLista(alvoP, 650);
  const G = grupos.length, eixo = estreito ? 44 : 78, lado = (W - eixo) / 2, h = estreito ? 21 : 25, H = G * h, max = useMemo(() => Math.max(8, ...Object.values(x.i).flatMap((z) => partes(z))), [x]), w = (z: number) => Math.min(lado, (z / max) * lado), soma = (z: number[], de: number, ate: number) => z.slice(de, ate).reduce((s, c) => s + c, 0) + z.slice(G + de, G + ate).reduce((s, c) => s + c, 0);
  const contorno = (sentido: 1 | -1) => { const c = W / 2 + (sentido * eixo) / 2; let s = `M${c} ${H}`; for (let g = 0; g < G; g++) { const z = c + sentido * w(vp[(sentido === 1 ? G : 0) + g]); s += `L${z.toFixed(1)} ${H - g * h}L${z.toFixed(1)} ${H - (g + 1) * h}`; } return `${s}L${c} 0`; };
  return (
    <section aria-labelledby="cen-idades">
      <TituloSeccao id="cen-idades">{`As idades ${emLugar(n)}, em ${a}`}<Info sobre="a pirâmide"><Ler>Cada barra é um grupo de idades, com os mais novos em baixo e os mais velhos em cima. Quanto mais comprida, maior a parte da população com essa idade: homens à esquerda, mulheres à direita. A linha escura é a distribuição do país. Quando a barra ultrapassa a linha, o peso dessa idade no concelho é superior ao do país.</Ler>Cada barra é a percentagem da população com essa idade: os homens à esquerda, as mulheres à direita. A linha escura é a distribuição do país no mesmo censo. O último grupo junta as pessoas com 75 ou mais anos. Os censos de 1864 e de 1878 usaram outros grupos de idades e não entram. Em 1950 faltam oito concelhos, porque as idades que o INE publica não somam o total.</Info></TituloSeccao>
      <div className="cen-comandos">{lugar}</div>
      <div className="cen-idades">
        <div ref={caixa} className="cen-piramide">
          {!q ? <p className="cen-aviso">{x.p[anos.indexOf(Number(a))] ? `As idades deste concelho no censo de ${a} não somam o total e por isso não são apresentadas.` : `O concelho ainda não existia em ${a}.`}</p> : (
            <svg data-denso width={W} height={H + 56} viewBox={`0 -30 ${W} ${H + 56}`} role="group" aria-label={`Pirâmide das idades ${emLugar(n)} em ${a}`}>
              {grupos.map((g, i) => { const y = H - (i + 1) * h, et = g.replace(" anos", "").replace(" - ", " a ").replace(" e mais", " ou mais"); return (
                <g key={g} className="degrau"><rect className="alvo" x={0} y={y} width={W} height={h} data-dica={`${et} anos em ${a}\nHomens: ${n0(q[0][i])} (${n1(alvo[i])} %)\nMulheres: ${n0(q[1][i])} (${n1(alvo[G + i])} %)`} /><rect className="h" x={W / 2 - eixo / 2 - w(v[i])} y={y + 1.5} width={w(v[i])} height={h - 3} rx={3} /><rect className="m" x={W / 2 + eixo / 2} y={y + 1.5} width={w(v[G + i])} height={h - 3} rx={3} /><text x={W / 2} y={y + h / 2 + 4} textAnchor="middle">{estreito ? et.replace(" ou mais", "+").replace(" a ", "-") : et}</text></g>); })}
              <path className="pais" d={contorno(-1)} /><path className="pais" d={contorno(1)} />
              <text className="t" x={W / 2 - eixo / 2} y={-12} textAnchor="end">Homens</text><text className="t" x={W / 2 + eixo / 2} y={-12}>Mulheres</text>
              {(max > 11 ? [4, 8, 12] : [2, 4, 6]).filter((z) => z < max).map((z) => <g key={z}><text x={W / 2 - eixo / 2 - w(z)} y={H + 18} textAnchor="middle">{z} %</text><text x={W / 2 + eixo / 2 + w(z)} y={H + 18} textAnchor="middle">{z} %</text></g>)}
            </svg>)}
        </div>
        <Correr rotulo="Censo" anos={com} k={k} setK={setK} />
        {q && <ul className="cen-partes">{[["menos de 15 anos", 0, 3], ["15 a 64 anos", 3, 13], ["65 anos ou mais", 13, G]].map(([t, de, ate]) => <li key={t as string}><b><Rolo texto={`${n1(soma(alvo, de as number, ate as number))} %`} sempre /></b><span>com {t}<small>No país: {n1(soma(alvoP, de as number, ate as number))} %</small></span></li>)}</ul>}
        <p className="cen-chave"><span><i className="h" />Homens</span><span><i className="m" />Mulheres</span><span><i className="p" />O país no mesmo ano</span></p>
      </div>
    </section>
  );
}

const PESSOA = "M10 0a4.6 4.6 0 1 1 0 9.2A4.6 4.6 0 0 1 10 0ZM4.8 10.6h10.4a3 3 0 0 1 3 3V23a1.7 1.7 0 0 1-3.4 0v-7h-.7v18.2a2 2 0 0 1-3.8 0V25h-.6v9.2a2 2 0 0 1-3.8 0V16h-.7v7a1.7 1.7 0 0 1-3.4 0v-9.4a3 3 0 0 1 3-3Z";
function Escola({ anos, x, pais, n, lugar }: { anos: number[]; x: LugarCensos; pais: LugarCensos; n: string; lugar: React.ReactNode }) {
  const com = useMemo(() => anos.filter((a) => pais.e[a]), [anos, pais]), [k, setK] = useState(com.length - 1), a = com[k], j = anos.indexOf(a);
  const grupo = (l: LugarCensos, t: string) => { const e = l.e[a], t2 = baseCenso(l, a, j), c = e && t2 ? cemPor(e, t2) : null; let s = 0; const lim = c?.map((v) => (s += v)); return (
    <figure key={t}><figcaption>{t}</figcaption>
      {c && lim ? <><svg data-denso viewBox="0 0 440 206" role="img" aria-label={`${t}, ${a}: em cem pessoas, ${NIVEIS.map((z, i) => `${c[i]} ${z.nome.toLowerCase()}`).join(", ")}`}>{Array.from({ length: 100 }, (_, i) => <path key={i} d={PESSOA} transform={`translate(${(i % 20) * 22} ${Math.floor(i / 20) * 41})`} style={{ fill: NIVEIS[lim.findIndex((q) => i < q)].cor, transitionDelay: `${i * 4}ms` }} />)}</svg>
        <ul>{NIVEIS.map((z, i) => <li key={z.nome}><i style={{ background: z.cor }} /><b>{c[i]}</b>{z.nome}</li>)}</ul></> : <p className="cen-aviso">Sem dados {a === 1970 ? "por concelho " : ""}em {a}.</p>}
    </figure>); };
  return (
    <section aria-labelledby="cen-escola">
      <TituloSeccao id="cen-escola">{`Nível de instrução em cada cem pessoas, em ${a}`}<Info sobre="estas cem pessoas"><Ler>Cada figura representa uma em cada cem pessoas do concelho. A cor indica o nível de ensino mais alto que completou. À direita está o valor do país.</Ler>Considera‑se o nível mais alto que cada pessoa completou. «Básico» junta tudo até ao 9.º ano, incluindo a antiga instrução primária. Quem não completou nenhum nível é a diferença para a população do censo e inclui as crianças. Em 1970 só há o total do país.</Info></TituloSeccao>
      <div className="cen-comandos">{lugar}</div>
      <div className="cen-escola">{grupo(x, n)}{grupo(pais, "Portugal")}</div>
      <Correr rotulo="Censo" anos={com} k={k} setK={setK} ms={1100} />
    </section>
  );
}

function Civil({ anos, x, pais, n, lugar }: { anos: number[]; x: LugarCensos; pais: LugarCensos; n: string; lugar: React.ReactNode }) {
  const [quem, setQuem] = useState<"aqui" | "pais">("aqui"), l = quem === "aqui" ? x : pais, [caixa, W] = useLargura<HTMLDivElement>(1180), A = W < 640 ? 260 : 320, dir = W < 640 ? 0 : 230, L = W - dir, com = anos.map((a, i) => ({ a, c: l.c[i] })).filter((z): z is { a: number; c: [number, number, number, number] } => !!z.c), a0 = com[0]?.a ?? anos[0], a1 = anos[anos.length - 1], px = (a: number) => ((a - a0) / (a1 - a0)) * L;
  const pil = com.map(({ a, c }) => { const t = c.reduce((s, v) => s + v, 0); let s = 0; return { a, t, c, y: [0, ...c.map((v) => (s += v / t))].map((z) => z * A) }; }), ult = pil[pil.length - 1];
  return (
    <section aria-labelledby="cen-civil">
      <TituloSeccao id="cen-civil">{`Solteiros, casados, viúvos e divorciados${quem === "aqui" ? ` ${emLugar(n)}` : " em Portugal"}`}<Info sobre="o estado civil"><Ler>Em cada ano, a altura de cada cor é a parte da população nesse estado civil. A soma das quatro é sempre 100 %.</Ler>É o estado civil legal de toda a população, incluindo as crianças, que contam como solteiras. As pessoas em união de facto contam com o seu estado civil legal. O divórcio só existe em Portugal desde 1910.</Info></TituloSeccao>
      <div className="cen-comandos">{lugar}<div data-sem-imagem><Seletor legenda="Ver" valor={quem} onMudar={(z) => setQuem(z as "aqui" | "pais")} opcoes={[{ valor: "aqui", rotulo: n }, { valor: "pais", rotulo: "Portugal" }]} /></div></div>
      <div ref={caixa} className="cen-civil">
        <svg data-denso width={W} height={A + 24} viewBox={`0 0 ${W} ${A + 24}`} role="group" aria-label="Estado civil em cada censo">
          {CIVIL.map((z, i) => <path key={z.nome} d={`M${pil.map((p) => `${px(p.a).toFixed(1)} ${p.y[i].toFixed(1)}`).join("L")}L${[...pil].reverse().map((p) => `${px(p.a).toFixed(1)} ${p.y[i + 1].toFixed(1)}`).join("L")}Z`} style={{ fill: z.cor }} />)}
          {pil.map((p, i) => { const e = i ? (px(pil[i - 1].a) + px(p.a)) / 2 : 0, d = i < pil.length - 1 ? (px(p.a) + px(pil[i + 1].a)) / 2 : L; return <g key={p.a} className="faixa"><line x1={px(p.a)} x2={px(p.a)} y1={0} y2={A} /><rect x={e} y={0} width={d - e} height={A} data-dica={`${p.a}\n${CIVIL.map((z, j) => `${z.nome}: ${n1((p.c[j] / p.t) * 100)} %`).join("\n")}`} />{(i === 0 || i === pil.length - 1 || (W > 640 && [1911, 1940, 1970, 1991].includes(p.a))) && <text x={px(p.a)} y={A + 18} textAnchor={i === 0 ? "start" : i === pil.length - 1 ? "end" : "middle"}>{p.a}</text>}</g>; })}
          {dir > 0 && ult && CIVIL.map((z, i) => { const h = ult.y[i + 1] - ult.y[i], meio = (ult.y[i] + ult.y[i + 1]) / 2; return h > 14 && <text key={z.nome} className="rot" x={L + 14} y={meio + 5}><tspan className="n">{n0((h / A) * 100)} %</tspan> {z.nome.toLowerCase().replace("separados ou ", "")}</text>; })}
        </svg>
        <ul className="cen-legenda">{CIVIL.map((z) => <li key={z.nome}><i style={{ background: z.cor }} />{z.nome}</li>)}</ul>
      </div>
    </section>
  );
}

function Familias({ anos, tamanho, pais }: { anos: number[]; tamanho: (number | null)[]; pais: LugarCensos }) {
  const l = anos.flatMap((a, i) => (tamanho[i] === null ? [] : [{ a, v: tamanho[i]! }])), e = anos.flatMap((a, i) => (pais.x[i] ? [{ a, v: pais.x[i]!, p: (pais.x[i]! / pais.p[i]!) * 1000 }] : [])), maxE = Math.max(...e.map((z) => z.v));
  return (
    <section aria-labelledby="cen-familias">
      <TituloSeccao id="cen-familias">Dimensão das famílias e residentes estrangeiros<Info sobre="as famílias e os estrangeiros"><Ler>À esquerda, cada coluna é um censo e as figuras são as pessoas de uma família média, com a última incompleta quando a média não é um número inteiro. À direita, a altura da barra são os residentes de nacionalidade estrangeira, em milhares.</Ler>O tamanho da família é a média de pessoas que vivem na mesma casa. Os estrangeiros são os residentes que declararam outra nacionalidade no censo; quem tem também a portuguesa conta como português. O INE conta os residentes com autorização por outra via, e esse número sobe mais depressa.</Info></TituloSeccao>
      <div className="cen-fam">
        <figure><figcaption>Pessoas em cada família, em média</figcaption>
          <ol>{l.map((z) => <li key={z.a} data-dica={`${z.a}\n${z.v.toLocaleString("pt-PT", { useGrouping: "always", minimumFractionDigits: 2 })} pessoas por família`}><b>{n1(z.v)}</b><svg data-denso viewBox="0 0 20 185" role="img" aria-label={`${z.a}: ${n1(z.v)} pessoas`}><defs><clipPath id={`cen-c${z.a}`}><rect x={0} y={185 - z.v * 37} width={20} height={z.v * 37} /></clipPath></defs><g clipPath={`url(#cen-c${z.a})`}>{[0, 1, 2, 3, 4].map((q) => <path key={q} d={PESSOA} transform={`translate(0 ${185 - (q + 1) * 37 + 0.5})`} />)}</g><path className="vazia" d={PESSOA} transform={`translate(0 ${185 - Math.ceil(z.v) * 37 + 0.5})`} /></svg><span>{z.a}</span></li>)}</ol></figure>
        <figure><figcaption>Residentes de nacionalidade estrangeira, em milhares</figcaption>
          <ol className="barras">{e.map((z) => <li key={z.a} data-dica={`${z.a}\n${n0(z.v)} estrangeiros\n${n1(z.p)} em cada mil habitantes`}><b>{n0(z.v / 1000)}</b><i style={{ height: `${(z.v / maxE) * 185}px` }} /><span>{z.a}</span></li>)}</ol></figure>
      </div>
    </section>
  );
}
