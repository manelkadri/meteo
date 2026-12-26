import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { IBM_Plex_Mono, Space_Grotesk } from 'next/font/google'
import './globals.css'

const uiFont = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-ui',
  display: 'swap',
})

const dataFont = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-data',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'MétéoGIS — la météo par couches, du sol à l’altitude',
  description:
    'Application météo cartographique open source : température, vent animé, nuages, pluie et humidité empilés en couches sur toute la France métropolitaine, heure par heure, en 2D et en relief 3D, avec comparaison de quatre modèles et tableau de bord environnemental. Données Open-Meteo et AROME France.',
  applicationName: 'MétéoGIS',
  generator: 'v0.app',
  icons: {
    icon: { url: '/icon.svg', type: 'image/svg+xml' },
  },
}

export const viewport: Viewport = {
  themeColor: '#070c10',
  colorScheme: 'dark',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="fr" className={`${uiFont.variable} ${dataFont.variable} bg-background`}>
      <body className="bg-background font-sans text-foreground antialiased">
        {children}
        <Analytics />
      </body>
    </html>
  )
}
