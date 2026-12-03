import { useState } from 'react';
import { BookOpenCheck, FileCheck2, ShieldCheck, Workflow } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { signInWithGoogle, authError, clearAuthError } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const displayedError = error || authError;

  const handleLogin = async () => {
    setError(null);
    clearAuthError();
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Log masuk gagal. Sila benarkan tetingkap pop-up Google dan cuba semula.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      <div className="lg:w-7/12 bg-[#0F2744] text-white p-8 lg:p-16 flex flex-col justify-between gap-10">
        <div className="space-y-6 max-w-xl">
          <p className="text-xs font-semibold tracking-wide text-teal-300">
            Sistem Dokumentasi & Simulasi Pendidikan Malaysia
          </p>
          <h1 className="text-3xl lg:text-4xl font-bold leading-tight text-white">
            TKC Coaching Management & Simulation System
          </h1>
          <p className="text-base text-slate-200 leading-relaxed">
            Sistem pengurusan, simulasi AI berpandukan Model GROW, dan dokumentasi rasmi
            Borang Taksiran Rekod Coaching (TKC 1–TKC 6) untuk Coach Pendidikan, Pensyarah
            IAB, Pegawai KPM, Pengetua dan Guru Besar.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 max-w-xl pt-6 border-t border-white/15">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-teal-300 text-sm font-semibold">
              <FileCheck2 className="w-4 h-4" />
              <span>Pematuhan Borang TKC 1–6</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Struktur tepat mengikut standard Certified Coach IAB dengan eksport A4 Word dan PDF.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-teal-300 text-sm font-semibold">
              <Workflow className="w-4 h-4" />
              <span>Enjin Keselanjaran TKC 4</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Tindakan belum selesai dibawa secara automatik dan tepat menjadi fokus sesi seterusnya.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-teal-300 text-sm font-semibold">
              <BookOpenCheck className="w-4 h-4" />
              <span>Pemisahan Mod Tegas</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Pengasingan mandatori antara Mod Simulasi latihan dan Mod Rekod Sebenar.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-teal-300 text-sm font-semibold">
              <ShieldCheck className="w-4 h-4" />
              <span>Keselamatan Data Peribadi</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Setiap rekod coaching dilindungi pengesahan Firebase dan kawalan akses pemilik.
            </p>
          </div>
        </div>

        <p className="text-xs text-slate-400">
          Semakan Terkini (2023) · Pensijilan Program Master Trainer | Certified Coach
        </p>
      </div>

      <div className="lg:w-5/12 flex items-center justify-center p-8 lg:p-14 bg-white">
        <div className="max-w-sm w-full space-y-6">
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-slate-900">Log Masuk Sistem</h2>
            <p className="text-sm text-slate-600">
              Gunakan akaun Google anda untuk mengakses ruang kerja projek coaching, simulasi AI,
              dan rekod TKC peribadi anda.
            </p>
          </div>

          {displayedError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
              {displayedError}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleLogin()}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 bg-[#0F2744] hover:bg-[#1a3a63] text-white text-sm font-semibold rounded-md transition-colors disabled:opacity-60"
          >
            <span>{loading ? 'Mengesahkan Akaun...' : 'Teruskan dengan Akaun Google'}</span>
          </button>

          <p className="text-xs text-slate-500 leading-relaxed">
            Akses dilindungi oleh Pengesahan Google Firebase dan peraturan keselamatan Firestore
            peringkat pengguna.
          </p>
        </div>
      </div>
    </div>
  );
}
