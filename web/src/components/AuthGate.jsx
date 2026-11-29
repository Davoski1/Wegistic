import { useEffect, useState } from 'react';
import { AlertCircle, ShieldCheck } from 'lucide-react';
import { SignIn, SignOutButton, UserButton, useAuth } from '@clerk/react';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');

export default function AuthGate({ children }) {
  const { getToken, isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#FAFAFA] p-6">
        <div className="flex items-center gap-3 text-sm font-medium text-[#525252]">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#DDD6FE] border-t-[#7006B7]" />
          Loading secure sign-in…
        </div>
      </main>
    );
  }

  if (!isSignedIn) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#FAFAFA] p-6">
        <section className="w-full max-w-md rounded-2xl border border-[#E5E5E5] bg-white p-8 shadow-sm">
          <div className="mb-8 flex items-center gap-3">
            <img src="./logo.png" alt="" className="h-10 w-10 object-contain" />
            <div>
              <div className="font-wordmark text-2xl tracking-[0.16em] text-[#171717]">TELXI</div>
              <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#7006B7]">Wegistics</div>
            </div>
          </div>
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-[#DDD6FE] bg-[#FAF7FF] p-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#7006B7]" />
            <p className="text-xs leading-relaxed text-[#525252]">
              Development authentication is provided by Clerk. Escrow remains unavailable.
            </p>
          </div>
          <h1 className="mb-2 text-2xl font-bold tracking-tight text-[#171717]">Sign in to Wegistics</h1>
          <p className="mb-6 text-sm text-[#737373]">Use your development account to open the workspace.</p>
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
    <header className="border-b border-[#E5E5E5] bg-[#FAFAFA]">
      <div className="mx-auto flex min-h-9 max-w-[1240px] items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-2 text-[11px] text-[#525252]">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
          <span className="font-semibold text-[#171717]">Signed in</span>
          {apiIdentity && (
            <span className="hidden truncate sm:inline">
              · {apiIdentity.roleAssigned ? `API role: ${apiIdentity.role}` : 'API role not assigned yet'}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {apiError && (
            <span
              role="alert"
              title={apiError}
              className="flex max-w-[170px] items-center gap-1 truncate rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-800 sm:max-w-[320px]"
            >
              <AlertCircle className="h-3 w-3 shrink-0" />
              API session unavailable
            </span>
          )}
          <UserButton />
          <SignOutButton>
            <button
              type="button"
              className="rounded-md border border-[#E5E5E5] bg-white px-2.5 py-1.5 text-[10px] font-semibold text-[#525252] transition-colors hover:bg-[#F5F5F5] hover:text-[#171717]"
            >
              Sign out
            </button>
          </SignOutButton>
        </div>
      </div>
    </header>
  );
}
