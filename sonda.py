import subprocess,os,time
from concurrent.futures import ThreadPoolExecutor
os.makedirs('saida',exist_ok=True)
UA="LusometroBot/1.0 (https://www.lusometro.pt; lusometropt@outlook.pt)"
T0=time.time()
def g(x):
    u,f=x
    for i in range(4):
        if time.time()-T0>2900: return
        r=subprocess.run(["curl","-sSL","--compressed","--connect-timeout","20","-m","150","-A",UA,"-o",f"saida/{f}","-w","%{http_code} %{size_download} %{time_total}s",u],capture_output=True,text=True); print(r.stdout,r.stderr[:160].strip(),f,flush=True)
        if r.stdout.startswith("200"): return
        if os.path.exists(f"saida/{f}"): os.remove(f"saida/{f}")
        time.sleep(20)
I="https://www.ine.pt/ine/json_indicador/"; P=I+"pindica.jsp?op=2&lang=PT"
L=[(f"{P}&varcd=0012772&Dim1=T","ine-0012772.json")]
for c in ("0012244","0012245"): L.append((f"{I}pindicaMeta.jsp?varcd={c}&lang=PT",f"meta-{c}.json"))
for a in range(2026,2022,-1):
    for m in range(12,0,-1):
        if (a,m)>(2026,10): continue
        for c in ("0012244","0012245"):
            d=f"S3A{a}{m:02d}"; L+=[(f"{P}&varcd={c}&Dim1={d}&Dim3=TOT",f"ine-{c}-Dim1{d}-Dim3TOT.json"),(f"{P}&varcd={c}&Dim1={d}&Dim2=PT",f"ine-{c}-Dim1{d}-Dim2PT.json")]
with ThreadPoolExecutor(3) as e: list(e.map(g,L))
