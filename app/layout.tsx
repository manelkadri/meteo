import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import { cookies } from 'next/headers'
import { LANGUAGES } from '@/frontend/language/languages'
import { APP_NAME } from '@/shared/app'
import { LANGUAGE_COOKIE, readLanguage } from '@/shared/language'
import './globals.css'

/** Used where the San Francisco system font does not exist (Windows, Linux, Android). */
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' })

const chosenLanguage = async () => readLanguage((await cookies()).get(LANGUAGE_COOKIE)?.value)

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: APP_NAME,
    description: LANGUAGES[await chosenLanguage()].text.description,
    applicationName: APP_NAME,
    icons: { icon: { url: '/icon.svg', type: 'image/svg+xml' } },
  }
}

export const viewport: Viewport = {
  themeColor: '#f5f5f7',
  colorScheme: 'light',
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang={await chosenLanguage()} className={inter.variable}>
      <body>{children}</body>
    </html>
  )
}
