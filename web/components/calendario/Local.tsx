"use client";

/**
 * Onde se trabalha (região e concelho) e se o Carnaval conta: a escolha comum às páginas de
 * feriados e do planeador de férias. Fica no endereço (?local=1106&carnaval=1), para se poder
 * partilhar e para passar de uma página para a outra.
 */
import { useEffect, useId, useMemo, useState } from "react";

import { guardarEndereco } from "@/lib/endereco";
import { dataCurtaPt, dataDaRegra, hojeLisboa, type Escolha, type FeriadoMunicipal, type Regiao } from "@/lib/calendario";

import { EscolherPais } from "../EscolherPais";

import { Info } from "../Info";

export interface ConcelhoOpcao { codigo: string; nome: string; regiao: Regiao; distrito: string }

const NOMES_REGIAO: Record<Regiao, string> = { continente: "Continente", acores: "Açores", madeira: "Madeira" };

export function regiaoDoCodigo(c: string): Regiao {
  const d = c.slice(0, 2);
  return d === "31" || d === "32" ? "madeira" : d >= "41" && d <= "49" ? "acores" : "continente";
}

export interface EstadoLocal {
  regiao: Regiao;
  concelho: string | null;
  comCarnaval: boolean;
  escolha: Escolha;
  municipal: FeriadoMunicipal | null;
  setRegiao: (r: Regiao) => void;
  setConcelho: (c: string | null) => void;
  setCarnaval: (v: boolean) => void;
  /** Parâmetros do endereço com a escolha atual (para as ligações entre páginas). */
  consulta: string;
}

export function useLocal(municipais: FeriadoMunicipal[], extras: Record<string, string> = {}): EstadoLocal {
  const [regiao, setRegiaoE] = useState<Regiao>("continente");
  const [concelho, setConcelhoE] = useState<string | null>(null);
  const [comCarnaval, setCarnaval] = useState(false);
  const [lido, setLido] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const l = q.get("local");
    if (l && /^\d{4}$/.test(l) && municipais.some((m) => m.codigo === l)) { setConcelhoE(l); setRegiaoE(regiaoDoCodigo(l)); }
    else if (l === "acores" || l === "madeira" || l === "continente") setRegiaoE(l);
    if (q.get("carnaval") === "1") setCarnaval(true);
    setLido(true);
  }, [municipais]);

  const consulta = useMemo(() => {
    const q = new URLSearchParams();
    if (concelho) q.set("local", concelho);
    else if (regiao !== "continente") q.set("local", regiao);
    if (comCarnaval) q.set("carnaval", "1");
    for (const [k, v] of Object.entries(extras)) if (v) q.set(k, v);
    return q.toString();
  }, [concelho, regiao, comCarnaval, extras]);

  useEffect(() => {
    if (!lido) return;
    const t = window.setTimeout(() => guardarEndereco(`${window.location.pathname}${consulta ? `?${consulta}` : ""}`), 300);
    return () => window.clearTimeout(t);
  }, [consulta, lido]);

  const municipal = concelho ? municipais.find((m) => m.codigo === concelho && m.regra) ?? null : null;
  return {
    regiao, concelho, comCarnaval, municipal,
    escolha: { regiao, municipal, comCarnaval },
    setRegiao: (r) => { setRegiaoE(r); if (concelho && regiaoDoCodigo(concelho) !== r) setConcelhoE(null); },
    setConcelho: (c) => { setConcelhoE(c); if (c) setRegiaoE(regiaoDoCodigo(c)); },
    setCarnaval,
    consulta,
  };
}

/** Botões em grupo, só um escolhido (região, Carnaval sim ou não). As setas andam entre eles. */
export function Segmentos<T extends string>({ rotulo, opcoes, valor, onMudar, info }: {
  rotulo: string;
  /** Explicação, no ícone "i" ao lado do nome. */
  info?: React.ReactNode;
  opcoes: { valor: T; rotulo: string }[];
  valor: T;
  onMudar: (v: T) => void;
}) {
  const id = useId();
  const k = opcoes.findIndex((o) => o.valor === valor);
  const teclas = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const passo = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!passo) return;
    e.preventDefault();
    const n = (k + passo + opcoes.length) % opcoes.length;
    onMudar(opcoes[n].valor);
    (e.currentTarget.querySelectorAll<HTMLButtonElement>("[role=radio]")[n])?.focus();
  };
  return (
    <div className="cal-campo">
      {info ? (
        <span className="rotulo-com-info">
          <span className="cal-rotulo" id={`${id}-r`}>{rotulo}</span>
          <Info sobre={rotulo.charAt(0).toLowerCase() + rotulo.slice(1)}>{info}</Info>
        </span>
      ) : (
        <span className="cal-rotulo" id={`${id}-r`}>{rotulo}</span>
      )}
      <div className="cal-segmentos" role="radiogroup" aria-labelledby={`${id}-r`} onKeyDown={teclas}
        style={{ "--n": opcoes.length, "--k": Math.max(0, k) } as React.CSSProperties}>
        <span className="cal-segmentos-marca" aria-hidden="true" />
        {opcoes.map((o) => (
          <button key={o.valor} type="button" role="radio" aria-checked={o.valor === valor} tabIndex={o.valor === valor ? 0 : -1} onClick={() => onMudar(o.valor)}>
            {o.rotulo}
          </button>
        ))}
      </div>
    </div>
  );
}

const TEXTOS_CONCELHO = {
  placeholder: "Escreva ou escolha o concelho",
  abrir: "Abrir a lista de concelhos",
  fechar: "Fechar a lista de concelhos",
  vazio: "Nenhum concelho com esse nome.",
};

/** Os controlos: região, concelho (lista com procura) e Carnaval. */
export function EscolhaLocal({ estado, concelhos, ano }: { estado: EstadoLocal; concelhos: ConcelhoOpcao[]; ano?: number }) {
  const opcoes = useMemo(() => concelhos.map((c) => ({ valor: c.codigo, rotulo: c.nome, grupo: c.distrito })), [concelhos]);
  const m = estado.municipal;
  const dataMunicipal = m ? dataDaRegra(m.regra, ano ?? Number(hojeLisboa().slice(0, 4))) : null;
  return (
    <div className="cal-local">
      <Segmentos
        rotulo="Local de trabalho"
        opcoes={(Object.keys(NOMES_REGIAO) as Regiao[]).map((r) => ({ valor: r, rotulo: NOMES_REGIAO[r] }))}
        valor={estado.regiao}
        onMudar={estado.setRegiao}
      />
      <div className="cal-campo cal-concelho" data-com={estado.concelho ? "" : undefined}>
        <EscolherPais
          classe="escolher-coluna"
          rotulo="Concelho"
          opcoes={opcoes}
          valor={estado.concelho ?? ""}
          onEscolher={(v) => estado.setConcelho(v || null)}
          textos={TEXTOS_CONCELHO}
          info="Indique o concelho onde trabalha para incluir o feriado municipal."
        />
        {m && (
          <p className="cal-dica">
            Feriado municipal: <strong>{m.nome}</strong>{dataMunicipal ? `, ${dataCurtaPt(dataMunicipal)}` : ""}.{" "}
            <button type="button" className="cal-limpar" onClick={() => estado.setConcelho(null)}>Retirar o concelho</button>
          </p>
        )}
      </div>
      <Segmentos
        rotulo="Folga no Carnaval"
        info="O Carnaval não é feriado obrigatório, mas muitos trabalhadores têm folga nesse dia."
        opcoes={[{ valor: "sim", rotulo: "Sim" }, { valor: "nao", rotulo: "Não" }]}
        valor={estado.comCarnaval ? "sim" : "nao"}
        onMudar={(v) => estado.setCarnaval(v === "sim")}
      />
    </div>
  );
}
