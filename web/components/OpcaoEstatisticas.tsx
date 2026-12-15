"use client";
/** O botão da política de privacidade para deixar de contar (ou voltar a contar) as visitas deste navegador. */
import { useEffect, useState } from "react";

import { CHAVE_SEM_ESTATISTICAS, comSinalGPC, semEstatisticas } from "./Estatisticas";

export function OpcaoEstatisticas() {
  const [estado, setEstado] = useState<{ fora: boolean; gpc: boolean } | null>(null);

  useEffect(() => {
    setEstado({ fora: semEstatisticas(), gpc: comSinalGPC() });
  }, []);

  if (!estado) return null;

  if (estado.gpc) {
    return (
      <p className="opcao-estatisticas" role="status">
        Este navegador envia o sinal Global Privacy Control: as suas visitas não são contadas.
      </p>
    );
  }

  function mudar() {
    const fora = !estado!.fora;
    try {
      if (fora) localStorage.setItem(CHAVE_SEM_ESTATISTICAS, "1");
      else localStorage.removeItem(CHAVE_SEM_ESTATISTICAS);
    } catch {
      return;
    }
    setEstado({ fora, gpc: false });
  }

  return (
    <div className="opcao-estatisticas">
      <p role="status">
        {estado.fora
          ? "As visitas feitas neste navegador não são contadas nas estatísticas."
          : "As visitas feitas neste navegador são contadas nas estatísticas."}
      </p>
      <button type="button" className="botao-secundario" onClick={mudar}>
        {estado.fora ? "Voltar a contar as minhas visitas" : "Não contar as minhas visitas"}
      </button>
    </div>
  );
}
