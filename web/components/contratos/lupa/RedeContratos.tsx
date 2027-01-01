"use client";

/** A rede dos contratos do país: as entidades que mais contrataram e as empresas que mais receberam de cada uma. */
import { useEffect, useMemo, useState } from "react";

import { Seletor } from "@/components/Seletor";
import { euros, percentagem } from "@/lib/euros";
import { RAMOS, ramoDe, type Rede as Dados } from "@/lib/lupaTipos";
import { pedirJson } from "@/lib/pedirJson";

import { Rede, type Lig, type No } from "./Rede";

const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });

export function RedeContratos({ entidades, cada }: { entidades: number; cada: number }) {
  const [d, setD] = useState<Dados | null>(null);
  const [erro, setErro] = useState(false);
  const [modo, setModo] = useState<"todos" | "sem">("todos");
  const [passa, setPassa] = useState<number | null>(null);
  const [fixo, setFixo] = useState<number | null>(null);
  const [ramo, setRamo] = useState<number | null>(null);
  useEffect(() => { pedirJson<Dados>("/dados/contratos/rede.json").then(setD).catch(() => setErro(true)); }, []);
  const m = d?.[modo] ?? null;
  const { nos, ligs } = useMemo(() => {
    if (!m) return { nos: [] as No[], ligs: [] as Lig[] };
    const nos: No[] = [
      ...m.e.map(([k, nome, c, v, q]) => ({ k, nome, t: "e" as const, n: c, v, q, cor: 0 })),
      ...m.m.map(([k, nome, c, v, q, cpv]) => ({ k, nome, t: "m" as const, n: c, v, q, cor: ramoDe(cpv) })),
    ];
    return { nos, ligs: m.l.map(([a, b, c, v]) => ({ a, b: b + m.e.length, n: c, v })) };
  }, [m]);
  const foco = passa ?? fixo;
  const no = foco !== null ? nos[foco] : null;
  const suas = useMemo(() => (foco === null ? [] : ligs.filter((l) => l.a === foco || l.b === foco).map((l) => ({ i: l.a === foco ? l.b : l.a, n: l.n, v: l.v })).sort((a, b) => b.v - a.v)), [foco, ligs]);
  const abrir = (x: No) => window.dispatchEvent(new CustomEvent("lupa:abrir", { detail: { t: x.t, k: x.k } }));
  const achar = (k: string | null) => { const i = nos.findIndex((x) => x.t === "m" && x.k === k); return i < 0 ? null : i; };
  return (
    <div className="rdc">
      <div className="rd-topo">
        <Seletor legenda="Ver" valor={modo} opcoes={[{ valor: "todos", rotulo: "Todos os contratos" }, { valor: "sem", rotulo: "Sem concurso" }]} onMudar={(v) => { setModo(v as "todos" | "sem"); setFixo(null); setPassa(null); }} />
        <ul className="rd-legenda">
          <li><i className="rd-entidade" />Entidades públicas</li>
          {RAMOS.map((r) => <li key={r.cor}><button type="button" aria-pressed={ramo === r.cor} onClick={() => { setRamo(ramo === r.cor ? null : r.cor); setFixo(null); }}><i className={`rd-c${r.cor}`} />{r.nome}</button></li>)}
          <li><i className="rd-c0" />Outros</li>
        </ul>
      </div>
      <div className="rd-palco">
        {m ? (
          <Rede key={modo} nos={nos} ligs={ligs} altura={(l) => (l > 700 ? 660 : 500)} foco={foco} fixo={fixo} ramo={foco === null ? ramo : null} onFoco={setPassa} onEscolher={(i) => { setFixo(i === fixo ? null : i); setPassa(null); }}
            rotulo={`Rede de contratos entre ${m.e.length} entidades públicas e ${m.m.length} empresas. As que mais contrataram: ${m.e.slice(0, 5).map((x) => `${x[1]}, ${euros(x[3])}`).join("; ")}.`} />
        ) : <div className="rd-campo rd-espera">{erro ? "Não foi possível carregar a rede." : "A carregar a rede…"}</div>}
        <div className="rd-lado" aria-live="polite">
          {no ? (
            <>
              <p className="rd-tipo"><i className={no.t === "e" ? "rd-entidade" : `rd-c${no.cor}`} />{no.t === "e" ? "Entidade pública" : RAMOS.find((r) => r.cor === no.cor)?.nome ?? "Outros"}</p>
              <h3>{no.nome}</h3>
              <p>{no.t === "e" ? <>Contratou <b>{euros(no.v)}</b> a <b>{n(no.q)}</b> {no.q === 1 ? "empresa" : "empresas"}, em {n(no.n)} contratos.</> : <>Recebeu <b>{euros(no.v)}</b> de <b>{n(no.q)}</b> {no.q === 1 ? "entidade" : "entidades"}, em {n(no.n)} contratos.</>}</p>
              <ol className="rd-lista">
                {suas.slice(0, 8).map((s) => <li key={s.i}><button type="button" onClick={() => { setFixo(s.i); setPassa(null); }}><i className={nos[s.i].t === "e" ? "rd-entidade" : `rd-c${nos[s.i].cor}`} /><span>{nos[s.i].nome}</span><b>{euros(s.v)}</b></button></li>)}
              </ol>
              {suas.length > 8 && <p className="rd-mais">e mais {suas.length - 8} nesta rede</p>}
              {no.k && fixo !== null && <button type="button" className="rd-abrir" onClick={() => abrir(no)} data-sem-imagem="">Abrir a ficha</button>}
            </>
          ) : m ? (
            <>
              <h3>As empresas com mais ligações</h3>
              <p>Com quantas entidades públicas tem contratos cada uma{modo === "sem" && ", sem concurso"}.</p>
              <ol className="rd-lista">
                {m.total.mais.map(([k, nome, q]) => { const i = achar(k); return <li key={nome}><button type="button" disabled={i === null} onClick={() => setFixo(i)}><i className={i === null ? "rd-c0" : `rd-c${nos[i].cor}`} /><span>{nome}</span><b>{n(q)}</b></button></li>; })}
              </ol>
              <p className="rd-nota">Escolha um ponto para ver as suas ligações. As {entidades} entidades são as que mais contrataram; cada uma liga-se às {cada} empresas com mais valor contratado{modo === "sem" ? " por ajuste direto e consulta prévia" : ""}. No total são {n(m.total.pares)} pares, e a rede mostra {percentagem((ligs.reduce((t, l) => t + l.v, 0) / m.total.valor) * 100)} do valor.</p>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
