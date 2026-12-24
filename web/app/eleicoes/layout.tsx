/** As páginas das eleições partilham estes estilos (só se carregam aqui e na página de cada concelho). */
import "@/components/eleicoes/eleicoes.css";

import { cssCores } from "@/lib/partidos";

export default function LayoutEleicoes({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* As cores dos partidos (tema claro e escuro), geradas a partir de lib/partidos.ts */}
      <style>{cssCores()}</style>
      {children}
    </>
  );
}
