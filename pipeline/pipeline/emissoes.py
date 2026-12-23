"""Emissões das instalações portuguesas no Comércio Europeu de Licenças de Emissão (Comissão Europeia, Registo da União).

O ficheiro de cada abril traz as emissões verificadas de cada instalação e companhia aérea desde 2008. O lugar de cada uma está em
LUGARES, com as coordenadas do inventário da APA (instalações abrangidas pelo CELE) ou da localidade.
Saída: data/temas/emissoes.json.
"""

from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from pathlib import Path

import httpx

from .folhas import Livro
from .rede import USER_AGENT

SAIDA = Path(__file__).resolve().parents[2] / "data" / "temas" / "emissoes.json"
PAGINA = "https://climate.ec.europa.eu/eu-action/eu-emissions-trading-system-eu-ets/union-registry_en"
SETORES = {
    "energia": ("Eletricidade e calor", {1, 20}), "refinacao": ("Refinação de petróleo", {2, 21}), "cimento": ("Cimento e cal", {6, 29, 30}), "ceramica": ("Cerâmica", {8, 32}), "vidro": ("Vidro", {7, 31, 33}),
    "papel": ("Pasta e papel", {9, 35, 36}), "metal": ("Aço e metais", {3, 4, 5, 22, 23, 24, 25, 26, 27, 28}), "quimica": ("Química e outros", {34, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 99}),
    "aviacao": ("Aviação", {10}), "maritimo": ("Transporte marítimo", {50}),
}


# Onde fica cada instalação, pelo número no Registo da União: (concelho, latitude, longitude). Fazia-se pelo nome mais parecido e punha a central de Sines
# em Constância; agora cada uma foi vista à mão e os testes confirmam que o ponto cai no concelho. Uma instalação nova fica sem lugar até entrar aqui.
# Coordenadas do inventário da APA das instalações do comércio de licenças (vw_cele20141225):
LUGARES: dict[int, tuple[str, float, float]] = {
    2: ("Torres Vedras", 39.186, -9.2668), 3: ("Almada", 38.6781, -9.1833), 5: ("Seixal", 38.6279, -9.0739), 6: ("Lousã", 40.1034, -8.2497),
    8: ("Espinho", 40.9812, -8.6168), 10: ("Anadia", 40.4787, -8.4357), 12: ("Pombal", 39.833, -8.7156), 15: ("Santarém", 39.4545, -8.8466),
    17: ("Águeda", 40.5039, -8.4449), 18: ("Porto de Mós", 39.5852, -8.8952), 22: ("Porto de Mós", 39.5913, -8.8639), 23: ("Abrantes", 39.466, -8.112),
    24: ("Figueira da Foz", 40.0588, -8.8572), 25: ("Vila Franca de Xira", 38.8554, -9.065), 31: ("Pombal", 39.94, -8.6576), 34: ("Águeda", 40.5437, -8.4353),
    35: ("Vila Franca de Xira", 38.9187, -9.0184), 37: ("Aveiro", 40.5911, -8.6133), 38: ("Santarém", 39.4476, -8.8475), 39: ("Sines", 37.9639, -8.8001),
    42: ("Estarreja", 40.7739, -8.5741), 44: ("Santa Maria da Feira", 40.9957, -8.5855), 47: ("Matosinhos", 41.2136, -8.6266), 50: ("Leiria", 39.848, -8.8266),
    51: ("Figueira da Foz", 40.1431, -8.8176), 53: ("Figueira da Foz", 40.0536, -8.8736), 55: ("Santa Maria da Feira", 40.9662, -8.5749),
    58: ("Marinha Grande", 39.7545, -8.9306), 59: ("Loures", 38.8438, -9.0799), 60: ("Tomar", 39.647, -8.4049), 62: ("Santa Maria da Feira", 40.9812, -8.5833),
    63: ("Vila Franca de Xira", 38.8809, -9.0503), 64: ("Estarreja", 40.8007, -8.5721), 65: ("Matosinhos", 41.2259, -8.6958), 67: ("Porto de Mós", 39.5922, -8.8882),
    69: ("Águeda", 40.5432, -8.4467), 71: ("Chaves", 41.7237, -7.4672), 72: ("Machico", 32.7447, -16.723), 74: ("Estarreja", 40.781, -8.5744),
    76: ("Benavente", 39.0031, -8.8005), 77: ("Estarreja", 40.779, -8.5858), 78: ("Santarém", 39.2813, -8.739), 79: ("Vila Nova de Famalicão", 41.4431, -8.4625),
    81: ("Portalegre", 39.3202, -7.4454), 82: ("Santarém", 39.452, -8.7579), 86: ("Marinha Grande", 39.7367, -8.9197), 87: ("Matosinhos", 41.2019, -8.7106),
    91: ("Loures", 38.8591, -9.1276), 92: ("Santo Tirso", 41.3426, -8.4887), 93: ("Loures", 38.8565, -9.0684), 95: ("Alenquer", 39.0115, -8.9503),
    96: ("Silves", 37.1643, -8.2619), 99: ("Setúbal", 38.5087, -8.8432), 100: ("Sines", 37.9306, -8.807), 101: ("Santa Maria da Feira", 40.9696, -8.6004),
    103: ("Vizela", 41.3877, -8.2583), 105: ("Setúbal", 38.4933, -8.8082), 108: ("Setúbal", 38.4917, -8.8122), 109: ("Porto", 41.1722, -8.6428),
    110: ("Guimarães", 41.4432, -8.368), 112: ("Torres Vedras", 39.1925, -9.1782), 115: ("Cadaval", 39.1945, -9.1773), 117: ("Angra do Heroísmo", 38.6867, -27.1986),
    118: ("Entroncamento", 39.4659, -8.48), 120: ("Gondomar", 41.0696, -8.4611), 121: ("Ourém", 39.7161, -8.5977), 122: ("Ourém", 39.7169, -8.6026),
    125: ("Leiria", 39.7013, -8.8724), 126: ("Oliveira do Bairro", 40.4967, -8.6065), 128: ("Torres Vedras", 39.1514, -9.2295),
    129: ("Torres Vedras", 39.1936, -9.1901), 130: ("Loulé", 37.1839, -8.0216), 131: ("Figueira da Foz", 40.0588, -8.8566), 134: ("Constância", 39.4716, -8.3318),
    138: ("Pombal", 39.981, -8.8522), 140: ("Seixal", 38.6299, -9.0822), 141: ("Viseu", 40.6365, -7.8281), 142: ("Torres Novas", 39.493, -8.6111),
    145: ("Aveiro", 40.6846, -8.5898), 146: ("Santo Tirso", 41.347, -8.4753), 147: ("Vila Verde", 41.5891, -8.5094), 148: ("Coruche", 38.9343, -8.5024),
    150: ("Sesimbra", 38.5024, -9.1213), 152: ("Oliveira do Bairro", 40.5062, -8.6187), 156: ("Barcelos", 41.523, -8.6253), 157: ("Torres Novas", 39.503, -8.6135),
    164: ("Torres Novas", 39.4615, -8.5456), 168: ("Figueira da Foz", 40.1877, -8.782), 169: ("Arganil", 40.2681, -7.9802), 170: ("Marinha Grande", 39.7235, -8.9291),
    171: ("Maia", 41.2575, -8.5544), 180: ("Mortágua", 40.4084, -8.2478), 183: ("Leiria", 39.6864, -8.9037), 185: ("Marinha Grande", 39.7433, -8.929),
    187: ("Seixal", 38.6092, -9.0726), 188: ("Leiria", 39.6809, -8.8991), 191: ("Viana do Castelo", 41.7037, -8.7124), 192: ("Viana do Castelo", 41.6858, -8.7007),
    193: ("Montijo", 38.7035, -8.7212), 194: ("Porto Santo", 33.0641, -16.3123), 195: ("Funchal", 32.6449, -16.9461), 198: ("Amadora", 38.7537, -9.2189),
    199: ("Nelas", 40.5502, -7.8398), 200: ("Nelas", 40.5514, -7.8392), 201: ("Vila Franca de Xira", 38.9238, -9.0097), 202: ("Loulé", 37.1343, -8.0976),
    203: ("Coimbra", 40.2929, -8.4195), 204: ("Figueira da Foz", 40.1792, -8.9062), 206: ("Sines", 37.984, -8.8322), 213: ("Almeirim", 39.1905, -8.6386),
    214: ("Silves", 37.1555, -8.3003), 216: ("Praia da Vitória", 38.716, -27.0935), 219: ("Torres Vedras", 39.1514, -9.2295),
    220: ("Santa Maria da Feira", 40.9793, -8.6041), 221: ("Santa Maria da Feira", 40.9802, -8.6008), 223: ("Águeda", 40.5403, -8.4477),
    227: ("Sintra", 38.7702, -9.333), 231: ("Alcobaça", 39.6572, -8.987), 232: ("Barcelos", 41.5292, -8.6661), 234: ("Tábua", 40.3412, -7.966),
    235: ("Pombal", 39.8887, -8.6642), 236: ("Pombal", 39.8896, -8.6624), 240: ("Águeda", 40.5191, -8.4486), 241: ("Azambuja", 39.0597, -8.8852),
    243: ("Águeda", 40.6114, -8.47), 246: ("Palmela", 38.5671, -8.7129), 247: ("Matosinhos", 41.2259, -8.6958), 248: ("Ferreira do Alentejo", 37.9923, -8.2626),
    249: ("Mora", 38.9509, -8.1458), 250: ("Vila Franca de Xira", 38.979, -8.9587), 251: ("Vila do Conde", 41.2957, -8.6954),
    253: ("Vila Nova de Famalicão", 41.3582, -8.5303), 259: ("Sines", 37.9705, -8.8504), 263: ("Figueira da Foz", 40.1242, -8.7744),
    269: ("Santo Tirso", 41.3781, -8.4048), 270: ("Santo Tirso", 41.3471, -8.475), 272: ("Loures", 38.8224, -9.0682), 273: ("Sines", 37.9841, -8.8326),
    275: ("Cartaxo", 39.0985, -8.8012), 277: ("Setúbal", 38.4937, -8.806), 282: ("Pombal", 39.9442, -8.652), 284: ("Setúbal", 38.4968, -8.8027),
    285: ("Vila Velha de Ródão", 39.6732, -7.6728), 290: ("Barreiro", 38.6781, -9.0504), 291: ("Abrantes", 39.4689, -8.111),
    292: ("Oliveira de Azeméis", 40.8397, -8.4835), 294: ("Figueira da Foz", 40.0856, -8.8507), 296: ("Sines", 37.9795, -8.8206), 297: ("Alcochete", 38.7213, -8.917),
    201920: ("Vila Nova de Famalicão", 41.425, -8.4346), 205231: ("Torres Vedras", 39.1925, -9.1782), 210683: ("Aveiro", 40.6846, -8.5898),
}
# As que não estão nesse inventário, ou que lá têm o ponto da sede, ao nível da localidade:
LUGARES |= {
    104: ("Almada", 38.681, -9.172), 137: ("Vila Franca de Xira", 38.88, -9.08), 184: ("Setúbal", 38.4945, -8.938), 186: ("Vila Nova de Gaia", 41.105, -8.56),
    189: ("Vila Velha de Ródão", 39.65, -7.675), 210: ("Lisboa", 38.77, -9.098), 215: ("Horta", 38.55, -28.66), 217: ("Ponta Delgada", 37.7812, -25.6137),
    218: ("São Roque do Pico", 38.53, -28.32), 252: ("Ribeira Grande", 37.82, -25.53), 295: ("Ponta Delgada", 37.75, -25.68), 203314: ("Palmela", 38.58, -8.92),
    203829: ("Estarreja", 40.77, -8.57), 205023: ("Barreiro", 38.677, -9.055), 205024: ("Covilhã", 40.27, -7.49), 205074: ("Aveiro", 40.65, -8.615),
    205076: ("Anadia", 40.455, -8.455), 205077: ("Ílhavo", 40.595, -8.66), 205078: ("Águeda", 40.55, -8.485), 205083: ("Águeda", 40.55, -8.485),
    205102: ("Aveiro", 40.65, -8.615), 205123: ("Anadia", 40.42, -8.455), 205127: ("Barcelos", 41.585, -8.555), 205147: ("Pombal", 39.84, -8.71),
    205168: ("Anadia", 40.435, -8.45), 205169: ("Aveiro", 40.585, -8.585), 205178: ("Ílhavo", 40.595, -8.66), 205186: ("Aveiro", 40.65, -8.615),
    205188: ("Oliveira do Bairro", 40.5, -8.6), 205189: ("Figueira da Foz", 40.07, -8.85), 205195: ("Mealhada", 40.378, -8.45),
    205196: ("Santa Maria da Feira", 40.99, -8.53), 205242: ("Oliveira do Bairro", 40.515, -8.505), 205284: ("Oliveira do Bairro", 40.515, -8.505),
    205390: ("Leiria", 39.75, -8.78), 205533: ("Oliveira do Bairro", 40.515, -8.505), 205551: ("Anadia", 40.42, -8.455), 205552: ("Mealhada", 40.38, -8.45),
    205553: ("Anadia", 40.42, -8.455), 205566: ("Oliveira do Bairro", 40.515, -8.505), 205572: ("Porto de Mós", 39.59, -8.863), 205623: ("Penacova", 40.33, -8.19),
    205629: ("Ílhavo", 40.635, -8.71), 205642: ("Figueira da Foz", 40.07, -8.85), 205653: ("Vila Franca de Xira", 38.862, -9.062), 205680: ("Sines", 37.97, -8.83),
    205803: ("Oliveira do Bairro", 40.515, -8.505), 205819: ("Sines", 37.979, -8.821), 205827: ("Braga", 41.57, -8.44), 205900: ("Ansião", 39.92, -8.36),
    206093: ("Estarreja", 40.775, -8.575), 206190: ("Oliveira do Bairro", 40.5, -8.605), 206198: ("Águeda", 40.53, -8.41), 206231: ("Condeixa-a-Nova", 40.11, -8.5),
    206288: ("Santarém", 39.278, -8.735), 207706: ("Viana do Castelo", 41.645, -8.745), 208842: ("Alcácer do Sal", 38.375, -8.5), 210093: ("Ourém", 39.62, -8.65),
    210095: ("Vila Velha de Ródão", 39.655, -7.672), 210678: ("Ílhavo", 40.6, -8.67), 212703: ("Oliveira do Bairro", 40.5, -8.605),
    226386: ("Figueira da Foz", 40.07, -8.85), 227602: ("Vila Franca de Xira", 38.862, -9.062), 228130: ("Sines", 37.95, -8.8), 229140: ("Pombal", 39.92, -8.63),
    232160: ("Leiria", 39.845, -8.8),
}


def situar(inst: list[dict]) -> list[str]:
    """Põe o concelho e as coordenadas em cada instalação fixa. Devolve as que ainda não têm lugar."""
    falta = []
    for i in inst:
        for c in ("l", "lat", "lon"):
            i.pop(c, None)
        if i["s"] in ("aviacao", "maritimo"):
            continue
        if onde := LUGARES.get(i["id"]):
            i["l"], i["lat"], i["lon"] = onde
        else:
            falta.append(f"{i['id']} {i['n']}")
    return falta


def gravar(d: dict) -> None:
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def recolher(forcar: bool = False) -> bool:
    h = {"User-Agent": USER_AGENT}
    pagina = httpx.get(PAGINA, timeout=60, headers=h, follow_redirects=True).raise_for_status().text
    fs = {m[2]: m[1] for m in re.finditer(r'href="([^"]*verified_emissions_(20\d\d)_en[^"]*\.xlsx)"', pagina)}
    ano = max(fs)
    url = "https://climate.ec.europa.eu" + fs[ano] if fs[ano].startswith("/") else fs[ano]
    antes = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    if not forcar and antes.get("url") == url:
        velho = json.dumps(antes["instalacoes"])
        situar(antes["instalacoes"])
        if json.dumps(antes["instalacoes"]) == velho:
            print("Emissões: sem ficheiro novo.")
            return False
        gravar(antes)
        print("Emissões: lugares das instalações corrigidos.")
        return True
    livro = Livro(httpx.get(url, timeout=300, headers=h, follow_redirects=True).raise_for_status().content)
    cab, cols, inst = None, {}, []
    for r in livro.linhas("data"):
        if cab is None:
            if r and r[0] == "REGISTRY_CODE":
                cab = r
                cols = {int(c[-4:]): i for i, c in enumerate(r) if isinstance(c, str) and c.startswith("VERIFIED_EMISSIONS_")}
            continue
        if not r or r[0] != "PT":
            continue
        r += [None] * (len(cab) - len(r))
        ident = int(float(re.sub(r"\D", "", str(r[3]).split(".")[0]) or 0))
        ativ = int(float(r[5] or 0))
        num = lambda x: round(float(x)) if isinstance(x, (int, float)) or (isinstance(x, str) and re.fullmatch(r"\d+(\.\d+)?", x)) else None  # noqa: E731
        serie = [num(r[cols[a]]) for a in sorted(cols)]
        if not any(serie):
            continue
        setor = next((k for k, (_, cods) in SETORES.items() if ativ in cods), "quimica")
        titular = re.sub(r"^\d+\s*-\s*", "", str(r[1]).strip())
        nome = titular if setor in ("aviacao", "maritimo") else re.sub(r"^\d+\s*-\s*", "", str(r[2]).strip())
        inst.append({"id": int(float(r[2])) if setor == "aviacao" and str(r[2]).replace(".", "").isdigit() else ident, "n": nome, "t": titular, "s": setor, "v": serie})
    anos = sorted(cols)
    falta = situar(inst)
    if len(inst) < 150:
        raise ValueError(f"só {len(inst)} instalações")
    inst.sort(key=lambda i: -((i["v"][-1] or 0) * 1e6 + sum(x or 0 for x in i["v"])))
    gravar({"anos": anos, "setores": {k: v[0] for k, v in SETORES.items()}, "instalacoes": inst, "fonte": "Comissão Europeia, Registo da União; Agência Portuguesa do Ambiente (localização)", "pagina": PAGINA, "url": url,
            "atualizado": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")})
    ult = [i for i in inst if i["v"][-1]]
    com = sum(i["v"][-1] for i in ult if "lat" in i)
    fixas = sum(i["v"][-1] for i in ult if i["s"] not in ("aviacao", "maritimo"))
    print(f"Emissões de {anos[-1]}: {len(ult)} de {len(inst)} com emissões, {sum(i['v'][-1] for i in ult) / 1e6:.2f} Mt; {com / fixas:.0%} das instalações fixas com localização. Sem lugar: {', '.join(falta) or 'nenhuma'}.")
    return True
