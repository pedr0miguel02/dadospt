"""Os desenhos das redes de metro (web/public/mapas/metros.json), a partir do OpenStreetMap (ODbL). Os números de cada rede estão em
data/transportes/metros.json e atualizam-se à mão, com a ligação para quem os publica: este script só faz os desenhos.

Correr a partir de web/, quando abrir uma linha nova: python3 scripts/preparar-metros.py [pasta de trabalho]   (precisa de shapely)
Pede cada cidade à parte (só a que faltar na pasta) e escreve a extensão medida ao lado da oficial, para se ver se falta alguma linha.
Uma linha parada para obras pode não vir no pedido: em dezembro de 2026, o norte da U6 de Berlim foi pedido à parte, pela relação da infraestrutura.
"""
import json
import math
import re
import subprocess
import sys
import time
from pathlib import Path

from shapely.geometry import LineString
from shapely.ops import linemerge, unary_union

ROBO = "LusometroBot/1.0 (+https://www.lusometro.pt; dados abertos)"
SERVIDORES = ("https://overpass.kumi.systems/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter")
UNIDADE = 20  # metros por unidade do desenho
# sul, oeste, norte, leste
CIDADES = {'lisboa':(38.6,-9.4,38.95,-9.0),'porto':(41.05,-8.8,41.45,-8.4),'madrid':(40.15,-4.0,40.65,-3.4),'barcelona':(41.25,1.9,41.55,2.35),'valencia':(38.9,-0.9,39.75,-0.2),'bilbau':(43.15,-3.15,43.45,-2.8),'sevilha':(37.25,-6.15,37.45,-5.85),'malaga':(36.65,-4.6,36.78,-4.35),'palma':(39.5,2.55,39.7,2.75),
'paris':(48.65,2.1,49.05,2.75),'lille':(50.5,2.95,50.75,3.25),'lyon':(45.65,4.7,45.85,5.05),'marselha':(43.2,5.3,43.4,5.5),'rennes':(48.0,-1.8,48.2,-1.55),'toulouse':(43.5,1.3,43.7,1.55),
'berlim':(52.3,13.05,52.7,13.8),'hamburgo':(53.4,9.7,53.8,10.4),'munique':(47.95,11.3,48.35,11.8),'nuremberga':(49.35,10.9,49.55,11.2),'viena':(48.1,16.2,48.35,16.6),
'bruxelas':(50.75,4.2,50.95,4.5),'amesterdao':(52.25,4.75,52.45,5.05),'roterdao':(51.75,4.0,52.12,4.65),'copenhaga':(55.55,12.4,55.75,12.7),'estocolmo':(59.15,17.7,59.5,18.25),'helsinquia':(60.1,24.55,60.3,25.2),
'milao':(45.3,8.95,45.65,9.4),'roma':(41.75,12.3,42.05,12.8),'napoles':(40.78,14.1,40.95,14.35),'turim':(44.95,7.5,45.15,7.75),'genova':(44.38,8.85,44.45,8.97),'brescia':(45.48,10.15,45.62,10.3),'catania':(37.47,15.0,37.56,15.12),
'atenas':(37.85,23.6,38.15,24.0),'salonica':(40.55,22.85,40.7,23.05),'sofia':(42.6,23.2,42.8,23.5),'bucareste':(44.3,25.9,44.55,26.3),'budapeste':(47.35,18.9,47.6,19.25),'praga':(49.95,14.2,50.2,14.7),'varsovia':(52.1,20.85,52.35,21.15)}
FILTRO = {
 'paris':lambda t:t.get('operator')=='RATP' and 'rlyval' not in (t.get('ref') or t.get('name') or ''),'valencia':lambda t:(t.get('ref') or '').replace('L','') in('1','2','3','5','7','9'),'barcelona':lambda t:'Transports Metropo' in (t.get('operator') or ''),
 'bilbau':lambda t:'Metro Bilbao S' in (t.get('operator') or '') and t.get('ref') in('L1','L2'),'estocolmo':lambda t:'lvsj' not in (t.get('ref') or t.get('name') or ''),'malaga':lambda t:'Metro de M' in (t.get('operator') or ''),'bucareste':lambda t:'xtensie' not in (t.get('ref') or t.get('name') or ''),'palma':lambda t:t.get('ref')=='M1','genova':lambda t:'rolungamento' not in (t.get('ref') or '')+(t.get('name') or ''),'porto':lambda t:(t.get('ref') or '') in tuple('ABCDEF'),'roma':lambda t:'ATAC' in (t.get('operator') or ''),'napoles':lambda t:t.get('operator')=='ANM','roterdao':lambda t:t.get('operator')=='RET',
 'milao':lambda t:'STIBM' in (t.get('network') or ''),'viena':lambda t:t.get('operator')=='Wiener Linien'}

def pedir(k, caixa, ficheiro):
    tipo = "light_rail" if k in ("porto", "malaga", "palma") else "subway"
    pedido = f'[out:json][timeout:200];relation["route"="{tipo}"]({",".join(map(str, caixa))});out body geom;'
    for _ in range(4):
        for s in SERVIDORES:
            r = subprocess.run(["curl", "-sS", "-m", "280", "-A", ROBO, "--data-urlencode", "data=" + pedido, s], capture_output=True)
            try:
                json.dump(json.loads(r.stdout), open(ficheiro, "w"))
                return
            except ValueError:
                time.sleep(8)
    raise SystemExit(f"Sem resposta para {k}")


def rede(k, pasta):
    """As linhas de uma rede, em metros a partir do centro, sem a segunda via."""
    d=json.load(open(pasta/f"{k}.json")); R=[e for e in d['elements'] if e['type']=='relation' and FILTRO.get(k,lambda t:True)(e['tags'])]
    if not R: return None
    b=[x for e in R for m in e['members'] if m['type']=='way' and m.get('geometry') for x in m['geometry'] if x]
    la=sum(p['lat'] for p in b)/len(b); lo=sum(p['lon'] for p in b)/len(b); c=math.cos(math.radians(la)); P=lambda p:((p['lon']-lo)*111320*c,(p['lat']-la)*110950)
    L={}
    for e in R: L.setdefault((e['tags'].get('ref') or e['tags'].get('name') or '?').strip(),[]).append(e)
    linhas=[]
    for ref,es in sorted(L.items()):
        cor=next((e['tags'].get('colour') for e in es if e['tags'].get('colour')),None); G=[]
        for e in es:
            ws=[LineString([P(p) for p in m['geometry'] if p]) for m in e['members'] if m['type']=='way' and m.get('geometry') and len([p for p in m['geometry'] if p])>1 and not re.search('platform',m.get('role') or '')]
            if ws: G.append(linemerge(unary_union(ws)) if len(ws)>1 else ws[0])
        G.sort(key=lambda g:-g.length); fica=None
        for g in G:
            if fica is None: fica=g; continue
            r=g.difference(fica.buffer(70)); r=[x for x in (r.geoms if hasattr(r,'geoms') else [r]) if x.length>350]
            if r: fica=unary_union([fica,*r])
        fica=linemerge(fica) if fica.geom_type!='LineString' else fica
        # dentro da mesma direção pode haver as duas vias (terminais): tira o que corre a menos de 40 m do que já lá está
        ps=sorted(fica.geoms if hasattr(fica,'geoms') else [fica],key=lambda g:-g.length); out=[]
        for g in ps:
            if out:
                g=g.difference(unary_union(out).buffer(45)); 
                for x in (g.geoms if hasattr(g,'geoms') else [g]):
                    if x.length>250: out.append(x)
            else: out.append(g)
        linhas.append((ref,cor,out))
    todas=unary_union([g for _,_,o in linhas for g in o]); # comprimento da rede sem repetir troços comuns
    fica=[]; km=0
    for _,_,o in sorted(linhas,key=lambda l:-sum(g.length for g in l[2])):
        for g in o:
            r=g if not fica else g.difference(unary_union(fica).buffer(60)); km+=r.length; fica.append(g)
    x0,y0,x1,y1=todas.bounds
    return dict(linhas=linhas,km=km/1000,caixa=(x0,y0,x1,y1))


def main():
    pasta = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/metros"); pasta.mkdir(parents=True, exist_ok=True)
    oficiais = {r["id"]: r for r in json.load(open("../data/transportes/metros.json"))["redes"]}
    fora = set(oficiais) ^ set(CIDADES)
    if fora: raise SystemExit(f"Redes sem par: {sorted(fora)}")
    desenhos = {}
    for k in oficiais:
        f = pasta / f"{k}.json"
        if not f.exists() or f.stat().st_size < 2000: pedir(k, CIDADES[k], f)
        r = rede(k, pasta); x0, y0, x1, y1 = r["caixa"]; linhas = []
        for _, cor, partes in r["linhas"]:
            d = ""
            for g in partes:
                pontos = [(round((x - x0) / UNIDADE), round((y1 - y) / UNIDADE)) for x, y in g.simplify(22).coords]; antes, passos = pontos[0], []
                for p in pontos[1:]:
                    a, b = p[0] - antes[0], p[1] - antes[1]
                    if a or b: passos.append(f"{a} {b}"); antes = p
                if passos: d += f"M{pontos[0][0]} {pontos[0][1]}l" + " ".join(passos)
            c = (cor or "#7a8799").lower(); c = {"white": "#9aa5b4", "#ffffff": "#9aa5b4", "#000000": "#5b6b80", "black": "#5b6b80"}.get(c, c)
            linhas.append(["#" + "".join(x * 2 for x in c[1:]) if len(c) == 4 and c[0] == "#" else c, d])
        desenhos[k] = {"w": round((x1 - x0) / UNIDADE), "h": round((y1 - y0) / UNIDADE), "l": linhas, "c": round(r["km"])}
        print(f"{k:12s} {r['km']:6.1f} km medidos, {oficiais[k]['km']} oficiais; {len(linhas)} linhas, {oficiais[k]['linhas']} oficiais")
    json.dump({"unidade": UNIDADE, "redes": desenhos}, open("public/mapas/metros.json", "w"), separators=(",", ":"), ensure_ascii=False)


if __name__ == "__main__":
    main()
