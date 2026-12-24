"""Ficha de cada Estado-membro da UE (página de cada país): capital, línguas oficiais, adesão à UE, moeda,
área do euro, espaço Schengen, superfície e população (Eurostat), sistema político, deputados no
Parlamento Europeu e presidências do Conselho da UE.

Fonte: as páginas de cada país no sítio oficial da União Europeia (european-union.europa.eu), em
português. Licença: CC BY 4.0, com indicação da fonte (Decisão 2011/833/UE da Comissão).

Também alguns números de cada país (Eurostat: idade mediana, nascimentos, centenários, noites de turistas
estrangeiros; data/paises/numeros.json) e os residentes por nacionalidade (Eurostat, migr_pop1ctz, população a 1 de janeiro): os portugueses
que vivem em cada país e os cidadãos de cada país que vivem em Portugal (data/paises/residentes.json).

    python -m pipeline paises [--forcar]     # verifica no máximo uma vez por semana
"""

from __future__ import annotations

import html
import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .rede import Cliente

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "data" / "paises" / "paises.json"
SAIDA_RESIDENTES = RAIZ / "data" / "paises" / "residentes.json"
SAIDA_NUMEROS = RAIZ / "data" / "paises" / "numeros.json"
SAIDA_REGIOES = RAIZ / "data" / "paises" / "regioes.json"
EUROSTAT_API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data"
# Números de cada país (Eurostat): conjunto de dados, filtros e o que é
NUMEROS = {
    "idade_mediana": ("demo_pjanind", {"indic_de": "MEDAGEPOP"}, "Idade mediana da população"),
    "nascimentos": ("demo_gind", {"indic_de": "LBIRTH"}, "Nados-vivos no ano"),
    "centenarios": ("demo_pjan", {"age": "Y_OPEN", "sex": "T", "unit": "NR"}, "Pessoas com 100 anos ou mais, a 1 de janeiro"),
    "dormidas_estrangeiros": ("tour_occ_ninat", {"c_resid": "FOR", "unit": "NR", "nace_r2": "I551-I553"}, "Noites de hóspedes estrangeiros em alojamento turístico"),
}
EUROSTAT = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/migr_pop1ctz"
BASE = "https://european-union.europa.eu/principles-countries-history/eu-countries"
DIAS_ENTRE_VERIFICACOES = 7

# Código do Eurostat → nome do país no endereço da página
PAGINAS = {
    "AT": "austria", "BE": "belgium", "BG": "bulgaria", "HR": "croatia", "CY": "cyprus", "CZ": "czechia", "DK": "denmark",
    "EE": "estonia", "FI": "finland", "FR": "france", "DE": "germany", "EL": "greece", "HU": "hungary", "IE": "ireland",
    "IT": "italy", "LV": "latvia", "LT": "lithuania", "LU": "luxembourg", "MT": "malta", "NL": "netherlands", "PL": "poland",
    "PT": "portugal", "RO": "romania", "SK": "slovakia", "SI": "slovenia", "ES": "spain", "SE": "sweden",
}
EXTENSO = {n: i for i, n in enumerate("zero um dois três quatro cinco seis sete oito nove dez onze doze treze catorze quinze dezasseis dezassete dezoito dezanove vinte".split())}
DATA = r"(\d{1,2}(?:\.º)? de [a-zç]+ de \d{4})"


def texto(pagina: str) -> str:
    """O texto da página, com « | » entre os elementos (para os campos não se colarem)."""
    s = re.sub(r"(?s)<(script|style).*?</\1>", "", pagina)
    t = html.unescape(re.sub(r"<[^>]+>", " | ", s))
    t = re.sub(r"\s+", " ", t)
    return re.sub(r"(?:\|\s*)+", "| ", t)


def limpar(t: str) -> str:
    t = re.sub(r"\s*\|\s*", " ", t)
    t = re.sub(r"\s+([.,;:)])", r"\1", t)
    t = re.sub(r"\(\s+", "(", t)
    return re.sub(r"\s+", " ", t).strip(" :")


def numero(t: str | None) -> int | None:
    return int(re.sub(r"\D", "", t)) if t and re.search(r"\d", t) else None


def ficha(pagina: str) -> dict:
    """Os campos da caixa de cada país. As páginas não têm todas o mesmo modelo («Panorâmica» ou «Dados
    gerais», «Superfície» ou «Dimensão geográfica»...), por isso cada campo procura-se até ao seguinte."""
    t = texto(pagina)
    i = t.find("| Capital |")
    if i < 0:
        raise ValueError("página sem a caixa do país")
    fim = t.find("Comércio e economia", i)
    bloco = t[i: fim if fim > 0 else i + 6000]
    plano = limpar(bloco)

    def campo(padrao: str, onde: str = plano) -> str | None:
        m = re.search(padrao, onde, flags=re.I)
        return m.group(1).strip() if m else None

    capital = campo(r"Capital: (.+?) Línguas? oficia")
    linguas = campo(r"Línguas? oficia(?:l|is) da UE: (.+?) (?:Estado-Membro da UE|Adesão à UE)")
    moeda_toda = campo(r"Moeda: (.+?) (?:Área do euro|Membro da área do euro|Schengen|Membro do espaço Schengen)") or ""
    m = re.match(r"(.+?\))\.?\s*(.*)$", moeda_toda) or re.match(r"(.+?)\.\s+(.*)$", moeda_toda)
    moeda, sobre_euro = (m.group(1), m.group(2)) if m else (moeda_toda, "")
    euro = campo(rf"(?:Área do euro: membro desde|Membro da área do euro desde) {DATA}")
    schengen = campo(r"(?:Schengen: |Membro do espaço Schengen )(.+?) (?:Números importantes|Números-chave)") or ""
    datas = re.findall(DATA, schengen)
    so_data = len(datas) == 1 and re.fullmatch(rf"(?:membro )?desde {DATA}\.?", schengen, flags=re.I)
    letras = "a-zçáàãâéêíóôõú"
    tipo = (
        campo(r"Sistema político \| [^|]*?(?:é|são) uma \| ([^|]+?) \|", bloco)
        or campo(rf"Sistema político [^.]*?(?:é|são) uma ([{letras} ]+?)(?: com| em que| dirigida| e |,|\.)")
        or campo(rf"Sistema político [^.]*? tem um (regime [{letras}]+)")
    )
    todo = limpar(t)
    pe = re.search(rf"(?:tem|têm) ([\d{letras}]+) (?:representantes|deputados|eurodeputados) no Parlamento Europeu", todo)
    p = todo.find("Datas das presidências")
    pres = []
    if p > 0:
        fim_p = todo.find("Comissão Europeia", p)
        for ini, ano in re.findall(r"\b(jan|jul)[a-z]*\.?\s*(?:a|-|–)\s*(?:jun|dez)[a-z]*\.?(?: de)? (\d{4})", todo[p: fim_p if fim_p > 0 else p + 1500], flags=re.I):
            pres.append(f"{'1.º' if ini.lower() == 'jan' else '2.º'} semestre de {ano}")
    maiuscula = lambda x: x[:1].upper() + x[1:] if x else x  # noqa: E731
    # O texto do sistema político (forma de governo e divisão do território), até «Comércio e economia»
    sp = todo.find("Sistema político")
    fim_sp = todo.find("Comércio e economia", sp)
    sistema_texto = None
    if sp > 0 and fim_sp > sp:
        sistema_texto = re.sub(r"\s*\|\s*", " ", todo[sp + len("Sistema político"): fim_sp]).strip(" |")
        sistema_texto = re.sub(r"\s+([,.;:)])", r"\1", re.sub(r"\(\s+", "(", sistema_texto))[:1200] or None
    plano_todo = re.sub(r"\s*\|\s*", " ", todo)
    # O comissário europeu do país (a frase muda de página para página)
    com = None
    for padrao, ordem in (
        (r"comissári[oa] europe(?:u|ia) (?:nomead|designad)[oa] p(?:or|el[oa]s?) [^.,]{1,40}? é ([^,.]{3,60}?)(?:,| que é) (?:que é )?(.+?)\.", (1, 2)),
        (r"membro da Comissão Europeia (?:nomead|designad)[oa] p(?:or|el[oa]s?) [^.,]{1,40}? é ([^,.]{3,60}?)(?:,| que é) (?:que é )?(.+?)\.", (1, 2)),
        (r"Comissão Europeia ([A-ZÀ-Ý][^,.]{3,60}?) é [oa] comissári[oa] europe(?:u|ia) (?:nomead|designad)[oa] p(?:or|el[oa]s?) [^,.]{1,40}, (.+?)\.", (1, 2)),
        (r"Comissão Europeia ([A-ZÀ-Ý][^,.]{3,60}?)\s*, (?:[oa] )?comissári[oa] europe(?:u|ia) (?:nomead|designad)[oa] p(?:or|el[oa]s?) [^,.]{1,40}, é (.+?)\.", (1, 2)),
    ):
        m = re.search(padrao, plano_todo)
        if m:
            com = (m.group(ordem[0]).strip(), m.group(ordem[1]).strip())
            break
    num = rf"(\d+|{'|'.join(sorted(EXTENSO, key=len, reverse=True))})"
    cese = re.search(rf"(?:tem|têm) {num} (?:representantes|membros) no Comité Económico e Social Europeu", plano_todo)
    cr = re.search(rf"(?:tem|têm) {num} (?:representantes|membros) no Comité das Regiões", plano_todo)
    lugares = lambda m: (int(m.group(1)) if m.group(1).isdigit() else EXTENSO.get(m.group(1))) if m else None  # noqa: E731
    return {
        "capital": capital.split(". ")[0].rstrip(".") if capital else None,
        "linguas": linguas[:1].lower() + linguas[1:] if linguas else None,
        "adesao": campo(rf"(?:Estado-Membro da UE|Adesão à UE): (?:desde )?{DATA}"),
        "moeda": maiuscula(moeda.strip()) or None,
        "euro": euro,
        "euro_texto": None if euro else (maiuscula(sobre_euro.strip()) or None),
        "schengen": datas[0] if so_data else None,
        "schengen_texto": None if so_data else (maiuscula(schengen.strip()) or None),
        "superficie": numero(campo(r"(?:Superfície|Dimensão geográfica): ([\d  .]+) km")),
        "populacao": numero(campo(r"População: ([\d  .]+)")),
        "ano_dados": numero(campo(r"dados de (\d{4}) relativos à dimensão")),
        "sistema": tipo,
        "sistema_texto": sistema_texto,
        "comissario": com[0] if com else None,
        "comissario_pasta": com[1] if com else None,
        "cese": lugares(cese),
        "comite_regioes": lugares(cr),
        "deputados_pe": (int(pe.group(1)) if pe.group(1).isdigit() else EXTENSO.get(pe.group(1).lower())) if pe else None,
        "presidencias": pres,
    }


def _ultimos(doc: dict, dimensao: str) -> dict[str, list]:
    """Do JSON-stat do Eurostat: para cada valor de `dimensao`, o último ano com valor ([ano, valor])."""
    ids, tam = doc["id"], doc["size"]
    cat = doc["dimension"][dimensao]["category"]["index"]
    tempos = doc["dimension"]["time"]["category"]["index"]
    passo = {d: 1 for d in ids}
    for i in range(len(ids) - 2, -1, -1):
        passo[ids[i]] = passo[ids[i + 1]] * tam[i + 1]
    valores = doc.get("value") or {}
    saida: dict[str, list] = {}
    for codigo, i in cat.items():
        for ano, j in sorted(tempos.items(), key=lambda x: x[1], reverse=True):
            v = valores.get(str(i * passo[dimensao] + j * passo["time"]))
            if v is not None:
                saida[codigo] = [ano, int(v) if float(v).is_integer() else float(v)]
                break
    return saida


def residentes(cliente: Cliente) -> dict:
    """Portugueses a viver em cada Estado-membro e cidadãos de cada Estado-membro a viver em Portugal."""
    comum = {"format": "JSON", "lang": "EN", "age": "TOTAL", "sex": "T", "unit": "NR", "sinceTimePeriod": "2015"}
    fora = cliente.obter(EUROSTAT, params={**comum, "citizen": "PT"})
    ca = cliente.obter(EUROSTAT, params={**comum, "geo": "PT"})
    no_pais = {k: v for k, v in _ultimos(json.loads(fora.texto), "geo").items() if k in PAGINAS and k != "PT"}
    em_portugal = {k: v for k, v in _ultimos(json.loads(ca.texto), "citizen").items() if k in PAGINAS and k != "PT"}
    if len(no_pais) < 10 or len(em_portugal) < 10:
        raise RuntimeError("Residentes por nacionalidade: resposta do Eurostat incompleta")
    return {
        "fonte": "Eurostat, Population on 1 January by age group, sex and citizenship (migr_pop1ctz)",
        "url": "https://ec.europa.eu/eurostat/databrowser/view/migr_pop1ctz/default/table?lang=pt",
        "portugueses_no_pais": dict(sorted(no_pais.items())),
        "do_pais_em_portugal": dict(sorted(em_portugal.items())),
    }


def numeros(cliente: Cliente) -> dict:
    """Alguns números de cada Estado-membro do Eurostat: idade mediana, nascimentos, centenários e noites de
    turistas estrangeiros (o último ano com valor de cada país)."""
    saida: dict = {"fonte": "Eurostat", "series": {}}
    for chave, (conjunto, filtros, nome) in NUMEROS.items():
        params = [("format", "JSON"), ("lang", "EN"), ("sinceTimePeriod", "2015"), *filtros.items(), *((("geo", g) for g in PAGINAS))]
        r = cliente.obter(f"{EUROSTAT_API}/{conjunto}", params=params)
        valores = {k: v for k, v in _ultimos(json.loads(r.texto), "geo").items() if k in PAGINAS}
        if len(valores) < 20:
            raise RuntimeError(f"Números dos países: {conjunto} com poucos países ({len(valores)})")
        saida["series"][chave] = {
            "nome": nome, "conjunto": conjunto,
            "url": f"https://ec.europa.eu/eurostat/databrowser/view/{conjunto}/default/table?lang=pt",
            "valores": dict(sorted(valores.items())),
        }
    return saida


def recolher(forcar: bool = False, cliente: Cliente | None = None) -> bool:
    antigo = json.loads(SAIDA.read_text(encoding="utf-8")) if SAIDA.exists() else {}
    agora = datetime.now(timezone.utc)
    visto = antigo.get("verificado")
    if not forcar and visto and agora - datetime.fromisoformat(visto.replace("Z", "+00:00")) < timedelta(days=DIAS_ENTRE_VERIFICACOES):
        print("Países da UE: verificados há menos de uma semana.")
        return False
    cliente = cliente or Cliente(tempo_limite=120)
    paises = dict(antigo.get("paises") or {})
    falhas = []
    for codigo, nome in PAGINAS.items():
        url = f"{BASE}/{nome}_pt"
        try:
            f = ficha(cliente.obter(url).texto)
        except Exception as e:  # noqa: BLE001 - um país em falha não apaga os outros
            falhas.append(f"{codigo}: {str(e)[:120]}")
            continue
        if not f["capital"] or not f["adesao"]:
            falhas.append(f"{codigo}: ficha incompleta")
            continue
        paises[codigo] = {**f, "url": url}
    for x in falhas:
        print(f"  países: {x}")
    if not paises:
        raise RuntimeError("Países da UE: nenhuma ficha lida")
    mudou = paises != antigo.get("paises")
    novo = {
        "fonte": "União Europeia, european-union.europa.eu (CC BY 4.0)",
        "paises": dict(sorted(paises.items())),
        "atualizado": agora.strftime("%Y-%m-%dT%H:%M:%SZ") if mudou else antigo.get("atualizado"),
        "verificado": agora.strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    SAIDA.parent.mkdir(parents=True, exist_ok=True)
    SAIDA.write_text(json.dumps(novo, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"Países da UE: {len(paises)} fichas{'' if mudou else ' (sem alterações)'}.")
    try:
        r = residentes(cliente)
        antigo_r = json.loads(SAIDA_RESIDENTES.read_text(encoding="utf-8")) if SAIDA_RESIDENTES.exists() else {}
        if {k: v for k, v in r.items()} != {k: v for k, v in antigo_r.items() if k != "verificado"}:
            mudou = True
        SAIDA_RESIDENTES.write_text(json.dumps({**r, "verificado": agora.strftime("%Y-%m-%dT%H:%M:%SZ")}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print(f"Residentes por nacionalidade: {len(r['portugueses_no_pais'])} países com portugueses, {len(r['do_pais_em_portugal'])} nacionalidades em Portugal.")
    except Exception as e:  # noqa: BLE001 - fica a versão anterior
        print(f"  residentes por nacionalidade: {str(e)[:160]}")
    try:
        n = numeros(cliente)
        antigo_n = json.loads(SAIDA_NUMEROS.read_text(encoding="utf-8")) if SAIDA_NUMEROS.exists() else {}
        if n != {k: v for k, v in antigo_n.items() if k != "verificado"}:
            mudou = True
        SAIDA_NUMEROS.write_text(json.dumps({**n, "verificado": agora.strftime("%Y-%m-%dT%H:%M:%SZ")}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print(f"Números dos países: {len(n['series'])} séries.")
    except Exception as e:  # noqa: BLE001 - fica a versão anterior
        print(f"  números dos países: {str(e)[:160]}")
    try:
        from . import regioes_ue

        rg = regioes_ue.recolher(cliente)
        antigo_rg = json.loads(SAIDA_REGIOES.read_text(encoding="utf-8")) if SAIDA_REGIOES.exists() else {}
        if rg != {k: v for k, v in antigo_rg.items() if k != "verificado"}:
            mudou = True
        SAIDA_REGIOES.write_text(json.dumps({**rg, "verificado": agora.strftime("%Y-%m-%dT%H:%M:%SZ")}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        print(f"Regiões da UE: {len(rg['indicadores'])} indicadores, {len(rg['nomes'])} regiões.")
    except Exception as e:  # noqa: BLE001 - fica a versão anterior
        print(f"  regiões da UE: {str(e)[:160]}")
    return mudou
