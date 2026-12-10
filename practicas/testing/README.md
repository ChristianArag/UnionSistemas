# testing/

Todas las pruebas del proyecto viven aquí, **fuera** de `backend/` y `frontend/`,
separadas por componente:

| Directorio         | Qué prueba                          | Runner |
| ------------------ | ----------------------------------- | ------ |
| `testing/backend/` | API FastAPI, servicios y dominio    | pytest |
| `testing/frontend/`| Componentes, hooks y utils de Next  | Vitest + Testing Library |

Ni `backend/` ni `frontend/` deben volver a contener tests, `__tests__/`,
`conftest.py` ni configuración de runners.

## Backend

La suite no depende del directorio desde el que se lanza, pero sí de que el
paquete `app` sea importable. Eso lo resuelve `testing/backend/pytest.ini`
añadiendo `../../backend` al `pythonpath`, ya que el backend no se instala
como paquete.

```bash
cd testing/backend
../../backend/.venv/Scripts/python -m pytest        # Windows
../../backend/.venv/bin/python -m pytest            # Linux/macOS
```

Rutas compartidas (plantilla JSON, PDFs de muestra) se resuelven en
`conftest.py` a partir de la raíz del monorepo, nunca de la posición del test.
Usa los fixtures `monorepo_root`, `plantilla_json` y `pdf_sample` en lugar de
calcular rutas con `Path(__file__).parents[...]`.

`testing/backend/scratch/` contiene scripts de diagnóstico manual, no pruebas.
Se llaman `debug_*.py` para que pytest no los recoja y están excluidos vía
`norecursedirs`.

## Frontend

Vitest + Testing Library, con `package.json` y `node_modules` propios para no
añadir dependencias de test a `frontend/`.

```bash
cd testing/frontend
npm install        # solo la primera vez
npm test           # una pasada
npm run test:watch # modo watch
npm run typecheck
```

El alias `@/` apunta a `../../frontend/src` y hay que declararlo en **dos**
sitios, porque el de `frontend/tsconfig.json` es relativo a `frontend/`:

- `vitest.config.ts` -> `resolve.alias` (resolución en tiempo de ejecución)
- `tsconfig.json` -> `compilerOptions.paths` (resolución de tipos)

`smoke.test.tsx` no prueba lógica de negocio: verifica que esta infraestructura
funciona (alias, JSX, jsdom e interacción de usuario). Si falla tras cambiar la
configuración, arréglalo antes de mirar los demás tests.
