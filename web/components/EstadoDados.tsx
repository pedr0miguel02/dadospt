"use client";

import { dataCurta, dataHora } from "@/lib/periodos";
import type { SerieCliente } from "@/lib/tipos";
import { usarSerieViva } from "@/lib/vivo";

const horaLisboa = (d: Date) => new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit" }).format(d);

/**
 * Estado de atualização do indicador: quando a fonte foi verificada e quando
 * costuma sair o valor seguinte. Essa data é indicativa (vem do calendário
 * habitual da fonte); a data oficial é sempre a da fonte.
 */
/** Com `serie`, diz também se a fonte foi consultada agora (valores em tempo real, ver lib/vivo.ts). */
export function EstadoDados({ serie, ...resto }: { estado: string; verificado: string | null; proxima: string | null; serie?: SerieCliente }) {
  return serie ? <EstadoVivo serie={serie} {...resto} /> : <EstadoGuardado {...resto} />;
}

function proximoValor(proxima: string | null, hoje: string): string {
  return proxima && proxima.slice(0, 10) > hoje ? ` Próximo valor a partir de ${dataCurta(proxima)}.` : "";
}

function EstadoVivo({ serie, estado, verificado, proxima }: { estado: string; verificado: string | null; proxima: string | null; serie: SerieCliente }) {
  // Não pede nada: usa a leitura que o número em destaque já fez.
  const { leitura, novos, revistos } = usarSerieViva(serie, false);
  if (!leitura) return <EstadoGuardado estado={estado} verificado={verificado} proxima={proxima} />;
  const extra = novos ? " Inclui o valor mais recente da fonte." : revistos ? " Inclui os valores revistos pela fonte." : "";
  return (
    <p className="estado-dados estado-ok">
      <span className="estado-ponto" aria-hidden="true" />
      <span>Confirmado na fonte às {horaLisboa(leitura.em)}.{extra}{proximoValor(proxima, new Date().toISOString().slice(0, 10))}</span>
    </p>
  );
}

function EstadoGuardado({ estado, verificado, proxima }: { estado: string; verificado: string | null; proxima: string | null }) {
  const ok = estado === "ok";
  const atrasado = estado === "atrasado";
  const quando = verificado ? dataHora(verificado) : null;
  const texto = ok
    ? `Verificado na fonte a ${quando ?? "data desconhecida"}.${proximoValor(proxima, (verificado ?? "").slice(0, 10))}`
    : atrasado
      ? `A fonte costuma publicar o valor seguinte a partir de ${proxima ? dataCurta(proxima) : "data desconhecida"} e ainda não o divulgou.`
      : "Não foi possível confirmar na fonte; mostra-se o último valor validado.";
  return (
    <p className={`estado-dados estado-${ok ? "ok" : atrasado ? "espera" : "falha"}`}>
      <span className="estado-ponto" aria-hidden="true" />
      <span>{texto}</span>
    </p>
  );
}
