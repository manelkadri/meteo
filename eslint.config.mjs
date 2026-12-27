import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'

/** Keeps the three folders independent. Only `app/` may use both sides. */
function forbid(files, folders, message) {
  return {
    files,
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: folders.flatMap((folder) => [`@/${folder}/*`, `**/../${folder}/*`]), message }] },
      ],
    },
  }
}

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  forbid(['frontend/**'], ['backend', 'app'], 'L’interface passe par l’API (frontend/api).'),
  forbid(['backend/**'], ['frontend', 'app'], 'Le serveur ne connaît pas l’interface.'),
  forbid(['shared/**'], ['frontend', 'backend', 'app'], 'shared ne dépend de personne.'),
  globalIgnores([
    '.claude/**',
    '.github/**',
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'public/maplibre/**',
    'public/geo/**',
    'public/cesium/**',
  ]),
])
