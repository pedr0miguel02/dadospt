"use client";
/** O botão da política de privacidade que apaga o que o site guardou neste navegador. O pedido para não contar as visitas mantém-se. */
import { useEffect, useState } from "react";

const LOCAIS = ["tema", "lusometro-favoritos", "lusometro-concelhos", "lusometro:tempo-lugar"], SESSAO = ["intro", "versao-recarregada", "convite-cafe"];

export function ApagarDados() {
  const [n, setN] = useState<number | null>(null), [feito, setFeito] = useState(false);
  const contar = () => { try { return LOCAIS.filter((k) => localStorage.getItem(k) !== null).length; } catch { return 0; } };
  useEffect(() => { setN(contar()); }, []);
  if (n === null) return null;
  function apagar() {
    try { LOCAIS.forEach((k) => localStorage.removeItem(k)); SESSAO.forEach((k) => sessionStorage.removeItem(k)); } catch { return; }
    // As listas dos indicadores e dos concelhos ouvem o próprio nome para se atualizarem
    LOCAIS.slice(1, 3).forEach((k) => window.dispatchEvent(new Event(k)));
    setN(contar()); setFeito(true);
  }
  return (
    <div className="opcao-estatisticas">
      <p role="status">{feito ? "Os dados guardados neste navegador foram apagados." : n === 0 ? "Neste momento, o site não tem dados guardados neste navegador." : "O site tem dados guardados neste navegador."}</p>
      {n > 0 && <button type="button" className="botao-secundario" onClick={apagar}>Apagar os dados guardados</button>}
    </div>
  );
}
