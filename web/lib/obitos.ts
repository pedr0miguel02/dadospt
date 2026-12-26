/** Lê data/temas/obitos.json. Só no servidor. */
import "server-only";

import { lerDados } from "./estradasDados";
import type { DadosObitos } from "./obitosTipos";

export const dadosObitos = () => lerDados<DadosObitos>("temas/obitos.json");
