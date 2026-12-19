"use client";

/**
 * Partilhar o gráfico tal como está: a ligação abre a mesma vista (vista, frequência,
 * período e comparações escolhidas); a imagem leva título, período, unidade, fonte e a
 * assinatura do Lusómetro, pronta para o WhatsApp ou o LinkedIn. Onde o sistema o permite
 * (telemóveis, sobretudo), há ainda a opção de enviar a imagem e a ligação para outra aplicação.
 */
import { semJuntor } from "@/lib/texto";
import { useEffect, useId, useRef, useState } from "react";

interface Props {
  /** Ligação para a vista atual; sem ela (gráficos dentro de outra secção), só há imagem. */
  ligacao: (() => string) | null;
  imagem: () => Promise<Blob>;
  nomeFicheiro: () => string;
  titulo: string;
  /** O que se partilha: muda só os textos do menu. */
  objeto?: "grafico" | "tabela" | "plano" | "pagina" | "valor" | "resultado" | "seccao";
  /** Página do gráfico para incorporar noutros sites (/incorporar/<indicador>), quando existe. */
  incorporar?: string | null;
  /** Dentro de um título (h2): só elementos de linha (span), para o HTML ficar válido. */
  emLinha?: boolean;
}

async function copiar(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    // Navegadores sem acesso à área de transferência: o método antigo, com um campo escondido.
    const campo = document.createElement("textarea");
    campo.value = texto;
    campo.setAttribute("readonly", "");
    campo.style.position = "fixed";
    campo.style.opacity = "0";
    document.body.appendChild(campo);
    campo.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { ok = false; }
    campo.remove();
    return ok;
  }
}

function descarregar(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function podeEnviarFicheiros(): boolean {
  if (typeof navigator === "undefined" || !navigator.share || !navigator.canShare) return false;
  try {
    return navigator.canShare({ files: [new File([""], "teste.png", { type: "image/png" })] });
  } catch {
    return false;
  }
}

const TEXTOS = {
  grafico: { menu: "Partilhar este gráfico", ligacao: "Abre o gráfico com estas escolhas", imagem: "PNG com título, período, unidade e fonte", campo: "Ligação para este gráfico" },
  tabela: { menu: "Partilhar esta tabela", ligacao: "Abre a tabela com este ano e esta ordem", imagem: "PNG com as linhas à vista, o ano, a unidade e a fonte", campo: "Ligação para esta tabela" },
  plano: { menu: "Partilhar este plano", ligacao: "Abre o planeador com estas escolhas", imagem: "PNG com os períodos, os dias a marcar e o calendário", campo: "Ligação para este plano" },
  pagina: { menu: "Partilhar esta página", ligacao: "Abre esta página", imagem: "PNG para as redes sociais, com a fonte e @lusometropt", campo: "Ligação para esta página" },
  resultado: { menu: "Partilhar este resultado", ligacao: "Abre este simulador", imagem: "PNG com o resultado, os dados escolhidos e a fonte", campo: "Ligação para este simulador" },
  valor: { menu: "Partilhar este valor", ligacao: "Abre a página do indicador", imagem: "PNG com o último valor, as comparações e a fonte", campo: "Ligação para este indicador" },
  seccao: { menu: "Partilhar esta parte da página", ligacao: "Abre a página nesta parte", imagem: "PNG com o que está à vista, a fonte e @lusometropt", campo: "Ligação para esta parte da página" },
};

export function Partilhar({ ligacao, imagem, nomeFicheiro, titulo, objeto = "grafico", incorporar = null, emLinha = false }: Props) {
  const t = TEXTOS[objeto];
  const id = useId().replace(/:/g, "");
  const [aberto, setAberto] = useState(false);
  const [estado, setEstado] = useState<string>("");
  const [ocupado, setOcupado] = useState(false);
  const [enviar, setEnviar] = useState(false);
  const [manual, setManual] = useState<string | null>(null);
  const caixa = useRef<HTMLElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  // A imagem começa a preparar-se quando o menu abre: no telemóvel pode levar uns segundos (lib/vistaLarga.ts) e o
  // «Enviar imagem» tem de chamar o envio pouco depois do toque. Ao fechar o menu, esquece-se (a página pode mudar).
  const pedido = useRef<Promise<Blob> | null>(null);
  const preparar = () => {
    if (!pedido.current) {
      pedido.current = imagem();
      pedido.current.catch(() => { pedido.current = null; });
    }
    return pedido.current;
  };
  useEffect(() => {
    if (aberto) void preparar().catch(() => {});
    else pedido.current = null;
  }, [aberto]); // eslint-disable-line react-hooks/exhaustive-deps
  const menu = useRef<HTMLElement>(null);
  const Caixa = emLinha ? "span" : "div";
  const Estado = emLinha ? "span" : "p";

  useEffect(() => setEnviar(podeEnviarFicheiros()), []);

  // Fechar ao clicar fora ou com Escape (o foco volta ao botão)
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => { if (!caixa.current?.contains(e.target as Node)) setAberto(false); };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setAberto(false); botao.current?.focus(); }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const itens = [...(menu.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]") ?? [])];
        const i = itens.indexOf(document.activeElement as HTMLButtonElement);
        const n = e.key === "ArrowDown" ? (i + 1) % itens.length : (i - 1 + itens.length) % itens.length;
        itens[n]?.focus();
        e.preventDefault();
      }
    };
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", tecla);
    menu.current?.querySelector<HTMLButtonElement>("[role=menuitem]")?.focus();
    return () => { document.removeEventListener("pointerdown", fora); document.removeEventListener("keydown", tecla); };
  }, [aberto]);

  useEffect(() => {
    if (!estado) return;
    const t = window.setTimeout(() => setEstado(""), 3500);
    return () => window.clearTimeout(t);
  }, [estado]);

  const fechar = () => { setAberto(false); botao.current?.focus(); };

  const copiarLigacao = async () => {
    if (!ligacao) return;
    const url = ligacao();
    const ok = await copiar(url);
    if (ok) { setManual(null); setEstado("Ligação copiada."); fechar(); }
    else { setManual(url); setEstado("Não foi possível copiar: selecione a ligação e copie-a."); }
  };

  const copiarCodigo = async () => {
    if (!incorporar) return;
    const nome = semJuntor(titulo).replace(/"/g, "&quot;");
    const codigo = `<iframe src="${window.location.origin}${incorporar}" title="${nome} (Lusómetro)" width="100%" height="440" style="border:0;max-width:760px" loading="lazy"></iframe>`;
    const ok = await copiar(codigo);
    if (ok) { setManual(null); setEstado("Código copiado. Cole-o no HTML do seu site."); fechar(); }
    else { setManual(codigo); setEstado("Não foi possível copiar: selecione o código e copie-o."); }
  };

  const guardarImagem = async () => {
    setOcupado(true);
    try {
      descarregar(await preparar(), nomeFicheiro());
      setEstado("Imagem guardada.");
      fechar();
    } catch {
      setEstado("Não foi possível criar a imagem neste navegador.");
    } finally {
      setOcupado(false);
    }
  };

  const enviarImagem = async () => {
    setOcupado(true);
    try {
      const ficheiro = new File([await preparar()], nomeFicheiro(), { type: "image/png" });
      const url = ligacao?.();
      const nome = semJuntor(titulo);
      await navigator.share({ files: [ficheiro], title: nome, text: url ? `${nome}\n${url}` : nome });
      fechar();
    } catch (e) {
      // Cancelar o envio não é um erro.
      if ((e as DOMException)?.name !== "AbortError") setEstado("Não foi possível enviar. Guarde a imagem e envie-a à parte.");
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Caixa className="partilhar" ref={caixa as React.RefObject<HTMLDivElement & HTMLSpanElement>}>
      <button
        ref={botao}
        type="button"
        className="chip partilhar-botao"
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-controls={`${id}-menu`}
        onClick={() => { setManual(null); setAberto((a) => !a); }}
      >
        <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 10.5V2.2M4.9 5.1 8 2l3.1 3.1M3 8.5v4.3c0 .7.5 1.2 1.2 1.2h7.6c.7 0 1.2-.5 1.2-1.2V8.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="partilhar-texto">Partilhar</span>
      </button>
      {aberto && (
        <Caixa className="partilhar-menu" id={`${id}-menu`} role="menu" aria-label={t.menu} ref={menu as React.RefObject<HTMLDivElement & HTMLSpanElement>}>
          {ligacao && (
            <button type="button" role="menuitem" className="partilhar-opcao" onClick={copiarLigacao}>
              <span className="partilhar-opcao-nome">Copiar ligação</span>
              <span className="partilhar-opcao-ajuda">{t.ligacao}</span>
            </button>
          )}
          <button type="button" role="menuitem" className="partilhar-opcao" onClick={guardarImagem} disabled={ocupado}>
            <span className="partilhar-opcao-nome">Guardar imagem</span>
            <span className="partilhar-opcao-ajuda">{t.imagem}</span>
          </button>
          {enviar && (
            <button type="button" role="menuitem" className="partilhar-opcao" onClick={enviarImagem} disabled={ocupado}>
              <span className="partilhar-opcao-nome">Enviar imagem</span>
              <span className="partilhar-opcao-ajuda">Para o WhatsApp, o LinkedIn ou outra aplicação</span>
            </button>
          )}
          {incorporar && (
            <button type="button" role="menuitem" className="partilhar-opcao" onClick={copiarCodigo}>
              <span className="partilhar-opcao-nome">Incorporar no seu site</span>
              <span className="partilhar-opcao-ajuda">Copia o código do gráfico, que se atualiza sozinho</span>
            </button>
          )}
          {incorporar && (
            <a role="menuitem" className="partilhar-opcao" href={incorporar} target="_blank" rel="noopener">
              <span className="partilhar-opcao-nome">Ver o gráfico incorporado</span>
              <span className="partilhar-opcao-ajuda">Abre-o numa página à parte, como fica noutro site</span>
            </a>
          )}
          {manual && <input className="partilhar-manual" readOnly value={manual} onFocus={(e) => e.currentTarget.select()} aria-label={t.campo} />}
        </Caixa>
      )}
      <Estado className="partilhar-estado" role="status" aria-live="polite">{estado}</Estado>
    </Caixa>
  );
}
