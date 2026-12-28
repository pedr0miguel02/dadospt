"use client";

/**
 * A população do ano por idades: os homens à esquerda, as mulheres à direita, dos mais novos (em baixo) aos mais velhos. A linha é o ano
 * de comparação. A escala é sempre a mesma, para se ver o país mudar de forma. O ponto segue quem nasceu no ano escolhido.
 */
import { useMemo, useState } from "react";

import type { Piramides } from "@/lib/maquinaTipos";
import { useAnimadoLista } from "@/lib/useAnimado";
import { useLargura } from "@/lib/useLargura";

const mil = (v: number) => (v >= 1e6 ? `${(v / 1e6).toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 2 })} milhões` : `${Math.round(v / 1e3).toLocaleString("pt-PT", { useGrouping: "always" })} mil`);

export function Piramide({ dados, ano, com }: { dados: Piramides; ano: number; com: number }) {
  const [ref, L] = useLargura<HTMLDivElement>(560);
  const [em, setEm] = useState<number | null>(null);
  const i0 = dados.anos.indexOf(ano), i1 = dados.anos.indexOf(com);
  const n = dados.grupos.length;
  const alvo = useMemo(() => (i0 < 0 ? Array(n * 2).fill(0) as number[] : [...dados.h[i0], ...dados.m[i0]]), [dados, i0, n]);
  const vivos = useAnimadoLista(alvo, 420);
  const alvoB = useMemo(() => (i1 < 0 ? Array(n * 2).fill(0) as number[] : [...dados.h[i1], ...dados.m[i1]]), [dados, i1, n]);
  const outro = useAnimadoLista(alvoB, 420);
  const max = useMemo(() => Math.max(...dados.h.flat(), ...dados.m.flat()), [dados]);
  const H = L < 460 ? 380 : 470, topo = 24, meio = L < 460 ? 50 : 64, passo = (H - topo - 8) / n, alto = passo - 3;
  const lado = (L - meio) / 2;
  const w = (v: number) => (v / max) * (lado - 4);
  const y = (g: number) => topo + (n - 1 - g) * passo;
  const contorno = (lista: number[], dir: 1 | -1) => {
    const x0 = dir < 0 ? lado : lado + meio;
    let d = `M${x0} ${y(0) + passo}`;
    for (let g = 0; g < n; g++) d += `H${(x0 + dir * w(lista[g])).toFixed(1)}V${y(g).toFixed(1)}`;
    return `${d}H${x0}`;
  };
  const idade = com - ano;
  const g1 = idade >= 0 && idade <= 100 ? Math.min(Math.floor(idade / 5), n - 1) : null;
  const total = (i: number) => (i < 0 ? 0 : dados.h[i].reduce((a, b) => a + b, 0) + dados.m[i].reduce((a, b) => a + b, 0));
  const parte = (i: number, de: number, ate: number) => { let s = 0; for (let g = de; g < ate; g++) s += dados.h[i][g] + dados.m[i][g]; return (s / total(i)) * 100; };
  const pct = (v: number) => `${v.toLocaleString("pt-PT", { useGrouping: "always", maximumFractionDigits: 0 })} %`;
  return (
    <figure className="mq-piramide">
      <div ref={ref}>
        <svg data-denso width={L} height={H} viewBox={`0 0 ${L} ${H}`} role="img" aria-label={`População por idades em ${ano}: ${mil(total(i0))} de pessoas`} onPointerLeave={() => setEm(null)}>
          <text x={lado - 4} y={14} textAnchor="end" className="mq-pir-lado">Homens</text><text x={lado + meio + 4} y={14} className="mq-pir-lado">Mulheres</text>
          {dados.grupos.map((nome, g) => {
            const h = vivos[g], m = vivos[n + g];
            return (
              <g key={nome} className={`mq-pir-faixa${em === g ? " ativa" : ""}${g === 0 ? " base" : ""}`} onPointerEnter={() => setEm(g)}
                data-dica={i0 < 0 ? undefined : `${nome} anos, em ${ano}\n${mil(dados.h[i0][g])} homens e ${mil(dados.m[i0][g])} mulheres${i1 >= 0 && com !== ano ? `\nEm ${com}: ${mil(dados.h[i1][g])} e ${mil(dados.m[i1][g])}` : ""}`}>
                <rect x={0} y={y(g)} width={L} height={passo} fill="transparent" />
                <rect x={lado - w(h)} y={y(g)} width={w(h)} height={alto} rx={2} className="h" />
                <rect x={lado + meio} y={y(g)} width={w(m)} height={alto} rx={2} className="m" />
                {(passo > 20 || g % 2 === 0) && <text x={L / 2} y={y(g) + alto / 2} dy="0.35em" textAnchor="middle">{nome.replace(" ou mais", "+")}</text>}
              </g>
            );
          })}
          {com !== ano && <><path d={contorno(outro.slice(0, n), -1)} className="mq-pir-outro" /><path d={contorno(outro.slice(n), 1)} className="mq-pir-outro" /></>}
          {com !== ano && g1 !== null && i1 >= 0 && (
            <g className="mq-pir-coorte" pointerEvents="none">
              <circle cx={lado - w(outro[g1])} cy={y(g1) + alto / 2} r={5} /><circle cx={lado + meio + w(outro[n + g1])} cy={y(g1) + alto / 2} r={5} />
            </g>
          )}
        </svg>
      </div>
      <figcaption>
        {i0 >= 0 && <span><b>{pct(parte(i0, 0, 3))}</b> tinham menos de 15 anos e <b>{pct(parte(i0, 13, n))}</b> tinham 65 ou mais.</span>}
        {com !== ano && <span className="mq-pir-chave"><i className="linha" aria-hidden="true" />{com}{g1 !== null && <><i className="ponto" aria-hidden="true" />os nascidos em {ano}, em {com}</>}</span>}
      </figcaption>
    </figure>
  );
}
