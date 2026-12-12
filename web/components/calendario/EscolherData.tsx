"use client";

/**
 * Escolha de uma data, com o mesmo aspeto e o mesmo movimento das outras listas do site: o campo
 * com a seta e, ao abrir, um mês em calendário (semanas de segunda a domingo). Os feriados vêm
 * marcados, para se ver logo onde caem ao escolher as datas das férias. No campo "Até", o período
 * desde a data de início fica sombreado.
 *
 * Teclado: Enter, Espaço ou seta para baixo abrem; as setas andam um dia ou uma semana; Page Up e
 * Page Down mudam de mês; Home e End vão ao início e ao fim da semana; Enter escolhe; Escape fecha.
 */
import { useEffect, useId, useRef, useState } from "react";

import { dataAbrev, dataExtenso, diaDaSemana, iso, MESES, somar } from "@/lib/calendario";

import { INICIAIS } from "./Dias";

function mesDe(d: string): string {
  return d.slice(0, 7);
}
function mudarMes(m: string, n: number): string {
  const [a, mm] = m.split("-").map(Number);
  const t = a * 12 + (mm - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
}
function prender(d: string, min?: string, max?: string): string {
  if (min && d < min) return min;
  if (max && d > max) return max;
  return d;
}

export function EscolherData({ rotulo, valor, onMudar, min, max, inicioPeriodo, feriado, hoje }: {
  rotulo: string;
  valor: string;
  onMudar: (d: string) => void;
  min?: string;
  max?: string;
  /** No campo "Até": a data de início, para sombrear o período. */
  inicioPeriodo?: string;
  /** Nome do feriado nessa data (se for). */
  feriado?: (d: string) => string | undefined;
  hoje?: string | null;
}) {
  const id = useId();
  const [aberto, setAberto] = useState(false);
  const [mes, setMes] = useState(mesDe(valor || iso(2026, 1, 1)));
  const [foco, setFoco] = useState(valor);
  const raiz = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const grelha = useRef<HTMLDivElement>(null);

  const abrir = () => {
    const f = valor || hoje || iso(2026, 1, 1);
    setFoco(f);
    setMes(mesDe(f));
    setAberto(true);
  };
  const fechar = (voltar = true) => {
    setAberto(false);
    if (voltar) botao.current?.focus();
  };
  const escolher = (d: string) => {
    onMudar(d);
    fechar();
  };

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (raiz.current && !raiz.current.contains(e.target as Node)) setAberto(false);
    };
    document.addEventListener("pointerdown", fora);
    return () => document.removeEventListener("pointerdown", fora);
  }, [aberto]);

  // O dia com foco recebe o foco do teclado (depois de o painel abrir ou de mudar de mês)
  useEffect(() => {
    if (!aberto) return;
    const t = window.setTimeout(() => grelha.current?.querySelector<HTMLElement>(`[data-dia="${foco}"]`)?.focus(), 30);
    return () => window.clearTimeout(t);
  }, [aberto, foco, mes]);

  const moverFoco = (d: string) => {
    const n = prender(d, min, max);
    setFoco(n);
    if (mesDe(n) !== mes) setMes(mesDe(n));
  };

  const teclasGrelha = (e: React.KeyboardEvent) => {
    const w = (diaDaSemana(foco) + 6) % 7;
    if (e.key === "ArrowRight") moverFoco(somar(foco, 1));
    else if (e.key === "ArrowLeft") moverFoco(somar(foco, -1));
    else if (e.key === "ArrowDown") moverFoco(somar(foco, 7));
    else if (e.key === "ArrowUp") moverFoco(somar(foco, -7));
    else if (e.key === "Home") moverFoco(somar(foco, -w));
    else if (e.key === "End") moverFoco(somar(foco, 6 - w));
    else if (e.key === "PageDown" || e.key === "PageUp") {
      const alvo = mudarMes(mesDe(foco), e.key === "PageDown" ? 1 : -1);
      const [a, m] = alvo.split("-").map(Number);
      const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
      moverFoco(iso(a, m, Math.min(Number(foco.slice(8)), ultimo)));
    } else if (e.key === "Escape") fechar();
    else if (e.key === "Tab") { setAberto(false); return; }
    else return;
    e.preventDefault();
  };

  const [a, m] = mes.split("-").map(Number);
  const primeiro = iso(a, m, 1);
  const vazios = (diaDaSemana(primeiro) + 6) % 7;
  const dias: string[] = [];
  for (let d = primeiro; mesDe(d) === mes; d = somar(d, 1)) dias.push(d);
  const podeAntes = !min || mudarMes(mes, -1) >= mesDe(min);
  const podeDepois = !max || mudarMes(mes, 1) <= mesDe(max);

  return (
    <div className="cal-data lista-pendente" data-aberto={aberto || undefined} ref={raiz}>
      <span className="cal-rotulo" id={`${id}-r`}>{rotulo}</span>
      <button
        ref={botao}
        type="button"
        className="por-uls-lista cal-data-botao"
        aria-haspopup="dialog"
        aria-expanded={aberto}
        aria-controls={`${id}-p`}
        aria-labelledby={`${id}-r ${id}-v`}
        onClick={() => (aberto ? fechar() : abrir())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !aberto) { e.preventDefault(); abrir(); }
        }}
      >
        <svg className="cal-data-icone" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <rect x="1.75" y="2.75" width="12.5" height="11.5" rx="2.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M1.75 6.25h12.5M5 1.25v3M11 1.25v3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <span id={`${id}-v`}>{valor ? dataAbrev(valor, true) : "Escolher"}</span>
      </button>
      <div className="lista-painel cal-data-painel" id={`${id}-p`} role="dialog" aria-label={`${rotulo}: escolher a data`} inert={!aberto}>
        <div className="cal-data-cabeca">
          <button type="button" className="cal-data-seta" aria-label="Mês anterior" disabled={!podeAntes} onClick={() => setMes(mudarMes(mes, -1))}>
            <svg width="12" height="12" viewBox="0 0 10 10" aria-hidden="true"><path d="M6.5 1.5 3 5l3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <p className="cal-data-mes" aria-live="polite">{MESES[m - 1]} {a}</p>
          <button type="button" className="cal-data-seta" aria-label="Mês seguinte" disabled={!podeDepois} onClick={() => setMes(mudarMes(mes, 1))}>
            <svg width="12" height="12" viewBox="0 0 10 10" aria-hidden="true"><path d="M3.5 1.5 7 5 3.5 8.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </div>
        <div className="cal-data-grelha" ref={grelha} onKeyDown={teclasGrelha}>
          {INICIAIS.map((x, k) => <span key={`i${k}`} className="cal-data-inicial" aria-hidden="true">{x}</span>)}
          {Array.from({ length: vazios }, (_, k) => <span key={`v${k}`} />)}
          {dias.map((d) => {
            const fora = (min && d < min) || (max && d > max);
            const nome = feriado?.(d);
            const w = diaDaSemana(d);
            const noPeriodo = inicioPeriodo && valor && d >= inicioPeriodo && d <= valor;
            const classes = [
              "cal-data-dia",
              w === 0 || w === 6 ? "cal-data-fds" : "",
              nome ? "cal-data-feriado" : "",
              noPeriodo ? "cal-data-periodo" : "",
              d === inicioPeriodo ? "cal-data-inicio" : "",
            ].filter(Boolean).join(" ");
            return (
              <button
                key={d}
                type="button"
                data-dia={d}
                className={classes}
                tabIndex={d === foco ? 0 : -1}
                disabled={Boolean(fora)}
                aria-pressed={d === valor}
                aria-current={d === hoje ? "date" : undefined}
                aria-label={`${dataExtenso(d, true)}${nome ? `, ${nome}` : ""}`}
                title={nome}
                onClick={() => escolher(d)}
                onFocus={() => setFoco(d)}
              >
                {Number(d.slice(8))}
              </button>
            );
          })}
        </div>
        <p className="cal-data-nota"><span className="cal-data-ponto" aria-hidden="true" /> feriado</p>
      </div>
    </div>
  );
}
