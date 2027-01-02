"use client";

/** A página dos exames nacionais: o nível de ensino e a disciplina escolhidos valem para todos os desenhos. */
import { useEffect, useState } from "react";

import { Seletor } from "@/components/Seletor";
import { enderecoAtual, guardarEndereco } from "@/lib/endereco";
import { type EscolaExames, type Exames as Dados, NIVEL, type NivelExame } from "@/lib/examesTipos";

import { Comparar } from "./Comparar";
import { Evolucao } from "./Evolucao";
import { Pauta } from "./Pauta";
import { Sala } from "./Sala";
import { Sexos } from "./Sexos";
import { Territorio } from "./Territorio";

export function Exames({ d, nomes, primeiras, frases }: { d: Dados; nomes: [string, string][]; primeiras: EscolaExames[]; frases: React.ReactNode }) {
  const [nivel, setNivel] = useState<NivelExame>("s"), [prova, setProva] = useState<Record<NivelExame, string>>({ s: NIVEL.s.principal, b: NIVEL.b.principal });
  // Sem escolha de quem lê, a sala mostra uma disciplina com a nota da escola no último ano: em Matemática A, a fonte só a tem até 2019
  const [escolheu, setEscolheu] = useState(false), x = d[nivel], c = prova[nivel];
  useEffect(() => {
    const u = new URLSearchParams(location.search), n: NivelExame = u.get("ensino") === "9" ? "b" : "s", p = u.get("exame");
    if (n === "b") setNivel("b");
    if (p && d[n].provas[p]) { setProva((t) => ({ ...t, [n]: p })); setEscolheu(true); }
  }, [d]);
  const guardar = (n: NivelExame, p: string) => { const u = enderecoAtual(); if (n === "b") u.searchParams.set("ensino", "9"); else u.searchParams.delete("ensino"); if (p === NIVEL[n].principal) u.searchParams.delete("exame"); else u.searchParams.set("exame", p); guardarEndereco(u); };
  const mudarNivel = (n: NivelExame) => { setNivel(n); guardar(n, prova[n]); }, mudar = (p: string) => { setEscolheu(true); setProva((t) => ({ ...t, [nivel]: p })); guardar(nivel, p); };
  // Nem todas as disciplinas têm todos os dados: cada desenho mostra a escolhida ou, se não a tiver, a principal
  const de = (l: string[]) => ({ prova: l.includes(c) ? c : NIVEL[nivel].principal, aoEscolher: mudar, opcoes: l.map((v) => ({ valor: v, rotulo: x.nomes[v] })).sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt")) });
  const todas = Object.keys(x.provas);
  return (
    <div className="exn">
      <div className="exn-comandos grandes" data-sem-imagem><Seletor legenda="Ensino" valor={nivel} onMudar={(v) => mudarNivel(v as NivelExame)} opcoes={[{ valor: "s", rotulo: "Secundário" }, { valor: "b", rotulo: "9.º ano" }]} /></div>
      <Comparar key={nivel} d={x} nivel={nivel} {...de(todas.filter((p) => x.provas[p].hist && x.provas[p].n >= 300))} />
      <Pauta d={x} nivel={nivel} prova={c} aoEscolher={mudar} />
      <Evolucao d={x} nivel={nivel} {...de(todas.filter((p) => (x.serie[p]?.filter((s) => s[2] !== null).length ?? 0) > 2))} />
      <Sala key={`sala-${nivel}`} d={x} nivel={nivel} {...de(Object.keys(x.interna))} {...(!escolheu && nivel === "s" && x.interna["702"] && { prova: "702" })} />
      <div className="exn-bloco"><Territorio d={x} nivel={nivel} aoNivel={mudarNivel} {...de(x.mapas)} nomes={nomes} primeiras={primeiras} minimo={d.minimo} /></div>
      <Sexos d={x} nivel={nivel} />
      {frases}
    </div>
  );
}
