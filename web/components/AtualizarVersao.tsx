"use client";
/**
 * Uma página aberta antes de uma atualização do site (num separador esquecido ou na app do ecrã principal, que
 * o telemóvel retoma sem recarregar) continuaria com os valores e o código antigos. Quando a página volta a ficar
 * à vista depois de pelo menos um minuto escondida, compara a sua versão com a publicada (/versao.json) e, se o
 * site mudou, recarrega. Só uma vez por versão (sessionStorage), para nunca entrar em ciclo.
 */
import { useEffect } from "react";

import { instalarRevelar } from "@/lib/revelar";
import { naVistaLarga } from "@/lib/vistaLarga";

// Logo no arranque, antes de os componentes criarem os seus IntersectionObserver (para as imagens de partilha)
instalarRevelar();

const VERSAO = process.env.NEXT_PUBLIC_VERSAO ?? "local";
const AUSENCIA_MINIMA = 60_000;
const CHAVE = "versao-recarregada";

async function verificar() {
  try {
    const r = await fetch("/versao.json", { cache: "no-store" });
    if (!r.ok) return;
    const { versao } = (await r.json()) as { versao?: string };
    if (!versao || versao === "local" || versao === VERSAO) return;
    if (sessionStorage.getItem(CHAVE) === versao) return;
    sessionStorage.setItem(CHAVE, versao);
    location.reload();
  } catch {
    // Sem rede ou sem armazenamento: fica a versão que está aberta
  }
}

export function AtualizarVersao() {
  useEffect(() => {
    if (VERSAO === "local" || naVistaLarga()) return;
    let escondidaDesde = document.visibilityState === "hidden" ? Date.now() : 0;
    const mudou = () => {
      if (document.visibilityState === "hidden") {
        escondidaDesde = Date.now();
        return;
      }
      if (escondidaDesde && Date.now() - escondidaDesde >= AUSENCIA_MINIMA) void verificar();
      escondidaDesde = 0;
    };
    // Página reposta da cache de navegação (botão «voltar»)
    const reposta = (e: PageTransitionEvent) => { if (e.persisted) void verificar(); };
    document.addEventListener("visibilitychange", mudou);
    window.addEventListener("pageshow", reposta);
    return () => {
      document.removeEventListener("visibilitychange", mudou);
      window.removeEventListener("pageshow", reposta);
    };
  }, []);
  return null;
}
