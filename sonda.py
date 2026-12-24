import subprocess, sys
subprocess.run([sys.executable, "-u", "baixa.py", "lista.txt", "saida"], timeout=2000)
