"use client";

/** O que o mapa em direto e as escalas dos portos têm em comum: a embarcação escolhida e as escalas, pedidas de dez em dez minutos. */
import { useCallback, useEffect, useRef, useState } from "react";

import { Frota } from "./frota";
import { Mapa } from "./Mapa";
import type { Vivo } from "./motor";
import { EscalasPortos } from "./Portos";
import { chaveNome, type Portos } from "./escalas";

export function Navios({ entre }: { entre: React.ReactNode }) {
  const [frota] = useState(() => new Frota()), motor = useRef<Vivo | null>(null), [eleito, setEleito] = useState<string | null>(null), [portos, setPortos] = useState<Portos | null>(null), [falha, setFalha] = useState(false), [vivos, setVivos] = useState<Map<string, string>>(() => new Map());
  useEffect(() => {
    let morto = false;
    const pedir = () => { if (document.hidden) return; fetch("/fonte/portos.json").then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then((d: Portos) => { if (!morto) { setPortos(d); setFalha(false); } }).catch(() => { if (!morto) setFalha(true); }); };
    pedir();
    const t = window.setInterval(pedir, 600_000);
    return () => { morto = true; clearInterval(t); };
  }, []);
  const contar = useCallback(() => {
    const m = new Map<string, string>();
    for (const n of frota.navios.values()) { if (n.imo) m.set(n.imo, n.id); if (n.nome) m.set(chaveNome(n.nome), n.id); }
    setVivos(m);
  }, [frota]);
  const ver = useCallback((id: string) => {
    setEleito(id); motor.current?.eleger(id, true);
    document.getElementById("nau-direto")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }, []);
  return <><Mapa frota={frota} portos={portos} eleito={eleito} setEleito={setEleito} contar={contar} motor={motor} />{entre}<EscalasPortos portos={portos} falha={falha} vivos={vivos} ver={ver} /></>;
}
