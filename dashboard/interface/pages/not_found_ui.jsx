
import { useNavigate } from 'react-router-dom';
import Button from '../shared/button_ui.jsx';
import EmptyState from '../shared/empty_state_ui.jsx';

export default function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#080d19] p-6">
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-blue-600/[0.12] blur-[100px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-32 h-96 w-96 rounded-full bg-cyan-500/[0.10] blur-[110px]" />

      <div className="relative w-full max-w-md animate-nx-fade-in">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-blue-400/20 bg-blue-500/10 shadow-lg shadow-blue-950/30">
            <span className="text-3xl">🌌</span>
          </div>

          <p className="text-xs font-bold uppercase tracking-[0.25em] text-blue-400">
            Nexus dashboard
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#101827]/90 p-6 shadow-2xl shadow-black/30 sm:p-8">
          <div className="mb-5 text-center">
            <p className="text-6xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-300">
              404
            </p>
          </div>

          <EmptyState
            icon="🌌"
            title="Page not found"
            description="The page you are looking for does not exist or was moved."
            action={
              <Button onClick={() => navigate('/')}>
                Back to home
              </Button>
            }
          />
        </div>

        <p className="mt-6 text-center text-xs text-slate-600">
          Nexus · Community Management • Utility • Fun
        </p>
      </div>
    </div>
  );
}
