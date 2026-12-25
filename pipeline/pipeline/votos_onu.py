"""Todas as votações da ONU: a Assembleia Geral e o Conselho de Segurança, desde 1946 (página /onu/votacoes).

Assembleia Geral: o ficheiro que a Biblioteca Dag Hammarskjöld, da ONU, publica e atualiza cerca de três vezes por
ano, com o voto de cada país em cada resolução adotada por votação registada (as adotadas por consenso não têm
votos). São centenas de megabytes: só se descarrega quando há uma edição nova.

Conselho de Segurança: o Peace and Security Data Hub (api.psdata.un.org), com todas as resoluções desde 1946, os
projetos chumbados desde 1992 e todos os vetos. A lista lê‑se todos os dias; os votos, só das resoluções novas.

Saem data/organizacoes/onu-assembleia.json e data/organizacoes/onu-conselho.json. Os títulos em português vêm de
titulos_onu.py; o título oficial, em inglês, fica ao lado.

Fontes: UN Dag Hammarskjöld Library, «General Assembly Voting Data» (digitallibrary.un.org/record/4060887), e Nações
Unidas, Peace and Security Data Hub (psdata.un.org).
"""

from __future__ import annotations

import csv
import io
import json
import re
from collections import Counter, defaultdict
from datetime import datetime, timezone

from . import titulos_onu
from .rede import Cliente

BIBLIOTECA = "https://digitallibrary.un.org/record/4060887/files/"
PS = "https://api.psdata.un.org/public/data/"

# De três letras (como a ONU escreve) para o código do site. Os países que já não existem têm código próprio.
ISO = dict(x.split(":") for x in (
    "AFG:AF AGO:AO ALB:AL AND:AD ARE:AE ARG:AR ARM:AM ATG:AG AUS:AU AUT:AT AZE:AZ BDI:BI BEL:BE BEN:BJ BFA:BF BGD:BD BGR:BG BHR:BH BHS:BS BIH:BA BLR:BY BLZ:BZ BOL:BO BRA:BR BRB:BB "
    "BRN:BN BTN:BT BWA:BW CAF:CF CAN:CA CHE:CH CHL:CL CHN:CN CIV:CI CMR:CM COD:CD COG:CG COL:CO COM:KM CPV:CV CRI:CR CSK:CS CUB:CU CYP:CY CZE:CZ DDR:DD DEU:DE DJI:DJ DMA:DM DNK:DK "
    "DOM:DO DZA:DZ ECU:EC EGY:EG ERI:ER ESP:ES EST:EE ETH:ET FIN:FI FJI:FJ FRA:FR FSM:FM GAB:GA GBR:GB GEO:GE GER:DE GHA:GH GIN:GN GMB:GM GNB:GW GNQ:GQ GRC:GR GRD:GD GTM:GT GUY:GY "
    "HND:HN HRV:HR HTI:HT HUN:HU IDN:ID IND:IN IRL:IE IRN:IR IRQ:IQ ISL:IS ISR:IL ITA:IT JAM:JM JOR:JO JPN:JP KAZ:KZ KEN:KE KGZ:KG KHM:KH KIR:KI KNA:KN KOR:KR KWT:KW LAO:LA LBN:LB "
    "LBR:LR LBY:LY LCA:LC LIE:LI LKA:LK LSO:LS LTU:LT LUX:LU LVA:LV MAR:MA MCO:MC MDA:MD MDG:MG MDV:MV MEX:MX MHL:MH MKD:MK MLI:ML MLT:MT MMR:MM MNE:ME MNG:MN MOZ:MZ MRT:MR MUS:MU "
    "MWI:MW MYS:MY NAM:NA NER:NE NGA:NG NIC:NI NLD:NL NOR:NO NPL:NP NRU:NR NZL:NZ OMN:OM PAK:PK PAN:PA PER:PE PHL:PH PLW:PW PNG:PG POL:PL PRK:KP PRT:PT PRY:PY QAT:QA ROU:RO RUS:RU "
    "RWA:RW SAU:SA SCG:YU SDN:SD SEN:SN SGP:SG SLB:SB SLE:SL SLV:SV SMR:SM SOM:SO SRB:RS SSD:SS STP:ST SUN:SU SUR:SR SVK:SK SVN:SI SWE:SE SWZ:SZ SYC:SC SYR:SY TCD:TD TGO:TG THA:TH "
    "TJK:TJ TKM:TM TLS:TL TON:TO TTO:TT TUN:TN TUR:TR TUV:TV TZA:TZ EAT:TZ UGA:UG UKR:UA URY:UY USA:US UZB:UZ VCT:VC VEN:VE VNM:VN VUT:VU WSM:WS YEM:YE YMD:YD YUG:YU ZAF:ZA ZMB:ZM ZWE:ZW"
).split())
IGNORADOS = {"EAZ"}      # Zanzibar votou sete vezes, em dezembro de 1963, antes de se juntar à Tanganica
PERMANENTES = {"china": "CN", "russian_federation_ussr": "RU", "france": "FR", "united_states": "US", "united_kingdom": "GB"}


# ---------- Assembleia Geral ----------

def edicao(html: str) -> str | None:
    """O nome do ficheiro mais recente na página da biblioteca (AAAA_MM_DD_votes_ga.csv)."""
    return max(re.findall(r"\d{4}_\d{2}_\d{2}_votes_ga\.csv", html, re.I), default=None)


def ler_assembleia(texto: str) -> dict:
    """As votações, da mais antiga para a mais recente, com o voto de cada país numa letra: Y, N, A, X (não votou) ou - (não era membro)."""
    csv.field_size_limit(10**9)
    votacoes: dict[str, dict] = {}
    votos: dict[str, dict[str, str]] = defaultdict(dict)
    for r in csv.DictReader(io.StringIO(texto)):
        k = r["undl_id"]
        votacoes.setdefault(k, r)
        if r["ms_code"] in IGNORADOS:
            continue
        if r["ms_code"] not in ISO:
            raise ValueError(f"ONU: país por reconhecer: {r['ms_code']} ({r['ms_name']}).")
        votos[k][ISO[r["ms_code"]]] = r["ms_vote"] if r["ms_vote"] in ("Y", "N", "A") else "X"
    ordem = sorted(votacoes, key=lambda k: (votacoes[k]["date"], _numero(votacoes[k]["resolution"]), k))
    codigos = sorted({c for v in votos.values() for c in v})
    # Os países que votam de maneira parecida ficam juntos: o ficheiro comprime‑se muito melhor
    recentes = ordem[-1500:]
    letras = {c: "".join(votos[k].get(c, "-") for k in recentes) for c in codigos}
    codigos = _aproximar(codigos, letras)
    titulos: dict[str, int] = {}
    linhas = []
    for k in ordem:
        v = votacoes[k]
        oficial = titulos_onu.limpar(v["title"])
        i = titulos.setdefault(oficial, len(titulos))
        n = Counter(votos[k].values())
        linhas.append([v["date"], v["resolution"], i, *(int(float(v[c])) if v[c] else n[x] for c, x in (("total_yes", "Y"), ("total_no", "N"), ("total_abstentions", "A"))), int(k), "".join(votos[k].get(c, "-") for c in codigos)])
    ordens = {titulos_onu.limpar(votacoes[k]["title"]): votacoes[k]["agenda_title"] for k in ordem}
    return {"paises": codigos, "titulos": [[t, titulos_onu.da_assembleia(t, ordens[t])] for t in titulos], "votos": linhas}


def _numero(resolucao: str) -> tuple:
    return tuple(int(x) for x in re.findall(r"\d+", resolucao)[:3])


def _aproximar(codigos: list[str], letras: dict[str, str]) -> list[str]:
    """Uma fila em que cada país vem a seguir ao que mais votou como ele."""
    falta, fila = set(codigos), []
    atual = "PT" if "PT" in falta else codigos[0]
    while True:
        fila.append(atual)
        falta.discard(atual)
        if not falta:
            return fila
        a = letras[atual]
        atual = max(sorted(falta), key=lambda c: sum(x == y for x, y in zip(a, letras[c])))


def assembleia(cliente: Cliente, antes: dict) -> dict | None:
    """Devolve None quando a edição publicada é a que já se tem."""
    ficheiro = edicao(cliente.obter(BIBLIOTECA).texto)
    if not ficheiro:
        raise ValueError("ONU: a página da biblioteca não tem o ficheiro dos votos da Assembleia Geral.")
    if antes.get("ficheiro") == ficheiro:
        return None
    d = ler_assembleia(cliente.obter(BIBLIOTECA + ficheiro, tamanho_maximo=900_000_000).texto)
    portugal = d["paises"].index("PT")
    meus = sum(v[-1][portugal] in "YNA" for v in d["votos"])
    if len(d["votos"]) < 5700 or meus < 5400 or len(d["votos"]) < len(antes.get("votos", [])):
        raise ValueError(f"ONU: os votos da Assembleia Geral vieram incompletos ({len(d['votos'])} votações, {meus} com Portugal).")
    return {"ficheiro": ficheiro, "edicao": ficheiro[:10].replace("_", "-"), **d}


# ---------- Conselho de Segurança ----------

def _dia(ms) -> str:
    return datetime.fromtimestamp(ms / 1000, timezone.utc).date().isoformat()


def _iso_nome(nome: str) -> str:
    n = re.sub(r"\s+", " ", nome.strip().lower().replace("’", "'"))
    if n not in NOMES:
        raise ValueError(f"ONU: país por reconhecer: {nome}.")
    return NOMES[n]


NOMES = dict(x.split(":") for x in (
    "united kingdom of great britain and northern ireland:GB|"
    "afghanistan:AF|albania:AL|algeria:DZ|andorra:AD|angola:AO|antigua and barbuda:AG|argentina:AR|armenia:AM|australia:AU|austria:AT|azerbaijan:AZ|bahamas:BS|bahamas (the):BS|bahrain:BH|bangladesh:BD|barbados:BB|belarus:BY|belgium:BE|belize:BZ|benin:BJ|"
    "bhutan:BT|bolivia:BO|bolivia (plurinational state of):BO|bosnia and herzegovina:BA|botswana:BW|brazil:BR|brunei darussalam:BN|bulgaria:BG|burkina faso:BF|burma:MM|burundi:BI|byelorussian ssr:BY|cabo verde:CV|cambodia:KH|cameroon:CM|canada:CA|"
    "cape verde:CV|central african empire:CF|central african republic:CF|ceylon:LK|chad:TD|chile:CL|china:CN|colombia:CO|comoros:KM|congo:CG|congo (brazzaville):CG|congo (democratic republic of):CD|congo (leopoldville):CD|costa rica:CR|cote d'ivoire:CI|"
    "croatia:HR|cuba:CU|cyprus:CY|czech republic:CZ|czechia:CZ|czechoslovakia:CS|côte d'ivoire:CI|dahomey:BJ|democratic kampuchea:KH|democratic people's republic of korea:KP|democratic republic of the congo:CD|democratic yemen:YD|denmark:DK|djibouti:DJ|"
    "dominica:DM|dominican republic:DO|ecuador:EC|egypt:EG|el salvador:SV|equatorial guinea:GQ|eritrea:ER|estonia:EE|eswatini:SZ|ethiopia:ET|federation of malaya:MY|fiji:FJ|finland:FI|france:FR|gabon:GA|gambia:GM|georgia:GE|german democratic republic:DD|"
    "germany:DE|germany, federal republic of:DE|ghana:GH|greece:GR|grenada:GD|guatemala:GT|guinea:GN|guinea-bissau:GW|guyana:GY|haiti:HT|honduras:HN|hungary:HU|iceland:IS|india:IN|indonesia:ID|iran:IR|iran (islamic republic of):IR|iraq:IQ|ireland:IE|"
    "israel:IL|italy:IT|ivory coast:CI|jamaica:JM|japan:JP|jordan:JO|kazakhstan:KZ|kenya:KE|khmer republic:KH|kiribati:KI|kuwait:KW|kyrgyzstan:KG|lao people's democratic republic:LA|laos:LA|latvia:LV|lebanon:LB|lesotho:LS|liberia:LR|libya:LY|"
    "libyan arab jamahiriya:LY|libyan arab republic:LY|liechtenstein:LI|lithuania:LT|luxembourg:LU|madagascar:MG|malawi:MW|malaysia:MY|maldive islands:MV|maldives:MV|mali:ML|malta:MT|marshall islands:MH|mauritania:MR|mauritius:MU|mexico:MX|"
    "micronesia (federated states of):FM|monaco:MC|mongolia:MN|montenegro:ME|morocco:MA|mozambique:MZ|myanmar:MM|namibia:NA|naoero:NR|nauru:NR|nepal:NP|netherlands:NL|netherlands (kingdom of the):NL|new zealand:NZ|nicaragua:NI|niger:NE|nigeria:NG|"
    "north macedonia:MK|norway:NO|oman:OM|pakistan:PK|palau:PW|panama:PA|papua new guinea:PG|paraguay:PY|peru:PE|philippine republic:PH|philippines:PH|poland:PL|portugal:PT|qatar:QA|republic of korea:KR|republic of moldova:MD|romania:RO|"
    "russian federation:RU|rwanda:RW|saint christopher and nevis:KN|saint kitts and nevis:KN|saint lucia:LC|saint vincent and the grenadines:VC|samoa:WS|san marino:SM|sao tome and principe:ST|saudi arabia:SA|senegal:SN|serbia:RS|serbia and montenegro:YU|"
    "seychelles:SC|siam:TH|sierra leone:SL|singapore:SG|slovakia:SK|slovenia:SI|solomon islands:SB|somalia:SO|south africa:ZA|south sudan:SS|southern yemen:YD|spain:ES|sri lanka:LK|st. vincent and the grenadines:VC|sudan:SD|surinam:SR|suriname:SR|"
    "swaziland:SZ|sweden:SE|switzerland:CH|syria:SY|syrian arab republic:SY|tajikistan:TJ|tanganyika:TZ|tanzania:TZ|thailand:TH|the former yugoslav republic of macedonia:MK|timor-leste:TL|togo:TG|tonga:TO|trinidad and tobago:TT|tunisia:TN|turkey:TR|"
    "turkiye:TR|turkmenistan:TM|tuvalu:TV|türkiye:TR|türki̇ye:TR|uganda:UG|ukraine:UA|ukrainian ssr:UA|union of south africa:ZA|united arab emirates:AE|united arab republic:EG|united kingdom:GB|united republic of cameroon:CM|"
    "united republic of tanzania:TZ|united states:US|united states of america:US|upper volta:BF|uruguay:UY|ussr:SU|uzbekistan:UZ|vanuatu:VU|venezuela:VE|venezuela (bolivarian republic of):VE|viet nam:VN|vietnam:VN|yemen:YE|yugoslavia:YU|zaire:CD|"
    "zambia:ZM|zimbabwe:ZW"
).split("|"))


def _nomes(x) -> list[str]:
    return [_iso_nome(p) for p in (x or "").split(",") if p.strip()]


def resolucoes(linhas: list[dict]) -> list[list]:
    """[dia, resolução, título oficial, título, resultado, contra, abstenções, não votaram, membros, registo da biblioteca].

    Resultado: U unanimidade, M maioria, S adotada sem votação, V vetada, F faltaram votos.
    """
    por: dict[str, list[dict]] = defaultdict(list)
    for x in linhas:
        por[re.match(r"S/RES/(\d+)", x["resolution"])[1]].append(x)
    saida = []
    for n, xs in por.items():
        x = xs[0]
        lados = {k: sorted(ISO[y["ms_code"]] for y in xs if (y["ms_vote"] or "X") == k) for k in "YNAX"}
        oficial = titulos_onu.descricao(x["description"])
        sem = not lados["Y"] and not lados["N"] and not lados["A"]
        saida.append([_dia(x["date"]), n, oficial, titulos_onu.do_conselho(oficial, x["agenda"] or ""), "S" if sem else "U" if not lados["N"] and not lados["A"] and not lados["X"] else "M",
                      lados["N"], lados["A"], [] if sem else lados["X"], sorted(ISO[y["ms_code"]] for y in xs), x["undl_id"]])
    return saida


def chumbados(projetos: list[dict], vetos: list[dict]) -> list[list]:
    """Os projetos que não passaram: desde 1992 com todos os votos; antes disso, só se sabe quem vetou."""
    saida, vistos = [], set()
    for x in projetos:
        if x["outcome"].startswith(("Adopted", "Acclamation")):
            continue
        lados = {k: sorted(_nomes(x[c])) for k, c in (("Y", "yes"), ("N", "no"), ("A", "abstain"))}
        codigo, assunto = (x["draft"] or "").strip(), x["topic"] or x["agenda_item"] or ""
        vistos.add(codigo)
        saida.append([_dia(x["date"]), codigo, assunto, titulos_onu.do_projeto(codigo, assunto, x["agenda_item"] or ""), "V" if "veto" in x["outcome"] else "F", lados["N"], lados["A"], [], sorted(sum(lados.values(), [])), None])
    for x in vetos:
        codigo, quem = (x["draft_res#"] or "").strip(), sorted(c for k, c in PERMANENTES.items() if x[k])
        if _dia(x["date"]) >= "1992-01-01" or codigo in vistos:
            continue
        assunto = re.sub(r"^\d{4}\s+", "", (x["short_agenda"] or x["agenda"] or "").strip())
        saida.append([_dia(x["date"]), codigo, assunto, titulos_onu.do_projeto(codigo, assunto, x["agenda"] or ""), "V", ["SU" if c == "RU" else c for c in quem], [], [], [], None])
    return saida


def conselho(cliente: Cliente, linhas, antes: dict) -> dict:
    """`linhas` é organizacoes._linhas. Uma linha por resolução chega para saber se há novas; só destas se pedem os votos."""
    china = linhas(cliente, "DGC-SCRESAdopted", "ms_name:CHINA")
    tenho = {v[1]: v for v in antes.get("resolucoes", [])}
    novas = [x for x in china if re.match(r"S/RES/(\d+)", x["resolution"])[1] not in tenho]
    if len(china) < 2800:
        raise ValueError(f"ONU: só vieram {len(china)} resoluções do Conselho de Segurança.")
    if len(novas) > 40:
        todas = resolucoes(linhas(cliente, "DGC-SCRESAdopted"))
    else:
        todas = [*tenho.values(), *(r for x in novas for r in resolucoes(linhas(cliente, "DGC-SCRESAdopted", f"undl_id:{x['undl_id']}")))]
    fora = chumbados(linhas(cliente, "DPPA-SCVOTES"), linhas(cliente, "DPPA-SCVETOES"))
    if len(todas) < len(tenho) or len(fora) < 300:
        raise ValueError("ONU: as votações do Conselho de Segurança vieram incompletas.")
    if any(len(v[8]) not in (11, 15) for v in todas):
        raise ValueError("ONU: há resoluções do Conselho de Segurança sem os votos todos.")
    return {"resolucoes": sorted(todas, key=lambda v: int(v[1])), "chumbados": sorted(fora, key=lambda v: (v[0], v[1]))}
