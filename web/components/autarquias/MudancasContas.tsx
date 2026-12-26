"use client";

/**
 * As rubricas que mais mudaram de um ano para o seguinte nas contas de uma câmara (ou de todas), em euros: o que
 * mais subiu e o que mais desceu. Compara-se até ao terceiro nível da classificação (o artigo), ou no último nível
 * que a rubrica tiver, para nada contar duas vezes. Usa o mesmo ficheiro que a árvore das contas.
 */
import { useEffect, useMemo, useRef, useState } from "react";

import { BolhasMudanca } from "@/components/graficos/BolhasMudanca";
import { Seletor } from "@/components/Seletor";
import { SeletorPeriodo } from "@/components/SeletorPeriodo";
import type { ContasDetalhe } from "@/lib/contasCamaras";
import { euros } from "@/lib/euros";

const FORA = new Set(["1600000000"]);
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const nivel = (c: string) => { let n = 5; while (n > 1 && c.slice(2 * (n - 1), 2 * n) === "00") n--; return n; };
const QUANTAS = 6;

/** Nomes que só se percebem com a rubrica de cima («Administração local: continente»). */
const VAGOS = /^(outr[oa]s?|p[úu]blicas?|privadas?|continente|estado|diversas?|regi[ãa]o aut[óo]noma.*|servi[çc]os e fundos aut[óo]nomos.*|fam[íi]lias)$/i;
const minuscula = (t: string) => (/^Regi/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));

interface Mudanca { codigo: string; nome: string; acima: string; antes: number; agora: number; diferenca: number }

function mudancas(d: ContasDetalhe, lado: "r" | "d", k: number): Mudanca[] {
  const vs = d[lado];
  const codigos = Object.keys(vs).filter((c) => !FORA.has(c));
  const comFilhos = new Set(codigos.filter((c) => nivel(c) > 1).map((c) => c.slice(0, 2 * (nivel(c) - 1)).padEnd(10, "0")));
  return codigos
    .filter((c) => nivel(c) === 3 || (nivel(c) < 3 && !comFilhos.has(c)))
    .map((c) => {
      const antes = vs[c][k - 1] ?? 0;
      const agora = vs[c][k] ?? 0;
      const nomeDe = (x: string) => maiuscula(d.nomes[lado][x] ?? x);
      // O caminho até à rubrica: o capítulo e o grupo
      const cima = Array.from({ length: nivel(c) - 1 }, (_, i) => nomeDe(c.slice(0, 2 * (i + 1)).padEnd(10, "0")));
      const proprio = nomeDe(c);
      const vago = VAGOS.test(proprio) && cima.length > 0;
      const nome = vago && proprio !== cima[cima.length - 1] ? `${cima[cima.length - 1]}: ${minuscula(proprio)}` : proprio;
      const caminho = (vago ? cima.slice(0, -1) : cima).filter((x) => x !== nome);
      return { codigo: c, nome, acima: caminho.join(" › "), antes, agora, diferenca: agora - antes };
    })
    .filter((m) => m.diferenca !== 0);
}

function Lista({ titulo, itens, sobe }: { titulo: string; itens: Mudanca[]; sobe: boolean }) {
  return (
    <div className="mu-coluna">
      <h3>{titulo}</h3>
      {itens.length === 0 ? <p className="ele-nota">Nenhuma rubrica.</p> : (
        <ol>
          {itens.map((m) => (
            <li key={m.codigo}>
              <span className="mu-nome">{m.nome}{m.acima && <small>{m.acima}</small>}</span>
              <span className="mu-dif"><span aria-hidden="true">{sobe ? "↑" : "↓"}</span> {euros(Math.abs(m.diferenca))}</span>
              <span className="mu-valores">de {euros(m.antes)} para {euros(m.agora)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function MudancasContas({ codigo }: { codigo: string }) {
  const [dados, setDados] = useState<ContasDetalhe | null>(null);
  const [erro, setErro] = useState(false);
  const [lado, setLado] = useState<"r" | "d">("d");
  const [ano, setAno] = useState<string | null>(null);
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    let vivo = true;
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      fetch(`/dados/contas/${codigo}.json`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((d: ContasDetalhe) => { if (vivo) setDados(d); })
        .catch(() => { if (vivo) setErro(true); });
    }, { rootMargin: "400px" });
    io.observe(el);
    return () => { vivo = false; io.disconnect(); };
  }, [codigo]);
  const anos = dados?.anos ?? [];
  const k = Math.max(1, ano ? anos.indexOf(ano) : anos.length - 1);
  const todas = useMemo(() => (dados ? mudancas(dados, lado, k) : []), [dados, lado, k]);
  const sobem = todas.filter((m) => m.diferenca > 0).sort((a, b) => b.diferenca - a.diferenca).slice(0, QUANTAS);
  const descem = todas.filter((m) => m.diferenca < 0).sort((a, b) => a.diferenca - b.diferenca).slice(0, QUANTAS);
  // No desenho, as rubricas que mudaram pelo menos meio por cento do que mudou a que mais mudou (as outras não se veriam)
  const bolhas = useMemo(() => {
    const max = Math.max(...todas.map((m) => Math.abs(m.diferenca)), 1);
    return todas.filter((m) => Math.abs(m.diferenca) >= max * 0.005).map((m) => ({ chave: m.codigo, nome: m.nome, onde: m.acima, antes: m.antes, agora: m.agora }));
  }, [todas]);
  return (
    <div ref={caixa} className="mu">
      {erro ? <p className="arv-espera">Não foi possível carregar as rubricas.</p> : !dados ? <p className="arv-espera">A carregar as rubricas…</p> : (
        <>
          <div className="arv-controlos">
            <Seletor legenda="Ver" valor={lado} opcoes={[{ valor: "d", rotulo: "Despesa" }, { valor: "r", rotulo: "Receita" }]} onMudar={(v) => setLado(v as "r" | "d")} />
            <SeletorPeriodo legenda="Ano" opcoes={anos.slice(1).map((a) => ({ valor: a, rotulo: a }))} valor={anos[k]} onMudar={setAno} />
          </div>
          <BolhasMudanca itens={bolhas} formatar={euros} rotulo={`As rubricas da ${lado === "d" ? "despesa" : "receita"} que mudaram de ${anos[k - 1]} para ${anos[k]}`} />
          <div className="mu-colunas">
            <Lista titulo={`Rubricas com maior subida de ${anos[k - 1]} para ${anos[k]}`} itens={sobem} sobe />
            <Lista titulo="Rubricas com maior descida" itens={descem} sobe={false} />
          </div>
        </>
      )}
    </div>
  );
}
