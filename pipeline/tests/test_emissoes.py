"""Cada instalação tem de estar no concelho que diz: o ponto cai dentro do desenho do concelho no mapa do site."""
import json
import math
import re
from pathlib import Path

from pipeline import emissoes as m

LIB = Path(__file__).resolve().parents[2] / "web" / "lib"


def aneis(d: str) -> list[list[tuple[float, float]]]:
    r = []
    for parte in re.findall(r"M[^MZ]+Z?", d):
        n = [float(v) for v in re.findall(r"-?\d+(?:\.\d+)?", parte)]
        r.append(list(zip(n[0::2], n[1::2])))
    return r


def concelhos_do_continente():
    """Os desenhos dos concelhos e a passagem de latitude e longitude para eles (Mercator ajustada às pontas do continente, como em web/scripts/rotulos-concelhos.py)."""
    formas = {n: aneis(d) for c, n, d in re.findall(r'\{ codigo: "(\d+)", nome: "([^"]+)",(?: nomeCurto: "[^"]*",)? d: "([^"]+)"', (LIB / "mapaConcelhos.ts").read_text(encoding="utf-8")) if c < "2000"}
    t = re.search(r'"continente": \{"d": "([^"]+)", "proj": (\{[^}]+\})', (LIB / "mapaTempo.ts").read_text(encoding="utf-8"))
    p = json.loads(t.group(2))
    geo = [(p["lon0"] + (x - p["dx"]) / (p["k"] * p["escala"]), p["lat1"] - (y - p["dy"]) / p["escala"]) for r in aneis(t.group(1)) for x, y in r]
    lons, lats = [g[0] for g in geo], [g[1] for g in geo]
    xs, ys = zip(*(q for f in formas.values() for r in f for q in r))
    merc = lambda la: math.log(math.tan(math.pi / 4 + math.radians(la) / 2))  # noqa: E731
    escala = (max(ys) - min(ys)) / ((max(lats) - min(lats)) * 111.2)

    def xy(lat: float, lon: float) -> tuple[float, float]:
        return (min(xs) + (lon - min(lons)) / (max(lons) - min(lons)) * (max(xs) - min(xs)), min(ys) + (merc(max(lats)) - merc(lat)) / (merc(max(lats)) - merc(min(lats))) * (max(ys) - min(ys)))

    return formas, xy, escala


def distancia(f, x: float, y: float) -> float:
    """0 dentro da forma; fora, a distância à fronteira mais próxima."""
    dentro, perto = False, math.inf
    for r in f:
        for (x1, y1), (x2, y2) in zip(r, r[1:] + r[:1]):
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
                dentro = not dentro
            q = (x2 - x1) ** 2 + (y2 - y1) ** 2
            t = max(0, min(1, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / q)) if q else 0
            perto = min(perto, math.hypot(x - x1 - t * (x2 - x1), y - y1 - t * (y2 - y1)))
    return 0 if dentro else perto


def test_cada_instalacao_cai_no_seu_concelho():
    formas, xy, escala = concelhos_do_continente()
    longe = []
    for k, (concelho, lat, lon) in m.LUGARES.items():
        if lon < -10 or lat < 36:  # Açores e Madeira: outra caixa no mapa
            continue
        assert concelho in formas, concelho
        if (km := distancia(formas[concelho], *xy(lat, lon)) / escala) > 1.5:  # os desenhos são simplificados
            longe.append((k, concelho, round(km, 1)))
    assert longe == []


def test_os_maiores_no_sitio_certo_e_o_ficheiro_a_par_da_tabela():
    assert m.LUGARES[100][0] == "Sines" and m.LUGARES[23][0] == "Abrantes" and m.LUGARES[95][0] == "Alenquer"
    d = json.loads(m.SAIDA.read_text(encoding="utf-8"))
    antes = json.dumps(d["instalacoes"])
    falta = m.situar(d["instalacoes"])
    assert json.dumps(d["instalacoes"]) == antes
    assert len(falta) <= 5, falta


def test_uma_instalacao_nova_fica_sem_lugar():
    i = [{"id": 999999999, "n": "Central Termoeléctrica de Sines 2", "s": "energia", "l": "Constância", "lat": 1, "lon": 1}, {"id": 100, "n": "Companhia aérea", "s": "aviacao"}]
    assert m.situar(i) == ["999999999 Central Termoeléctrica de Sines 2"]
    assert "lat" not in i[0] and "lat" not in i[1]
