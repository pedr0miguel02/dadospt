/** O mapa das forças no estrangeiro, desenhado na compilação: o Atlântico, a Europa e a África, com a mesma área em todo o lado. */
import "server-only";

import { geoAzimuthalEqualArea, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { feature, merge } from "topojson-client";
import type { GeometryCollection } from "topojson-specification";

import { LUGARES, raioDefesa } from "./defesa";
import { MUNDO } from "./mapaMundo";

export const VISTA_DEFESA: [number, number] = [1000, 780];
export function mapaDefesa(): { terra: string; portugal: string; pontos: { x: number; y: number }[] } {
  const col = MUNDO.objects.paises as unknown as GeometryCollection, m = MUNDO as never, [w, h] = VISTA_DEFESA;
  const proj = geoAzimuthalEqualArea().rotate([15, -20, 0]).scale(440).translate([w / 2, h / 2]).clipExtent([[-20, -20], [w + 20, h + 20]]).precision(0.5), risca = geoPath(proj).digits(1);
  const terra = risca(merge(m, col.geometries.filter((g) => g.id !== "PT") as never) as unknown as GeoPermissibleObjects) ?? "", pt = col.geometries.find((g) => g.id === "PT");
  // Os círculos que ficariam uns em cima dos outros afastam-se só o necessário para se verem
  const pontos = LUGARES.map((l) => { const [x, y] = proj([l.lon, l.lat])!; return { x, y, r: raioDefesa(l.m.reduce((s, q) => s + q[2], 0)) + 1.5 }; });
  for (let volta = 0; volta < 200; volta++) for (const a of pontos) for (const b of pontos) { if (a === b) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, falta = a.r + b.r - d; if (falta > 0) { const f = falta / 2 / d; a.x -= dx * f; a.y -= dy * f; b.x += dx * f; b.y += dy * f; } }
  return { terra, portugal: (pt && risca(feature(m, pt as never) as unknown as GeoPermissibleObjects)) ?? "", pontos: pontos.map(({ x, y }) => ({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 })) };
}
