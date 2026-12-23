/** Os enfeites da árvore: cada tipo de despesa tem uma cor e uma forma, num quadrado de -1 a 1. */
import { CATEGORIAS_NATAL } from "@/lib/natalTipos";

export function Forma({ c }: { c: number }) {
  const { id, cor } = CATEGORIAS_NATAL[c], escuro = "rgba(6, 14, 32, 0.62)";
  if (id === "luzes") return <><circle r={1} fill={cor} opacity={0.28} /><path d="M-.26-.74h.52v.3h-.52z" fill="#8f9bb3" /><circle cy={0.1} r={0.7} fill={cor} /><path d="M-.36-.08A.5.5 0 0 1 .02-.4" fill="none" stroke="#fff" strokeWidth={0.13} strokeLinecap="round" opacity={0.85} /></>;
  if (id === "festas") return <path d="M0-1.06.28-.36 1.02-.33.45.14.64.86 0 .45-.64.86-.45.14-1.02-.33-.28-.36Z" fill={cor} stroke={cor} strokeWidth={0.16} strokeLinejoin="round" />;
  if (id === "cabazes") return <><path d="M-.62-.06C-.6-1.1.6-1.1.62-.06" fill="none" stroke={cor} strokeWidth={0.19} /><path d="M-.94-.12H.94L.66.72a.2.2 0 0 1-.19.14H-.47A.2.2 0 0 1-.66.72Z" fill={cor} /><path d="M-.74.2H.74M-.24-.08-.16.82M.24-.08.16.82" stroke={escuro} strokeWidth={0.1} /></>;
  if (id === "prendas") return <><rect x={-0.82} y={-0.56} width={1.64} height={1.42} rx={0.14} fill={cor} /><path d="M0-.56V.86M-.82-.02H.82" stroke="#fff" strokeWidth={0.2} opacity={0.88} /><path d="M0-.56C-.5-1.16-.8-.6 0-.56.8-.6.5-1.16 0-.56Z" fill="none" stroke="#fff" strokeWidth={0.16} opacity={0.88} /></>;
  if (id === "mesa") return <><path d="M-.84-.9v.5c0 .34.13.5.34.54V.88M-.5-.9v.96M-.16-.9v.5c0 .34-.13.5-.34.54" fill="none" stroke={cor} strokeWidth={0.2} strokeLinecap="round" strokeLinejoin="round" /><path d="M.42.88V-.9C.8-.72.95-.1.74.2H.42" fill={cor} stroke={cor} strokeWidth={0.2} strokeLinecap="round" strokeLinejoin="round" /></>;
  if (id === "divulgacao") return <><path d="M-.9-.3-.3-.34.72-.86V.86L-.3.34-.9.3Z" fill={cor} stroke={cor} strokeWidth={0.12} strokeLinejoin="round" /><path d="M-.52.36-.36.92" stroke={cor} strokeWidth={0.28} strokeLinecap="round" /></>;
  return <><circle r={0.92} fill={cor} /><path d="M-.5-.18A.6.6 0 0 1 .02-.58" fill="none" stroke="#fff" strokeWidth={0.14} strokeLinecap="round" opacity={0.9} /></>;
}
export const Icone = ({ c, t = 20 }: { c: number; t?: number }) => <svg className="nat-icone" viewBox="-1.12 -1.12 2.24 2.24" width={t} height={t} aria-hidden="true"><Forma c={c} /></svg>;
