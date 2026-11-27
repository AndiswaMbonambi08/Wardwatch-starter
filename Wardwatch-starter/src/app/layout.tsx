import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'WardWatch',
  description: 'Report a fault in your ward, and follow it until it is fixed.',
}

// Runs before the page paints: dark mode follows the operating system.
const darkModeScript = `if (matchMedia('(prefers-color-scheme: dark)').matches) document.documentElement.classList.add('dark')`

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en-ZA" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: darkModeScript }} />
      </head>
      <body>{children}</body>
    </html>
  )
}
