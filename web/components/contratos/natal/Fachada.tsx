"use client";

/** As épocas lado a lado, em luzes: cada luz é um milhão de euros, com a cor do tipo de despesa. */
import { Info, Ler } from "@/components/Info";
import { Ambito } from "@/components/contratos/Nivel";
import { TituloSeccao } from "@/components/TituloSeccao";
import { euros } from "@/lib/euros";
import { CATEGORIAS_NATAL } from "@/lib/natalTipos";
import { useLargura } from "@/lib/useLargura";

const n0 = (v: number) => v.toLocaleString("pt-PT", { maximumFractionDigits: 0, useGrouping: "always" }), certo = (v: number) => (v < 100_000 ? `${n0(v)} €` : euros(v));

export function Fachada({ epocas, totais, k, setK, cat, setCat }: { epocas: number[]; totais: [number, number][][]; k: number; setK: (k: number) => void; cat: number | null; setCat: (c: number | null) => void }) {
  const [caixa, W] = useLargura<HTMLDivElement>(1000), N = epocas.length, passo = W / N, col = passo > 52 ? 4 : passo > 34 ? 3 : 2, lado = Math.min((passo * (passo > 34 ? 0.8 : 0.86)) / col, 15);
  const soma = (i: number) => totais[i].reduce((s, y) => s + y[1], 0), filas = Math.ceil(Math.max(...epocas.map((_, i) => soma(i) / 1e6)) / col), A = filas * lado + 52;
  return (
    <section className="parlamento-seccao nat-fachada" aria-labelledby="nat-fios">
      <TituloSeccao id="nat-fios">
        Valor dos contratos de Natal: {euros(soma(0))} em {epocas[0]} e {euros(soma(N - 1))} em {epocas[N - 1]}
        <Info sobre="os tipos de despesa"><Ler>Cada luz representa um milhão de euros e cada coluna é uma época de Natal. A cor indica o tipo de despesa.</Ler>O tipo é identificado pelas palavras do objeto do contrato, por esta ordem: luzes e decoração, cabazes e alimentos, prendas, almoços e jantares, festas e animação, publicidade. Um contrato que junta luzes e animação conta nas luzes. Só entram os contratos com a palavra Natal no objeto, pelo que não está incluída a despesa abrangida por contratos anuais de eventos. Os que juntam o Natal a outras festas, como o Carnaval ou o fim do ano, contam por inteiro.</Info>
      </TituloSeccao>
      <Ambito nivel="pais" />
      <p className="parlamento-nota">Cada luz é um milhão de euros. A última de cada tipo pode não estar completa.</p>
      <div className="nat-noite nat-noite-fachada">
        <div ref={caixa}>
          <svg data-denso width={W} height={A} viewBox={`0 0 ${W} ${A}`} role="group" aria-label="O valor contratado para cada Natal, por tipo de despesa">
            {epocas.map((a, i) => {
              // As luzes de cada tipo, por ordem, arredondadas de forma a que juntas deem o total
              const luzes: number[] = []; let ate = 0;
              totais[i].forEach(([, v], c) => { ate += v / 1e6; while (luzes.length < Math.round(ate)) luzes.push(c); });
              const x0 = passo * (i + 0.5) - (col * lado) / 2, altura = Math.ceil(luzes.length / col) * lado;
              return (
                <g key={a} className={i === k ? "eleita" : undefined} onClick={() => setK(i)} data-dica={`Natal de ${a}\n${euros(soma(i))}\n${n0(totais[i].reduce((s, y) => s + y[0], 0))} contratos`}>
                  <rect className="alvo" x={passo * i + 1} y={0} width={passo - 2} height={A} rx={12} />
                  {luzes.map((c, q) => <circle key={q} cx={x0 + (q % col) * lado + lado / 2} cy={A - 32 - Math.floor(q / col) * lado - lado / 2} r={lado * 0.33} style={{ fill: CATEGORIAS_NATAL[c].cor, animationDelay: `${i * 40 + q * 9}ms` }} className={cat !== null && cat !== c ? "fora" : undefined} />)}
                  <text className="soma" x={passo * (i + 0.5)} y={A - 40 - altura} textAnchor="middle">{passo > 40 ? euros(soma(i)).replace(" M€", "") : ""}</text>
                  <text x={passo * (i + 0.5)} y={A - 9} textAnchor="middle">{passo > 40 ? a : passo > 26 || (N - 1 - i) % 2 === 0 ? `’${String(a).slice(2)}` : ""}</text>
                </g>
              );
            })}
          </svg>
        </div>
        <ul className="nat-chave">
          {CATEGORIAS_NATAL.map((c, j) => <li key={c.id}><button type="button" aria-pressed={cat === j} className={cat !== null && cat !== j ? "fora" : undefined} onClick={() => setCat(cat === j ? null : j)}><i style={{ background: c.cor }} />{c.nome}<b>{certo(totais[k][j][1])}</b></button></li>)}
        </ul>
      </div>
      <p className="parlamento-nota">Fonte: IMPIC, Portal BASE. O Natal de {epocas[N - 1]} ainda não está completo. Os valores por tipo são os de {epocas[k]}.</p>
    </section>
  );
}
