'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { clearToken, getToken } from '@/lib/api';
import ThemeToggle from './ThemeToggle';

const LINKS = [
  { href: '/', label: 'Stock' },
  { href: '/vender', label: 'Vender' },
  { href: '/ventas', label: 'Ventas' },
  { href: '/categorias', label: 'Categorías' },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!getToken()) router.replace('/login');
    else setReady(true);
  }, [router]);

  if (!ready) return null;

  return (
    <>
      <header className="topbar">
        <span className="brand">De lo nuestro lo mejor</span>
        <nav>
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={path === l.href ? 'active' : ''}>
              {l.label}
            </Link>
          ))}
        </nav>
        <ThemeToggle />
        <button
          className="link"
          onClick={() => {
            clearToken();
            router.replace('/login');
          }}
        >
          Salir
        </button>
      </header>
      <main>{children}</main>
    </>
  );
}
