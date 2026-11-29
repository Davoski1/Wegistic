export default function ClerkConfigurationRequired() {
  return (
    <main className="min-h-screen grid place-items-center bg-[#F5F5F5] p-6">
      <section className="max-w-xl rounded-xl border border-amber-300 bg-white p-8 text-[#171717]">
        <h1 className="mb-3 text-xl font-bold">Clerk development setup required</h1>
        <p className="text-sm leading-6 text-[#525252]">
          For local development, set <code>VITE_CLERK_PUBLISHABLE_KEY</code> in <code>web/.env.local</code> and restart Vite.
          For GitHub Pages, add it as a repository Actions variable and rerun the deployment workflow.
          This is a public publishable key; never put a Clerk secret key in a VITE variable.
        </p>
      </section>
    </main>
  );
}
