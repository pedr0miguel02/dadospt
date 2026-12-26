"use client";

/** A que horas a luz é mais barata: a semana inteira, hora a hora, com o horário em vigor e o novo, e a hora de agora. */
import { useEffect, useState } from "react";

import { Seletor } from "@/components/Seletor";
import { agoraEmLisboa, faixas, horaDe, type Ciclo, type Epoca, type Mapa, type Periodo } from "@/lib/luzHoras";
import { numero } from "@/lib/formato";

const DIAS = [["Segunda", "S"], ["Terça", "T"], ["Quarta", "Q"], ["Quinta", "Q"], ["Sexta", "S"], ["Sábado", "S"], ["Domingo", "D"]] as const;
const NOMES: Record<Periodo, string> = { vazio: "Vazio", cheias: "Cheias", ponta: "Ponta" };
const eKwh = (v: number) => `${numero(v, 4)}\u00a0€`;

export function Horas({ bi, tri }: { /** €/kWh na tarifa regulada: [fora de vazio, vazio] e [ponta, cheias, vazio]. */ bi: number[]; tri: number[] }) {
  const [tipo, setTipo] = useState("bi"), [ciclo, setCiclo] = useState<Ciclo>("diario"), [mapa, setMapa] = useState<Mapa>("atual"), [epoca, setEpoca] = useState<Epoca>("inverno");
  const [agora, setAgora] = useState<ReturnType<typeof agoraEmLisboa> | null>(null);
  useEffect(() => {
    const ver = () => setAgora(agoraEmLisboa());
    setEpoca(agoraEmLisboa().epoca); ver();
    const h = setInterval(ver, 30_000); return () => clearInterval(h);
  }, []);
  // Na bi-horária, ponta e cheias são a mesma coisa: fora de vazio
  const nome = (p: Periodo) => (tipo === "bi" ? (p === "vazio" ? "Vazio" : "Fora de vazio") : NOMES[p]);
  const preco = (p: Periodo) => (tipo === "bi" ? bi[p === "vazio" ? 1 : 0] : tri[p === "ponta" ? 0 : p === "cheias" ? 1 : 2]);
  const cor = (p: Periodo) => (tipo === "bi" && p === "ponta" ? "cheias" : p);
  const juntas = (dia: number) => faixas(mapa, ciclo, epoca, dia).reduce<{ de: number; ate: number; periodo: Periodo }[]>((l, f) => {
    const u = l.at(-1), p = cor(f.periodo); if (u && u.periodo === p) u.ate = f.ate; else l.push({ ...f, periodo: p }); return l;
  }, []);
  const ja = agora && faixas(mapa, ciclo, agora.epoca, agora.dia).find((f) => agora.minutos >= f.de && agora.minutos < f.ate);
  const legenda: Periodo[] = tipo === "bi" ? ["vazio", "cheias"] : ["vazio", "cheias", "ponta"];
  return (
    <div className="luz-horas">
      <div className="luz-horas-escolhas" data-sem-imagem="">
        <Seletor legenda="Tarifa" opcoes={[{ valor: "bi", rotulo: "Bi‑horária" }, { valor: "tri", rotulo: "Tri‑horária" }]} valor={tipo} onMudar={setTipo} />
        <Seletor legenda="Ciclo" opcoes={[{ valor: "diario", rotulo: "Diário" }, { valor: "semanal", rotulo: "Semanal" }]} valor={ciclo} onMudar={(v) => setCiclo(v as Ciclo)} info="O ciclo é escolhido no contrato. No ciclo diário, os horários são iguais em todos os dias. No semanal, o vazio começa mais tarde nos dias úteis, mas abrange grande parte do sábado e todo o domingo." />
        <Seletor legenda="Horário" opcoes={[{ valor: "atual", rotulo: "Em vigor" }, { valor: "novo", rotulo: "Novo, de 2027" }]} valor={mapa} onMudar={(v) => setMapa(v as Mapa)} info="A ERSE alterou os horários em agosto de 2026. Nas casas com tarifa bi‑horária ou tri‑horária, os contadores são atualizados automaticamente entre 1 de julho e 31 de dezembro de 2027. A tarifa simples não é afetada." />
        <Seletor legenda="Hora legal" opcoes={[{ valor: "inverno", rotulo: "Inverno" }, { valor: "verao", rotulo: "Verão" }]} valor={epoca} onMudar={(v) => setEpoca(v as Epoca)} />
      </div>
      <div className="luz-semana" role="img" aria-label={`Horas de ${legenda.map((p) => nome(p).toLowerCase()).join(", ")} em cada dia da semana`}>
        <div className="luz-regua" aria-hidden="true">{[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => <span key={h} data-fino={h % 6 ? "" : undefined} style={{ left: `${(h / 24) * 100}%` }}>{h}h</span>)}</div>
        {DIAS.map(([d, c], k) => (
          <div key={d} className="luz-dia" data-hoje={agora?.dia === k ? "" : undefined}>
            <b aria-hidden="true"><span>{d}</span><span>{c}</span></b>
            <div className="luz-dia-faixa">
              {juntas(k).map((f) => <i key={`${f.de}-${f.periodo}`} data-p={f.periodo} style={{ left: `${(f.de / 1440) * 100}%`, width: `${((f.ate - f.de) / 1440) * 100}%` }} data-dica={`${d}, ${horaDe(f.de)} às ${horaDe(f.ate)}\n${nome(f.periodo)}: ${eKwh(preco(f.periodo))} por kWh`} />)}
              {agora?.dia === k && agora.epoca === epoca && <span className="luz-agora" style={{ left: `${(agora.minutos / 1440) * 100}%` }} data-dica={`Agora, ${horaDe(agora.minutos)}`} />}
            </div>
          </div>
        ))}
      </div>
      <ul className="luz-legenda">
        {legenda.map((p) => <li key={p}><i data-p={p} />{nome(p)}<b>{eKwh(preco(p))}</b></li>)}
      </ul>
      <p className="luz-ja" aria-live="polite">{ja && agora ? <>Agora, às {horaDe(agora.minutos)}, é <b>{nome(ja.periodo).toLowerCase()}</b>{mapa === "novo" ? " no horário novo" : ""}.</> : "\u00a0"}</p>
    </div>
  );
}
