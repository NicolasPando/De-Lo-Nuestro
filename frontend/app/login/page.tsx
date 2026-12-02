'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import ThemeToggle from '@/components/ThemeToggle';
import { api, setToken } from '@/lib/api';

export default function Login() {
  const router = useRouter();
  const [user, setUser] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { token } = await api<{ token: string }>('/auth/login', { method: 'POST', body: JSON.stringify({ user, password }) });
      setToken(token);
      router.replace('/');
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <>
    <ThemeToggle className="theme-fixed" />
    <form className="login" onSubmit={submit}>
      <h1>De lo nuestro lo mejor</h1>
      <label className="field">
        <span>Usuario</span>
        <input value={user} onChange={(e) => setUser(e.target.value)} autoFocus required />
      </label>
      <label className="field">
        <span>Clave</span>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </label>
      {error && <p className="error">{error}</p>}
      <button className="primary" disabled={busy}>Ingresar</button>
    </form>
    </>
  );
}
