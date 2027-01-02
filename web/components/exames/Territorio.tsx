"use client";

/**
 * A média de uma disciplina em cada concelho, num mapa, e as escolas do concelho escolhido, por ordem alfabética. Cada escola abre a sua
 * ficha: a evolução ao lado da do concelho e da do país, e todas as disciplinas do último ano.
 */
import { useEffect, useMemo, useRef, useState } from "react";

import { MapaValores } from "@/components/graficos/MapaValores";
import { ListaEscolha } from "@/components/ListaEscolha";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { enderecoAtual, guardarEndereco } from "@/lib/endereco";
import { diferenca, type EscolaExames, type LinhaEscola, type LocaisExame, n0, NIVEL, type Nivel, type NivelExame, noAno, nota, type PontoLocal, redondo, sinal } from "@/lib/examesTipos";
import { deLugar, emLugar } from "@/lib/lugares";
import { useLargura } from "@/lib/useLargura";

import "@/components/graficos/graficos.css";

const ESCALA = { s: 3, b: 14 } as const;
/** Azul acima da média do país e castanho abaixo, mais escuro quanto maior a diferença. */
const cor = (d: number, n: NivelExame) => { const k = Math.min(1, Math.abs(d) / ESCALA[n]) * 86 + 12; return d >= 0 ? `color-mix(in oklab, #14348f ${k}%, #dfe3ea)` : `color-mix(in oklab, #8a3410 ${k}%, #e8e2dc)`; };
type Ordem = "nome" | "media" | "provas";

export function Territorio({ d, nivel, aoNivel, prova, aoEscolher, opcoes, nomes, primeiras, minimo }: {
  d: Nivel; nivel: NivelExame; aoNivel: (n: NivelExame) => void; prova: string; aoEscolher: (c: string) => void; opcoes: { valor: string; rotulo: string }[]; nomes: [string, string][]; primeiras: EscolaExames[]; minimo: number;
}) {
  const q = NIVEL[nivel], chave = `${nivel}-${prova}`, nomeC = useMemo(() => new Map(nomes), [nomes]);
  const [mapas, setMapas] = useState<Record<string, LocaisExame>>({}), [concelho, setConcelho] = useState(primeiras[0].c), [porConcelho, setPorConcelho] = useState<Record<string, EscolaExames[]>>({ [primeiras[0].c]: primeiras });
  const [indice, setIndice] = useState<LinhaEscola[] | null>(null), [escola, setEscola] = useState<string | null>(null), [anoEscolhido, setAno] = useState<number | null>(null), [anda, setAnda] = useState(false), [ordem, setOrdem] = useState<Ordem>("nome"), [tudo, setTudo] = useState(false);
  const levar = useRef(false);
  const anos = useMemo(() => (d.serie[prova] ?? []).filter((x) => x[0] <= d.anoBase && x[2] !== null).map((x) => x[0]), [d, prova]);
  const ano = anoEscolhido !== null && anos.includes(anoEscolhido) ? anoEscolhido : anos[anos.length - 1], k = anos.indexOf(ano), pais = noAno(d.serie[prova], ano)![2]!;
  useEffect(() => { const u = new URLSearchParams(location.search), c = u.get("concelho"), e = u.get("escola"); if (c && nomeC.has(c)) { setConcelho(c); if (e) setEscola(e); } }, [nomeC]);
  useEffect(() => { if (!mapas[chave]) fetch(`/dados/exames/${chave}.json`).then((r) => r.json()).then((m: LocaisExame) => setMapas((t) => ({ ...t, [chave]: m }))).catch(() => {}); }, [chave, mapas]);
  useEffect(() => { if (!porConcelho[concelho]) fetch(`/dados/exames/${concelho}.json`).then((r) => r.json()).then((l: EscolaExames[]) => setPorConcelho((t) => ({ ...t, [concelho]: l }))).catch(() => {}); }, [concelho, porConcelho]);
  useEffect(() => { if (!anda) return; const t = setTimeout(() => { if (k >= anos.length - 1) setAnda(false); else setAno(anos[k + 1]); }, 850); return () => clearTimeout(t); }, [anda, k, anos]);
  useEffect(() => { if (levar.current && escola && porConcelho[concelho]) { levar.current = false; document.querySelector(`.exn-escolas [data-escola="${escola}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }); } }, [escola, concelho, porConcelho]);
  const ir = (c: string, e: string | null) => { if (!nomeC.has(c)) return; setConcelho(c); setEscola(e); setTudo(!!e); const u = enderecoAtual(); u.searchParams.set("concelho", c); if (e) u.searchParams.set("escola", e); else u.searchParams.delete("escola"); guardarEndereco(u); };
  const pedirIndice = () => { if (!indice) fetch("/dados/exames/escolas.json").then((r) => r.json()).then(setIndice).catch(() => {}); };

  const m = mapas[chave] ?? {}, noMapa = (c: string) => noAno(m[c], ano), meu = noMapa(concelho), nomeConc = nomeC.get(concelho) ?? "";
  const todas = porConcelho[concelho] ?? [], valor = (e: EscolaExames) => noAno(e[nivel]?.[prova], ano), com = todas.filter(valor), sem = todas.filter((e) => e[nivel]).length - com.length;
  // A escola procurada aparece sempre, mesmo sem média na disciplina escolhida: abre nas outras disciplinas
  const solta = todas.find((e) => e.id === escola && e[nivel] && !valor(e));
  const ord = [...com].sort((a, b) => (ordem === "media" ? valor(b)![2] - valor(a)![2] : ordem === "provas" ? valor(b)![1] - valor(a)![1] : 0) || a.n.localeCompare(b.n, "pt")), vistas = tudo ? ord : ord.slice(0, 12), pc = (v: number) => `${(v / q.maximo) * 100}%`;
  const dif = (v: number) => diferenca(v, pais, nivel), palavras = (v: number) => (/[1-9]/.test(sinal(v, nivel)) ? `${nota(Math.abs(v), nivel)} ${q.unidade} ${v > 0 ? "acima" : "abaixo"} da média do país` : "igual à média do país");
  return (
    <>
      <div className="exn-comandos grandes" data-sem-imagem>
        <Seletor legenda="Ensino" valor={nivel} onMudar={(v) => aoNivel(v as NivelExame)} opcoes={[{ valor: "s", rotulo: "Secundário" }, { valor: "b", rotulo: "9.º ano" }]} />
        <label>{nivel === "s" ? "Exame" : "Prova"} <ListaEscolha rotulo="Disciplina" valor={prova} onEscolher={aoEscolher} opcoes={opcoes} /></label>
        <label onFocus={pedirIndice} onPointerDown={pedirIndice}>Escola <ListaEscolha longa rotulo="Procurar uma escola" convite={indice ? "Escreva o nome da escola" : "Procure a sua escola"} valor={escola ?? ""} onEscolher={(id) => { const e = indice?.find((x) => x[0] === id); if (!e) return; levar.current = true; if (!e[3].includes(nivel)) aoNivel(e[3][0] as NivelExame); ir(e[2], id); }}
          opcoes={(indice ?? todas.map((e): LinhaEscola => [e.id, e.n, e.c, ""])).map(([id, n, c]) => ({ valor: id, rotulo: n.endsWith(nomeC.get(c) ?? "?") ? n : `${n} (${nomeC.get(c)})` }))} /></label>
      </div>
      <div className="exn-terra">
        <section aria-labelledby="exn-mapa">
          <TituloSeccao id="exn-mapa" ler={<>A cor compara a média das escolas de cada concelho com a do país no mesmo ano: azul se foi mais alta, castanho se foi mais baixa. Quanto mais escura, maior a diferença. Toque num concelho para ver o valor e as escolas. Um concelho sem cor teve menos de {minimo} provas. Com poucas provas, a média muda muito de um ano para o outro.</>}>{d.nomes[prova]} em cada concelho, em {ano}</TituloSeccao>
          <p className="exn-frase" aria-live="polite">{meu ? <>{emLugar(nomeConc).replace(/^./, (x) => x.toUpperCase())}, a média foi de <b>{nota(meu[2], nivel)} {q.unidade}</b>, {palavras(dif(meu[2]))} ({nota(pais, nivel)}). São {n0(meu[1])} provas.</> : mapas[chave] ? <>{emLugar(nomeConc).replace(/^./, (x) => x.toUpperCase())}, houve menos de {minimo} provas desta disciplina em {ano}.</> : <>&nbsp;</>}</p>
          <MapaValores rotulo={`Média de ${d.nomes[prova]} em cada concelho, em ${ano}`} escolhido={concelho} aoEscolher={(c) => ir(c, null)} cor={(v) => cor(v, nivel)}
            valores={Object.fromEntries(Object.keys(m).map((c) => { const x = noMapa(c); return [c, x ? dif(x[2]) : null]; }))}
            dica={(c) => { const x = noMapa(c); return x ? `Média: ${nota(x[2], nivel)} ${q.unidade}\nFace ao país: ${sinal(dif(x[2]), nivel)}\n${n0(x[1])} provas` : `Menos de ${minimo} provas`; }}
            legenda={<p className="mpv-escala"><span>abaixo da média do país</span><i style={{ background: `linear-gradient(90deg, ${[-1, -0.5, -0.01].map((z) => cor(z * ESCALA[nivel], nivel)).join(", ")}, ${[0.01, 0.5, 1].map((z) => cor(z * ESCALA[nivel], nivel)).join(", ")})` }} /><span>acima</span></p>} />
          <div className="exn-tempo" data-sem-imagem>
            <button type="button" onClick={() => { if (anda) setAnda(false); else { if (k >= anos.length - 1) setAno(anos[0]); setAnda(true); } }} aria-label={anda ? "Parar" : "Percorrer os anos"}><svg viewBox="0 0 20 20" aria-hidden="true">{anda ? <path d="M6 4h3v12H6zM11 4h3v12h-3z" /> : <path d="M6 3.6v12.8L16.4 10z" />}</svg></button>
            <label><span className="sr-only">Ano</span><input type="range" min={0} max={anos.length - 1} value={k} onChange={(e) => { setAnda(false); setAno(anos[+e.target.value]); }} aria-valuetext={String(ano)} style={{ "--p": k / Math.max(1, anos.length - 1) } as React.CSSProperties} /></label><output>{ano}</output>
          </div>
        </section>
        <section aria-labelledby="exn-escolas">
          <TituloSeccao id="exn-escolas" ler={<>Cada linha é uma escola {deLugar(nomeConc)}. O círculo é a média dos alunos que lá fizeram {nivel === "s" ? "o exame" : "a prova"} e o traço é a média do país. As escolas estão por ordem alfabética: a média depende também de quem frequenta cada escola e de quem escolhe cada exame, e por isso não mede, sozinha, a qualidade do ensino. Só aparecem as escolas com {minimo} provas ou mais. Toque numa escola para ver a evolução e as outras disciplinas.</>}>{d.nomes[prova]} nas escolas {deLugar(nomeConc)}, em {ano}</TituloSeccao>
          <div className="exn-comandos" data-sem-imagem>
            <label>Concelho <ListaEscolha rotulo="Concelho" valor={concelho} onEscolher={(c) => ir(c, null)} opcoes={nomes.map(([v, rotulo]) => ({ valor: v, rotulo }))} /></label>
            {com.length > 2 && <Seletor legenda="Ordenar" valor={ordem} onMudar={(v) => setOrdem(v as Ordem)} opcoes={[{ valor: "nome", rotulo: "Nome" }, { valor: "media", rotulo: "Média" }, { valor: "provas", rotulo: "Provas" }]} />}
          </div>
          {solta && (
            <div className="exn-escolas solta"><ul><li data-escola={solta.id} data-aberta>
              <button type="button" aria-expanded onClick={() => ir(concelho, null)}><b>{solta.n}{solta.t === "pri" && <> <small>Privada</small></>}</b><span className="sem">Menos de {minimo} provas de {d.nomes[prova]} em {ano}</span></button>
              <Ficha e={solta} d={d} nivel={nivel} prova={prova} concelho={m[concelho]} nomeConc={nomeConc} />
            </li></ul></div>
          )}
          {com.length > 0 ? (
            <div className="exn-escolas">
              <div className="cab" aria-hidden="true"><span className="regua"><i>0</i><i>{q.maximo / 4}</i><i>{q.maximo / 2}</i><i>{(q.maximo * 3) / 4}</i><i>{q.maximo}</i></span><span>Média</span><span>Provas</span></div>
              <ul>
                {vistas.map((e) => { const v = valor(e)!, aberta = e.id === escola; return (
                  <li key={e.id} data-escola={e.id} data-aberta={aberta || undefined}>
                    <button type="button" aria-expanded={aberta} onClick={() => ir(concelho, aberta ? null : e.id)}>
                      <b>{e.n}{e.t === "pri" && <> <small>Privada</small></>}</b>
                      <span className="pista" data-dica={`${e.n}, ${ano}\nMédia: ${nota(v[2], nivel)} ${q.unidade}\nFace ao país: ${sinal(dif(v[2]), nivel)}\n${n0(v[1])} provas`}><i className="fio" style={{ left: pc(Math.min(v[2], pais)), right: `calc(100% - ${pc(Math.max(v[2], pais))})`, background: cor(dif(v[2]) >= 0 ? 99 : -99, nivel) }} /><i className="pais" style={{ left: pc(pais) }} /><i className="meu" style={{ left: pc(v[2]), background: cor(dif(v[2]) >= 0 ? 99 : -99, nivel) }} /></span>
                      <strong className={redondo(v[2], nivel) < q.positiva ? "neg" : undefined}>{nota(v[2], nivel)}</strong><span className="quantas">{n0(v[1])}<small> provas</small></span>
                    </button>
                    {aberta && <Ficha e={e} d={d} nivel={nivel} prova={prova} concelho={m[concelho]} nomeConc={nomeConc} />}
                  </li>); })}
              </ul>
              {ord.length > 12 && <button type="button" className="exn-mais" data-sem-imagem onClick={() => setTudo(!tudo)}>{tudo ? "Mostrar só 12" : `Mostrar as ${ord.length} escolas`}</button>}
              <p className="exn-legenda"><span><i className="meu" />Média da escola</span><span><i className="pais" />Média do país: {nota(pais, nivel)}</span></p>
            </div>
          ) : todas.length > 0 && !solta && <p className="exn-frase">Nenhuma escola {deLugar(nomeConc)} teve {minimo} ou mais provas desta disciplina em {ano}.</p>}
          {com.length > 0 && sem > 0 && <p className="exn-pequena">{sem === 1 ? "Outra escola" : `Outras ${sem} escolas`} com alunos {nivel === "s" ? "do secundário" : "do 9.º ano"} {sem === 1 ? "teve" : "tiveram"} menos de {minimo} provas desta disciplina em {ano}.</p>}
        </section>
      </div>
    </>
  );
}

function Ficha({ e, d, nivel, prova, concelho, nomeConc }: { e: EscolaExames; d: Nivel; nivel: NivelExame; prova: string; concelho?: PontoLocal[]; nomeConc: string }) {
  const q = NIVEL[nivel], [caixa, W] = useLargura<HTMLDivElement>(520), A = 190, E = 30, D = 44, minha = e[nivel]?.[prova] ?? [];
  const pais = (d.serie[prova] ?? []).flatMap((x): PontoLocal[] => (x[2] === null || x[0] > d.anoBase ? [] : [[x[0], x[1], x[2]]])), conc = concelho ?? [], a0 = pais[0][0], a1 = d.anoBase;
  const v = [...minha, ...pais, ...conc].map((x) => x[2]), salto = nivel === "s" ? 2 : 10, lo = Math.floor(Math.min(...v) / salto) * salto, hi = Math.ceil(Math.max(...v) / salto) * salto;
  const x = (a: number) => E + ((a - a0) / Math.max(1, a1 - a0)) * (W - E - D), y = (z: number) => 12 + (1 - (z - lo) / (hi - lo)) * (A - 36);
  const linha = (l: PontoLocal[]) => l.map((z, i) => `${i && z[0] - l[i - 1][0] === 1 ? "L" : "M"}${x(z[0]).toFixed(1)} ${y(z[2]).toFixed(1)}`).join("");
  const outras = Object.entries(e[nivel] ?? {}).flatMap(([c, s]) => { const u = noAno(s, d.anoBase), p = noAno(d.serie[c], d.anoBase); return u && p && p[2] !== null && d.nomes[c] ? [{ c, u, p: p[2] }] : []; }).sort((a, b) => b.u[1] - a.u[1]);
  return (
    <div className="exn-ficha">
      {minha.length > 1 && <><p className="exn-legenda"><span><i className="l escola" />Escola</span><span><i className="l conc" />{nomeConc}</span><span><i className="l pais" />País</span></p>
      <div ref={caixa}>
        <svg data-denso width={W} height={A} viewBox={`0 0 ${W} ${A}`} role="img" aria-label={`Média de ${d.nomes[prova]} na escola, no concelho e no país, de ${a0} a ${a1}`}>
          {Array.from({ length: Math.round((hi - lo) / salto) + 1 }, (_, i) => lo + i * salto).filter((_, i, l) => l.length < 7 || i % 2 === 0).map((z) => <g key={z}><line x1={E} x2={W - D} y1={y(z)} y2={y(z)} className="gr" /><text x={E - 7} y={y(z) + 4} textAnchor="end">{z}</text></g>)}
          {[a0, ...(W > 380 ? [Math.round((a0 + a1) / 2)] : []), a1].map((a) => <text key={a} x={x(a)} y={A - 6} textAnchor="middle">{a}</text>)}
          <path d={linha(pais)} className="pais" /><path d={linha(conc)} className="conc" /><path d={linha(minha)} className="escola" />
          {minha.map((z) => <circle key={z[0]} cx={x(z[0])} cy={y(z[2])} r={3.2} />)}
          {minha.length > 0 && <text className="fim" x={x(minha.at(-1)![0]) + 8} y={y(minha.at(-1)![2]) + 4}>{nota(minha.at(-1)![2], nivel)}</text>}
          {pais.map((z) => { const s = noAno(minha, z[0]), c = noAno(conc, z[0]), meio = (W - E - D) / Math.max(1, a1 - a0) / 2; return <rect key={z[0]} x={x(z[0]) - meio} y={0} width={meio * 2} height={A - 20} fill="transparent" data-dica={`${z[0]}\nEscola: ${s ? `${nota(s[2], nivel)} (${n0(s[1])} provas)` : "sem dados"}\n${nomeConc}: ${c ? nota(c[2], nivel) : "sem dados"}\nPaís: ${nota(z[2], nivel)}`} />; })}
        </svg>
      </div></>}
      {outras.length > (minha.length > 1 ? 1 : 0) && <><h3>Todas as disciplinas, em {d.anoBase}: média e diferença para o país</h3><ul className="todas">{outras.map(({ c, u, p }) => <li key={c} data-dica={`${d.nomes[c]}, ${d.anoBase}\nEscola: ${nota(u[2], nivel)} ${q.unidade}\nPaís: ${nota(p, nivel)} ${q.unidade}\n${n0(u[1])} provas`}><span>{d.nomes[c]}</span><b className={redondo(u[2], nivel) < q.positiva ? "neg" : undefined}>{nota(u[2], nivel)}</b><em data-sentido={diferenca(u[2], p, nivel) > 0.04 ? "sobe" : diferenca(u[2], p, nivel) < -0.04 ? "desce" : undefined}>{sinal(diferenca(u[2], p, nivel), nivel)}<i> face ao país</i></em><small>{n0(u[1])} provas</small></li>)}</ul></>}
    </div>
  );
}
