# Instrucciones para agentes (Claude Code, Codex, Cursor, Copilot y otros)

## Permisos (claims) y "Roles y permisos"

El editor de roles (`components/dashboard/roles/role-editor.tsx`) pinta los permisos con la forma
del sidebar: **Sección → Pantalla → Subdepartamento**. Se amarra por el `id` de cada ítem de
`MASTER_NAV_SECTIONS` (`components/dashboard/constants.ts`), que en el backend es
`AspNetDepartaments.ModuleKey`.

Cuando una pantalla, pestaña, botón o modal nuevo necesite un permiso:

1. **Pregunta al usuario** en qué pantalla del menú va, si el permiso *abre* la pantalla o se usa
   *dentro* de ella, y en qué subdepartamento (propón opciones). No lo decidas solo.
2. Si **abre** la pantalla: agrégalo a `MODULE_CLAIMS['<id>']` en `constants.ts` (sin eso el ítem no
   sale en el menú).
3. El claim se **siembra en el backend** (ContaboxPro.Backend) con una migración, en el
   departamento con `ModuleKey = '<id>'` (o `'<id>/<slug>'` si va dentro). Guía y receta SQL:
   `ContaboxPro.Backend/docs/permisos-y-departamentos.md`. Si la pantalla es nueva, su departamento
   lleva `ModuleKey` = el mismo `id` del ítem y `Name` = la misma etiqueta.
4. No renombres el `id` de un ítem del sidebar sin migrar su `ModuleKey` en el backend: el editor
   perdería la tarjeta.

Si el editor muestra la sección **"Otros"**, hay claims sembrados fuera de toda pantalla: lo ideal
es moverlos con una migración en el backend.

## Git: una rama por tarea, cada una en su propio worktree

Varios agentes y personas trabajan en este repo al mismo tiempo. Para no mezclar cambios (ya pasó:
trabajo de una tarea terminó dentro de la rama de otra):

1. **Antes del primer cambio:** `git status` y `git branch --show-current`. Si el árbol está en una
   rama que no es de tu tarea, o tiene cambios sin commit que no hiciste tú, **no edites ahí**.
2. **Trabaja en un worktree propio, en una rama nueva desde `origin/dev`:**
   ```
   git fetch
   git worktree add -b feature/<tema> ../taxflow-platform-<tema> origin/dev
   ```
   Prefijos: `feature/` (funcionalidad), `fix/` (corrección), `docs/` (solo documentación). Nombre corto
   en kebab-case. **Una rama por tarea** (no por agente). Todo el trabajo de esa tarea se hace en esa carpeta.
3. **No edites, limpies ni cambies de rama el árbol de otro.** Si tu tarea depende de otra, documenta el
   orden de despliegue (p. ej. "la migración X va primero") en `docs/deploys/<fecha>/`; no las mezcles.
4. **Compila y prueba en tu worktree** (`npx tsc --noEmit`). Un worktree nuevo
   no trae `node_modules`: corre `npm install` en él. Los puertos locales (3000 y los del backend) son
   compartidos: levanta los servicios **uno a la vez**. Si `next dev` falla con "Can't resolve tailwindcss"
   tras matar un servidor, borra `.next`.
5. **Commits** solo cuando el usuario lo pida. Mensaje con el tema; nunca `--no-verify` ni force push.
6. **Entrega:** `feature/…` → `dev` → `main` con `merge --no-ff`, compilando/probando tras cada merge, y
   push de ambas. No hagas push a `dev`/`main` sin que el usuario lo pida. Si hay conflictos
   en `constants.ts` o `apiRoutes.ts`, conserva ambos lados.
7. **Al terminar:** `git worktree remove ../taxflow-platform-<tema>`. No borres la rama hasta confirmar el deploy.

Cómo pedírselo a un agente: *"Trabaja en tu propio worktree: rama `feature/<tema>` desde `origin/dev`,
sigue la sección Git de AGENTS.md."*
