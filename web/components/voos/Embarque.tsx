"use client";

/** Passageiros por país de destino: quantos passageiros voam entre ele e Portugal, em cada ano desde 1993 e em que meses. */
import { useMemo, useState } from "react";

import { BandeiraPais } from "@/components/BandeiraPais";
import { LinhaAnos } from "@/components/graficos/LinhaAnos";
import { TituloSeccao } from "@/components/TituloSeccao";
import { MESES, type PaisVoos } from "@/lib/voosTipos";
import { ListaEscolha } from "@/components/ListaEscolha";

const n0 = (v: number) => Math.round(v).toLocaleString("pt-PT", { useGrouping: "always" });

export function Embarque({ anos, paises, primeiroMes, ate, fonte }: { anos: string[]; paises: PaisVoos[]; /** O mês do calendário (0 a 11) em que começam os últimos doze meses. */ primeiroMes: number; ate: string; fonte: React.ReactNode }) {
  const u = anos.length - 1, fora = paises.filter((p) => p.iso !== "PT"), [iso, setIso] = useState(fora[0].iso), p = paises.find((x) => x.iso === iso)!, i = fora.indexOf(p), total = fora.reduce((s, x) => s + x.v[u], 0), i19 = anos.indexOf("2019"), muda = p.v[i19] > 0 ? Math.round((p.v[u] / p.v[i19] - 1) * 100) : null;
  // Os últimos doze meses com dados, para saber qual é o mais cheio
  const cheio = useMemo(() => { if (!p.meses) return null; const l = p.meses.slice(-12), k = l.indexOf(Math.max(...l)); return { k, l }; }, [p]);
  const barras = useMemo(() => Array.from({ length: 46 }, (_, j) => 1 + ((iso.charCodeAt(0) * (j + 3) + iso.charCodeAt(1) * (j * j + 1)) % 4)), [iso]);
  return (
    <section className="vo-embarque" aria-labelledby="vo-embarque">
      <TituloSeccao id="vo-embarque" ler={<>O número principal é o total de passageiros entre Portugal e esse país num ano, somando chegadas e partidas. A linha mostra todos os anos e as barras mostram os últimos doze meses.</>}>Passageiros por país de destino</TituloSeccao>
      <p className="vo-abre">Em {anos[u]}, {n0(total)} passageiros voaram entre Portugal e {fora.length} países.</p>
      <div className="vo-cartao-linha">
        <div className="vo-esquerda"><div className="vo-cartao" key={iso}>
          <div className="vo-corpo"><p className="vo-faixa">Cartão de embarque<svg viewBox="-13 -11 26 22" aria-hidden="true"><path d="M12 0c0-1-1.6-1.6-3-1.6H3.4L-2.4-10h-2.7l2.7 8.4h-5.2L-10-4.4h-2L-10.4 0-12 4.4h2l2.4-2.8h5.2L-5.1 10h2.7l5.8-8.4H9C10.4 1.6 12 1 12 0z" /></svg></p>
            <div className="vo-rota"><p><small>De</small><b>Portugal</b></p><i aria-hidden="true" /><p><small>Para</small><b>{p.nome}</b></p></div>
            <dl><div data-grande=""><dt>Passageiros em {anos[u]}</dt><dd>{n0(p.v[u])}</dd></div><div><dt>Lugar</dt><dd>{i + 1}.º de {fora.length}</dd></div>{muda !== null && <div><dt>Desde 2019</dt><dd>{muda > 0 ? "+" : muda < 0 ? "−" : ""}{Math.abs(muda)}&nbsp;%</dd></div>}<div><dt>Por dia</dt><dd>{n0(p.v[u] / 365)}</dd></div></dl></div>
          <div className="vo-talao" aria-hidden="true"><BandeiraPais pais={iso} largura={58} redonda /><span className="vo-codigo">{barras.map((b, j) => <i key={j} style={{ width: b }} />)}</span></div>
        </div>
      <div className="vo-graficos"><div><h3>{p.nome}: passageiros por ano</h3><LinhaAnos anos={anos} linhas={[{ nome: p.nome, valores: p.v.map((x) => x || null), cor: "var(--azulejo)" }]} formatar={n0} rotulo={`Passageiros entre Portugal e ${p.nome}, por ano`} altura={220} /></div>
        {cheio && <div><h3>Nos doze meses até {ate}: o mês com mais passageiros foi {MESES[(cheio.k + primeiroMes) % 12]}</h3><Meses l={cheio.l} primeiro={primeiroMes} /></div>}</div></div>
        <div className="vo-escolha" data-sem-imagem=""><ol>{fora.slice(0, 12).map((x) => <li key={x.iso}><button type="button" aria-pressed={x.iso === iso} onClick={() => setIso(x.iso)}><BandeiraPais pais={x.iso} largura={24} redonda /><span>{x.nome}</span><b>{n0(x.v[u] / 1000)} mil</b></button></li>)}</ol>
          <label><span>Outro país</span><ListaEscolha rotulo="Outro país" convite="Escolha um país" valor={fora.slice(12).some((x) => x.iso === iso) ? iso : ""} onEscolher={(v) => { if (v) setIso(v); }} opcoes={[...fora.slice(12)].sort((a, b) => a.nome.localeCompare(b.nome, "pt")).map((x) => ({ valor: x.iso, rotulo: x.nome }))} /></label></div>
      </div>
      <p className="org-fonte">{fonte}</p>
    </section>
  );
}
function Meses({ l, primeiro }: { l: number[]; primeiro: number }) {
  const m = Math.max(...l); return <div className="vo-meses">{l.map((v, j) => <div key={j} data-dica={`${MESES[(primeiro + j) % 12]}: ${n0(v)}`}><i style={{ "--v": v / m } as React.CSSProperties} /><small>{MESES[(primeiro + j) % 12][0]}<span>{MESES[(primeiro + j) % 12].slice(1, 3)}</span></small></div>)}</div>;
}
