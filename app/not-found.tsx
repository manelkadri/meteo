import { cookies } from 'next/headers'
import Link from 'next/link'
import { LANGUAGES } from '@/frontend/language/languages'
import { LANGUAGE_COOKIE, readLanguage } from '@/shared/language'

/** Without this file, the page of Next.js is in English only. */
export default async function NotFound() {
  const { text } = LANGUAGES[readLanguage((await cookies()).get(LANGUAGE_COOKIE)?.value)]
  return (
    <main className="grid min-h-dvh place-content-center gap-2 p-4 text-center">
      <h1 className="text-lg font-semibold">{text.failures.notFound}</h1>
      <Link href="/" className="text-link hover:underline">
        {text.failures.openMap}
      </Link>
    </main>
  )
}
