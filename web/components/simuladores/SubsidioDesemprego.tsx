"use client";

/** Subsídio de desemprego: quanto, a regra que o decide e até quando. As contas estão em lib/trabalhoCalc.ts. */
import { useEffect, useMemo, useState } from "react";

import { Seletor } from "../Seletor";
import { CampoValor } from "./CampoValor";
import { PartilharResultado, useImagemSimulador } from "./PartilharResultado";
import { numero } from "@/lib/formato";
import type { Regiao, Situacao } from "@/lib/salarioCalc";
import { DURACAO_SD, IAS, subsidioDesemprego, type LimiteSD } from "@/lib/trabalhoCalc";
import { useAnimado } from "@/lib/useAnimado";

const euros = (v: number, c = 2) => `${numero(v, c)} €`;
const REGRA: Record<LimiteSD, string> = {
  "65": "65 % da remuneração de referência, sem atingir nenhum limite.",
  maximo: "O valor fica no máximo, 2,5 vezes o IAS.",
  liquido: "O valor fica em 75 % da remuneração de referência líquida, o limite aplicável aos salários mais baixos.",
  minimo: "O valor sobe para o mínimo garantido.",
  nenhum: "",
};
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function SimuladorDesemprego() {
  const [bruto, setBruto] = useState<number | null>(1500);
  const [situacao, setSituacao] = useState<Situacao>("nao-casado");
  const [dependentes, setDependentes] = useState(0);
  const [regiao, setRegiao] = useState<Regiao>("continente");
  const [idade, setIdade] = useState(38);
  const [meses, setMeses] = useState(36);
  const [anos20, setAnos20] = useState(12);
  const [majoracao, setMajoracao] = useState("nao");
  const [hoje, setHoje] = useState<Date | null>(null);
  useEffect(() => setHoje(new Date()), []);
  const r = useMemo(() => subsidioDesemprego({
    bruto: bruto ?? 0, subsidios: true, idade, meses, anos20: Math.max(anos20, Math.floor(Math.min(meses, 240) / 12)), majoracao: majoracao === "sim",
    perfil: { regiao, situacao, dependentes, deficiencia: false, dependentesDeficiencia: 0, conjugeDeficiencia: false },
  }), [bruto, situacao, dependentes, regiao, idade, meses, anos20, majoracao]);
  const animado = useAnimado(r.temDireito ? r.valor : 0);
  const fim = hoje ? new Date(hoje.getTime() + r.dias * 86_400_000) : null;
  const max = Math.max(r.base, r.liquidaReferencia, r.liquidoSalario, 2.5 * IAS, 1) * 1.04;
  const marcas = [
    { id: "minimo", nome: "Mínimo", valor: Math.min((bruto ?? 0) >= 920 ? 1.15 * IAS : IAS, r.liquidaReferencia) },
    { id: "65", nome: "65 % da referência", valor: r.base },
    { id: "liquido", nome: "75 % da referência líquida", valor: 0.75 * r.liquidaReferencia },
    { id: "maximo", nome: "Máximo, 2,5 IAS", valor: 2.5 * IAS },
  ];
  const nMeses = Math.ceil(r.dias / 30);
  const lado = r.liquidoSalario > 0 ? r.valor / r.liquidoSalario : 0;

  useImagemSimulador(() => (r.temDireito ? { visual: { tipo: "compor", partes: [
    { tipo: "manchete", rotulo: "Subsídio de desemprego por mês", valor: numero(r.valor, 2), sufixo: "€", frase: `Durante **${r.dias} dias**, cerca de ${nMeses} meses.`, lado: [{ rotulo: "Salário líquido", valor: euros(r.liquidoSalario) }, { rotulo: "Do salário líquido", valor: `${numero(lado * 100, 0)} %` }] },
    { tipo: "barras", coluna: "O que decide o valor", itens: marcas.map((m) => ({ nome: m.nome, valor: m.valor, texto: euros(m.valor), cor: r.limite === m.id ? "#1764f2" : "#b9c5ee", realce: r.limite === m.id })) },
  ] } } : null));

  return (
    <div className="sim-painel">
      <div className="sim-painel-cabeca"><h2>Subsídio de desemprego</h2><p>Destina-se a quem trabalhou por conta de outrem pelo menos 360 dias nos últimos 24 meses.</p></div>
      <div className="sim-campos">
        <CampoValor rotulo="Último salário bruto mensal" valor={bruto} onMudar={setBruto} unidade="€" maximo={50_000} info="A Segurança Social faz a média dos primeiros 12 dos últimos 14 meses, com os subsídios de férias e de Natal. O simulador usa este salário em todos esses meses." />
        <Seletor legenda="Situação, para a tabela do IRS" valor={situacao} onMudar={(v) => setSituacao(v as Situacao)} opcoes={[{ valor: "nao-casado", rotulo: "Não casado" }, { valor: "casado-dois", rotulo: "Casado, dois titulares" }, { valor: "casado-unico", rotulo: "Casado, único titular" }]} />
        <Seletor legenda="Dependentes" valor={String(dependentes)} onMudar={(v) => setDependentes(Number(v))} opcoes={["0", "1", "2", "3"].map((v) => ({ valor: v, rotulo: v === "3" ? "3 ou mais" : v }))} />
        <Seletor legenda="Residência" valor={regiao} onMudar={(v) => setRegiao(v as Regiao)} opcoes={[{ valor: "continente", rotulo: "Continente" }, { valor: "madeira", rotulo: "Madeira" }, { valor: "acores", rotulo: "Açores" }]} />
        <div className="sim-campo">
          <label className="sim-rotulo" htmlFor="smt-idade">Idade: <strong>{idade} anos</strong></label>
          <input id="smt-idade" type="range" className="sim-deslizar" min={18} max={66} value={idade} onChange={(e) => setIdade(Number(e.target.value))} style={{ "--p": `${((idade - 18) / 48) * 100}%` } as React.CSSProperties} />
        </div>
        <div className="sim-campo">
          <label className="sim-rotulo" htmlFor="smt-desc">Descontos desde a última vez que esteve desempregado: <strong>{meses < 24 ? `${meses} meses` : meses === 60 ? "5 anos ou mais" : `${Math.floor(meses / 12)} anos${meses % 12 ? ` e ${meses % 12} ${meses % 12 === 1 ? "mês" : "meses"}` : ""}`}</strong></label>
          <input id="smt-desc" type="range" className="sim-deslizar" min={6} max={60} value={meses} onChange={(e) => setMeses(Number(e.target.value))} style={{ "--p": `${((meses - 6) / 54) * 100}%` } as React.CSSProperties} />
        </div>
        <div className="sim-campo">
          <label className="sim-rotulo" htmlFor="smt-anos">Anos com descontos nos últimos 20: <strong>{anos20}</strong></label>
          <input id="smt-anos" type="range" className="sim-deslizar" min={0} max={20} value={anos20} onChange={(e) => setAnos20(Number(e.target.value))} style={{ "--p": `${(anos20 / 20) * 100}%` } as React.CSSProperties} />
        </div>
        <Seletor legenda="Aumento de 10 %" valor={majoracao} onMudar={setMajoracao} opcoes={[{ valor: "nao", rotulo: "Não se aplica" }, { valor: "sim", rotulo: "Aplica-se" }]} info="O valor aumenta 10 % quando os dois membros do casal estão desempregados e têm filhos a cargo, ou quando uma família monoparental tem crianças ou jovens a cargo. O aumento tem de ser pedido." />
      </div>
      <div className="sim-resultado" aria-live="polite">
        <PartilharResultado />
        {r.temDireito ? (<>
          <div>
            <p className="sim-rotulo">Por mês</p>
            <p className="sim-grande"><span className="numero">{numero(animado, 2)}</span><span className="unidade">€</span></p>
            <p className="sim-grande-nota">{numero(lado * 100, 0)} % do salário líquido de {euros(r.liquidoSalario)}. {REGRA[r.limite]}</p>
          </div>
          <div className="smt-regua">
            <span className="smt-regua-cheia" style={{ width: `${(r.valor / max) * 100}%` }} aria-hidden="true" />
            {marcas.map((m) => (
              <span key={m.id} className="smt-marca" data-decide={r.limite === m.id || undefined} style={{ left: `${(m.valor / max) * 100}%` }} data-dica={`${m.nome}: ${euros(m.valor)}${r.limite === m.id ? "\nRegra que determina o valor" : ""}`} />
            ))}
          </div>
          <ul className="smt-regras">{marcas.map((m) => <li key={m.id} data-decide={r.limite === m.id || undefined}><span>{m.nome}</span><strong>{euros(m.valor)}</strong></li>)}</ul>
          <div className="smt-tempo">
            <p><strong>{r.dias} dias</strong>{fim && <>, até {MESES[fim.getMonth()]} de {fim.getFullYear()} se começar hoje</>}. {r.diasExtra > 0 && <>São {r.diasBase} dias pela idade e pelos descontos, mais {r.diasExtra} pelos anos de carreira.</>}</p>
            <ol aria-label={`${nMeses} meses de subsídio`}>
              {Array.from({ length: nMeses }, (_, k) => {
                const m = hoje ? new Date(hoje.getFullYear(), hoje.getMonth() + k, 1) : null, parte = Math.min(1, r.dias / 30 - k);
                return <li key={k} data-extra={k * 30 >= r.diasBase || undefined} style={{ "--k": parte, "--i": k } as React.CSSProperties} data-dica={`${m ? `${MESES[m.getMonth()]} de ${m.getFullYear()}` : `Mês ${k + 1}`}: ${euros(r.valor * parte)}\nJá recebidos: ${euros((r.valor / 30) * Math.min(r.dias, (k + 1) * 30), 0)}`} />;
              })}
            </ol>
            <p className="sim-ajuda">Cada quadrado é um mês. No total, {euros(r.total, 0)}.</p>
          </div>
        </>) : <p className="sim-frase">Com menos de 12 meses de descontos nos últimos dois anos não há direito ao subsídio de desemprego. Com pelo menos 180 dias no último ano pode haver direito ao <strong>subsídio social de desemprego</strong>, que depende do rendimento do agregado.</p>}
      </div>
    </div>
  );
}

/** A tabela da duração, para a página. */
export function TabelaDuracao() {
  const nomes = ["Menos de 30 anos", "30 a 39 anos", "40 a 49 anos", "50 anos ou mais"];
  const max = 540 + 4 * 60;
  return (
    <div className="smt-duracao">
      <div className="smt-duracao-topo" aria-hidden="true"><span /><span>Até 15 meses de descontos</span><span>15 a 23 meses</span><span>24 meses ou mais</span></div>
      {DURACAO_SD.map((d, i) => (
        <div key={d.ate} className="smt-duracao-linha">
          <strong>{nomes[i]}</strong>
          {d.dias.map((n, k) => (
            <span key={k} data-dica={`${nomes[i]}, ${["até 15 meses", "15 a 23 meses", "24 meses ou mais"][k]}: ${n} dias\nMais ${d.extra} dias por cada 5 anos de descontos nos últimos 20`}>
              <span className="smt-duracao-barra" aria-hidden="true"><i style={{ width: `${(n / max) * 100}%` }} /><em style={{ width: `${((4 * d.extra) / max) * 100}%` }} /></span>
              <small className="smt-duracao-meses">{["Até 15 meses de descontos", "15 a 23 meses", "24 meses ou mais"][k]}</small>
              <b>{n} dias</b><small>mais {d.extra} por cada 5 anos</small>
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
