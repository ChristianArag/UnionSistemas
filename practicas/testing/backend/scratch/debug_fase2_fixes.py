import re
from pathlib import Path
import pdfplumber

pdf_path = Path("d:/epn-informes-laborales/F_AA_119_SC ALAVA GOMEZ KLEYTON LEANDRO-(ej Servicio Comunitario).pdf")

with pdfplumber.open(pdf_path) as pdf:
    full_text = "\n".join(page.extract_text() or "" for page in pdf.pages)

# 1. Observaciones multilínea
m_obs_full = re.search(r"Fin 16:00.*?\n(.*?)N[úu]mero total de horas", full_text, re.DOTALL | re.IGNORECASE)
if m_obs_full:
    raw_block = m_obs_full.group(1)
    obs_lines = [line.strip() for line in raw_block.splitlines() if line.strip() and "Observaciones:" not in line and "TOTAL HORAS" not in line]
    complete_obs = " ".join(obs_lines)
    print("=== COMPLETE OBSERVATIONS TEXT ===")
    print(complete_obs)

# 2. Fechas normalizadas YYYY-MM-DD
def to_iso_date(d_str: str) -> str:
    d_str = d_str.strip()
    match = re.match(r"^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$", d_str)
    if match:
        day, month, year = match.groups()
        return f"{year}-{int(month):02d}-{int(day):02d}"
    return d_str

m_ini = re.search(r"Reporte Inicio:\s*(\S+)", full_text)
m_fin = re.search(r"Terminaci[óo]n:\s*(\S+)", full_text)

f_ini = to_iso_date(m_ini.group(1)) if m_ini else ""
f_fin = to_iso_date(m_fin.group(1)) if m_fin else ""

print("\n=== FECHAS EN FORMATO ISO ===")
print("Inicio:", f_ini)
print("Terminación:", f_fin)

# 3. Tiempos en formato HH:MM
def to_iso_time(t_str: str) -> str:
    t_str = t_str.strip()
    match = re.match(r"^(\d{1,2}):(\d{2})$", t_str)
    if match:
        h, m = match.groups()
        return f"{int(h):02d}:{m}"
    return t_str

print("\n=== HORAS EN FORMATO HH:MM ===")
print("9:00 ->", to_iso_time("9:00"))
print("16:00 ->", to_iso_time("16:00"))
