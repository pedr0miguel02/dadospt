"use client";

/**
 * Pirâmide etária animada: homens à esquerda, mulheres à direita. O contorno a
 * tracejado é o primeiro ano da série, para se ver como o país envelheceu.
 */
import { useEffect, useRef, useState } from "react";

import { numero } from "@/lib/formato";
import { desenharPiramide } from "@/lib/imagemRanking";

import { Partilhar } from "./Partilhar";

interface Dados { grupos: string[]; anos: string[]; homens: number[][]; mulheres: number[][] }

export function Piramide({ dados }: { dados: Dados }) {
  const ultimo = dados.anos.length - 1;
  const [i, setI] = useState(ultimo);
  const [a, setA] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (!a) return;
    timer.current = window.setInterval(() => {
      setI((k) => {
        if (k >= ultimo) { setA(false); return ultimo; }
        return k + 1;
      });
    }, 260);
    return () => { if (timer.current) window.clearInterval(timer.current); };
  }, [a, ultimo]);

  const max = Math.max(...dados.homens.flat(), ...dados.mulheres.flat());
  const pct = (v: number) => `${(v / max) * 100}%`;
  const total = (k: number) => dados.homens[k].reduce((s, v) => s + v, 0) + dados.mulheres[k].reduce((s, v) => s + v, 0);
  const mais65 = (k: number) => dados.homens[k].slice(13).reduce((s, v) => s + v, 0) + dados.mulheres[k].slice(13).reduce((s, v) => s + v, 0);
  const menos15 = (k: number) => dados.homens[k].slice(0, 3).reduce((s, v) => s + v, 0) + dados.mulheres[k].slice(0, 3).reduce((s, v) => s + v, 0);
  const linhas = dados.grupos.map((g, k) => ({ g, k })).reverse();
  const resumoAno = (k: number) =>
    `Em ${dados.anos[k]}: ${numero(total(k) / 1e6, 2)} milhões de pessoas; ${numero((mais65(k) / total(k)) * 100, 1)} % com 65 ou mais anos e ${numero((menos15(k) / total(k)) * 100, 1)} % com menos de 15.`;
  const imagem = () => desenharPiramide({
    titulo: `Pirâmide etária de Portugal em ${dados.anos[i]}`,
    subtitulo: resumoAno(i),
    grupos: dados.grupos,
    homens: dados.homens[i],
    mulheres: dados.mulheres[i],
    homensInicio: dados.homens[0],
    mulheresInicio: dados.mulheres[0],
    anoInicio: dados.anos[0],
    fonte: "Fonte: INE, Estimativas anuais da população residente (31 de dezembro).",
    endereco: window.location.host,
  });

  return (
    <figure className="piramide">
      <div className="piramide-controlos">
        <button type="button" className="botao" onClick={() => { if (i >= ultimo) setI(0); setA((x) => !x); }} aria-pressed={a}>
          {a ? "Pausar" : i >= ultimo ? `Ver desde ${dados.anos[0]}` : "Continuar"}
        </button>
        <label className="piramide-ano">
          <span className="sr-only">Ano</span>
          <input type="range" min={0} max={ultimo} value={i} onChange={(e) => { setA(false); setI(Number(e.target.value)); }} aria-valuetext={dados.anos[i]} />
        </label>
        <output className="piramide-ano-valor" aria-live="polite">{dados.anos[i]}</output>
        <Partilhar
          ligacao={null}
          imagem={imagem}
          nomeFicheiro={() => `lusometro-piramide-etaria-${dados.anos[i]}.png`}
          titulo={`Pirâmide etária de Portugal em ${dados.anos[i]}`}
        />
      </div>
      <div className="piramide-grafico" role="img" aria-label={`Pirâmide etária de Portugal em ${dados.anos[i]}`}>
        <div className="piramide-cabecalho"><span>Homens</span><span /><span>Mulheres</span></div>
        {linhas.map(({ g, k }) => (
          <div key={g} className="piramide-linha">
            <div className="piramide-lado esq">
              <span className="piramide-barra" style={{ width: pct(dados.homens[i][k]) }} />
              <span className="piramide-contorno" style={{ width: pct(dados.homens[0][k]) }} />
            </div>
            <span className="piramide-idade">{g}</span>
            <div className="piramide-lado dir">
              <span className="piramide-barra" style={{ width: pct(dados.mulheres[i][k]) }} />
              <span className="piramide-contorno" style={{ width: pct(dados.mulheres[0][k]) }} />
            </div>
          </div>
        ))}
      </div>
      <figcaption>
        <p>
          Em {dados.anos[i]}: {numero(total(i) / 1e6, 2)} milhões de pessoas; {numero((mais65(i) / total(i)) * 100, 1)} % com 65 ou mais anos
          e {numero((menos15(i) / total(i)) * 100, 1)} % com menos de 15 (em {dados.anos[0]}: {numero((mais65(0) / total(0)) * 100, 1)} % e {numero((menos15(0) / total(0)) * 100, 1)} %).
        </p>
        <p>O contorno a tracejado é {dados.anos[0]}. Fonte: INE, Estimativas anuais da população residente (31 de dezembro).</p>
      </figcaption>
    </figure>
  );
}
