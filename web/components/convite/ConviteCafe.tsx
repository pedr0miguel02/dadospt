"use client";

/**
 * O convite para oferecer um café, uma vez por sessão: no computador, um cartão no canto inferior direito, que não tapa a página nem
 * lhe tira o foco; no telemóvel, uma janela ao centro. A imagem é o símbolo do site em café: a chávena, vista de cima, é
 * o aro do «ó», e o grão que cai ao lado é o acento, nas mesmas medidas e na mesma inclinação (components/Marca.tsx).
 *
 * Só aparece ao fim de alguns segundos, nunca durante a abertura, com outra janela aberta ou enquanto se escreve. No telemóvel, quem
 * chega de um motor de pesquisa só a vê na página seguinte, para não lhe tapar logo o que procurava. As imagens só se pedem quando
 * vai aparecer. A indicação de que já apareceu fica no separador (sessionStorage) e os separadores abertos avisam-se entre si.
 * O estilo está em globals.css, para não juntar mais um ficheiro a todas as páginas.
 */
import { useEffect, useRef, useState } from "react";

import { CAFE_URL } from "@/lib/site";
import { naVistaLarga } from "@/lib/vistaLarga";

import chavena from "./chavena.webp";
import grao from "./grao.webp";

const ESPERA = 8000;
const CHAVE = "convite-cafe";
/** Sem armazenamento no navegador, conta como visto: apareceria em todas as páginas. */
const visto = () => { try { return sessionStorage.getItem(CHAVE) !== null; } catch { return true; } };
const marcar = () => { try { sessionStorage.setItem(CHAVE, "1"); } catch { /* sem armazenamento, não se chega aqui */ } };
const ocupado = () => {
  const e = document.activeElement;
  return document.hidden || document.documentElement.hasAttribute("data-intro") || Boolean(document.querySelector("dialog[open], [aria-modal='true']"))
    || (e instanceof HTMLElement && (e.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)));
};
const vemDaPesquisa = () => /^https?:\/\/([^/]+\.)?(google|bing|duckduckgo|ecosia|qwant|yahoo)\./.test(document.referrer) && window.matchMedia("(max-width: 700px)").matches;
const carregar = (src: string) => { const i = new Image(); i.src = src; return i.decode().catch(() => undefined); };

export function ConviteCafe() {
  const [aberto, setAberto] = useState(false);
  const [canto, setCanto] = useState(false);
  const [aSair, setASair] = useState(false);
  const janela = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (naVistaLarga() || vemDaPesquisa()) return;
    const canal = "BroadcastChannel" in window ? new BroadcastChannel("lusometro-convite") : null;
    if (canal) canal.onmessage = (e) => { if (e.data === "visto") marcar(); else if (visto()) canal.postMessage("visto"); };
    if (!visto()) canal?.postMessage("apareceu?");
    let t = 0, vivo = true;
    const tentar = async () => {
      if (visto()) return;
      if (ocupado()) { t = window.setTimeout(tentar, 2500); return; }
      await Promise.all([carregar(chavena.src), carregar(grao.src)]);
      if (!vivo || visto()) return;
      if (ocupado()) { t = window.setTimeout(tentar, 2500); return; }
      marcar();
      canal?.postMessage("visto");
      setCanto(window.matchMedia("(min-width: 701px)").matches);
      setAberto(true);
    };
    t = window.setTimeout(tentar, ESPERA);
    return () => { vivo = false; window.clearTimeout(t); canal?.close(); };
  }, []);

  const fechar = () => { setASair(true); window.setTimeout(() => { if (!canto) janela.current?.close(); setAberto(false); setASair(false); }, 200); };
  useEffect(() => {
    if (!aberto) return;
    if (!canto) { if (!janela.current?.open) janela.current?.showModal(); return; }
    // No canto, a janela não é modal: a tecla Escape tem de ser ouvida aqui, e só quando não há outra janela por cima
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("dialog:modal, [aria-modal='true']")) fechar(); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, canto]);
  if (!aberto) return null;

  return (
    <dialog
      ref={janela} className="cvt" open={canto || undefined} data-canto={canto || undefined} data-a-sair={aSair || undefined} aria-labelledby="cvt-titulo" aria-describedby="cvt-texto" data-sem-imagem="" data-sem-movimento=""
      onCancel={(e) => { e.preventDefault(); fechar(); }} onClick={(e) => { if (!canto && e.target === e.currentTarget) fechar(); }}
    >
      {/* No telemóvel, o foco começa na janela, e não no botão de fechar */}
      <div className="cvt-corpo" tabIndex={-1}>
        <div className="cvt-imagem" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={chavena.src} width={chavena.width} height={chavena.height} alt="" className="cvt-chavena" />
          <span className="cvt-fumo"><i /><i /><i /></span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={grao.src} width={grao.width} height={grao.height} alt="" className="cvt-grao" />
        </div>
        <div className="cvt-lado">
          <h2 id="cvt-titulo">Um café pelo Lusómetro?</h2>
          <p id="cvt-texto">O site reúne dados oficiais de Portugal e procura valores novos todos os dias. Um café ajuda a mantê-lo no ar e a crescer.</p>
          <a href={CAFE_URL} target="_blank" rel="noopener noreferrer" className="cvt-sim" onClick={fechar}>Oferecer um café<span className="sr-only"> (abre a página do Buy Me a Coffee noutro separador)</span></a>
          <button type="button" className="cvt-nao" onClick={fechar}>Agora não</button>
        </div>
        <button type="button" className="cvt-fechar" onClick={fechar} aria-label="Fechar">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="m3.5 3.5 9 9m0-9-9 9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        </button>
      </div>
    </dialog>
  );
}
