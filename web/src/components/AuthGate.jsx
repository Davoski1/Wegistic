import { useEffect, useState } from 'react';
import { SignIn, SignOutButton, UserButton, useAuth } from '@clerk/react';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');

export default function AuthGate({ children }) {
  const { getToken, isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return <main className="min-h-screen grid place-items-center p-6">Loading secure sign-in…</main>;
  }

  if (!isSignedIn) {
    return (
      <main className="min-h-screen bg-[#F5F5F5] grid place-items-center p-6">
        <section className="w-full max-w-md rounded-xl border border-[#E5E5E5] bg-white p-8 shadow-sm">
          <h1 className="mb-2 text-2xl font-bold text-[#171717]">Sign in to Wegistics</h1>
          <p className="mb-6 text-sm text-[#737373]">Development authentication is provided by Clerk. Escrow remains unavailable.</p>
          <SignIn />
        </section>
      </main>
    );
  }

  return (
    <>
      <AuthenticatedSession getToken={getToken} />
      {children}
    </>
  );
}

function AuthenticatedSession({ getToken }) {
  const [apiIdentity, setApiIdentity] = useState(null);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    let active = true;
    async function verifySession() {
      try {
        const token = await getToken();
        if (!token) throw new Error('Clerk did not provide a session token.');
        const response = await fetch(`${API_BASE_URL}/v1/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'The API rejected this Clerk session.');
        if (active) setApiIdentity(result);
      } catch (error) {
        if (active) setApiError(error.message);
      }
    }

    verifySession();
    return () => {
      active = false;
    };
  }, [getToken]);

  return (
    <header>
      <div className="flex items-center justify-between border-b border-[#E5E5E5] bg-white px-6 py-3">
        <div className="text-sm text-[#525252]">
          Signed in
          {apiIdentity?.roleAssigned
            ? ` · API role: ${apiIdentity.role}`
            : apiIdentity
              ? ' · API role not assigned yet'
              : ''}
        </div>
        <div className="flex items-center gap-3">
          {apiError && <span role="alert" className="max-w-md text-xs text-red-700">{apiError}</span>}
          <UserButton />
          <SignOutButton>
            <button type="button" className="rounded-md border border-[#E5E5E5] px-3 py-1.5 text-xs font-semibold hover:bg-[#F5F5F5]">
              Sign out
            </button>
          </SignOutButton>
        </div>
      </div>
    </header>
  );
}
