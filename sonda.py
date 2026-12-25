import subprocess,os
os.makedirs('saida',exist_ok=True)
UA="LusometroBot/1.0 (https://www.lusometro.pt; lusometropt@outlook.pt)"
def g(u,f):
    r=subprocess.run(["curl","-sSL","--compressed","-m","180","-A",UA,"-o",f"saida/{f}","-w","%{http_code} %{size_download} %{time_total}s",u],capture_output=True,text=True); print(r.stdout,r.stderr[:160].strip(),f,os.path.getsize(f"saida/{f}"),flush=True)
I="https://www.ine.pt/ine/json_indicador/pindica.jsp?op=2&lang=PT&Dim1=T"
for c in ("0012244","0012245"):
    g(f"{I}&varcd={c}&Dim3=TOT",f"ine-{c}-Dim3TOT.json"); g(f"{I}&varcd={c}&Dim2=PT",f"ine-{c}-Dim2PT.json")
g(f"{I}&varcd=0012772","ine-0012772.json"); g(f"{I}&varcd=0014086","ine-0014086.json"); g(f"{I}&varcd=0014061&Dim3=T","ine-0014061-Dim3T.json")
