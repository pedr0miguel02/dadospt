import { BarraCeu } from "@/components/meteorologia/BarraCeu";

import "../parlamento/parlamento.css";
import "../fundos-europeus/fundos.css";
import "./meteorologia.css";
import "./ceu.css";

/** A área de meteorologia: a mesma moldura de céu em todas as páginas (o tempo agora, a previsão, os avisos, o mar, o clima, a Lua e os sismos). */
export default function AreaMeteorologia({ children }: { children: React.ReactNode }) {
  return (
    <div className="ceu">
      <BarraCeu />
      {children}
    </div>
  );
}
