import type { WorldMeta, WorldModule } from '../shared/types'

const metas = import.meta.glob<{ default: WorldMeta }>('../worlds/*/world.json', { eager: true })
const modules = import.meta.glob<WorldModule>('../worlds/*/world.js')

export interface WorldEntry extends WorldMeta {
  load: () => Promise<WorldModule>
}

/** Every folder in src/worlds with a world.json + world.js is listed automatically. */
export const worlds: WorldEntry[] = Object.entries(metas)
  .map(([path, m]) => {
    const meta = m.default
    const load = modules[path.replace("world.json", "world.js")] as (() => Promise<WorldModule>) | undefined
    return load ? { ...meta, load } : null
  })
  .filter((w): w is WorldEntry => w !== null)
  .filter((w) => import.meta.env.DEV || w.id !== 'demo')
