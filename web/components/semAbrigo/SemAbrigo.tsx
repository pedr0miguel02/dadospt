"use client";

/**
 * As pessoas em situação de sem-abrigo em cada inquérito da ENIPSSA: o continente em blocos, por região ou por concelho, com a altura a dar o
 * número de pessoas, e por baixo a linha dos anos, que serve para ver a evolução e para escolher o ano. Carregar num bloco troca os números e a
 * linha dos anos pelos desse lugar. As formas dos concelhos só se carregam quando se pedem.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ListaPendente } from "@/components/ListaPendente";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { useEscolhaCopiada } from "@/lib/escolhaCopiada";
import { numero, numeroComSinal } from "@/lib/formato";
import { REGIOES_SEM_ABRIGO, type ConcelhosSemAbrigo, type DadosSemAbrigo } from "@/lib/semAbrigoTipos";
import { useAnimado } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";

import { Blocos, type Altura, type Regiao } from "./Blocos";
import { Plano } from "./Plano";
import "./semAbrigo.css";

const NB = "\u00a0", TAPADO = -1, FALTA = -2;
type Tres = [total: number, teto: number, casa: number];
/** O número, ou reticências quando a ENIPSSA o tapa. */
const n0 = (v: number) => (v === TAPADO ? "…" : v === FALTA ? "–" : numero(v, 0));

/** Uma curva macia que passa por todos os pontos e não inventa altos nem baixos entre eles (Fritsch-Carlson). */
function curva(p: [number, number][]): string {
  const n = p.length, d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0])), m = p.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return p.slice(1).map((q, i) => { const h = (q[0] - p[i][0]) / 3; return `C${(p[i][0] + h).toFixed(1)} ${(p[i][1] + m[i] * h).toFixed(1)} ${(q[0] - h).toFixed(1)} ${(q[1] - m[i + 1] * h).toFixed(1)} ${q[0].toFixed(1)} ${q[1].toFixed(1)}`; }).join("");
}

/** A linha dos anos: em baixo as pessoas sem casa, em cima as pessoas sem teto; uma só cor quando não se conhecem as duas partes todos os anos. */
function Anos({ anos, valores, k, aoEscolher }: { anos: number[]; valores: Tres[]; k: number; aoEscolher: (i: number) => void }) {
  const [ref, L] = useLargura<HTMLDivElement>(1160, 260), n = anos.length, curto = L < 620, A = curto ? 128 : 168, topo = 34, botoes = useRef<(HTMLButtonElement | null)[]>([]);
  const partes = valores.every((v) => v[0] < 0 || (v[1] >= 0 && v[2] >= 0)), x = (i: number) => ((i + 0.5) / n) * L, max = Math.max(1, ...valores.map((v) => v[0])), y = (v: number) => A - (Math.max(0, v) / max) * (A - topo);
  const ty = valores.map((v) => y(v[0])), cy = valores.map((v) => y(partes ? v[2] : 0)), marca = useAnimado(x(k), 380), alto = useAnimado(ty[k], 380);
  // Onde não há valor ou ele é confidencial, a mancha interrompe-se
  const troço = (l: number[]) => {
    let d = "", i = 0;
    while (i < n) {
      if (valores[i][0] < 0) { i++; continue; }
      let j = i; while (j + 1 < n && valores[j + 1][0] >= 0) j++;
      const e = i === 0 ? 0 : (i / n) * L, f = j === n - 1 ? L : ((j + 1) / n) * L, p: [number, number][] = [[e, l[i]], ...Array.from({ length: j - i + 1 }, (_, q) => [x(i + q), l[i + q]] as [number, number]), [f, l[j]]];
      d += `M${p[0].join(" ")}${curva(p)}V${A}H${e}z`; i = j + 1;
    }
    return d || `M0 ${A}H0z`;
  };
  const [cima, baixo] = [troço(ty), troço(cy)];
  const ir = (e: React.PointerEvent) => { if (e.type === "pointermove" && !(e.buttons & 1)) return; const r = ref.current!.getBoundingClientRect(); aoEscolher(Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n)))); };
  const tecla = (e: React.KeyboardEvent) => {
    const novo = e.key === "ArrowRight" || e.key === "ArrowUp" ? k + 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? k - 1 : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : null;
    if (novo === null) return;
    e.preventDefault(); const i = Math.max(0, Math.min(n - 1, novo)); aoEscolher(i); botoes.current[i]?.focus();
  };
  return (
    <div className="sab-anos" ref={ref} onPointerDown={ir} onPointerMove={ir}>
      <svg width={L} height={A} viewBox={`0 0 ${L} ${A}`} aria-hidden="true">
        <path className={partes ? "sab-onda-teto" : "sab-onda-total"} style={{ d: `path("${cima}")` } as React.CSSProperties} d={cima} />
        <path className="sab-onda-casa" style={{ d: `path("${baixo}")` } as React.CSSProperties} d={baixo} />
        <line x1={marca} x2={marca} y1={alto} y2={A} /><circle cx={marca} cy={alto} r={curto ? 6 : 7.5} />
      </svg>
      <div className="sab-anos-nomes" role="radiogroup" aria-label="Ano do inquérito" onKeyDown={tecla} style={{ "--n": n } as React.CSSProperties}>
        {anos.map((a, i) => <button key={a} ref={(el) => { botoes.current[i] = el; }} type="button" role="radio" aria-checked={i === k} tabIndex={i === k ? 0 : -1} onClick={() => aoEscolher(i)} aria-label={`${a}: ${valores[i][0] >= 0 ? `${n0(valores[i][0])} pessoas` : valores[i][0] === TAPADO ? "número confidencial" : "sem valor"}`}><b>{a}</b><span>{n0(valores[i][0])}</span></button>)}
      </div>
    </div>
  );
}

/** Os concelhos com mais pessoas no ano escolhido; os outros abrem-se com o botão. */
function Lista({ lista, ano, ficheiro, escolhido, aoEscolher }: { ficheiro: string; lista: { i: number; nome: string; v: Tres }[]; ano: number; escolhido: number | null; aoEscolher: (i: number) => void }) {
  const [tudo, setTudo] = useState(false), com = lista.filter((x) => x.v[0] > 0).sort((a, b) => b.v[0] - a.v[0] || a.nome.localeCompare(b.nome, "pt")), max = com[0]?.v[0] ?? 1, conta = (q: (v: Tres) => boolean) => lista.filter((x) => q(x.v)).length;
  const [zero, tapado, falta] = [conta((v) => v[0] === 0), conta((v) => v[0] === TAPADO), conta((v) => v[0] === FALTA)];
  return (
    <div className="sab-lista">
      <h3>Concelhos com mais pessoas em {ano}</h3>
      <ol data-tudo={tudo || undefined}>
        {com.slice(0, tudo ? undefined : 12).map((x) => (
          <li key={x.i}><button type="button" aria-pressed={x.i === escolhido} onClick={() => aoEscolher(x.i)}><span>{com.findIndex((y) => y.v[0] === x.v[0]) + 1}</span><b>{x.nome}</b><strong>{n0(x.v[0])}</strong><i aria-hidden="true" style={{ width: `${Math.max(0.6, (x.v[0] / max) * 100)}%` }} /></button></li>
        ))}
      </ol>
      <p><button type="button" className="sab-mais" onClick={() => setTudo(!tudo)}>{tudo ? "Ver só os primeiros" : `Ver os ${com.length} concelhos com número divulgado`}</button>
        {zero} concelhos não registaram ninguém{tapado > 0 && <> e em {tapado} o número é confidencial, porque a ENIPSSA não divulga os mais pequenos</>}{falta > 0 && <>. {falta === 1 ? "Um concelho não tem" : `${falta} concelhos não têm`} valor</>}. <a href={ficheiro} target="_blank" rel="noreferrer">Dados de {ano} por concelho (Excel)</a></p>
    </div>
  );
}

export function SemAbrigo({ d, concelhos, formas }: { d: DadosSemAbrigo; concelhos: ConcelhosSemAbrigo | null; formas: Record<string, string> }) {
  const fim = d.anos.length - 1, [k, setK] = useState(fim), [nivel, setNivel] = useState<"regioes" | "concelhos">("regioes"), [vista, setVista] = useState<"3d" | "mapa">("3d"), [sem3d, setSem3d] = useState(false), [escolhido, setR] = useState<number | null>(null), [toca, setToca] = useState(false), [mapa, setMapa] = useState<Regiao[] | null>(null), a = d.anos[k];
  const regioes = useMemo<Regiao[]>(() => REGIOES_SEM_ABRIGO.map(([id, nome]) => ({ id, nome, curto: id === "aml" ? "A. M. Lisboa" : nome, d: formas[id], maior: Math.max(...d.anos.map((x) => x.regioes[id][0])) })), [formas, d]);
  const base = useMemo(() => regioes.map((g) => g.d), [regioes]);
  // O relatório de um ano pode sair antes do ficheiro com os concelhos: nesse ano, ficam sem valor
  const kc = concelhos ? concelhos.anos.indexOf(a.ano) : -1, porConcelho = nivel === "concelhos" && !!mapa, r = nivel === "concelhos" && !porConcelho ? null : escolhido;
  const carregar = useCallback(() => {
    if (!concelhos) return;
    import("@/lib/mapaConcelhos").then(({ FORMAS_CONCELHOS }) => setMapa((m) => m ?? FORMAS_CONCELHOS.filter((f) => concelhos.concelhos[f.codigo]).map((f) => ({ id: f.codigo, nome: f.nome, curto: f.nome, d: f.d, maior: Math.max(0, ...concelhos.concelhos[f.codigo].map((v) => v[0])) }))));
  }, [concelhos]);
  const trocar = (v: string) => { setR(null); setNivel(v as "regioes" | "concelhos"); if (v === "concelhos") { carregar(); if (kc < 0 && concelhos) setK(d.anos.findIndex((x) => x.ano === concelhos.anos.at(-1))); } };

  // A imagem de partilha tirada no telemóvel abre a página noutra largura: passa-lhe o nível, o lugar, o ano e o mapa escolhidos
  const copia = useRef<HTMLInputElement>(null);
  useEscolhaCopiada(copia, (v) => { const [n, l, i, m] = v.split("|"); trocar(n); setVista(m as "3d" | "mapa"); setR(l === "" ? null : Number(l)); setK(Number(i)); setToca(false); });

  const lugares = porConcelho ? mapa : regioes;
  const serie = useMemo<Tres[][]>(() => (porConcelho ? mapa.map((g) => d.anos.map((x) => concelhos!.concelhos[g.id][concelhos!.anos.indexOf(x.ano)] ?? [FALTA, FALTA, FALTA])) : REGIOES_SEM_ABRIGO.map(([id]) => d.anos.map((x) => x.regioes[id]))), [porConcelho, mapa, concelhos, d]);
  const alturas = useMemo<Altura[]>(() => serie.map((s) => { const [t, teto, casa] = s[k]; return porConcelho ? { casa: 0, teto: Math.max(0, t), estado: t === TAPADO ? "tapado" : t === FALTA ? "falta" : undefined } : { casa, teto }; }), [serie, k, porConcelho]);
  const max = useMemo(() => Math.max(...serie.flatMap((s) => s.map((v) => v[0]))), [serie]);
  const comNome = useMemo(() => (porConcelho ? serie.map((s, i) => [s[k][0], i]).sort((p, q) => q[0] - p[0]).slice(0, 6).map((p) => p[1]) : regioes.map((_, i) => i)), [porConcelho, serie, k, regioes]);

  const deTudo = useMemo<Tres[]>(() => d.anos.map((x) => [x.total, x.semTeto, x.semCasa]), [d]), valores = r === null ? deTudo : serie[r], [total, teto, casa] = valores[k];
  const mil = r === null ? a.porMil?.continente : porConcelho ? undefined : a.porMil?.[REGIOES_SEM_ABRIGO[r][0]], maxSaidas = Math.max(...d.anos.map((x) => x.saidas ?? 0));
  const escolher = useCallback((i: number) => { setToca(false); setK(i); }, []);
  useEffect(() => {
    if (!toca) return;
    const t = window.setTimeout(() => { if (k >= fim) setToca(false); else setK(k + 1); }, 1500);
    return () => window.clearTimeout(t);
  }, [toca, k, fim]);

  const etiqueta = useCallback((i: number) => { const v = serie[i][k][0]; return v === TAPADO ? "confidencial" : v === FALTA ? "sem valor" : n0(v); }, [serie, k]), falhou3d = useCallback(() => { setSem3d(true); setVista("mapa"); }, []);
  const desenho = { regioes: lugares, base, miudos: porConcelho, alturas, max, escolhida: r, aoEscolher: setR, etiqueta, comNome, rotulo: `Pessoas em situação de sem-abrigo por ${porConcelho ? "concelho" : "região"} em ${a.ano}. ${comNome.map((i) => `${lugares[i].nome}, ${n0(serie[i][k][0])}`).join("; ")}` };

  return (
    <div className="sab">
      <input ref={copia} type="text" name="sem-abrigo" hidden readOnly tabIndex={-1} aria-hidden="true" data-valor={`${nivel}|${r ?? ""}|${k}|${vista}`} />
      <div className="sab-cima">
        <div className="sab-texto">
          <div className="sab-escolha">{concelhos && <Seletor legenda="Regiões ou concelhos" valor={nivel} onMudar={trocar} opcoes={[{ valor: "regioes", rotulo: "Regiões" }, { valor: "concelhos", rotulo: "Concelhos" }]} />}
            <Seletor legenda="Tipo de mapa" valor={vista} onMudar={(v) => setVista(v as "3d" | "mapa")} opcoes={[{ valor: "3d", rotulo: "3D", desligado: sem3d, ajuda: sem3d ? "Este navegador não consegue mostrar o mapa em 3D" : undefined }, { valor: "mapa", rotulo: "Mapa" }]} />
            {porConcelho && <ListaPendente rotulo="Concelho" mostrarRotulo={false} procurar valor={r === null ? "" : String(r)} vazio="Escolher concelho" onMudar={(v) => setR(Number(v))} opcoes={mapa.map((g, i) => ({ valor: String(i), rotulo: g.nome })).sort((p, q) => p.rotulo.localeCompare(q.rotulo, "pt"))} />}</div>
          <div aria-live="polite">
            <p className="sab-lugar">{r === null ? "Portugal continental" : lugares[r].nome}{r !== null && <button type="button" onClick={() => setR(null)}>Ver o continente</button>}</p>
            {total >= 0 ? <p className="sab-total"><Rolo texto={n0(total)} sempre /></p> : <p className="sab-total" data-texto="">{total === TAPADO ? "Número confidencial" : "Sem valor"}</p>}
            <p className="sab-quando">{total >= 0 ? <>{total === 1 ? "pessoa" : "pessoas"} em situação de sem-abrigo a 31 de dezembro de {a.ano}{mil !== undefined && <>, {numero(mil, 2)} por mil residentes</>}</> : total === TAPADO ? <>A ENIPSSA não divulga os números mais pequenos. Situação a 31 de dezembro de {a.ano}.</> : <>Este concelho não tem valor a 31 de dezembro de {a.ano}.</>}</p>
            {teto >= 0 && casa >= 0 && total > 0 && <div className="sab-parte" aria-hidden="true"><i data-teto data-zero={teto === 0 || undefined} style={{ flexGrow: teto }} /><i data-zero={casa === 0 || undefined} style={{ flexGrow: casa }} /></div>}
            {total > 0 && (teto >= 0 || casa >= 0 ? (
              <dl>
                <div data-teto><dt>Sem teto</dt><dd>{n0(teto)}</dd><p>Na rua, num abrigo de emergência ou noutro local precário</p></div>
                <div><dt>Sem casa</dt><dd>{n0(casa)}</dd><p>Num alojamento temporário</p></div>
              </dl>
            ) : <p className="sab-aviso">A divisão entre pessoas sem teto e sem casa é confidencial neste concelho.</p>)}
          </div>
        </div>
        <div>
          {vista === "3d" ? <Blocos key={porConcelho ? "concelhos" : "regioes"} {...desenho} aoFalhar={falhou3d} /> : <Plano key={porConcelho ? "concelhos" : "regioes"} {...desenho} />}
          {(porConcelho || vista === "mapa") && <ul className="sab-legenda" data-sem-movimento=""><li><i data-rampa />De menos a mais pessoas</li>{porConcelho && <li><i style={{ background: "var(--bl-zero)" }} />Ninguém registado</li>}{alturas.some((x) => x.estado === "tapado") && <li><i style={{ background: "var(--bl-tapado)" }} />Número confidencial</li>}{alturas.some((x) => x.estado === "falta") && <li><i style={{ background: "var(--bl-falta)" }} />Sem valor</li>}</ul>}
        </div>
      </div>

      <div className="sab-tempo">
        <button type="button" className="sab-toca" aria-label={toca ? "Parar" : `Ver a evolução desde ${d.anos[0].ano}`} onClick={() => { if (toca) setToca(false); else { if (k >= fim) setK(0); setToca(true); } }}>
          <svg viewBox="0 0 24 24" aria-hidden="true">{toca ? <path d="M8.500 6.500v11M15.500 6.500v11" /> : <path d="M9 6.200v11.600L18 12z" />}</svg>
        </button>
        <Anos anos={d.anos.map((x) => x.ano)} valores={valores} k={k} aoEscolher={escolher} />
      </div>

      {porConcelho && kc >= 0 && <Lista lista={mapa.map((g, i) => ({ i, nome: g.nome, v: serie[i][k] }))} ano={a.ano} ficheiro={concelhos!.ficheiros[a.ano]} escolhido={r} aoEscolher={(i) => setR(i === r ? null : i)} />}

      <div className="sab-notas">
        <div><b>{n0(a.contadas)} de {n0(d.concelhos)}</b><p>concelhos do continente contados. {a.nota} <a href={a.url} target="_blank" rel="noreferrer">Relatório de {a.ano} (PDF)</a></p></div>
        <div>{a.variacao ? <><b>{numeroComSinal(a.variacao[0], 0)}{NB}%</b><p>nos concelhos com resposta em {a.ano - 1} e em {a.ano}, segundo a ENIPSSA: {numeroComSinal(a.variacao[1], 0)}{NB}% nas pessoas sem teto e {numeroComSinal(a.variacao[2], 0)}{NB}% nas pessoas sem casa</p></> : <><b>1.º ano</b><p>da série: não há variação nos concelhos comparáveis</p></>}</div>
        <div><b>{a.saidas === null ? "–" : n0(a.saidas)}</b><p>pessoas passaram a ter habitação permanente em {a.ano}</p>
          <span className="sab-saidas" aria-hidden="true">{d.anos.map((x, i) => <i key={x.ano} data-aqui={i === k || undefined} style={{ height: `${((x.saidas ?? 0) / maxSaidas) * 100}%` }} data-dica={`${x.ano}: ${n0(x.saidas ?? 0)} pessoas`} />)}</span></div>
      </div>
    </div>
  );
}
