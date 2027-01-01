/** A biblioteca 3D não traz tipos; só se usa em components/semAbrigo/Blocos.tsx. */
declare module "three";
declare module "three/examples/jsm/libs/fflate.module.js" { export function gunzipSync(b: Uint8Array): Uint8Array; }
