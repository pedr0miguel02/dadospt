/**
 * Desenhos SVG mais curtos. Os limites dos mapas (lib/mapaConcelhos.ts, lib/mapaDistritos.ts) estão
 * em coordenadas absolutas com uma casa decimal ("M269.2,190.9L267,189.2…"); em coordenadas relativas
 * ("M269.2 190.9l-2.2-1.7…") o mesmo desenho ocupa cerca de metade. Cada página de concelho leva vários
 * mapas, três vezes (no HTML, nos dados da página e no ficheiro de navegação), por isso conta.
 * O desenho fica igual: as diferenças calculam-se em décimas inteiras, sem acumular erros.
 */

function numero(decimas: number): string {
  const s = (decimas / 10).toString();
  if (s.startsWith("0.")) return s.slice(1);
  if (s.startsWith("-0.")) return `-${s.slice(2)}`;
  return s;
}

/** Junta números sem espaços onde não fazem falta ("-2.2-1.7", "1.7.3"). */
function juntar(partes: string[]): string {
  let r = "";
  let anterior = "";
  for (const p of partes) {
    if (!anterior) r += p;
    else if (p.startsWith("-") || (p.startsWith(".") && anterior.includes("."))) r += p;
    else r += ` ${p}`;
    anterior = p;
  }
  return r;
}

/** Converte um desenho só com M, L e Z em coordenadas absolutas; outro qualquer fica como está. */
export function compactar(d: string): string {
  if (!/^[MLZ\d\s,.-]+$/.test(d)) return d;
  const pedacos = d.match(/[MLZ]|-?\d*\.?\d+/g);
  if (!pedacos) return d;
  let saida = "";
  let px = 0;
  let py = 0;
  let cmd = "";
  let numeros: string[] = [];
  const fechar = () => { if (numeros.length) { saida += juntar(numeros); numeros = []; } };
  for (let i = 0; i < pedacos.length; i++) {
    const t = pedacos[i];
    if (t === "M" || t === "L" || t === "Z") {
      cmd = t;
      if (t === "Z") { fechar(); saida += "z"; }
      continue;
    }
    const x = Math.round(Number(t) * 10);
    const y = Math.round(Number(pedacos[++i]) * 10);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return d;
    if (cmd === "M") {
      fechar();
      saida += `M${juntar([numero(x), numero(y)])}l`;
      cmd = "L";
    } else {
      numeros.push(numero(x - px), numero(y - py));
    }
    px = x;
    py = y;
  }
  fechar();
  // "l" sem pontos a seguir (um M isolado) não é válido
  return saida.replace(/l(?=z|M|$)/g, "");
}
