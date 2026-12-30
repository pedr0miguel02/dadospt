"use client";

/**
 * A fotografia do avião escolhido, do Planespotters.net (web/api/foto.mjs). A imagem vem sempre do servidor deles, sem ficar guardada no site,
 * com o nome do fotógrafo ao lado e a ligação para a página da fotografia.
 */
import { useEffect, useState } from "react";

interface Imagem { src: string; link: string; autor: string }
const vistas = new Map<string, Imagem | null>();

async function procurar(hex: string, sinal: AbortSignal): Promise<Imagem | null> {
  const r = await fetch(`/fonte/foto/${hex}.json`, { signal: sinal });
  if (!r.ok) throw new Error(String(r.status));
  const f = (await r.json()) as Partial<Imagem>;
  return f.src && f.link && f.autor ? { src: f.src, link: f.link, autor: f.autor } : null;
}

export function Foto({ hex, matricula, desenho }: { hex: string; matricula: string; desenho: React.ReactNode }) {
  const [f, setF] = useState<Imagem | null | undefined>(() => vistas.get(hex)), [pronta, setPronta] = useState(false);
  useEffect(() => {
    if (vistas.has(hex)) return;
    const c = new AbortController();
    procurar(hex, c.signal).then((x) => { vistas.set(hex, x); setF(x); }).catch(() => { if (!c.signal.aborted) setF(null); });
    return () => c.abort();
  }, [hex]);
  return (
    <figure className="ea-foto" data-sem-imagem="" data-estado={f === null ? "sem" : pronta ? "pronta" : "espera"}>
      <div>{desenho}{f && <a href={f.link} target="_blank" rel="noopener"><img src={f.src} width={420} height={280} alt={matricula ? `O avião com a matrícula ${matricula}` : "O avião"} onLoad={() => setPronta(true)} onError={() => setF(null)} /></a>}</div>
      <figcaption>{f ? <>Fotografia de arquivo deste avião: <a href={f.link} target="_blank" rel="noopener">©{"\u00a0"}{f.autor}, Planespotters.net</a></> : f === null ? "Sem fotografia deste avião" : "\u00a0"}</figcaption>
    </figure>
  );
}
