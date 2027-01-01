"use client";

/**
 * A rede de uma entidade ou de uma empresa: ao centro, a escolhida; à volta, a quem ela mais compra (ou quem mais lhe compra) e,
 * a seguir, com quem esses também trabalham. Usa as fichas em partes de /dados/contratos.
 */
import { useEffect, useMemo, useState } from "react";

import { ComoLer } from "@/components/Info";
import { euros } from "@/lib/euros";
import { FATIAS, fatiaDe, RAMOS, ramoDe, type FichaEmpresa, type FichaEntidade } from "@/lib/lupaTipos";
import { pedirJson } from "@/lib/pedirJson";

import { Rede, type Lig, type No } from "./Rede";

type Ficha = { t: "e"; k: string; f: FichaEntidade } | { t: "m"; k: string; f: FichaEmpresa };
const n = (x: number) => x.toLocaleString("pt-PT", { useGrouping: "always" });
const guardadas = new Map<string, Promise<Record<string, unknown>>>();
function parte(nome: string): Promise<Record<string, unknown>> {
  let p = guardadas.get(nome);
  if (!p) { p = pedirJson<Record<string, unknown>>(`/dados/contratos/${nome}.json`).catch(() => ({})); guardadas.set(nome, p); }
  return p;
}
const vizinhosDe = (t: "e" | "m", f: FichaEntidade | FichaEmpresa): [string, string | null, number, number, string?][] => (t === "e" ? (f as FichaEntidade).p : (f as FichaEmpresa).e);

export function RedeFicha({ ficha, onAbrir }: { ficha: Ficha; onAbrir: (t: "e" | "m", k: string) => void }) {
  const [segundas, setSegundas] = useState<Map<string, FichaEntidade | FichaEmpresa> | null>(null);
  const [passa, setPassa] = useState<number | null>(null);
  const [fixo, setFixo] = useState<number | null>(null);
  const outro = ficha.t === "e" ? "m" : "e";
  useEffect(() => {
    let vivo = true;
    const chaves = vizinhosDe(ficha.t, ficha.f).flatMap(([, k]) => (k ? [k] : []));
    Promise.all(chaves.map(async (k) => [k, (await parte(`${outro}-${fatiaDe(k, FATIAS[outro])}`))[k]] as const)).then((xs) => { if (vivo) setSegundas(new Map(xs.filter(([, f]) => f) as [string, FichaEntidade | FichaEmpresa][])); });
    return () => { vivo = false; };
  }, [ficha, outro]);
  const { nos, ligs } = useMemo(() => {
    const nos: No[] = [], ligs: Lig[] = [], onde = new Map<string, number>();
    const por = (t: "e" | "m", k: string | null, nome: string, f: FichaEntidade | FichaEmpresa | undefined, c: number, v: number, cpv?: string) => {
      const chave = `${t}${k ?? nome}`;
      const ja = onde.get(chave);
      if (ja !== undefined) return ja;
      onde.set(chave, nos.length);
      nos.push({ k, nome, t, n: f?.t[0] ?? c, v: f?.t[1] ?? v, q: f?.q ?? 0, cor: t === "m" ? ramoDe((f as FichaEmpresa | undefined)?.x ?? cpv) : 0 });
      return nos.length - 1;
    };
    const ligar = (i: number, j: number, c: number, v: number) => { const [a, b] = nos[i].t === "e" ? [i, j] : [j, i]; if (!ligs.some((l) => l.a === a && l.b === b)) ligs.push({ a, b, n: c, v }); };
    if (!segundas) return { nos, ligs };
    const centro = por(ficha.t, ficha.k, ficha.f.n, ficha.f, 0, 0);
    for (const [nome, k, c, v, cpv] of vizinhosDe(ficha.t, ficha.f)) {
      const f = k ? segundas.get(k) : undefined;
      const i = por(outro, k, nome, f, c, v, cpv);
      ligar(centro, i, c, v);
      if (f) for (const [nome2, k2, c2, v2, cpv2] of vizinhosDe(outro, f).slice(0, 5)) ligar(i, por(ficha.t, k2, nome2, undefined, c2, v2, cpv2), c2, v2);
    }
    return { nos, ligs };
  }, [ficha, segundas, outro]);
  if (!segundas) return <div className="rd-campo rd-espera rd-pequena">A carregar a rede…</div>;
  if (ligs.length < 2) return null;
  const foco = passa ?? fixo;
  const no = foco !== null && foco < nos.length ? nos[foco] : null;
  const direta = no ? ligs.find((l) => (l.a === 0 && l.b === foco) || (l.b === 0 && l.a === foco)) : null;
  return (
    <div className="rd-ficha">
      <p className="rd-ficha-topo">
        <b>Rede de contratos<ComoLer>A escolhida está ao centro. Cada linha são contratos entre uma entidade e uma empresa: quanto mais grossa, maior o valor. O tamanho de cada ponto é o valor de todos os seus contratos. Toque num ponto para ver os valores e outra vez para abrir a ficha.</ComoLer></b>
        <span aria-live="polite">{no && foco !== 0
          ? <>{no.nome}: {direta ? `${euros(direta.v)} em ${n(direta.n)} ${direta.n === 1 ? "contrato" : "contratos"} com a escolhida` : "sem ligação direta entre as maiores"}</>
          : ficha.t === "e" ? "Empresas com mais valor contratado por esta entidade, em todos os procedimentos, e outras entidades com que têm contratos." : "Entidades que mais contrataram esta empresa e outras empresas contratadas por essas entidades."}</span>
      </p>
      <Rede nos={nos} ligs={ligs} altura={(l) => (l > 700 ? 520 : 420)} foco={foco} fixo={fixo} onFoco={setPassa} centro={0}
        onEscolher={(i) => { if (i === null) { setFixo(null); return; } const x = nos[i]; if (i === fixo && i !== 0 && x.k) onAbrir(x.t, x.k); else setFixo(i); }}
        rotulo={`Rede de ${ficha.f.n}: ${vizinhosDe(ficha.t, ficha.f).map(([nome, , , v]) => `${nome}, ${euros(v)}`).join("; ")}.`} />
      <p className="rd-ficha-pe">
        <span className="rd-legenda-mini"><i className="rd-entidade" />Entidades{[...new Set(nos.filter((x) => x.t === "m").map((x) => x.cor))].sort((a, b) => (a || 9) - (b || 9)).map((c) => <span key={c}><i className={`rd-c${c}`} />{RAMOS.find((r) => r.cor === c)?.nome ?? "Outros"}</span>)}</span>
        {no && foco !== 0 && no.k && fixo === foco && <button type="button" className="rd-abrir" onClick={() => onAbrir(no.t, no.k!)} data-sem-imagem="">Abrir a ficha de {no.nome}</button>}
      </p>
    </div>
  );
}
