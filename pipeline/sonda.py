"""Sonda: a ANACOM responde a partir daqui? (dados abertos e serviço de mapas)"""
import json, time, urllib.request, os
os.makedirs("../data/temas", exist_ok=True)
U = {"User-Agent": "LusometroBot/1.0 (+https://www.lusometro.pt; dados abertos)"}
ALVOS = {
  "guia": "https://stat.anacom.pt/_api/cr8db_stat_ficheiroscomplementareses(60738070-bfe6-f111-84e9-70a8a57f89bf)/cr8db_ficheiropt/$value",
  "cobertura": "https://stat.anacom.pt/_api/cr8db_stat_popupfileses(87dfdb54-618b-f111-ab10-002248a0c859)/cr8db_file/$value",
  "acessos": "https://geo.anacom.pt/server/rest/services/publico/EstatisticasMercado_Pub/MapServer/154/query?where=1%3D1&outFields=concelho,dico,id_periodo,valor&returnGeometry=false&f=json",
  "mapa 5G": "https://geo.anacom.pt/server/rest/services/publico/CoberturaQoS_Pub/MapServer/export?bbox=-9.6,36.9,-6.1,42.2&bboxSR=4326&imageSR=3857&size=700,1300&layers=show:168&format=png&transparent=true&f=image",
}
for volta in range(2):
    for n, u in ALVOS.items():
        t = time.time()
        try:
            r = urllib.request.urlopen(urllib.request.Request(u, headers=U), timeout=60); d = r.read()
            print("SONDA", volta, n, r.status, r.headers.get("content-type"), len(d), f"{time.time()-t:.1f}s", flush=True)
        except Exception as e:
            print("SONDA", volta, n, type(e).__name__, str(e)[:150], f"{time.time()-t:.1f}s", flush=True)
        time.sleep(2)
