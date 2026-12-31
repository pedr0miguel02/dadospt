"""Os contratos que ainda não estão no ficheiro do IMPIC, lidos no próprio Portal BASE.

O IMPIC publica o ficheiro dos contratos em dados.gov.pt cerca de duas vezes por semana, e o dados.gov.pt às vezes não responde. Entre
um ficheiro e o seguinte faltavam vários dias de contratos (na última semana de dezembro de 2026, mais de cinco mil). Este passo lê no
Portal BASE os contratos publicados depois do último dia do ficheiro e junta-os a data/contratos/recentes.json.

O IMPIC permite a extração automática e gratuita («The public data contained in the BASE Portal can be extracted automatically»), com
regras, na secção «Uso responsável» da política de privacidade do portal. Este passo cumpre-as todas:
- não faz pedidos entre as 9h e as 18h de Lisboa;
- lê no máximo MAXIMO contratos por sessão (o limite do portal é de 2000);
- faz um pedido de cada vez, com PAUSA segundos entre eles, identificado com o nome do site, e descansa DESCANSO segundos a cada
  LOTE pedidos: a firewall do portal recusa os pedidos a partir dos 230 seguidos, e assim nunca se chega lá;
- se o portal recusar um pedido, espera ESPERA segundos e tenta uma só vez; à segunda recusa seguida, a sessão acaba.

Lê primeiro os dias mais recentes. O que não couber numa sessão fica para a seguinte; em «faltam» fica quantos contratos de cada dia
estão por ler, e o site diz isso mesmo.
"""

from __future__ import annotations

import json
import re
import time
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

from .contratos import _com_nomes_certos
from .contratos_recentes import DIAS, Recentes, registo
from .rede import Cliente, FonteIndisponivel, PedidoInvalido

URL = "https://www.base.gov.pt/Base4/pt/resultados/"
SAIDA = Path(__file__).resolve().parents[2] / "data" / "contratos" / "recentes.json"
LISBOA = ZoneInfo("Europe/Lisbon")
MAXIMO = 1900
MINUTOS = 55
PAUSA = 1.5
LOTE = 200
DESCANSO = 120.0
ESPERA = 180.0
POR_PAGINA = 50


class SessaoTerminada(RuntimeError):
    """O portal recusou dois pedidos seguidos, acabou o tempo ou chegou a hora em que não se pode ler."""


def permitido(quando: datetime) -> bool:
    """O IMPIC reserva o período das 9h às 18h para as pessoas. Fica uma folga de cinco minutos antes das 9h."""
    h = quando.astimezone(LISBOA)
    return h.hour >= 18 or (h.hour, h.minute) < (8, 55)


def _data(t: str | None) -> str:
    m = re.fullmatch(r"(\d{2})-(\d{2})-(\d{4})", (t or "").strip())
    return f"{m[3]}-{m[2]}-{m[1]}" if m else ""


def _preco(t: str | None) -> float:
    """«257.500,00 €» → 257500.0"""
    x = re.sub(r"[^\d,]", "", t or "").replace(",", ".")
    try:
        return float(x)
    except ValueError:
        return 0.0


def como_no_ficheiro(d: dict) -> dict:
    """A ficha do portal com os nomes dos campos do ficheiro do IMPIC, para passar pelas mesmas regras."""
    def gente(lista, vencedor: bool = False) -> list[dict]:
        r = []
        for x in lista or []:
            nif = (x.get("nif") or "").strip()
            e = {"nifEntContrato": nif, "descEntContrato": x.get("description")}
            # O portal não diz o país. Nas pessoas singulares esconde o NIF («-»); outro número que não seja português é de um fornecedor de fora
            if vencedor and nif not in ("", "-") and not re.fullmatch(r"\d{9}", nif):
                e["codPaisEntContrato"] = "ZZZ"
            r.append(e)
        return r

    # Com vários códigos CPV, o portal diz qual é o principal: «Suplementar | Principal»
    codigos, nomes, tipos = ([y.strip() for y in (d.get(k) or "").split(" | ")] for k in ("cpvs", "cpvsDesignation", "cpvsType"))
    i = tipos.index("Principal") if "Principal" in tipos and len(tipos) == len(codigos) else 0
    cpv, nome = codigos[i], nomes[i] if len(nomes) == len(codigos) else nomes[0]
    return _com_nomes_certos({
        "idcontrato": str(d.get("id") or ""), "dataPublicacao": _data(d.get("publicationDate")), "dataCelebracaoContrato": _data(d.get("signingDate")),
        "adjudicante": gente(d.get("contracting")), "adjudicatarios": gente(d.get("contracted"), vencedor=True),
        "precoContratual": _preco(d.get("initialContractualPrice")), "tipoprocedimento": d.get("contractingProcedureType"),
        "objectoContrato": d.get("objectBriefDescription"), "CPV": [{"cpvID": cpv, "cpvdescricao": nome}] if cpv else [],
        "localExecucao": re.split(r"\s*<br\s*/?>\s*", d.get("executionPlace") or "", flags=re.I),
    })


class Portal:
    def __init__(self, cliente: Cliente | None = None, relogio=None, dormir=time.sleep, minutos: float = MINUTOS):
        self.http = cliente or Cliente(tempo_limite=60)
        self.relogio = relogio or (lambda: datetime.now(timezone.utc))
        self.dormir = dormir
        self.fim = self.relogio() + timedelta(minutes=minutos)
        self.pedidos = self.recusas = 0
        self._ultimo: datetime | None = None

    def _pedir(self, campos: dict) -> dict | None:
        agora = self.relogio()
        if not permitido(agora) or agora >= self.fim:
            raise SessaoTerminada("acabou o tempo desta sessão")
        if self._ultimo:
            falta = PAUSA - (agora - self._ultimo).total_seconds()
            if falta > 0:
                self.dormir(falta)
        if self.pedidos and self.pedidos % LOTE == 0:
            self.dormir(DESCANSO)
        self._ultimo = self.relogio()
        self.pedidos += 1
        try:
            return json.loads(self.http.obter(URL, formulario=campos).texto)
        except (PedidoInvalido, ValueError) as e:  # a firewall do portal responde com o estado 999 e uma página de aviso
            self.recusas += 1
            print(f"  recusado ao pedido {self.pedidos}: {campos.get('id') or campos.get('query', '')[-10:]} ({' '.join(re.sub('<[^>]*>', ' ', str(e)).split())[:90]})")
            return None

    def perguntar(self, **campos) -> dict:
        for tentativa in range(2):
            r = self._pedir(campos)
            if isinstance(r, dict):
                return r
            if tentativa == 0:
                self.dormir(ESPERA)
        raise SessaoTerminada("o portal recusou dois pedidos seguidos")

    def pagina(self, dia: str, n: int) -> tuple[int, list[dict]]:
        r = self.perguntar(type="search_contratos", version="177.0", query=f"tipo=0&tipocontrato=0&desdedatapublicacao={dia}&atedatapublicacao={dia}",
                           sort="-publicationDate", page=str(n), size=str(POR_PAGINA))
        return int(r.get("total") or 0), r.get("items") or []

    def ficha(self, ident: int) -> dict:
        return self.perguntar(type="detail_contratos", version="177.0", id=str(ident))

    def anuncios(self, dia: str, n: int) -> tuple[int, list[dict]]:
        r = self.perguntar(type="search_anuncios", version="177.0", query=f"tipoacto=0&tipomodelo=0&tipocontrato=0&desdedatapublicacao={dia}&atedatapublicacao={dia}",
                           sort="-drPublicationDate", page=str(n), size=str(POR_PAGINA))
        return int(r.get("total") or 0), r.get("items") or []

    def ficha_do_anuncio(self, ident: int) -> dict:
        return self.perguntar(type="detail_anuncios", version="177.0", id=str(ident))


def ler_dia(portal: Portal, dia: str, r: Recentes, resta: int, guardar=lambda: None) -> tuple[int, int]:
    """Junta os contratos do dia que ainda não se tinham. Devolve (lidos agora, quantos ficaram por ler)."""
    total, linhas = portal.pagina(dia, 0)
    lidos, n, vistos, sem_registo = 0, 0, set(), 0
    por_ler = lambda: max(0, total - len(r.dias.get(dia) or {}) - sem_registo)  # noqa: E731
    try:
        while linhas and por_ler():
            for x in linhas:
                ident = str(x.get("id") or "")
                if not ident or ident in vistos:
                    continue
                vistos.add(ident)
                if ident in (r.dias.get(dia) or {}):
                    continue
                if lidos >= resta:
                    return lidos, por_ler()
                c = registo(como_no_ficheiro(portal.ficha(int(ident))))
                lidos += 1
                if c and c[0] == dia:
                    r.juntar_registo(c)
                else:
                    sem_registo += 1
                if lidos % 100 == 0:
                    guardar()
                if not por_ler():
                    break
            n += 1
            linhas = portal.pagina(dia, n)[1] if por_ler() and len(vistos) < total else []
    except (SessaoTerminada, FonteIndisponivel) as e:
        e.dia = (lidos, por_ler())  # type: ignore[attr-defined]
        raise
    return lidos, por_ler()


def recolher(portal: Portal | None = None, saida: Path | None = None, maximo: int = MAXIMO) -> bool:
    from .parlamento import _gravar

    saida = saida or SAIDA
    if not saida.exists():
        print("Portal BASE: ainda não há contratos recentes do ficheiro.")
        return False
    agora = portal.relogio() if portal else datetime.now(timezone.utc)
    if not permitido(agora):
        print("Portal BASE: entre as 9h e as 18h não se lê (regras do IMPIC).")
        return False
    portal = portal or Portal()
    antigo = json.loads(saida.read_text(encoding="utf-8"))
    ficheiro_ate = antigo.get("ficheiro_ate") or antigo["ate"]
    r = Recentes()
    r.juntar_guardados(antigo)
    hoje = agora.astimezone(LISBOA).date()
    de = max(date.fromisoformat(ficheiro_ate) + timedelta(days=1), hoje - timedelta(days=DIAS - 1))
    dias = [(hoje - timedelta(days=i)).isoformat() for i in range((hoje - de).days + 1)]
    # Até um dia ficar lido, conta como incompleto (-1: ainda não se sabe quantos faltam)
    faltam: dict[str, int] = {d: (antigo.get("faltam") or {}).get(d, -1) for d in dias if d in (antigo.get("faltam") or {}) or not r.dias.get(d)}
    base = {k: antigo[k] for k in ("fonte", "url", "atualizado") if k in antigo}
    novos, motivo = 0, ""

    def guardar() -> dict:
        lido = portal.relogio().astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        novo = {**base, "ficheiro_ate": ficheiro_ate, "base_lido": lido, "faltam": dict(sorted(faltam.items())), **r.resumo()}
        _gravar(saida, novo)
        return novo

    for dia in dias:
        if dia not in faltam:
            faltam[dia] = 0
        try:
            lidos, por_ler = ler_dia(portal, dia, r, maximo - novos, guardar)
        except (SessaoTerminada, FonteIndisponivel) as e:
            motivo = str(e)
            lidos, por_ler = getattr(e, "dia", (0, faltam[dia]))
        novos += lidos
        faltam[dia] = por_ler
        if not por_ler:
            del faltam[dia]
        if motivo:
            break
    print(f"Portal BASE: {novos} contratos novos em {portal.pedidos} pedidos ({portal.recusas} recusados){'; ' + motivo if motivo else ''}. Por ler: {faltam or 'nenhum'}.")
    if motivo and portal.recusas and not novos:
        raise RuntimeError(f"Portal BASE: {motivo}")
    if not novos and faltam == (antigo.get("faltam") or {}):
        print("Portal BASE: sem contratos novos.")
        return False
    guardar()
    return True


# ---- Os anúncios de concursos que o ficheiro ainda não tem ----

CONCURSOS = SAIDA.parent / "concursos.json"
ALTERACAO = "alteração"


def anuncio(linha: dict, d: dict, regioes: dict[str, str]) -> dict | None:
    """Um concurso com a forma dos de concursos.json. O portal não dá os critérios nem os lotes, que só vêm no ficheiro."""
    from .contratos import NOMES_CERTOS
    from .contratos_anuncios import _url, _valor
    from .contratos_lupa import _nome

    ent = (d.get("contractingEntities") or [{}])[0]
    nif, n, pub, fim = re.sub(r"\D", "", ent.get("nif") or ""), (d.get("announcementNumber") or "").strip(), _data(d.get("drPublicationDate")), _data(linha.get("proposalDeadline"))
    if not re.fullmatch(r"\d+/20\d\d", n) or not pub or not fim or not nif:
        return None
    t = (d.get("contractType") or "").lower()
    cpvs = [re.match(r"(\d{8}-\d),\s*(.+)", x.strip()) for x in re.split(r"<br\s*/?>", d.get("cpvs") or "", flags=re.I)]
    r = {
        "n": n, "p": pub, "l": fim, "e": [nif, NOMES_CERTOS.get(nif) or _nome(ent.get("description"))], "o": _nome(d.get("contractDesignation")),
        "t": "o" if "empreitada" in t else "c" if "concess" in t else "s" if "serviços" in t else "b" if "bens" in t else "x",
        "v": _valor(_preco(d.get("basePrice"))), "c": [[m[1], m[2].strip()] for m in cpvs if m][:6], "m": _nome(d.get("modelType")), "k": [], "nl": 0,
        "d": _url(d.get("reference"), "files.diariodarepublica.pt", "dre.pt", "diariodarepublica.pt"), "s": _url(d.get("contractingProcedureUrl")), "b": 1,
    }
    if nif in regioes:
        r["r"] = regioes[nif]
    if "urgente" in ((d.get("type") or "") + r["m"]).lower():
        r["u"] = 1
    return r


def _alterado(r: dict, lista: dict[str, dict]) -> str | None:
    """O anúncio que este altera. O portal não o diz: é o da mesma entidade com as mesmas peças ou, se só houver um, com o mesmo objeto."""
    from .contratos_lupa import _chave_nome

    seus = [x for x in lista.values() if x["e"][0] == r["e"][0] and x["n"] != r["n"] and x["p"] <= r["p"]]
    iguais = [x for x in seus if r["s"] and x["s"] == r["s"]] or [x for x in seus if _chave_nome(x["o"][:100]) == _chave_nome(r["o"][:100])]
    return iguais[0]["n"] if len(iguais) == 1 else None


def recolher_anuncios(portal: Portal, saida: Path | None = None, maximo: int = MAXIMO) -> int:
    """Junta a concursos.json os anúncios publicados depois do último dia do ficheiro que ainda aceitam propostas. Devolve os que leu."""
    from .parlamento import _gravar

    saida = saida or CONCURSOS
    if not saida.exists():
        return 0
    d = json.loads(saida.read_text(encoding="utf-8"))
    hoje = portal.relogio().astimezone(LISBOA).date()
    ficheiro_ate = d.get("ficheiro_ate") or d["ate"]
    dias, vistos = [], {int(k): v for k, v in (d.get("base_vistos") or {}).items() if v > ficheiro_ate}
    dia = date.fromisoformat(ficheiro_ate) + timedelta(days=1)
    while dia <= hoje:
        if dia.weekday() < 5:  # o Diário da República só sai nos dias úteis
            dias.append(dia.isoformat())
        dia += timedelta(days=1)
    lista = {r["n"]: r for r in d["abertos"]}
    lidos, ultimo, erro = 0, d["ate"], None
    try:
        for dia in dias:
            total, linhas = portal.anuncios(dia, 0)
            n, vi = 0, 0
            while linhas:
                for x in linhas:
                    vi += 1
                    ident = int(x["id"])
                    if ident in vistos:
                        continue
                    if _data(x.get("proposalDeadline")) >= hoje.isoformat():
                        if lidos >= maximo:
                            raise SessaoTerminada("chegou ao máximo de registos desta sessão")
                        lidos += 1
                        r = anuncio(x, portal.ficha_do_anuncio(ident), d.get("regioes") or {})
                        if r:
                            if ALTERACAO in (x.get("type") or "").lower() and (antes := _alterado(r, lista)):
                                r["a"] = [antes, lista.pop(antes)["p"]]
                            lista[r["n"]] = r
                    vistos[ident] = dia
                n += 1
                linhas = portal.anuncios(dia, n)[1] if vi < total else []
            if total:
                ultimo = max(ultimo, dia)
    except (SessaoTerminada, FonteIndisponivel) as e:
        erro = e
    print(f"Portal BASE: {lidos} anúncios de concursos novos{'; ' + str(erro) if erro else ''}. Anúncios até {ultimo}.")
    if lidos or ultimo != d["ate"]:
        d.update({"ate": ultimo, "ficheiro_ate": ficheiro_ate, "base_vistos": {str(k): v for k, v in sorted(vistos.items())},
                  "base_lido": portal.relogio().astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                  "abertos": sorted((r for r in lista.values() if r["l"] >= hoje.isoformat()), key=lambda r: (r["l"], r["n"]))})
        _gravar(saida, d)
    if isinstance(erro, SessaoTerminada) and portal.recusas > 1:
        raise erro
    return lidos


def sessao() -> None:
    """Uma sessão completa: primeiro os concursos, que são poucos e têm prazos a correr, e depois os contratos."""
    if not permitido(datetime.now(timezone.utc)):
        print("Portal BASE: entre as 9h e as 18h não se lê (regras do IMPIC).")
        return
    portal = Portal()
    lidos = recolher_anuncios(portal)
    recolher(portal, maximo=MAXIMO - lidos)
