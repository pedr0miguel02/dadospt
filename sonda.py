import subprocess,os,json
os.makedirs('saida',exist_ok=True)
UA="LusometroBot/1.0 (https://www.lusometro.pt; lusometropt@outlook.pt)"
def g(u,f):
    r=subprocess.run(["curl","-sSL","--compressed","-m","120","--retry","3","-A",UA,"-o",f"saida/{f}","-w","%{http_code} %{size_download} %{time_total}s",u],capture_output=True,text=True); print(r.stdout,r.stderr[:160].strip(),f,flush=True)
I="https://www.ine.pt/ine/json_indicador/"; P=I+"pindica.jsp?op=2&lang=PT"
for c in ("0012244","0012245"):
    g(f"{I}pindicaMeta.jsp?varcd={c}&lang=PT",f"meta-{c}.json")
    for a in range(2023,2027):
        for m in range(1,13):
            if (a,m)>(2026,10): continue
            d=f"S3A{a}{m:02d}"
            g(f"{P}&varcd={c}&Dim1={d}&Dim3=TOT",f"ine-{c}-Dim1{d}-Dim3TOT.json"); g(f"{P}&varcd={c}&Dim1={d}&Dim2=PT",f"ine-{c}-Dim1{d}-Dim2PT.json")
g(f"{P}&varcd=0012772&Dim1=T","ine-0012772.json")
