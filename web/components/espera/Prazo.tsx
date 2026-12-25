"use client";

/** Quanto é que a lei deixa esperar: escolhe-se o cuidado, a doença e a prioridade, e o prazo aparece num calendário a partir de hoje, ao lado do que a ERS mediu. */
import { useEffect, useMemo, useState } from "react";

import { Info, Ler } from "@/components/Info";
import { Rolo } from "@/components/Rolo";
import { Seletor } from "@/components/Seletor";
import { TituloSeccao } from "@/components/TituloSeccao";
import { type Cuidado, DOENCAS, type Doenca, num, PRAZOS } from "@/lib/espera";
import { DIA } from "@/lib/historia";

const LETRAS = ["S", "T", "Q", "Q", "S", "S", "D"], DIA_MS = 86400000;
const MES = (d: Date) => d.toLocaleDateString("pt-PT", { month: "long", timeZone: "UTC" });
export function Prazo() {
  const [c, setC] = useState<Cuidado>("consulta"), [d, setD] = useState<Doenca>("geral"), [p, setP] = useState(0), [hoje, setHoje] = useState(DIA);
  useEffect(() => { setHoje(new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Lisbon" })); }, []);
  const op = PRAZOS[c][d], i = Math.min(p, op.length - 1), dias = op[i][1], med = op[i][2], base = Date.parse(`${hoje}T00:00:00Z`), fim = new Date(base + dias * DIA_MS), meio = Math.round(med), tarde = meio > dias;
  // Sete meses a contar do atual chegam para o prazo mais longo (180 dias)
  const meses = useMemo(() => { const a = new Date(base); return Array.from({ length: 7 }, (_, m) => { const x = new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + m, 1)); return { x, n: new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate(), s: (x.getUTCDay() + 6) % 7 }; }); }, [base]);
  return (
    <section className="esp-prazo" data-fundo="ceu" aria-labelledby="esp-lei">
      <TituloSeccao id="esp-lei" fonte="Portaria n.º 153/2017, na redação em vigor, e Entidade Reguladora da Saúde">Quanto se pode esperar<Info sobre="os prazos"><Ler>Escolha o cuidado, a doença e a prioridade. No calendário, os dias a azul são o prazo que a lei dá a contar de hoje, e o vermelho é o último. O dia com contorno é quando metade das pessoas já foi atendida.</Ler>São os tempos máximos de resposta garantidos no SNS, em dias seguidos, fixados na Portaria n.º 153/2017, de 4 de maio, com as mudanças que a Portaria n.º 137/2026/1 fez em abril de 2026. Na consulta, contam a partir do pedido do médico. A prioridade é decidida pelo hospital. Os dias que metade das pessoas esperou são a mediana das consultas e cirurgias feitas no primeiro semestre de 2026, calculada pela Entidade Reguladora da Saúde.</Info></TituloSeccao>
      <div className="esp-lei">
        <div className="esp-lei-lado">
          <Seletor legenda="Cuidado" valor={c} onMudar={(v) => setC(v as Cuidado)} opcoes={[{ valor: "consulta", rotulo: "Primeira consulta" }, { valor: "cirurgia", rotulo: "Cirurgia" }]} />
          <Seletor legenda="Doença" valor={d} onMudar={(v) => setD(v as Doenca)} opcoes={DOENCAS.map((o) => ({ valor: o.k, rotulo: o.n, curto: o.k === "geral" ? "Outras" : undefined }))} />
          <Seletor legenda="Prioridade" valor={String(i)} onMudar={(v) => setP(Number(v))} opcoes={op.map(([n], k) => ({ valor: String(k), rotulo: n }))} />
          <p className="esp-dias" aria-live="polite"><b><Rolo texto={String(dias)} sempre /></b><span>dias no máximo. Para um pedido feito hoje, o prazo acaba a <strong>{fim.getUTCDate()} de {MES(fim)} de {fim.getUTCFullYear()}</strong>.</span></p>
          <p className="esp-medida" data-tarde={tarde || undefined}>No primeiro semestre de 2026, metade das pessoas nesta situação esperou <b>{num(med, med % 1 ? 1 : 0)} dias</b> ou mais{tarde ? ", para lá do prazo." : "."}</p>
        </div>
        <div className="esp-calendario" aria-hidden="true">
          {meses.map(({ x, n, s }, m) => (
            <div key={m} className="esp-mes"><h3>{MES(x)}</h3><div>{LETRAS.map((l, k) => <em key={k}>{l}</em>)}
              {Array.from({ length: n }, (_, k) => { const q = Math.round((x.getTime() + k * DIA_MS - base) / DIA_MS); return <i key={k} style={k === 0 ? { gridColumnStart: s + 1 } : undefined} data-e={q < 0 ? "antes" : q === 0 ? "hoje" : q < dias ? "dentro" : q === dias ? "fim" : undefined} data-meio={q === meio || undefined}>{k + 1}</i>; })}</div></div>
          ))}
          <p><span><i data-e="hoje" />Hoje</span><span><i data-e="dentro" />Dentro do prazo</span><span><i data-e="fim" />Último dia</span><span><i data-meio />Dia em que metade já foi atendida</span></p>
        </div>
      </div>
    </section>
  );
}
