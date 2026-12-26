"use client";

/**
 * Na página Calendário: a contagem decrescente para a próxima mudança da hora (ao segundo) e o
 * próximo feriado nacional.
 */
import Link from "@/components/Ligacao";

import { dataExtenso, diasEntre, hojeLisboa, instanteDaMudanca, proximasMudancas, proximoFeriado } from "@/lib/calendario";

import { QuadradoData, SemCorte } from "./Dias";
import { IconeEstacao } from "./MudancaHora";
import { Contagem, useAgora } from "./Tempo";

export function ResumoCalendario() {
  const agora = useAgora(1000);
  const hoje = agora ? hojeLisboa(agora) : null;
  const m = agora ? proximasMudancas(agora, 1)[0] : null;
  const f = hoje ? proximoFeriado(hoje, { regiao: "continente", comCarnaval: false }) : null;
  const n = f && hoje ? diasEntre(hoje, f.data) : null;

  return (
    <div className="cal-resumo-hoje">
      <Link href="/calendario/mudanca-da-hora" className="cal-heroi cal-heroi-hora cal-heroi-ligacao">
        <div className="cal-heroi-texto">
          <p className="cal-heroi-rotulo">
            {m && <IconeEstacao verao={m.verao} />} Próxima mudança da hora
          </p>
          <p className="cal-heroi-valor">{m ? `Os relógios ${m.verao ? "adiantam" : "atrasam"} uma hora` : " "}</p>
          <p className="cal-heroi-data">{m ? <>{dataExtenso(m.data, true)}, à{m.verao ? " 01:00" : "s 02:00"} (uma hora antes nos Açores)</> : " "}</p>
        </div>
        <Contagem alvo={m ? instanteDaMudanca(m) : 0} agora={m ? agora : null} classe="cal-contagem-heroi" />
      </Link>
      <Link href="/calendario/feriados" className="cal-cartao-feriado">
        {f ? <QuadradoData data={f.data} grande /> : <span className="cal-quadrado cal-quadrado-grande" aria-hidden="true" />}
        <span className="cal-cartao-feriado-texto">
          <span className="cal-heroi-rotulo">Próximo feriado nacional</span>
          <span className="cal-cartao-feriado-nome">{f ? f.nome : " "}</span>
          <span className="cal-cartao-feriado-data">
            {f && n !== null ? `${dataExtenso(f.data)}, ${n === 0 ? "hoje" : n === 1 ? "amanhã" : `dentro de ${n} dias`}` : " "}
          </span>
        </span>
      </Link>
    </div>
  );
}
