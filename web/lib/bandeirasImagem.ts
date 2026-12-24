/** Gerado por scripts/gerar-bandeiras.py: as bandeiras com brasões pesados, guardadas em WebP; as outras estão em SVG. */
const EM_IMAGEM = new Set("ad af afu arab as bm bn bo bt bz dg dm do eac ec es es-ga fj fk gb-nir gb-wls gs gt hr ht io ir je ky lk md me mp mt mx ni om pn pt-20 py r/ad r/af r/afu r/arab r/as r/aw r/bm r/bn r/bo r/bt r/bz r/dg r/dm r/do r/eac r/ec r/es r/es-ga r/fj r/fk r/gb-nir r/gs r/gt r/hr r/ht r/im r/io r/ir r/je r/ky r/lk r/md r/me r/mp r/mt r/mx r/ni r/om r/pn r/pt-20 r/py r/rs r/sa r/sh-ac r/sh-hl r/sh-ta r/sm r/sv r/sx r/tm r/un r/va r/vg rs sa sh-ac sh-hl sh-ta sm sv sx tm un va vg".split(" "));

/** O endereço da bandeira de um código ISO, em 4:3 ou quadrada (para os círculos). */
export function enderecoBandeira(iso: string, quadrada = false): string {
  const c = `${quadrada ? "r/" : ""}${iso.toLowerCase()}`;
  return `/bandeiras/mundo/${c}.${EM_IMAGEM.has(c) ? "webp" : "svg"}`;
}
