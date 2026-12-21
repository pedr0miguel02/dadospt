"use client";

/** A nuvem de câmaras em percentagem, para páginas do servidor (que não podem passar a função que escreve os números). */
import { percentagem } from "@/lib/euros";

import { NuvemCamaras, type PontoCamara } from "./NuvemCamaras";

export function NuvemPercentagem({ pontos, rotulo, destaque }: { pontos: PontoCamara[]; rotulo: string; destaque?: string }) {
  return <NuvemCamaras pontos={pontos} formatar={percentagem} rotulo={rotulo} destaque={destaque} />;
}
