#!/usr/bin/env node
/**
 * Generate the app's better-auth Drizzle schema from this layer's auth entry.
 *
 * Run from the app root (pnpm auth:generate). Prefers
 * node_modules/nuxt-better-auth-layer/... under cwd so Node resolves app
 * dependencies (drizzle-orm, etc.) when loading the config.
 *
 * Usage:
 *   nuxt-better-auth-generate
 *   nuxt-better-auth-generate server/db/auth_schema.ts
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const require = createRequire(join(process.cwd(), 'package.json'))
const nmConfig = join(process.cwd(), 'node_modules/nuxt-better-auth-layer/server/utils/auth.ts')
const packagedConfig = (() => {
  try {
    return join(dirname(require.resolve('nuxt-better-auth-layer/package.json')), 'server/utils/auth.ts')
  }
  catch {
    return join(dirname(fileURLToPath(import.meta.url)), '../server/utils/auth.ts')
  }
})()
const config = existsSync(nmConfig) ? nmConfig : packagedConfig
const output = resolve(process.cwd(), process.argv[2] || 'server/db/auth-schema.ts')

if (!existsSync(config)) {
  console.error(`nuxt-better-auth-generate: missing config at ${config}`)
  process.exit(1)
}

const generate = spawnSync(
  'auth',
  ['generate', '--config', config, '--output', output, '--yes'],
  { stdio: 'inherit', cwd: process.cwd(), env: process.env, shell: process.platform === 'win32' },
)

if (generate.status !== 0) {
  process.exit(generate.status ?? 1)
}

const eslint = spawnSync(
  'eslint',
  ['--fix', output],
  { stdio: 'inherit', cwd: process.cwd(), env: process.env, shell: process.platform === 'win32' },
)

if (eslint.error?.code === 'ENOENT') {
  process.exit(0)
}
process.exit(eslint.status ?? 1)
