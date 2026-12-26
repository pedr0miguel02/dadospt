// O motivo em português das notificações do RASFF (lib/alertasMotivos.ts), com descrições reais da fonte.
import assert from "node:assert/strict";
import { test } from "node:test";

import { juntar, motivosDe } from "../lib/alertasMotivos.ts";

const CASOS = [
  ["Undeclared egg in chocolate confectionery multipacks", "Ovo não indicado no rótulo"],
  ["undeclared egg and mustard in dressing honing Mosterd", "Ovo e mostarda não indicados no rótulo"],
  ["undeclared presence of allergens in peanut butter from the Netherlands", "Alergénio não indicado no rótulo"],
  ["Undeclared allergens: peanuts, milk and mustard in beef croquette", "Vários alergénios não indicados no rótulo"],
  ["Presence of heavy metals (cadmium and lead) in a glass cup from China via Denmark", "Cádmio e chumbo"],
  ["Foreign bodies (glass dust) in food supplement capsules from France", "Fragmentos de vidro"],
  ["Risk of overdose of nicotinic acid by consuming food supplement from Germany", undefined],
  ["Casings of Sus scrofa (pig)", undefined],
  ["Unauthorised substance ethylene oxide in spice mix", "Óxido de etileno"],
];

test("o motivo é o que a descrição diz, e só esse", () => {
  for (const [descricao, motivo] of CASOS) assert.equal(juntar(motivosDe(descricao)), motivo, descricao);
});
