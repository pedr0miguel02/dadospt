"use client";

/**
 * Campo para um montante, escrito à portuguesa: «1000», «1 000», «1.000,50» ou, nos escudos,
 * «1.000$50». Ao sair do campo, o número fica escrito com os espaços dos milhares.
 */
import { useEffect, useId, useState } from "react";

import { numero } from "@/lib/formato";

import { Info } from "../Info";

/** Lê um número escrito à portuguesa; devolve null se não for um número válido e não negativo. */
export function lerNumero(texto: string): number | null {
  let s = texto.replace(/[\s  €]/g, "");
  if (!s) return null;
  // Escudos: o cifrão faz de vírgula (1.000$50)
  if (/^\d[\d.]*\$\d{0,2}$/.test(s)) s = s.replace("$", ",");
  s = s.replace(/\$$/, "");
  let n: string;
  if (s.includes(",")) n = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) n = s.replace(/\./g, "");
  else n = s;
  if (!/^\d*\.?\d*$/.test(n) || n === "." ) return null;
  const v = Number(n);
  return Number.isFinite(v) && v >= 0 ? v : null;
}

export function CampoValor({ rotulo, valor, onMudar, unidade, casas = 2, maximo = 1e12, ajuda, info, id: idDado }: {
  rotulo: string;
  valor: number | null;
  onMudar: (v: number | null) => void;
  unidade: string;
  /** Casas decimais ao reescrever o número (0 a 2). */
  casas?: number;
  maximo?: number;
  /** Texto por baixo do campo (só para o que muda com o valor escrito). */
  ajuda?: React.ReactNode;
  /** Explicação do campo, no ícone "i" ao lado do nome. */
  info?: React.ReactNode;
  id?: string;
}) {
  const gerado = useId();
  const id = idDado ?? gerado;
  const escrever = (v: number | null) => (v === null ? "" : numero(v, Number.isInteger(v) ? 0 : casas));
  const [texto, setTexto] = useState(() => escrever(valor));
  const [focado, setFocado] = useState(false);
  const [novo, setNovo] = useState(0);
  // Quando o valor muda de fora (atalhos, troca de moeda), o campo acompanha e pisca de leve
  useEffect(() => {
    if (focado) return;
    const t = escrever(valor);
    if (t !== texto) { setTexto(t); setNovo((n) => n + 1); }
  }, [valor]);
  const lido = lerNumero(texto);
  const erro = texto.trim() !== "" && (lido === null || lido > maximo);
  return (
    <div className="sim-campo">
      {info ? (
        <span className="sim-rotulo-linha">
          <label className="sim-rotulo" htmlFor={id}>{rotulo}</label>
          <Info sobre={rotulo.charAt(0).toLowerCase() + rotulo.slice(1)}>{info}</Info>
        </span>
      ) : (
        <label className="sim-rotulo" htmlFor={id}>{rotulo}</label>
      )}
      <div className="sim-valor" data-erro={erro || undefined} data-novo={novo % 2 === 1 ? "a" : novo > 0 ? "b" : undefined}>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          value={texto}
          aria-invalid={erro || undefined}
          aria-describedby={ajuda || erro ? `${id}-ajuda` : undefined}
          onFocus={() => setFocado(true)}
          onBlur={() => { setFocado(false); if (lido !== null && lido <= maximo) setTexto(escrever(lido)); }}
          onChange={(e) => {
            setTexto(e.target.value);
            const v = lerNumero(e.target.value);
            onMudar(v !== null && v <= maximo ? v : null);
          }}
        />
        <span className="sim-valor-unidade" aria-hidden="true">{unidade}</span>
      </div>
      {(ajuda || erro) && (
        <p className={erro ? "sim-erro" : "sim-ajuda"} id={`${id}-ajuda`}>
          {erro ? `Escreva um número entre 0 e ${numero(maximo, 0)}, por exemplo 1 000 ou 1 000,50.` : ajuda}
        </p>
      )}
    </div>
  );
}
