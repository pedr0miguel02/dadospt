/** Peças comuns da página do Parlamento Europeu: as iniciais de um eurodeputado com o símbolo do partido e a régua com a média. */
import { SimboloGrupo } from "@/components/parlamento/SimboloGrupo";
import { iniciaisMep, partidoPE, type SiglaPT } from "@/lib/europeu";

export function Retrato({ nome, partido, foto, tamanho = 44, simbolo = true }: { nome: string; partido: SiglaPT; foto?: string; tamanho?: number; simbolo?: boolean }) {
  const p = partidoPE(partido);
  return (
    <span className="eur-retrato" data-foto={foto ? "" : undefined} style={{ "--tam": `${tamanho}px`, "--cor": p.escuro } as React.CSSProperties} aria-hidden="true">
      {iniciaisMep(nome)}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {foto && <img className="eur-foto" src={foto} alt="" width={tamanho} height={tamanho} loading="lazy" decoding="async" />}
      {simbolo && <i><SimboloGrupo sigla={p.gp} altura={Math.round(Math.min(tamanho, 72) * (foto ? 0.22 : 0.27))} /></i>}
    </span>
  );
}

export function Simbolo({ partido, altura = 18 }: { partido: SiglaPT; altura?: number }) {
  return <span className="eur-simbolo" style={{ "--h": `${altura}px` } as React.CSSProperties}><SimboloGrupo sigla={partidoPE(partido).gp} altura={altura} /></span>;
}

/** Uma percentagem numa régua, com a média de todo o Parlamento marcada. */
export function Regua({ nome, valor, texto, media, dica }: { nome: string; valor: number; texto: string; media?: number; dica?: string }) {
  return (
    <div className="eur-regua" data-dica={dica}>
      <span>{nome}</span><b>{texto}</b>
      <i aria-hidden="true"><u style={{ width: `${valor}%` }} />{media !== undefined && <em style={{ left: `${media}%` }} />}</i>
    </div>
  );
}
