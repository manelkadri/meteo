import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

/** Used where the San Francisco system font does not exist (Windows, Linux, Android). */
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' })

export const metadata: Metadata = {
  title: 'MétéoGIS',
  description:
    'Carte météo par couches : température, vent, nuages, pluie et humidité heure par heure, en 2D, en relief et sur un globe 3D, avec comparaison de quatre modèles de prévision.',
  applicationName: 'MétéoGIS',
  icons: { icon: { url: '/icon.svg', type: 'image/svg+xml' } },
}

export const viewport: Viewport = {
  themeColor: '#f5f5f7',
  colorScheme: 'light',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" className={inter.variable}>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  )
}
