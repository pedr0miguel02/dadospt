"""Os jovens e a casa: o que fazem os que vivem com os pais (Eurostat) e quantas famílias jovens são donas da casa (BCE).

- Eurostat, ilc_lvps09: dos jovens dos 25 aos 34 anos que vivem com os pais, quantos trabalham, estudam ou estão desempregados.
- BCE, Household Finance and Consumption Survey, quadro B3: famílias donas da residência principal, pela idade da pessoa de
  referência (16 a 34 anos). Usam-se a primeira vaga (2010) e a mais recente; um ficheiro por vaga, de três em três anos.

Saída: data/paises/jovens-casa.json.
"""

from __future__ import annotations

import io
import json
import re
import zipfile
from datetime import datetime, timedelta, timezone

from .contratos import RAIZ
from .rede import Cliente

SAIDA = RAIZ / "data" / "paises" / "jovens-casa.json"
EUROSTAT = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/ilc_lvps09"
BCE = "https://www.ecb.europa.eu/stats/ecb_surveys/hfcs/html/index.en.html"
SITUACOES = ("EMP_FT", "EMP_PT", "UNE", "EDUC", "INAC_OTH")
HORAS = 160


def situacoes(cliente: Cliente) -> dict[str, dict]:
    """{geo: {ano: [tempo inteiro, tempo parcial, desempregados, estudantes, outros]}}, só anos completos."""
    fora = {}
    for geo in ("PT", "EU27_2020"):
        por: dict[str, dict[str, float]] = {}
        for s in SITUACOES:
            d = json.loads(cliente.obter(EUROSTAT, params={"format": "JSON", "age": "Y25-34", "unit": "PC", "geo": geo, "wstatus": s}).texto)
            anos = {i: a for a, i in d["dimension"]["time"]["category"]["index"].items()}
            for k, v in (d.get("value") or {}).items():
                por.setdefault(anos[int(k)], {})[s] = v
        certos = {a: [v[s] for s in SITUACOES] for a, v in sorted(por.items()) if len(v) == len(SITUACOES)}
        fora[geo] = {a: v for a, v in certos.items() if 98.5 <= sum(v) <= 101.5}
    if len(fora["PT"]) < 10:
        raise ValueError(f"jovens em casa dos pais: só {len(fora['PT'])} anos de Portugal")
    return fora


def donos(conteudo: bytes) -> dict[str, float]:
    """O quadro B3: {país: % das famílias com pessoa de referência dos 16 aos 34 anos que são donas da casa}."""
    from .desemprego_registado import _xlsx

    with zipfile.ZipFile(io.BytesIO(conteudo)) as z:
        nome = next(n for n in z.namelist() if n.lower().endswith(".xlsx") and "OUTDATED" not in n.upper())
        folhas = _xlsx(z.read(nome), lambda n: n.startswith("B3"))
    g = next(iter(folhas.values()))
    cab = None
    for linha in g.linhas:
        t = [str(x or "").replace("\n", " ").strip() for x in linha]
        if "PT" in t and "DE" in t:
            cab = {i: ("EA" if c.lower() == "euro area" else c.replace("GR", "EL")) for i, c in enumerate(t) if re.fullmatch(r"[A-Z]{2}", c) or c.lower() == "euro area"}
        elif cab and "16-34" in t:
            r = {}
            for i, c in cab.items():
                try:
                    v = float(str(linha[i]).replace(",", "."))
                except (TypeError, ValueError):
                    continue
                if 0 <= v <= 100:
                    r[c] = round(v, 1)
            if len(r) < 14 or "PT" not in r:
                raise ValueError(f"famílias jovens donas da casa: só {len(r)} países")
            return r
    raise ValueError("famílias jovens donas da casa: não encontrei a linha dos 16 aos 34 anos no quadro B3")


def vagas(cliente: Cliente) -> dict[int, str]:
    t = cliente.obter(BCE).texto or ""
    return {int(m[2]): f"https://www.ecb.europa.eu{m[1]}" for m in re.finditer(r'href="(/home/pdf/research/hfcn/HFCS_Statistical_Tables_Wave_?(\d{4})[^"]*\.zip[^"]*)"', t)}


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    from .parlamento import _gravar

    agora = datetime.now(timezone.utc)
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if not forcar and antigo.get("verificado") and agora - datetime.strptime(antigo["verificado"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc) < timedelta(hours=HORAS):
        print("Os jovens e a casa: verificado há menos de uma semana.")
        return False
    cliente = cliente or Cliente(tempo_limite=60)
    novo = {"situacoes": situacoes(cliente), "donos": antigo.get("donos")}
    try:
        v = vagas(cliente)
        alvo = {min(v): v[min(v)], max(v): v[max(v)]}
        marca = {str(a): u for a, u in alvo.items()}
        if marca != (antigo.get("donos") or {}).get("ficheiros"):
            novo["donos"] = {"ficheiros": marca, "vagas": {str(a): donos(cliente.obter(u, tamanho_maximo=60 * 1024 * 1024).conteudo or b"") for a, u in sorted(alvo.items())}}
    except Exception as e:  # noqa: BLE001 - o BCE em baixo não para o Eurostat; fica a vaga anterior
        print(f"  famílias donas da casa (BCE): {str(e)[:160]}")
        if not novo["donos"]:
            raise
    hora = agora.strftime("%Y-%m-%dT%H:%M:%SZ")
    mudou = {k: antigo.get(k) for k in novo} != novo
    _gravar(SAIDA, {"fonte": "Eurostat e Banco Central Europeu", **novo, "atualizado": hora if mudou else antigo.get("atualizado"), "verificado": hora})
    print(f"Os jovens e a casa: até {max(novo['situacoes']['PT'])}, vagas do BCE {', '.join(novo['donos']['vagas'])}.")
    return mudou
