"use client";
/**
 * Estatísticas anónimas de visitas (Vercel Web Analytics), com a oposição de quem visita: não se conta
 * a visita se o navegador enviar o sinal Global Privacy Control ou se a pessoa o pedir na política de
 * privacidade (botão "Não contar as minhas visitas", guardado só neste navegador). Ver /privacidade, ponto 4.
 */
import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

import { naVistaLarga } from "@/lib/vistaLarga";

export const CHAVE_SEM_ESTATISTICAS = "sem-estatisticas";

/** O navegador envia o sinal Global Privacy Control? */
export function comSinalGPC(): boolean {
  try {
    return (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
  } catch {
    return false;
  }
}

/** A pessoa pediu, neste navegador, para não ser contada? */
export function semEstatisticas(): boolean {
  try {
    return localStorage.getItem(CHAVE_SEM_ESTATISTICAS) === "1";
  } catch {
    return false;
  }
}

function antesDeEnviar(evento: BeforeSendEvent): BeforeSendEvent | null {
  // A página aberta escondida para as imagens de partilha no telemóvel (lib/vistaLarga.ts) não é uma visita
  if (naVistaLarga()) return null;
  return comSinalGPC() || semEstatisticas() ? null : evento;
}

export function Estatisticas() {
  return <Analytics beforeSend={antesDeEnviar} />;
}
