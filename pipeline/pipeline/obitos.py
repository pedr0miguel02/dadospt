"""Os óbitos de cada dia e o risco do frio e do calor (página /causas-de-morte).

SNS, Portal da Transparência:
- certificados de óbito de cada dia, da DGS (SICO). A data é a do registo do certificado pelo médico, que pode ser a do dia seguinte ao da morte.
  Atualizado uma vez por mês, com os dias todos do mês anterior. Há dois dias com muito poucos registos (14 de maio de 2019 e 12 de junho de 2026),
  compensados nos seguintes: foram falhas do registo;
- Índice FRIESA, do Instituto Ricardo Jorge: o efeito previsto do frio extremo na mortalidade em Lisboa e no Porto, de novembro a março;
- Índice ÍCARO, do Instituto Ricardo Jorge: o mesmo para o calor extremo, no continente, de maio a setembro.
Os dois índices são o aumento relativo de óbitos que o modelo prevê (0,5 = mais 50 %). Os dos últimos dias usam previsões e podem mudar.
Saída: data/temas/obitos.json.
"""

from __future__ import annotations

import json
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "obitos.json"
API = "https://transparencia.sns.gov.pt/api/explore/v2.1/catalog/datasets/{}/exports/json"
PAGINA = "https://transparencia.sns.gov.pt/explore/dataset/{}/"
OBITOS, FRIO, CALOR = "evolucao-diaria-de-certificados-de-obito", "indice-friesa", "evolucao-diaria-do-indice-icaro"


def numero(v: object) -> float | None:
    try:
        return None if v in (None, "") else float(str(v).replace(",", "."))
    except ValueError:
        return None


def diaria(valores: dict[str, float | None]) -> dict:
    """Uma lista seguida de dias, do primeiro ao último; os dias sem valor ficam a null."""
    de, ate = date.fromisoformat(min(valores)), date.fromisoformat(max(valores))
    return {"desde": de.isoformat(), "valores": [valores.get((de + timedelta(days=i)).isoformat()) for i in range((ate - de).days + 1)]}


def recolher(forcar: bool = False, http: Cliente | None = None) -> bool:
    agora = datetime.now(timezone.utc)
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if antes and not forcar and agora - datetime.fromisoformat(antes["lido"].replace("Z", "+00:00")) < timedelta(hours=5):
        return False
    http = http or Cliente(tempo_limite=90)
    ler = lambda q: json.loads(http.obter(API.format(q), tamanho_maximo=10_000_000).texto)  # noqa: E731
    ob = {x["data_de_certificacao"][:10]: numero(x["no_de_certificados_de_obito_diarios"]) for x in ler(OBITOS) if x["data_de_certificacao"]}
    frio = {x["data"][:10]: x for x in ler(FRIO) if x["data"]}
    calor = {x["periodo"][:10]: numero(x["ii"]) for x in ler(CALOR) if x["periodo"]}
    o = diaria({k: None if v is None else int(v) for k, v in ob.items()})
    v = o["valores"]
    if len(v) < 4700 or sum(x is None for x in v) > 10 or max(x or 0 for x in v) > 900 or sum(x is not None and x < 120 for x in v) > 5:
        raise ValueError(f"SNS: óbitos diários fora do normal ({len(v)} dias, {sum(x is None for x in v)} sem valor)")
    d = {
        "lido": agora.strftime("%Y-%m-%dT%H:%MZ"), "fonte": "SNS, Portal da Transparência (DGS e INSA)", "urls": {"obitos": PAGINA.format(OBITOS), "frio": PAGINA.format(FRIO), "calor": PAGINA.format(CALOR)},
        "obitos": o,
        "frio": {"lisboa": diaria({k: numero(x["lisboa"]) for k, x in frio.items()}), "porto": diaria({k: numero(x["porto"]) for k, x in frio.items()})},
        "calor": diaria(calor),
    }
    mudou = {k: x for k, x in d.items() if k != "lido"} != {k: x for k, x in antes.items() if k != "lido"}
    SAIDA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    return mudou
