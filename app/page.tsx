import { cookies } from 'next/headers'
import { Workspace } from '@/frontend/workspace/workspace'
import { LANGUAGE_COOKIE, readLanguage } from '@/shared/language'

export default async function Page() {
  const language = readLanguage((await cookies()).get(LANGUAGE_COOKIE)?.value)
  return <Workspace language={language} />
}
