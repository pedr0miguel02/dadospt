"use client";

/** Junta as partes da página: a rede dos rios carrega-se uma vez e serve a gota e as bacias. */
import { useEffect, useState } from "react";

import type { Bacia, Rede, RioMaior, Viagem } from "@/lib/rios";
import { pedirRede } from "@/lib/rios";
import type { Guardada } from "@/lib/riosDados";

import { Bacias } from "./Bacias";
import { Gota, type Lugares } from "./Gota";
import { Perfis } from "./Perfis";

export function Rios({ contorno, bacias, rios, inicial, lugares, guardada, data, children }: { contorno: string; bacias: Bacia[]; rios: RioMaior[]; inicial: Viagem; lugares: Lugares; guardada: Guardada["por"]; data: string | null; children?: React.ReactNode }) {
  const [rede, setRede] = useState<Rede | null>(null), [pedido, setPedido] = useState<{ troco: number; n: number } | null>(null);
  useEffect(() => { let v = true; pedirRede().then((r) => { if (v) setRede(r); }).catch(() => {}); return () => { v = false; }; }, []);
  // Um rio da lista começa na nascente: o troço mais alto do caminho dele
  const seguirRio = (foz: number) => {
    if (!rede) return;
    const nome = rede.t[foz].n, cima = new Map<number, number[]>(); rede.t.forEach((t, i) => { if (t.s >= 0) cima.set(t.s, [...(cima.get(t.s) ?? []), i]); });
    const longe = new Map<number, number>(), medir = (i: number): number => { const g = longe.get(i); if (g !== undefined) return g; const v = rede.t[i].km + Math.max(0, ...(cima.get(i) ?? []).map(medir)); longe.set(i, v); return v; };
    let i = foz; for (;;) { const c = cima.get(i) ?? [], m = c.filter((j) => rede.t[j].n === nome), q = m.length ? m : c.filter((j) => !rede.t[j].n); if (!q.length) break; const s = q.sort((a, b) => medir(b) - medir(a))[0]; if (!rede.t[s].pt) break; i = s; }
    setPedido({ troco: i, n: (pedido?.n ?? 0) + 1 });
  };
  return <><Gota rede={rede} contorno={contorno} inicial={inicial} lugares={lugares} pedido={pedido} /><Bacias bacias={bacias} rios={rios} rede={rede} guardada={guardada} data={data} /><Perfis rios={rios} onSeguir={seguirRio} />{children}</>;
}
