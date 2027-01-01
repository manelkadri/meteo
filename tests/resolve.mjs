// Lets Node read the source files as they are: the "@/" shortcut and the paths without an extension.
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'

const root = new URL('../', import.meta.url)

registerHooks({
  resolve(specifier, context, next) {
    const local = specifier.startsWith('@/')
      ? new URL(specifier.slice(2), root)
      : specifier.startsWith('.') && context.parentURL
        ? new URL(specifier, context.parentURL)
        : null
    if (!local) return next(specifier, context)
    const withExtension = new URL(`${local.href}.ts`)
    return next(existsSync(fileURLToPath(withExtension)) ? withExtension.href : local.href, context)
  },
})
