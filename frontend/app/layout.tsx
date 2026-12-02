import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'De lo nuestro lo mejor',
  description: 'Stock y ventas',
};

// Aplica el tema guardado (o el del sistema) antes de pintar, para evitar el parpadeo.
const THEME_SCRIPT = `try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.dataset.theme='dark'}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
