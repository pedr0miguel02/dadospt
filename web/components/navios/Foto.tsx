"use client";

/** A fotografia do navio escolhido, do Wikimedia Commons (web/api/navio.mjs), com o autor e a licença ao lado. A imagem vem do servidor deles e não fica no site. */
import { useEffect, useState } from "react";

interface Imagem { src: string; link: string; autor: string; licenca: string; endereco: string | null }
const vistas = new Map<string, Imagem | null>();

export function Foto({ imo, nome }: { imo: string; nome: string }) {
  const [f, setF] = useState<Imagem | null | undefined>(() => vistas.get(imo)), [pronta, setPronta] = useState(false);
  useEffect(() => {
    if (vistas.has(imo)) return;
    const c = new AbortController();
    fetch(`/fonte/navio/foto-${imo}.json`, { signal: c.signal }).then(async (r) => {
      if (!r.ok) throw new Error(String(r.status));
      const d = (await r.json()) as Partial<Imagem>, x = d.src && d.link && d.autor && d.licenca ? (d as Imagem) : null;
      vistas.set(imo, x); setF(x);
    }).catch(() => { if (!c.signal.aborted) setF(null); });
    return () => c.abort();
  }, [imo]);
  if (!f) return null;
  return (
    <figure className="nau-foto" data-sem-imagem="" data-pronta={pronta || undefined}>
      <a href={f.link} target="_blank" rel="noopener"><img src={f.src} width={500} height={300} alt={`O navio ${nome}`} onLoad={() => setPronta(true)} onError={() => { vistas.set(imo, null); setF(null); }} /></a>
      <figcaption>Fotografia de arquivo: {f.autor}, {f.endereco ? <a href={f.endereco} target="_blank" rel="noopener">{f.licenca}</a> : f.licenca}, <a href={f.link} target="_blank" rel="noopener">Wikimedia Commons</a></figcaption>
    </figure>
  );
}
