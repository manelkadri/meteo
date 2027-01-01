import { cookies } from 'next/headers'
import { Workspace } from '@/frontend/workspace/workspace'
import { LANGUAGE_COOKIE, readLanguage } from '@/shared/language'
import { THEME_COOKIE, readTheme } from '@/shared/theme'

export default async function Page() {
  const choices = await cookies()
  const language = readLanguage(choices.get(LANGUAGE_COOKIE)?.value)
  const theme = readTheme(choices.get(THEME_COOKIE)?.value)
  return <Workspace language={language} theme={theme} />
}
