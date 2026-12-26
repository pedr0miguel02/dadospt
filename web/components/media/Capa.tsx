/** A primeira página de um órgão, com o nome composto: papel, ecrã ou os dois, conforme o suporte do registo. Os canais de televisão com logótipo levam-no no ecrã. */
import { LogoCanal, temLogo } from "@/components/LogoCanal";
import { mhz, type Orgao } from "@/lib/comunicacaoSocial";

const semente = (n: string) => [...n].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 9973, 11);

export function Capa({ o, k = 0, onClick, dono, apertada }: { o: Orgao; k?: number; onClick?: () => void; dono?: string; apertada?: boolean }) {
  const s = semente(o.n), tipo = o.t === 1 || (o.t === 3 && o.k !== "Televisivo") ? "radio" : o.t === 2 || o.t === 3 ? "tv" : o.s === "Online" ? "ecra" : "papel", palavras = o.n.split(/[ \-/]+/), longa = Math.max(...palavras.map((p) => p.length)), corpo = Math.max(0.58, Math.min(1.34, 8.6 / Math.max(longa, Math.sqrt(o.n.length) * 1.75))), f = mhz(o.r);
  const linhas = [o.n, [o.k?.replace(/^Temático\s*[-–]?\s*/, "") || "", o.r && o.t === 0 ? o.r : f ? `${String(f).replace(".", ",")} MHz` : ""].filter(Boolean).join(", "), o.s ?? "", dono ? `Proprietário: ${dono}` : ""].filter(Boolean);
  return (
    <button type="button" className="cso-capa" data-c={tipo} data-e={s % 6} aria-pressed={apertada} onClick={onClick} data-dica={linhas.join("\n")} style={{ "--k": k % 24, "--b": corpo } as React.CSSProperties}>
      {tipo === "tv" && temLogo(o.n) ? <em><LogoCanal canal={o.n} fundo="claro" area={1700} largura={88} altura={34} /></em> : <b>{o.n}</b>}
      {tipo === "papel" || tipo === "ecra" ? <i aria-hidden="true" data-m={s % 4}><u /><u /><u /></i> : <span>{f ? String(f).replace(".", ",") : tipo === "tv" ? o.a ?? "Canal" : o.a === "Nacional" ? "Nacional" : "Internet"}</span>}
    </button>
  );
}
