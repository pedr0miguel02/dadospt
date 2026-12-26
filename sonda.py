import subprocess,os,time,sys
os.makedirs('saida',exist_ok=True)
UA="LusometroBot/1.0 (https://www.lusometro.pt; lusometropt@outlook.pt)"
T0=time.time(); seguidas=0
I="https://www.ine.pt/ine/json_indicador/"; P=I+"pindica.jsp?op=2&lang=PT"
L=[]
for c in ("0012244","0012245"):
    for a in range(2026,2022,-1):
        for m in range(12,0,-1):
            if (a,m)>(2026,10): continue
            d=f"S3A{a}{m:02d}"
            for k,q in (("Dim3TOT","&Dim3=TOT"),("Dim2PT","&Dim2=PT")): L.append(((a,m),f"{P}&varcd={c}&Dim1={d}{q}",f"ine-{c}-Dim1{d}-{k}.json"))
L.sort(key=lambda x:x[0],reverse=True)
for _,u,f in L:
    for i in range(3):
        if time.time()-T0>2900 or seguidas>=4: print("paro",flush=True); sys.exit()
        r=subprocess.run(["curl","-sSL","--compressed","--connect-timeout","25","-m","150","-A",UA,"-o",f"saida/{f}","-w","%{http_code} %{size_download} %{time_total}s",u],capture_output=True,text=True); print(r.stdout,r.stderr[:120].strip(),f,flush=True)
        if r.stdout.startswith("200"): seguidas=0; time.sleep(1); break
        if os.path.exists(f"saida/{f}"): os.remove(f"saida/{f}")
        seguidas+=1; time.sleep(8)
