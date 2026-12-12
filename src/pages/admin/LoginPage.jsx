import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { signIn, signOut } from '../../lib/api';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { PageLoader, Spinner } from '../../components/common/Controls';

export function LoginPage() {
  const { loading, session, isAdmin } = useAdminAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [proses, setProses] = useState(false);

  if (loading) return <PageLoader />;
  if (session && isAdmin) return <Navigate to="/admin" replace />;

  async function masuk(e) {
    e.preventDefault();
    setProses(true);
    setError(null);
    try {
      await signIn(email, password);
    } catch (err) {
      setError(err.message);
    } finally {
      setProses(false);
    }
  }

  return (
    <div className="min-h-dvh flex items-center justify-center px-4 py-8 bg-brand-light">
      <form onSubmit={masuk} className="w-full max-w-sm rounded-card bg-white border border-brand-200 p-6 shadow-subtle">
        <img src="/logo.png" alt="Lave Streat" className="h-12 w-auto" />
        <h1 className="mt-4 font-display font-extrabold text-xl text-brand-900">Masuk admin</h1>

        {session && !isAdmin && (
          <div className="mt-3 rounded-lg bg-danger/10 text-danger text-sm p-3">
            Akun {session.user?.email} bukan admin.{' '}
            <button type="button" className="underline font-semibold" onClick={signOut}>
              Keluar
            </button>
          </div>
        )}

        <div className="mt-5 grid gap-3">
          <Input id="email" label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Input
            id="password"
            label="Password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        {error && (
          <p className="mt-3 text-sm text-danger" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" className="mt-5 w-full gap-2" disabled={proses}>
          {proses && <Spinner className="w-4 h-4 text-white" />} Masuk
        </Button>
      </form>
    </div>
  );
}
