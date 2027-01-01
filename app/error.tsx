'use client'

import { LanguageProvider } from '@/frontend/language/language-context'
import { LANGUAGES } from '@/frontend/language/languages'
import { Failure } from '@/frontend/ui/feedback'
import { readLanguage } from '@/shared/language'

/** The interface crashed. It took its language with it, except on the page itself. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const id = readLanguage(document.documentElement.lang)
  const { text } = LANGUAGES[id]
  return (
    <LanguageProvider initial={id}>
      <main className="mx-auto max-w-md p-4">
        <Failure title={text.failures.page} message={text.errors.unknown} detail={String(error)} onRetry={retry} />
      </main>
    </LanguageProvider>
  )
}
