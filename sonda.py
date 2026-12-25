import subprocess,os,json,urllib.parse
os.makedirs('saida',exist_ok=True)
UA="LusometroBot/1.0 (https://www.lusometro.pt; lusometropt@outlook.pt)"
def g(u,f=None,extra=()):
    r=subprocess.run(["curl","-sSL","--compressed","-m","120","-A",UA,"-o",f"saida/{f}" if f else "/dev/null","-w","%{http_code} %{size_download} %{time_total}s",*extra,u],capture_output=True,text=True); print(r.stdout,r.stderr[:160].strip(),u[:150],flush=True); return r.stdout
g("https://servicebus.ren.pt/datahubapi/electricity/ElectricityMarketPricesDaily?culture=pt-PT&date=2026-12-26")
g("https://webgate.ec.europa.eu/rasff-window/backend/public/notification/search/consolidated/",None,["-X","POST","-H","Content-Type: application/json","-d",'{"parameters":{"pageNumber":1,"itemsPerPage":5}}'])
g("https://transparencia.sns.gov.pt/api/explore/v2.1/catalog/datasets/indice-friesa/records?limit=1")
g("https://bpstat.bportugal.pt/data/v1/domains/8/datasets/?lang=PT")
g("https://simuladorprecos.erse.pt/config/Settings.json")
g("https://www.cartasocial.pt/dashboard")
I="https://www.ine.pt/ine/json_indicador/"
for c in ("0012244","0012245","0012772","0014422","0014364","0014061","0014086"):
    g(f"{I}pindicaMeta.jsp?varcd={c}&lang=PT",f"meta-{c}.json")
for c in ("0012244","0012245"):
    for d in ("S3A202610","S3A202510"): g(f"{I}pindica.jsp?op=2&varcd={c}&Dim1={d}&lang=PT",f"ine-{c}-{d}.json")
g(f"{I}pindica.jsp?op=2&varcd=0012772&Dim1=T&lang=PT","ine-0012772.json"); g(f"{I}pindica.jsp?op=2&varcd=0014086&Dim1=T&lang=PT","ine-0014086.json")
