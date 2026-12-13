"""Os preços dos combustíveis em cada posto de abastecimento (Direção-Geral de Energia e Geologia).

A DGEG publica no portal "Preços dos Combustíveis Online" o preço que cada posto comunica, com a
data e a hora da última atualização. Condições de reutilização do portal: identificar a DGEG como
fonte, indicar a data e a hora da última atualização de cada preço e reproduzir a informação com
fidelidade. Por isso os preços entram tal e qual (três casas decimais), cada um com a sua data, e
os nomes dos combustíveis são os da DGEG. Não se calculam médias.

Lê-se em todas as recolhas, porque os postos comunicam preços novos ao longo do dia. O ficheiro
tem um posto por linha, para que o histórico do repositório guarde só as linhas que mudam.

Saída: data/autarquias/combustiveis.json.
"""

from __future__ import annotations

import json
import os
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "autarquias" / "combustiveis.json"
API = "https://precoscombustiveis.dgeg.gov.pt/api/PrecoComb/PesquisarPostos"
PAGINA = "https://precoscombustiveis.dgeg.gov.pt/"
POR_PAGINA = 5000
# Lê-se em todas as recolhas (6h17, 11h17, 14h17 e 19h17); as 2 horas só evitam repetir a leitura numa execução lançada à mão
HORAS = 2

# chave no site → (id da DGEG, nome da DGEG)
COMBUSTIVEIS = {
    "gasoleo": (2101, "Gasóleo simples"),
    "gasoleo_especial": (2105, "Gasóleo especial"),
    "gasolina95": (3201, "Gasolina simples 95"),
    "gasolina95_especial": (3205, "Gasolina especial 95"),
    "gasolina98": (3400, "Gasolina 98"),
    "gasolina98_especial": (3405, "Gasolina especial 98"),
    "gpl": (1120, "GPL Auto"),
}


def preco(texto) -> float | None:
    """"1,599 €" → 1.599."""
    m = re.search(r"(\d+)[,.](\d+)", str(texto or ""))
    return float(f"{m.group(1)}.{m.group(2)}") if m else None


def juntar(por_combustivel: dict[str, list[dict]], concelho) -> list[dict]:
    """Um registo por posto, com o preço e a data de cada combustível."""
    postos: dict[int, dict] = {}
    for chave, linhas in por_combustivel.items():
        for r in linhas:
            p = preco(r.get("Preco"))
            lat, lon = r.get("Latitude"), r.get("Longitude")
            if p is None or not r.get("Id") or lat is None or lon is None:
                continue
            x = postos.get(r["Id"])
            if x is None:
                mun, dist = (r.get("Municipio") or "").strip(), (r.get("Distrito") or "").strip()
                x = postos[r["Id"]] = {
                    "id": r["Id"],
                    "n": (r.get("Nome") or "").strip(),
                    "m": (r.get("Marca") or "").strip(),
                    "mor": (r.get("Morada") or "").strip(),
                    "loc": (r.get("Localidade") or "").strip(),
                    "cp": (r.get("CodPostal") or "").strip(),
                    "mun": mun,
                    "c": concelho(mun, dist) or "",
                    "lat": round(float(lat), 5),
                    "lon": round(float(lon), 5),
                    "p": {},
                }
            x["p"][chave] = [p, (r.get("DataAtualizacao") or "").strip()]
    return sorted(postos.values(), key=lambda x: x["id"])


def gravar(dados: dict, postos: list[dict]) -> None:
    """JSON com um posto por linha (diferenças pequenas no repositório)."""
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    cabeca = json.dumps(dados, ensure_ascii=False, separators=(",", ":"))[:-1]
    linhas = ",\n".join(json.dumps(p, ensure_ascii=False, separators=(",", ":")) for p in postos)
    tmp = SAIDA.with_suffix(".tmp")
    tmp.write_text(f'{cabeca},"postos":[\n{linhas}\n]}}\n', encoding="utf-8")
    os.replace(tmp, SAIDA)


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    from .financas_locais import Municipios

    agora = datetime.now(timezone.utc)
    if not forcar and SAIDA.exists():
        try:
            lido = datetime.strptime(json.loads(SAIDA.read_text(encoding="utf-8")).get("atualizado", ""), "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
            if agora - lido < timedelta(hours=HORAS):
                print(f"Combustíveis: lidos há menos de {HORAS} horas.")
                return False
        except ValueError:
            pass
    cliente = cliente or Cliente(tempo_limite=120)
    municipios = Municipios()
    por_combustivel: dict[str, list[dict]] = {}
    for chave, (ident, _) in COMBUSTIVEIS.items():
        linhas: list[dict] = []
        pagina = 1
        while True:
            d = json.loads(cliente.obter(API, params={"idsTiposComb": ident, "qtdPorPagina": POR_PAGINA, "pagina": pagina}, tamanho_maximo=8 * 1024 * 1024).texto)
            res = d.get("resultado") or []
            linhas += res
            total = int(res[0].get("Quantidade") or 0) if res else 0
            if not res or len(linhas) >= total or pagina >= 5:
                break
            pagina += 1
        por_combustivel[chave] = linhas
    postos = juntar(por_combustivel, municipios.codigo)
    if len(postos) < 1500:
        raise ValueError(f"Combustíveis: só {len(postos)} postos")
    sem = sum(1 for p in postos if not p["c"])
    gravar({
        "combustiveis": {k: v[1] for k, v in COMBUSTIVEIS.items()},
        "fonte": "Direção-Geral de Energia e Geologia, Preços dos Combustíveis Online",
        "url": PAGINA,
        "atualizado": agora.strftime("%Y-%m-%dT%H:%M:%SZ"),
    }, postos)
    print(f"Combustíveis: {len(postos)} postos ({sem} sem concelho identificado).")
    return True
