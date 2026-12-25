/** Quem dirige uma organização, num círculo: a fotografia, se houver, com a bandeira do país no canto; quem ocupa o cargo e não tem fotografia aparece com as iniciais, e os anteriores com a bandeira. */
import { BandeiraPais } from "@/components/BandeiraPais";
import { creditoFoto, FOTOS, iniciais } from "@/lib/fotos";
import { FOTO_NATO } from "@/lib/organizacoesTipos";

export function Cara({ nome, pais, tamanho, atual = false }: { nome: string; pais: string; tamanho: number; atual?: boolean }) {
  const f = FOTOS[nome], src = f ? `/fotos/pessoas/${f.ficheiro}.webp` : FOTO_NATO[nome]?.src, credito = f ? creditoFoto(f) : FOTO_NATO[nome]?.credito;
  if (!src && !atual) return <span className="org-cara" data-bandeira="" style={{ "--tam": `${tamanho}px` } as React.CSSProperties}><BandeiraPais pais={pais} largura={tamanho} redonda /></span>;
  return (
    <span className="org-cara" style={{ "--tam": `${tamanho}px` } as React.CSSProperties} data-dica={credito}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img className="org-foto" src={src} alt={nome} width={tamanho} height={tamanho} decoding="async" /> : <span aria-hidden="true">{iniciais(nome)}</span>}
      <i aria-hidden="true"><BandeiraPais pais={pais} largura={Math.round(tamanho * 0.3)} redonda /></i>
    </span>
  );
}
