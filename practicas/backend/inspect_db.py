import sqlite3
from pathlib import Path

# backend/inspect_db.py -> raiz del monorepo
REPO_ROOT = Path(__file__).resolve().parents[1]
DB_PATH = REPO_ROOT / 'storage' / 'database' / 'epn_informes.db'

if not DB_PATH.exists():
    print(f'DB no encontrada en {DB_PATH}, buscando en el repo...')
    for found in REPO_ROOT.rglob('*.db'):
        print('Encontrada:', found)
    raise SystemExit(1)

db_path = DB_PATH

print('DB:', db_path)
conn = sqlite3.connect(db_path)
cur = conn.cursor()

cur.execute("SELECT name FROM sqlite_master WHERE type='table'")
tables = [r[0] for r in cur.fetchall()]
print('Tablas:', tables)

for t in tables:
    cur.execute(f'PRAGMA table_info({t})')
    cols = cur.fetchall()
    print(f'\n--- {t} ---')
    for col in cols:
        print(f'  {col[1]:35s} {col[2]:15s} NOT_NULL={col[3]} DEFAULT={col[4]}')
    cur.execute(f'SELECT COUNT(*) FROM {t}')
    print(f'  Total registros: {cur.fetchone()[0]}')

conn.close()
