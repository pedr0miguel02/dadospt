"use client";

/**
 * O título de uma secção (h2.titulo-seccao) com o botão «Partilhar» à direita: a ligação abre a página nessa secção
 * e a imagem é a secção tal como está à vista (lib/imagemSeccao.ts), com o título, a página, a fonte e a assinatura
 * do Lusómetro. Assim, tudo o que tem um título na página se pode partilhar.
 *
 * O botão só aparece depois de a página carregar e não aparece nas secções que já têm o seu próprio «Partilhar»
 * (gráficos, mapas, tabelas), que se vê quando a secção muda (há gráficos que só se desenham no navegador).
 */
import { useEffect, useRef, useState } from "react";

import { Info, Ler } from "./Info";
import { Partilhar } from "./Partilhar";
import { paraFicheiro, enderecoDe } from "@/lib/cartaoPartilha";
import { fontePagina } from "@/lib/fontePagina";
import type { DadosMatriz } from "@/lib/imagemMatriz";

const FORA_DO_TEXTO = ".info, .partilhar, .partilhar-seccao, .sr-only, [data-sem-imagem], button, script, style";

/** Texto de um elemento sem os ícones «i», os botões e o que só os leitores de ecrã leem, com um espaço entre blocos. */
function textoLimpo(el: Element | null | undefined): string {
  if (!el) return "";
  const partes: string[] = [];
  const ler = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) { partes.push(n.textContent ?? ""); return; }
    if (n.nodeType !== Node.ELEMENT_NODE) return;
    const e = n as Element;
    if (e.matches(FORA_DO_TEXTO)) return;
    // (no documento do elemento: pode ser a página larga, num iframe)
    const bloco = !/^inline/.test((e.ownerDocument.defaultView ?? window).getComputedStyle(e).display);
    if (bloco) partes.push(" ");
    e.childNodes.forEach(ler);
    if (bloco) partes.push(" ");
  };
  el.childNodes.forEach(ler);
  return partes.join("").replace(/\s+/g, " ").trim();
}

// Com dois pontos: há lugares e pessoas com «Fonte» no nome («Fonte da Quelha», «Fonte Santa»)
const COMECA_FONTE = /^Fontes?\b[^:]{0,40}:/i;

/** A nota da fonte dentro da secção (o último elemento cujo texto começa por «Fonte»), se houver. */
function fonteDaSeccao(seccao: Element): Element | null {
  const candidatos = Array.from(seccao.querySelectorAll("p, small, footer, figcaption, span, div, li"))
    .filter((e) => COMECA_FONTE.test(textoLimpo(e)) && textoLimpo(e).length < 400);
  // O mais pequeno dos que começam por «Fonte» (não a secção inteira, se esta começar assim)
  const folhas = candidatos.filter((e) => !candidatos.some((o) => o !== e && e.contains(o)));
  return folhas[folhas.length - 1] ?? null;
}

/**
 * O que a imagem de um título leva: a secção onde ele está, ou só o bocado que vai do título até ao título
 * seguinte, quando a mesma secção tem vários títulos.
 */
function partes(h: HTMLHeadingElement): { contentor: HTMLElement; fora: Set<Element> } {
  let contentor = (h.closest("section") as HTMLElement | null) ?? (h.parentElement as HTMLElement);
  if (!h.closest("section")) {
    // Título numa cabeça só com ele e uma ligação (os territórios): a secção é o elemento à volta, com o mapa
    const alto = h.getBoundingClientRect().height;
    while (alto > 0 && contentor.getBoundingClientRect().height < alto * 2.5 && contentor.parentElement
      && !/^(MAIN|BODY|ARTICLE)$/.test(contentor.parentElement.tagName)) contentor = contentor.parentElement;
  }
  const fora = new Set<Element>();
  const outros = Array.from(contentor.querySelectorAll(".titulo-partilhavel")).filter((o) => o !== h);
  const doMesmo = outros.filter((o) => ((o.closest("section") as HTMLElement | null) ?? o.parentElement) === contentor);
  // O filho do contentor onde está o título e os seguintes, até ao próximo título: o que vem antes do título é de
  // outra coisa (no hospital, a caixa para escolher a unidade, antes da lista ordenada)
  let bloco: Element = h;
  while (bloco.parentElement && bloco.parentElement !== contentor) bloco = bloco.parentElement;
  const filhos = Array.from(contentor.children);
  const i = filhos.indexOf(bloco);
  let fim = filhos.length;
  for (let j = i + 1; j < filhos.length; j++) if (doMesmo.some((o) => filhos[j] === o || filhos[j].contains(o))) { fim = j; break; }
  filhos.forEach((f, j) => { if (j < i || j >= fim) fora.add(f); });
  return { contentor, fora };
}

/** Numa lista com barra de deslocamento, a linha que a caixa corta a meio e as de baixo: na imagem não há como rolar. */
function sobraDaLista(el: Element): boolean {
  if (el.localName !== "li" || !el.parentElement) return false;
  const ul = el.parentElement, estilo = (el.ownerDocument.defaultView ?? window).getComputedStyle(ul);
  return /auto|scroll/.test(estilo.overflowY) && ul.scrollHeight > ul.clientHeight + 2 && el.getBoundingClientRect().bottom > ul.getBoundingClientRect().bottom + 2;
}

function PartilharSeccao({ titulo, matriz, fonte: fonteDada }: { titulo: React.RefObject<HTMLHeadingElement | null>; matriz?: DadosMatriz; fonte?: string }) {

  const nomeTitulo = () => textoLimpo(titulo.current);
  const nomePagina = () => { const h1 = document.querySelector<HTMLElement>("main h1"); return h1?.dataset.nome || textoLimpo(h1) || "Lusómetro"; };
  const [nome, setNome] = useState("");
  useEffect(() => {
    const h = titulo.current;
    if (!h) return;
    setNome(nomeTitulo());
    const s = partes(h).contentor;
    let pedido = 0;
    const ver = () => {
      const { fora } = partes(h);
      const propria = Array.from(s.querySelectorAll(".partilhar")).some((x) => !x.closest(".partilhar-seccao") && ![...fora].some((f) => f.contains(x)));
      if (propria) h.removeAttribute("data-partilha");
      else h.setAttribute("data-partilha", "");
    };
    ver();
    const mo = new MutationObserver(() => { cancelAnimationFrame(pedido); pedido = requestAnimationFrame(ver); });
    mo.observe(s, { childList: true, subtree: true });
    return () => { mo.disconnect(); cancelAnimationFrame(pedido); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const imagem = async () => {
    const h = titulo.current!;
    const { contentor: s, fora } = partes(h);
    const notaFonte = fonteDaSeccao(s);
    let fonte = fonteDada ?? (notaFonte ? textoLimpo(notaFonte) : fontePagina() ?? "");
    if (fonte && !COMECA_FONTE.test(fonte)) fonte = `Fonte: ${fonte}`;
    if (matriz) {
      // Uma matriz (ex.: quem aprova as propostas de quem): desenhada de raiz, grande, com os símbolos dos partidos
      const { desenharMatriz } = await import("@/lib/imagemMatriz");
      return desenharMatriz(
        { titulo: nomeTitulo(), subtitulo: nomePagina(), fonte: fonte || "Lusómetro, a partir das fontes indicadas na página.", endereco: enderecoDe(window.location.pathname) },
        matriz,
      );
    }
    const { desenharSeccao } = await import("@/lib/imagemSeccao");
    const base = {
      titulo: nomeTitulo(),
      subtitulo: nomePagina(),
      fonte: fonte || "Lusómetro, a partir das fontes indicadas na página.",
      endereco: enderecoDe(window.location.pathname),
    };
    const excluirEm = (hh: Element, nota: Element | null, foraDe: Set<Element>) => (el: Element) =>
      el === hh || el === nota || foraDe.has(el) || el.matches(".partilhar, .partilhar-seccao, .info, .sr-only, .mapa-zoom-botoes, .mapa-zoom-aviso, [data-sem-imagem]") || sobraDaLista(el);
    // No telemóvel, a secção fotografa-se na mesma página aberta à largura de computador (lib/vistaLarga.ts): a
    // imagem sai como no computador e não como uma tira alta e estreita. Se falhar, fica a página à vista.
    const { ECRA_ESTREITO, abrirVistaLarga } = await import("@/lib/vistaLarga");
    if (window.innerWidth < ECRA_ESTREITO) {
      const vista = await abrirVistaLarga(h, (x) => partes(x).contentor).catch(() => null);
      if (vista) {
        try {
          const { contentor: s2, fora: fora2 } = partes(vista.titulo);
          return await desenharSeccao({ ...base, alvo: s2, excluir: excluirEm(vista.titulo, fonteDaSeccao(s2), fora2) });
        } catch {
          // segue para a página à vista
        } finally {
          vista.fechar();
        }
      }
    }
    // O que ainda não passou pelo ecrã (contadores, gráficos que crescem) fica desenhado até ao fim
    const { assentar, revelarDentro } = await import("@/lib/revelar");
    const repor = await revelarDentro(s);
    assentar(s);
    try {
      return await desenharSeccao({ ...base, alvo: s, excluir: excluirEm(h, notaFonte, fora) });
    } finally {
      repor();
    }
  };

  return (
    <span className="partilhar-seccao">
      <Partilhar
        emLinha
        objeto="seccao"
        titulo={nome}
        ligacao={() => {
          const id = titulo.current?.id;
          return `${window.location.href.split("#")[0]}${id ? `#${id}` : ""}`;
        }}
        imagem={imagem}
        nomeFicheiro={() => `lusometro-${paraFicheiro(`${nomePagina()} ${nomeTitulo()}`)}.png`}
      />
    </span>
  );
}

/**
 * `base`: a classe do título (por omissão, a dos títulos de secção do site; "" para nenhuma).
 * `fonte`: a fonte desta secção, para a imagem, quando não é a da página.
 * `matriz`: os dados de uma matriz, para a imagem ser desenhada de raiz em vez de fotografada da página.
 */
export function TituloSeccao({ base = "titulo-seccao", className, children, matriz, fonte, ler, ...resto }: React.HTMLAttributes<HTMLHeadingElement> & {
  base?: string; matriz?: DadosMatriz; fonte?: string;
  /** Como se lê o gráfico da secção: abre no «i» ao lado do título. Se o título já tem um «i», põe‑se um <Ler> dentro dele. */
  ler?: React.ReactNode;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  return (
    <h2 ref={ref} {...resto} className={[base, "titulo-partilhavel", className].filter(Boolean).join(" ")}>
      {children}
      {ler && <Info rotulo="Como se lê este gráfico"><Ler>{ler}</Ler></Info>}
      <PartilharSeccao titulo={ref} matriz={matriz} fonte={fonte} />
    </h2>
  );
}
