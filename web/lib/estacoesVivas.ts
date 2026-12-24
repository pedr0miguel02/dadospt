"use client";

/**
 * As medições das estações do IPMA na página aberta: a página traz as da última recolha (quatro por dia) e, ao abrir, pede as da
 * última hora publicada (/fonte/estacoes.json, web/api/estacoes.mjs). Sem módulos do servidor.
 */
import { useEffect, useState } from "react";

import { type MedidoAgora, medidoAgora } from "./estacoes";
import type { DadosObservacoes } from "./observacoesTipos";

const HORA = 3600e3;
let pedido: Promise<DadosObservacoes | null> | null = null;

function pedir(): Promise<DadosObservacoes | null> {
  pedido ??= fetch("/fonte/estacoes.json")
    .then((r) => (r.ok ? r.json() : null))
    .then((d: DadosObservacoes | null) => (d && Array.isArray(d.horas) && d.horas.length >= 12 && d.valores?.temperatura && d.estacoes ? d : null))
    .catch(() => null);
  return pedido;
}

/** As observações mais recentes: as da página ou, se o IPMA já publicou horas novas, as que acabaram de ser lidas. */
export function useObservacoes(d: DadosObservacoes | null): DadosObservacoes | null {
  const [vivas, setVivas] = useState<DadosObservacoes | null>(null);
  const ultima = d?.horas.at(-1) ?? "";
  useEffect(() => {
    // O IPMA publica cada hora cerca de uma hora depois: antes disso não há nada de novo
    if (ultima && Date.now() - Date.parse(ultima) < 1.9 * HORA) return;
    let vivo = true;
    pedir().then((n) => { if (vivo && n && n.horas[n.horas.length - 1] > ultima) setVivas(n); });
    return () => { vivo = false; };
  }, [ultima]);
  return vivas ?? d;
}

/** O mesmo para quem só mostra os extremos da temperatura da última hora. */
export function useMedidoAgora(m: MedidoAgora): MedidoAgora {
  const [vivo, setVivo] = useState(m);
  useEffect(() => {
    if (Date.now() - Date.parse(m.hora) < 1.9 * HORA) return;
    let montado = true;
    pedir().then((n) => { const x = medidoAgora(n); if (montado && x && x.hora > m.hora) setVivo(x); });
    return () => { montado = false; };
  }, [m]);
  return vivo;
}
