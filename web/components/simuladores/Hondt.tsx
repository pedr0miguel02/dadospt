"use client";

/**
 * Simulador do método de Hondt: os resultados oficiais das legislativas, com as mudanças que o
 * leitor quiser (passar votos de uma lista para outra, juntar listas, um círculo nacional único),
 * e os deputados que daí resultariam, no hemiciclo e círculo a círculo. As contas são as da lei
 * (lib/hondtCalc.ts); sem mudanças, dão exatamente os mandatos oficiais.
 *
 * As listas contam por "força": a mesma força pode ter siglas diferentes de círculo para círculo
 * (a AD nos Açores com o PPM, por exemplo); dentro de cada círculo há uma lista por força.
 */
import { useEffect, useMemo, useState } from "react";

import { Simbolos } from "@/components/eleicoes/Pecas";
import { Hemiciclo } from "@/components/eleicoes/Hemiciclo";
import { ListaPendente } from "@/components/ListaPendente";
import { Seletor } from "@/components/Seletor";
import { guardarEndereco } from "@/lib/endereco";
import { candidaturaDe, type Candidatura } from "@/lib/eleicoesCalc";
import { numero } from "@/lib/formato";
import type { EleicaoHondt } from "@/lib/hondt";
import { hondt, votosEmFalta } from "@/lib/hondtCalc";
import { identidade, ordemEspetro, partido } from "@/lib/partidos";

import { ComoLer, Info, Ler } from "../Info";
import { PartilharResultado, useImagemSimulador } from "./PartilharResultado";
import TAMANHOS_SIMBOLOS from "@/lib/simbolosPartidos.json";
const TEM_SIMBOLO = new Set(Object.keys(TAMANHOS_SIMBOLOS as Record<string, unknown>));

type Sistema = "circulos" | "nacional";
interface Transferencia { de: string; para: string; pct: number }
interface Forca { id: string; sigla: string; cand: Candidatura }

const MAIORIA = 116;
const n0 = (v: number) => numero(v, 0);
const p1 = (v: number) => `${numero(v, 1)} %`;
const forcaDe = (sigla: string) => identidade(sigla).id;

/** Votos por força num círculo, com a sigla da lista (a mais votada, se houver duas da mesma força). */
function porForca(votos: Record<string, number>): Map<string, { sigla: string; votos: number }> {
  const m = new Map<string, { sigla: string; votos: number }>();
  for (const [sigla, v] of Object.entries(votos)) {
    const id = forcaDe(sigla);
    const x = m.get(id);
    if (!x) m.set(id, { sigla, votos: v });
    else m.set(id, { sigla: v > x.votos ? sigla : x.sigla, votos: x.votos + v });
  }
  return m;
}

function Hondtometro({ eleicoes }: { eleicoes: EleicaoHondt[] }) {
  const [eid, setEid] = useState(eleicoes[0].id);
  const [sistema, setSistema] = useState<Sistema>("circulos");
  const [transf, setTransf] = useState<Transferencia[]>([]);
  const [juntar, setJuntar] = useState<string[]>([]);
  const [circ, setCirc] = useState("11");
  const e = eleicoes.find((x) => x.id === eid) ?? eleicoes[0];

  // As forças da eleição, da mais votada para a menos votada (com a sigla mais votada no país)
  const forcas: Forca[] = useMemo(() => {
    const tot = new Map<string, { votos: number; siglas: Map<string, number> }>();
    let votantes = 0;
    for (const c of e.circulos) {
      votantes += c.votantes;
      for (const [sigla, v] of Object.entries(c.votos)) {
        const id = forcaDe(sigla);
        const x = tot.get(id) ?? { votos: 0, siglas: new Map() };
        x.votos += v;
        x.siglas.set(sigla, (x.siglas.get(sigla) ?? 0) + v);
        tot.set(id, x);
      }
    }
    return [...tot.entries()]
      .map(([id, x]) => {
        const sigla = [...x.siglas.entries()].sort((a, b) => b[1] - a[1])[0][0];
        return { id, sigla, cand: candidaturaDe(sigla, x.votos, votantes, 0) };
      })
      .sort((a, b) => b.cand.votos - a.cand.votos);
  }, [e]);
  const forca = (id: string) => forcas.find((f) => f.id === id);

  // Ligação partilhável: ?eleicao=2025&sistema=nacional&passar=ps>l:10&juntar=ps,l&circulo=11
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const el = q.get("eleicao");
    if (el && eleicoes.some((x) => x.id === el)) setEid(el);
    if (q.get("sistema") === "nacional") setSistema("nacional");
    const t = (q.get("passar") ?? "").split(",").map((s) => /^([\w-]+)>([\w-]+):(\d{1,3})$/.exec(s)).filter((m): m is RegExpExecArray => !!m)
      .map((m) => ({ de: m[1], para: m[2], pct: Math.min(100, Number(m[3])) })).slice(0, 3);
    if (t.length) setTransf(t);
    const j = (q.get("juntar") ?? "").split(",").filter(Boolean).slice(0, 4);
    if (j.length >= 2) setJuntar(j);
    const c = q.get("circulo");
    if (c) setCirc(c);
  }, [eleicoes]);
  useEffect(() => {
    const q = new URLSearchParams();
    if (eid !== eleicoes[0].id) q.set("eleicao", eid);
    if (sistema === "nacional") q.set("sistema", "nacional");
    const t = transf.filter((x) => x.de && x.para && x.de !== x.para && x.pct > 0);
    if (t.length) q.set("passar", t.map((x) => `${x.de}>${x.para}:${x.pct}`).join(","));
    if (juntar.length >= 2) q.set("juntar", juntar.join(","));
    if (circ !== "11") q.set("circulo", circ);
    const nova = `${window.location.pathname}${q.toString() ? `?${q}` : ""}`;
    guardarEndereco(nova);
  }, [eid, sistema, transf, juntar, circ, eleicoes]);

  // As contas: votos de cada força em cada círculo, depois das mudanças, e os mandatos
  const r = useMemo(() => {
    const ativas = transf.filter((t) => t.de && t.para && t.de !== t.para && t.pct > 0);
    const grupo = juntar.length >= 2 ? juntar : [];
    const chaveJunta = grupo.length ? grupo[0] : "";
    const circulos = e.circulos.map((c) => {
      const m = porForca(c.votos);
      for (const t of ativas) {
        const a = m.get(t.de), b = m.get(t.para);
        if (!a || !b) continue;
        const passam = Math.round((a.votos * t.pct) / 100);
        a.votos -= passam;
        b.votos += passam;
      }
      if (grupo.length) {
        let soma = 0;
        for (const id of grupo) { soma += m.get(id)?.votos ?? 0; if (id !== chaveJunta) m.delete(id); }
        if (soma > 0) m.set(chaveJunta, { sigla: m.get(chaveJunta)?.sigla ?? forca(chaveJunta)?.sigla ?? chaveJunta, votos: soma });
      }
      const votos = Object.fromEntries([...m.entries()].map(([id, x]) => [id, x.votos]));
      const oficial: Record<string, number> = {};
      for (const [s, n] of Object.entries(c.mandatos)) oficial[forcaDe(s)] = (oficial[forcaDe(s)] ?? 0) + n;
      return { ...c, porForca: votos, oficial, dist: hondt(votos, c.lugares) };
    });
    const votos: Record<string, number> = {};
    const oficial: Record<string, number> = {};
    let votantes = 0;
    for (const c of circulos) {
      votantes += c.votantes;
      for (const [id, v] of Object.entries(c.porForca)) votos[id] = (votos[id] ?? 0) + v;
      for (const [id, n] of Object.entries(c.oficial)) oficial[id] = (oficial[id] ?? 0) + n;
    }
    const mandatos: Record<string, number> = {};
    if (sistema === "nacional") Object.assign(mandatos, hondt(votos, 230).mandatos);
    else for (const c of circulos) for (const [id, n] of Object.entries(c.dist.mandatos)) mandatos[id] = (mandatos[id] ?? 0) + n;
    return { circulos, votos, oficial, mandatos, votantes, chaveJunta, grupo };
  }, [e, transf, juntar, sistema]); // eslint-disable-line react-hooks/exhaustive-deps

  const nomeForca = (id: string) => {
    if (r.grupo.length && id === r.chaveJunta) return r.grupo.map((g) => forca(g)?.sigla ?? g).join(" + ");
    return forca(id)?.sigla ?? id;
  };
  const corForca = (id: string) => forca(id)?.cand.cores ?? ["var(--tinta-3)"];
  /** Os partidos de uma lista (numa junção de listas, os de todas), para os símbolos. */
  const partidosForca = (id: string): string[] => {
    if (r.grupo.length && id === r.chaveJunta) return r.grupo.flatMap((g) => forca(g)?.cand.partidos.map((p) => p.id) ?? [g]);
    return forca(id)?.cand.partidos.map((p) => p.id) ?? [id];
  };
  const candDe = (id: string, mandatos: number): Candidatura => {
    const base = forca(id)?.cand ?? candidaturaDe(id, 0, 1, 0);
    return { ...base, sigla: nomeForca(id), votos: r.votos[id] ?? 0, mandatos, pct: r.votantes ? (100 * (r.votos[id] ?? 0)) / r.votantes : 0 };
  };

  const linhas = Object.keys({ ...r.votos, ...r.oficial })
    .map((id) => ({ id, votos: r.votos[id] ?? 0, sim: r.mandatos[id] ?? 0, oficial: r.grupo.length && id === r.chaveJunta ? r.grupo.reduce((s, g) => s + (r.oficial[g] ?? 0), 0) : r.grupo.includes(id) ? -1 : r.oficial[id] ?? 0 }))
    .filter((l) => l.oficial !== -1 && (l.votos > 0 || l.oficial > 0))
    .sort((a, b) => b.sim - a.sim || b.votos - a.votos);
  const comLugar = linhas.filter((l) => l.sim > 0 || l.oficial > 0);
  const semLugar = linhas.filter((l) => l.sim === 0 && l.oficial === 0);
  const mudou = linhas.some((l) => l.sim !== l.oficial);
  const candsSim = linhas.filter((l) => l.sim > 0).map((l) => candDe(l.id, l.sim));

  // A imagem para partilhar: o hemiciclo simulado e os votos de cada lista, com os deputados
  useImagemSimulador(() => {
    if (!candsSim.length) return null;
    const simbolos = (ids: string[]) => ids.flatMap((id) => (id === "cdu" ? ["pcp", "pev"] : [id])).filter((id) => TEM_SIMBOLO.has(id));
    const corDe = (c: Candidatura) => partido(c.partidos[0]?.id ?? c.id).claro;
    const ordem = [...candsSim].sort((a, b) => ordemEspetro(a.id) - ordemEspetro(b.id) || b.mandatos - a.mandatos);
    return {
      visual: {
        tipo: "compor",
        partes: [
          {
            tipo: "hemiciclo",
            total: candsSim.reduce((s, c) => s + c.mandatos, 0),
            maioria: MAIORIA,
            legenda: "deputados",
            partidos: ordem.map((c) => ({ sigla: c.sigla, nome: c.nome || c.sigla, lugares: c.mandatos, cor: corDe(c), simbolos: simbolos(c.partidos.map((x) => x.id)) })),
          },
          {
            tipo: "barras",
            coluna: mudou ? "Votos; deputados na simulação (e os oficiais)" : "Votos; deputados na simulação",
            itens: comLugar.slice(0, 10).map((l) => {
              const c = candDe(l.id, l.sim);
              return {
                nome: c.sigla,
                valor: c.pct,
                texto: `${numero(c.pct, 1)} %`,
                cor: corDe(c),
                simbolos: simbolos(partidosForca(l.id)),
                detalhe: `${l.sim} ${l.sim === 1 ? "deputado" : "deputados"}${mudou && l.sim !== l.oficial ? ` (oficial: ${l.oficial})` : ""}`,
              };
            }),
          },
        ],
      },
    };
  });

  // Maiorias: combinações de até três forças com 116 ou mais, sem forças a mais
  const maiorias = useMemo(() => {
    const fs = linhas.filter((l) => l.sim > 0);
    const out: { ids: string[]; total: number }[] = [];
    const ok = (ids: string[]) => ids.reduce((s, id) => s + (r.mandatos[id] ?? 0), 0);
    for (let i = 0; i < fs.length; i++) {
      if (ok([fs[i].id]) >= MAIORIA) { out.push({ ids: [fs[i].id], total: ok([fs[i].id]) }); continue; }
      for (let j = i + 1; j < fs.length; j++) {
        const dois = [fs[i].id, fs[j].id];
        if (ok(dois) >= MAIORIA) { if (!out.some((o) => o.ids.length === 1 && dois.includes(o.ids[0]))) out.push({ ids: dois, total: ok(dois) }); continue; }
        for (let k = j + 1; k < fs.length; k++) {
          const tres = [...dois, fs[k].id];
          if (ok(tres) >= MAIORIA && !out.some((o) => o.ids.every((x) => tres.includes(x)))) out.push({ ids: tres, total: ok(tres) });
        }
      }
    }
    return out.sort((a, b) => a.ids.length - b.ids.length || b.total - a.total).slice(0, 8);
  }, [linhas, r.mandatos]); // eslint-disable-line react-hooks/exhaustive-deps

  const opcoesForcas = forcas.slice(0, 20).map((f) => ({ valor: f.id, rotulo: f.sigla }));
  const circuloSel = r.circulos.find((c) => c.c === circ) ?? r.circulos[0];

  const mudarT = (k: number, x: Partial<Transferencia>) => setTransf((t) => t.map((y, j) => (j === k ? { ...y, ...x } : y)));

  return (
    <>
      <section className="sim-painel hd-painel" aria-label="Simulador do método de Hondt">
        <div className="sim-campos">
          <div className="sim-campo">
            <span className="sim-rotulo">Eleições legislativas</span>
            <ListaPendente rotulo="Eleições legislativas" mostrarRotulo={false} opcoes={eleicoes.map((x) => ({ valor: x.id, rotulo: `${x.id}` }))} valor={eid} onMudar={(v) => { setEid(v); setTransf([]); setJuntar([]); }} />
          </div>
          <Seletor
            legenda="Círculos"
            opcoes={[{ valor: "circulos", rotulo: "Os 22 círculos" }, { valor: "nacional", rotulo: "Um círculo nacional" }]}
            valor={sistema}
            onMudar={(v) => setSistema(v as Sistema)}
            info="Os 230 deputados são eleitos em 22 círculos: os 18 distritos, os Açores, a Madeira, a Europa e Fora da Europa. Com um círculo nacional, os 230 lugares dividem-se pelo método de Hondt com os votos de todo o país."
          />

          <fieldset className="hd-grupo">
            <legend className="sim-rotulo">
              Passar votos
              <Info sobre="passar votos">Em todos os círculos, uma parte dos votos de uma lista passa para outra. Onde a lista de destino não concorreu, os votos não são transferidos.</Info>
            </legend>
            {transf.map((t, k) => (
              <div key={k} className="hd-passar">
                <label className="hd-pct">
                  <input type="number" min={1} max={100} step={1} value={t.pct} onChange={(ev) => mudarT(k, { pct: Math.max(0, Math.min(100, Number(ev.target.value) || 0)) })} aria-label="Percentagem dos votos" />
                  <span>%</span>
                </label>
                <span className="hd-de">dos votos de</span>
                <ListaPendente rotulo="De" mostrarRotulo={false} opcoes={opcoesForcas} valor={t.de} onMudar={(v) => mudarT(k, { de: v })} />
                <span className="hd-de">para</span>
                <ListaPendente rotulo="Para" mostrarRotulo={false} opcoes={opcoesForcas} valor={t.para} onMudar={(v) => mudarT(k, { para: v })} />
                <button type="button" className="hd-tirar" onClick={() => setTransf((x) => x.filter((_, j) => j !== k))} aria-label="Remover esta alteração">
                  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </div>
            ))}
            {transf.length < 3 && (
              <button type="button" className="hd-juntar-botao" onClick={() => setTransf((x) => [...x, { de: forcas[0]?.id ?? "", para: forcas[1]?.id ?? "", pct: 10 }])}>
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
                Passar votos de uma lista para outra
              </button>
            )}
          </fieldset>

          <fieldset className="hd-grupo">
            <legend className="sim-rotulo">
              Juntar listas
              <Info sobre="juntar listas">Somar os votos de duas ou mais listas em todos os círculos, como se concorressem juntas. É apenas um cálculo: numa coligação real, a soma dos votos pode ser diferente.</Info>
            </legend>
            <div className="hd-chips" role="group" aria-label="Listas a juntar">
              {forcas.slice(0, 10).map((f) => (
                <button key={f.id} type="button" className="chip hd-chip" aria-pressed={juntar.includes(f.id)} onClick={() => setJuntar((j) => (j.includes(f.id) ? j.filter((x) => x !== f.id) : j.length < 4 ? [...j, f.id] : j))}>
                  <Simbolos ids={f.cand.partidos.map((p) => p.id)} cores={f.cand.cores} altura={16} />{f.sigla}
                </button>
              ))}
            </div>
            {juntar.length === 1 && <p className="hd-nota">Escolha pelo menos mais uma lista.</p>}
          </fieldset>

          {(transf.length > 0 || juntar.length > 0 || sistema !== "circulos") && (
            <button type="button" className="hd-repor" onClick={() => { setTransf([]); setJuntar([]); setSistema("circulos"); }}>Voltar aos resultados oficiais</button>
          )}
        </div>

        <div className="sim-resultado hd-resultado" aria-live="polite">
          <PartilharResultado />
          <Hemiciclo cands={candsSim} rotulo={`Assembleia da República simulada: ${candsSim.map((c) => `${c.sigla} ${c.mandatos}`).join(", ")}`} classe="hd-hemiciclo" />
          <p className="hd-maioria">{MAIORIA} deputados para a maioria absoluta<ComoLer>Cada ponto é um deputado, com a cor da lista que o elegeu, da esquerda para a direita. Se mudar os votos ou os círculos, os pontos mudam de cor.</ComoLer></p>
          {/* O Safari não volta a medir as colunas quando uma célula vazia ganha texto: a tabela refaz‑se quando a coluna «Oficial» aparece */}
          <table className="hd-tabela" key={mudou ? "simulada" : "oficial"} data-mudou={mudou || undefined}>
            <thead>
              <tr><th scope="col">Lista</th><th scope="col" className="hd-num">Votos</th><th scope="col" className="hd-num">Deputados</th><th scope="col" className="hd-num">{mudou ? "Oficial" : <span className="sr-only">Resultado oficial</span>}</th></tr>
            </thead>
            <tbody>
              {comLugar.map((l) => (
                <tr key={l.id} className={l.sim !== l.oficial ? "hd-mudou" : undefined}>
                  <th scope="row"><span className="hd-lista"><Simbolos ids={partidosForca(l.id)} cores={corForca(l.id)} /><span>{nomeForca(l.id)}</span></span></th>
                  <td className="hd-num">{r.votantes ? p1((100 * l.votos) / r.votantes) : ""}</td>
                  <td className="hd-num hd-lugares">{l.sim}</td>
                  <td className="hd-num hd-dif">{mudou ? (l.sim === l.oficial ? l.oficial : <>{l.oficial}<b data-sinal={l.sim > l.oficial ? "+" : "-"}>{l.sim > l.oficial ? "+" : "−"}{Math.abs(l.sim - l.oficial)}</b></>) : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {semLugar.length > 0 && <p className="hd-nota">Sem deputados: {semLugar.slice(0, 8).map((l) => nomeForca(l.id)).join(", ")}{semLugar.length > 8 ? " e outras" : ""}.</p>}
        </div>
      </section>

      <section className="sim-secao" aria-labelledby="hd-maiorias">
        <h2 id="hd-maiorias">Maiorias possíveis<Info rotulo="Como se lê este gráfico"><Ler>Cada barra é um conjunto de partidos e o comprimento é a soma dos seus deputados. O traço marca a maioria absoluta, 116: a lista inclui apenas os conjuntos que a atingem.</Ler></Info></h2>
        <p className="sim-sub">Combinações de até três listas que somam {MAIORIA} ou mais deputados, sem listas desnecessárias.</p>
        {maiorias.length ? (
          <ul className="hd-maiorias">
            {maiorias.map((m) => (
              <li key={m.ids.join("+")}>
                <span className="hd-maioria-barra" aria-hidden="true">
                  {m.ids.map((id) => <span key={id} style={{ width: `${((r.mandatos[id] ?? 0) / 230) * 100}%`, background: corForca(id)[0] }} />)}
                  <i style={{ left: `${(MAIORIA / 230) * 100}%` }} />
                </span>
                <span className="hd-maioria-nomes">{m.ids.map(nomeForca).join(" + ")}</span>
                <strong>{m.total}</strong>
              </li>
            ))}
          </ul>
        ) : <p className="hd-nota">Nenhuma combinação de até três listas atinge a maioria.</p>}
      </section>

      {sistema === "circulos" ? (
        <>
          <section className="sim-secao" aria-labelledby="hd-circulos">
            <h2 id="hd-circulos">Resultados por círculo</h2>
            <p className="sim-sub">Deputados eleitos em cada círculo. Escolha um círculo para ver o cálculo do método de Hondt.</p>
            <ul className="hd-circulos">
              {r.circulos.map((c) => {
                const ordem = Object.entries(c.dist.mandatos).filter(([, n]) => n > 0).sort((a, b) => ordemEspetro(a[0]) - ordemEspetro(b[0]));
                const mud = Object.keys({ ...c.dist.mandatos, ...c.oficial }).some((id) => !(r.grupo.includes(id) && id !== r.chaveJunta) && (c.dist.mandatos[id] ?? 0) !== (r.grupo.length && id === r.chaveJunta ? r.grupo.reduce((s, g) => s + (c.oficial[g] ?? 0), 0) : c.oficial[id] ?? 0));
                return (
                  <li key={c.c}>
                    <button type="button" className="hd-circulo" aria-pressed={c.c === circuloSel.c} onClick={() => { setCirc(c.c); document.getElementById("hd-contas")?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>
                      <span className="hd-circulo-nome">{c.nome}{mud && <i className="hd-circulo-mudou" title="Mudou em relação aos resultados oficiais" />}</span>
                      <span className="hd-circulo-n">{c.lugares}</span>
                      <span className="hd-pontos" aria-label={ordem.map(([id, n]) => `${nomeForca(id)} ${n}`).join(", ")}>
                        {ordem.flatMap(([id, n]) => Array.from({ length: n }, (_, k) => <i key={`${id}${k}`} style={{ background: corForca(id)[0] }} />))}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="sim-secao" aria-labelledby="hd-contas">
            <h2 id="hd-contas">Cálculo em {circuloSel.nome}</h2>
            <p className="sim-sub">
              Os votos de cada lista dividem-se por 1, 2, 3 e assim por diante. Os {circuloSel.lugares} maiores quocientes elegem os{" "}
              {circuloSel.lugares} deputados do círculo; o número pequeno é a ordem em que cada um foi eleito.
            </p>
            <Contas c={circuloSel} nome={nomeForca} cor={corForca} partidos={partidosForca} />
          </section>
        </>
      ) : (
        <p className="hd-nota">Com um círculo nacional não existe cálculo por círculo: os 230 lugares dividem-se com os votos de todo o país.</p>
      )}
    </>
  );
}

function Contas({ c, nome, cor, partidos }: { c: { lugares: number; porForca: Record<string, number>; dist: ReturnType<typeof hondt> }; nome: (id: string) => string; cor: (id: string) => string[]; partidos: (id: string) => string[] }) {
  const listas = Object.entries(c.porForca).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const mostrar = listas.filter(([id], k) => (c.dist.mandatos[id] ?? 0) > 0 || k < 6);
  const colunas = Math.min(Math.max(...mostrar.map(([id]) => (c.dist.mandatos[id] ?? 0) + 1)), c.lugares + 1);
  const ordem = new Map(c.dist.quocientes.filter((q) => q.eleito).map((q) => [`${q.sigla}/${q.divisor}`, q.ordem]));
  const fora = listas.filter(([id]) => (c.dist.mandatos[id] ?? 0) >= 0).slice(0, 8);
  return (
    <>
      <div className="hd-contas-tabela" tabIndex={0} role="region" aria-label="Quocientes do método de Hondt">
        <table>
          <thead>
            <tr><th scope="col">Lista</th><th scope="col" className="hd-num">Votos</th>{Array.from({ length: colunas }, (_, k) => <th key={k} scope="col" className="hd-num">÷{k + 1}</th>)}</tr>
          </thead>
          <tbody>
            {mostrar.map(([id, v]) => (
              <tr key={id}>
                <th scope="row"><Simbolos ids={partidos(id)} cores={cor(id)} /><span>{nome(id)}</span></th>
                <td className="hd-num">{n0(v)}</td>
                {Array.from({ length: colunas }, (_, k) => {
                  const o = ordem.get(`${id}/${k + 1}`);
                  return <td key={k} className={`hd-num${o ? " hd-eleito" : ""}`}>{n0(Math.round(v / (k + 1)))}{o && <sup>{o}</sup>}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3 className="hd-sub">Votos em falta para mais um deputado</h3>
      <ul className="hd-faltaram">
        {fora.map(([id, v]) => (
          <li key={id}>
            <Simbolos ids={partidos(id)} cores={cor(id)} /><span>{nome(id)}</span>
            <strong>{n0(votosEmFalta(v, c.dist.mandatos[id] ?? 0, c.dist.ultimo))}</strong>
          </li>
        ))}
      </ul>
      <p className="hd-nota">Mantendo os votos das outras listas. O último deputado foi eleito com um quociente de {n0(Math.round(c.dist.ultimo))} votos.</p>
    </>
  );
}

export function SimuladorHondt({ eleicoes }: { eleicoes: EleicaoHondt[] }) {
  return <Hondtometro eleicoes={eleicoes} />;
}
