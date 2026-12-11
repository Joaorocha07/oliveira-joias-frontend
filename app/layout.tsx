import type { Metadata } from 'next'
import localFont from 'next/font/local'
import { Providers } from '@/components/providers'
import { THEME_INIT_SCRIPT } from '@/lib/theme'
import './globals.css'

// Fontes hospedadas no próprio projeto (app/fonts, subset latin do Google Fonts, arquivos variáveis).
// Antes era next/font/google, que baixa as fontes durante o build: quando o download falha, o build
// do Turbopack quebra ("next/font/google queries have exactly one entry") e o deploy na Vercel falha.
const cormorant = localFont({
  src: './fonts/cormorant-garamond-latin.woff2',
  weight: '300 700',
  variable: '--font-cormorant',
  display: 'swap',
})

const dmSans = localFont({
  src: './fonts/dm-sans-latin.woff2',
  weight: '100 1000',
  variable: '--font-dm-sans',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Oliveira Joias - Sistema de Gestao',
  description: 'Sistema de gestao para Oliveira Joias',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: a classe .dark é aplicada pelo THEME_INIT_SCRIPT antes da hidratação
    <html lang="pt-BR" className={`${cormorant.variable} ${dmSans.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
