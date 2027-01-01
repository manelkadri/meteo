import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import { cookies } from 'next/headers'
import { LANGUAGES } from '@/frontend/language/languages'
import { APP_NAME } from '@/shared/app'
import { LANGUAGE_COOKIE, readLanguage } from '@/shared/language'
import { BROWSER_BARS, THEME_COOKIE, readTheme } from '@/shared/theme'
import './globals.css'

/** Used where the San Francisco system font does not exist (Windows, Linux, Android). */
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' })

const chosenLanguage = async () => readLanguage((await cookies()).get(LANGUAGE_COOKIE)?.value)
const chosenTheme = async () => readTheme((await cookies()).get(THEME_COOKIE)?.value)

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: APP_NAME,
    description: LANGUAGES[await chosenLanguage()].text.description,
    applicationName: APP_NAME,
    icons: { icon: { url: '/icon.svg', type: 'image/svg+xml' } },
  }
}

export async function generateViewport(): Promise<Viewport> {
  return { themeColor: BROWSER_BARS[await chosenTheme()] }
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang={await chosenLanguage()} data-theme={await chosenTheme()} className={inter.variable}>
      <body>{children}</body>
    </html>
  )
}
