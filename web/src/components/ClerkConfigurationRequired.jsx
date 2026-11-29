export default function ClerkConfigurationRequired() {
  return (
    <main className="min-h-screen grid place-items-center bg-[#F5F5F5] p-6">
      <section className="max-w-xl rounded-xl border border-amber-300 bg-white p-8 text-[#171717]">
        <h1 className="mb-3 text-xl font-bold">Clerk development setup required</h1>
        <p className="text-sm leading-6 text-[#525252]">
          Set <code>VITE_CLERK_PUBLISHABLE_KEY</code> in <code>web/.env.local</code>, then restart the Vite dev server.
          This key is intended for frontend use. Never put a Clerk secret key in a VITE variable.
        </p>
      </section>
    </main>
  );
}
