"use client";

/** Uma barra de anos com botão de andar: arrasta-se, ou deixa-se correr, e os desenhos da secção mudam com ela. */
import { useEffect, useState } from "react";

import "./correr.css";

export function Correr({ anos, k, setK, ms = 900, rotulo = "Ano" }: { anos: (number | string)[]; k: number; setK: (k: number) => void; ms?: number; rotulo?: string }) {
  const [anda, setAnda] = useState(false), u = anos.length - 1;
  useEffect(() => { if (!anda) return; if (k >= u) { setAnda(false); return; } const t = setTimeout(() => setK(k + 1), ms); return () => clearTimeout(t); }, [anda, k, u, ms, setK]);
  return (
    <div className="crr" data-sem-imagem>
      <button type="button" onClick={() => { if (anda) setAnda(false); else { if (k >= u) setK(0); setAnda(true); } }} aria-label={anda ? "Parar" : "Ver os anos a passar"}>{anda ? <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="5" y="4" width="3.6" height="12" rx="1" /><rect x="11.4" y="4" width="3.6" height="12" rx="1" /></svg> : <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3.6v12.8L16.4 10z" /></svg>}</button>
      <input type="range" min={0} max={u} value={k} onChange={(e) => { setAnda(false); setK(Number(e.target.value)); }} aria-label={rotulo} aria-valuetext={String(anos[k])} style={{ "--p": `${u ? (k / u) * 100 : 0}%` } as React.CSSProperties} />
      <b>{anos[k]}</b>
    </div>
  );
}
