import { Printer } from 'lucide-react';
import {
  TKC5_KEBERHASILAN_ELEMENTS,
  TKC5_PENGENDALIAN_ELEMENTS,
  type CoachingProject,
  type CoachingSession,
  type TKC2Contract,
  type TKC6Feedback,
} from '../shared/tkcSchema';

interface DocumentPreviewProps {
  project: CoachingProject;
  tkc2: TKC2Contract | null;
  sessions: CoachingSession[];
  tkc6: TKC6Feedback | null;
}

export function DocumentPreview({ project, tkc2, sessions, tkc6 }: DocumentPreviewProps) {
  const isSim = project.mode === 'SIMULASI';
  const sorted = [...sessions].sort((a, b) => a.sessionNumber - b.sessionNumber);

  const hasTkc3 = sorted.some(
    (s) => s.tkc3.fokusCoaching.trim().length > 0 && s.tkc3.tujuanSesiCoaching.length > 0
  );
  const hasTkc4 = sorted.some((s) => s.tkc4.goal.trim().length > 0 && s.tkc4.actions.length > 0);
  const hasTkc5 = sorted.some((s) => s.tkc5.catatanRefleksi.trim().length > 0);
  const hasTkc6 = Boolean(
    tkc6 && tkc6.q2ManagementInsights.trim().length > 0 && tkc6.q4FutureExpectations.trim().length > 0
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between no-print">
        <p className="text-xs text-slate-600">
          Pratonton dokumen A4 lengkap berdasarkan rekod tersimpan (TKC 1 – TKC 6).
        </p>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-white border border-slate-300 text-slate-800 rounded-md hover:bg-slate-50"
        >
          <Printer className="w-4 h-4" />
          <span>Cetak Pratonton</span>
        </button>
      </div>

      <div className="bg-white border border-slate-300 rounded-lg p-8 max-w-4xl mx-auto space-y-8 text-slate-900">
        {isSim && (
          <div className="bg-amber-50 border border-amber-300 px-4 py-2 text-center text-xs font-bold text-amber-900">
            DOKUMEN SIMULASI – BUKAN REKOD SEBENAR
          </div>
        )}

        <div className="text-center space-y-1 border-b border-slate-200 pb-6">
          <p className="text-xs text-slate-500 uppercase tracking-wider">Rekod Coaching | TKC</p>
          <h2 className="text-xl font-bold text-[#0F2744]">
            BORANG TAKSIRAN REKOD COACHING (TKC)
          </h2>
          <p className="text-sm font-semibold text-teal-700">{project.title}</p>
          <p className="text-xs text-slate-600">
            Coach: {project.coachName} · Coachee: {project.coacheeName} ({project.coacheePosition},{' '}
            {project.organization})
          </p>
          <p className="text-[11px] text-slate-500">
            Isu: {project.coachingIssue} · Model: {project.coachingModel} · Sesi Dipersetujui:{' '}
            {project.agreedSessionCount}
          </p>
        </div>

        {/* Checklist */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold text-[#0F2744] uppercase tracking-wide">
            SENARAI SEMAK BORANG REKOD COACHING (TKC)
          </h3>
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100">
                <th className="p-2 border border-slate-300 text-left">Bil.</th>
                <th className="p-2 border border-slate-300 text-left">Perkara</th>
                <th className="p-2 border border-slate-300 text-left">Kod</th>
                <th className="p-2 border border-slate-300 text-center">(Tandakan √)</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['1', 'Log Coaching', 'TKC 1', sorted.length > 0 ? '√' : '-'],
                ['2', 'Kontrak Coaching', 'TKC 2', tkc2 ? '√' : '-'],
                ['3', 'Borang Lakaran Minda Coaching', 'TKC 3', hasTkc3 ? '√' : '-'],
                ['4', 'Pelan Tindakan Coaching', 'TKC 4', hasTkc4 ? '√' : '-'],
                ['5', 'Refleksi Coach', 'TKC 5', hasTkc5 ? '√' : '-'],
                ['6', 'Borang Maklum Balas Coachee', 'TKC 6', hasTkc6 ? '√' : '-'],
              ].map((row) => (
                <tr key={row[0]}>
                  <td className="p-2 border border-slate-300 font-mono">{row[0]}</td>
                  <td className="p-2 border border-slate-300">{row[1]}</td>
                  <td className="p-2 border border-slate-300 font-mono font-semibold">{row[2]}</td>
                  <td className="p-2 border border-slate-300 font-bold text-center">{row[3]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* TKC 1 Log Coaching */}
        <div className="space-y-2 border-t border-slate-200 pt-6">
          <h3 className="text-sm font-bold text-[#0F2744]">TKC 1 – LOG COACHING</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-[11px] border-collapse">
              <thead>
                <tr className="bg-slate-100">
                  <th className="p-1.5 border border-slate-300 text-left">No.</th>
                  <th className="p-1.5 border border-slate-300 text-left">Tarikh</th>
                  <th className="p-1.5 border border-slate-300 text-left">Nama Coachee</th>
                  <th className="p-1.5 border border-slate-300 text-left">No. Telefon</th>
                  <th className="p-1.5 border border-slate-300 text-left">Lokasi Pertemuan</th>
                  <th className="p-1.5 border border-slate-300 text-left">Tandatangan Coachee</th>
                  <th className="p-1.5 border border-slate-300 text-left">Waktu Mula</th>
                  <th className="p-1.5 border border-slate-300 text-left">Waktu Tamat</th>
                  <th className="p-1.5 border border-slate-300 text-left">* Kaedah Penyampaian</th>
                </tr>
              </thead>
              <tbody>
                {sorted.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-4 text-center border border-slate-300 text-slate-500">
                      Tiada rekod sesi coaching lagi.
                    </td>
                  </tr>
                ) : (
                  sorted.map((s) => (
                    <tr key={s.sessionNumber}>
                      <td className="p-1.5 border border-slate-300 font-mono">{s.sessionNumber}</td>
                      <td className="p-1.5 border border-slate-300 font-mono whitespace-nowrap">{s.date}</td>
                      <td className="p-1.5 border border-slate-300">{project.coacheeName}</td>
                      <td className="p-1.5 border border-slate-300 font-mono">{project.coacheePhone || '-'}</td>
                      <td className="p-1.5 border border-slate-300">{s.location}</td>
                      <td className="p-1.5 border border-slate-300">
                        {isSim ? 'SIMULASI (Tiada Tandatangan)' : s.coacheeSignatureStatus || 'Disahkan'}
                      </td>
                      <td className="p-1.5 border border-slate-300 font-mono whitespace-nowrap">{s.startTime}</td>
                      <td className="p-1.5 border border-slate-300 font-mono whitespace-nowrap">{s.endTime}</td>
                      <td className="p-1.5 border border-slate-300">{s.deliveryMethod}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] italic text-slate-500">
            *Bersemuka / Perbincangan / GM Online / eCoaching
          </p>
        </div>

        {/* TKC 2 Kontrak Coaching */}
        <div className="space-y-3 border-t border-slate-200 pt-6">
          <h3 className="text-sm font-bold text-[#0F2744]">TKC 2 – KONTRAK COACHING</h3>
          {tkc2 ? (
            <div className="space-y-2.5 text-xs">
              <p>
                Perjanjian antara <strong>{tkc2.coachName}</strong> (Coach) dengan{' '}
                <strong>{tkc2.coacheeName}</strong> (Coachee) bagi tempoh{' '}
                <strong>{tkc2.agreedSessionCount} sesi</strong> bermula{' '}
                <span className="font-mono">{tkc2.firstSessionDate}</span> (Model:{' '}
                {tkc2.coachingModel}).
              </p>
              <div>
                <p className="font-semibold text-slate-800">Peranan & Tanggungjawab Coach:</p>
                <ul className="list-disc pl-5 space-y-0.5 text-slate-700">
                  {tkc2.coachResponsibilities.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-semibold text-slate-800">Gaya Coaching:</p>
                <ul className="list-disc pl-5 space-y-0.5 text-slate-700">
                  {tkc2.coachingStyle.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
              <p>
                <strong>Persetujuan Kerahsiaan:</strong> {tkc2.confidentialityAgreement}
              </p>
              <p>
                <strong>Komitmen Bersama:</strong> {tkc2.mutualCommitment}
              </p>
              <div>
                <p className="font-semibold text-slate-800">Coachee Bersetuju:</p>
                <ul className="list-disc pl-5 space-y-0.5 text-slate-700">
                  {tkc2.coacheeResponsibilities.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
              <p>
                <strong>Notis Penjadualan Semula (48 Jam):</strong> {tkc2.reschedulingNotice}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-[11px] bg-slate-50 border border-slate-200 rounded p-3">
                <div>
                  <p className="font-semibold text-[#0F2744]">Pengesahan Coach:</p>
                  <p>
                    {isSim ? `${tkc2.coachName} (SIMULASI)` : tkc2.coachSignatureName || tkc2.coachName}{' '}
                    ({tkc2.coachSignatureDate || '-'})
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-[#0F2744]">Pengesahan Coachee:</p>
                  <p>
                    {isSim
                      ? `${tkc2.coacheeName} (SIMULASI)`
                      : tkc2.coacheeSignatureName || tkc2.coacheeName}{' '}
                    ({tkc2.coacheeSignatureDate || '-'})
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs italic text-slate-500">Kontrak Coaching TKC 2 belum dilengkapkan.</p>
          )}
        </div>

        {/* Sessions TKC 3-5 */}
        {sorted.map((s) => (
          <div key={s.sessionNumber} className="space-y-4 border-t border-slate-200 pt-6">
            <h3 className="text-sm font-bold text-[#0F2744]">
              SESI {s.sessionNumber} ({s.date}) — TKC 3, TKC 4 & TKC 5
            </h3>

            {/* TKC 3 */}
            <div className="space-y-1.5 text-xs bg-slate-50/70 border border-slate-200 rounded p-4">
              <p className="font-bold text-[#0F2744]">
                TKC 3 – BORANG LAKARAN MINDA COACH (SEMASA SESI COACHING)
              </p>
              <p>
                <strong>A. Fokus Coaching:</strong> {s.tkc3.fokusCoaching}
              </p>
              <div>
                <strong>B. Tujuan Sesi Coaching:</strong>
                <ul className="list-disc pl-5 space-y-0.5">
                  {s.tkc3.tujuanSesiCoaching.map((t, idx) => (
                    <li key={idx}>{t}</li>
                  ))}
                </ul>
              </div>
              <div>
                <strong>C. Hasil daripada Sesi Coaching:</strong>
                <ul className="list-disc pl-5 space-y-0.5">
                  {s.tkc3.hasilDaripadaSesiCoaching.map((h, idx) => (
                    <li key={idx}>{h}</li>
                  ))}
                </ul>
              </div>
              {s.tkc3.mentalSketchNotes && (
                <p>
                  <strong>Catatan Lakaran Minda:</strong> {s.tkc3.mentalSketchNotes}
                </p>
              )}
              <p className="text-[11px] italic text-slate-500 pt-1">
                Tandatangan Coach: {isSim ? 'SIMULASI (Tiada Tandatangan Sebenar)' : s.tkc3.coachSignature || project.coachName}
              </p>
            </div>

            {/* TKC 4 */}
            <div className="space-y-2 text-xs">
              <p className="font-bold text-[#0F2744]">
                TKC 4 – PELAN TINDAKAN COACHEE (WAY FORWARD)
              </p>
              <p>
                <strong>Matlamat / Objektif (Goal):</strong> {s.tkc4.goal}
              </p>
              <table className="w-full text-[11px] border-collapse">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="p-1.5 border border-slate-300 text-left">Tindakan Coachee</th>
                    <th className="p-1.5 border border-slate-300 text-left">Eviden</th>
                    <th className="p-1.5 border border-slate-300 text-left">*FUFT: Status</th>
                    <th className="p-1.5 border border-slate-300 text-left">*FUFT: Catatan Susulan</th>
                  </tr>
                </thead>
                <tbody>
                  {s.tkc4.actions.map((a, idx) => (
                    <tr key={idx}>
                      <td className="p-1.5 border border-slate-300">{a.actionText}</td>
                      <td className="p-1.5 border border-slate-300">{a.evidenceText || '-'}</td>
                      <td className="p-1.5 border border-slate-300 font-semibold">{a.status}</td>
                      <td className="p-1.5 border border-slate-300">{a.followUpNote || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {s.tkc4.fuftSummary && (
                <p>
                  <strong>*FUFT Ringkasan Penyeliaan:</strong> {s.tkc4.fuftSummary}
                </p>
              )}
              {s.nextSessionFocus && (
                <p className="text-teal-800 bg-teal-50 border border-teal-200 rounded px-2.5 py-1.5">
                  <strong>Fokus Dibawa Ke Sesi Seterusnya:</strong> {s.nextSessionFocus}
                </p>
              )}
              <p className="text-[11px] italic text-slate-500">
                *FUFT: Diisi oleh Coach semasa sesi susulan: Kompetensi ke-10, Standard Kompetensi Coach IAB.
              </p>
            </div>

            {/* TKC 5 */}
            <div className="space-y-1.5 text-xs bg-slate-50/70 border border-slate-200 rounded p-4">
              <p className="font-bold text-[#0F2744]">
                TKC 5 – REFLEKSI COACH (PENILAIAN KENDIRI SESI COACHING)
              </p>
              <p>
                <strong>A. Pengendalian Sesi Coaching:</strong>{' '}
                {TKC5_PENGENDALIAN_ELEMENTS.map(
                  (el) => `${s.tkc5.pengendalianSesiCoaching.includes(el) ? '[√]' : '[ ]'} ${el}`
                ).join(' · ')}
              </p>
              <p>
                <strong>B. Keberhasilan Coaching:</strong>{' '}
                {TKC5_KEBERHASILAN_ELEMENTS.map(
                  (el) => `${s.tkc5.keberhasilanCoaching.includes(el) ? '[√]' : '[ ]'} ${el}`
                ).join(' · ')}
              </p>
              <p>
                <strong>Catatan Refleksi:</strong> {s.tkc5.catatanRefleksi}
              </p>
              <p>
                <strong>Perlukan Penambahbaikan:</strong> {s.tkc5.perlukanPenambahbaikan}
              </p>
            </div>
          </div>
        ))}

        {/* TKC 6 */}
        <div className="space-y-2.5 border-t border-slate-200 pt-6 text-xs">
          <h3 className="text-sm font-bold text-[#0F2744]">
            TKC 6 – BORANG MAKLUM BALAS COACHEE
          </h3>
          {tkc6 ? (
            <div className="space-y-2 bg-slate-50 border border-slate-200 rounded p-4">
              <p>
                <strong>1. Membuka minda untuk merancang tindakan:</strong> {tkc6.q1MindOpening}
              </p>
              <p>
                <strong>2. Pencerahan pengurusan dan kepimpinan:</strong> {tkc6.q2ManagementInsights}
              </p>
              <p>
                <strong>3. Tahap penglibatan dalam sesi coaching:</strong> {tkc6.q3InvolvementLevel}
              </p>
              <p>
                <strong>4. Harapan bagi sesi akan datang:</strong> {tkc6.q4FutureExpectations}
              </p>
              <p>
                <strong>5. Kesan kepada pemikiran / sikap / prestasi kerja harian:</strong>{' '}
                {tkc6.q5DailyWorkImpact}
              </p>
              <p className="text-[11px] text-slate-500 pt-1">
                Diserahkan oleh: {isSim ? `${tkc6.coacheeName} (SIMULASI)` : tkc6.submittedBy || tkc6.coacheeName}
              </p>
            </div>
          ) : (
            <p className="text-xs italic text-slate-500">
              Borang Maklum Balas Coachee TKC 6 belum dilengkapkan.
            </p>
          )}
        </div>

        {(project.postCycleFollowUp || project.executiveSummary) && (
          <div className="space-y-2 border-t border-slate-200 pt-6 text-xs">
            <h3 className="text-sm font-bold text-[#0F2744]">
              LAPORAN AKHIR & SUSULAN PASCA-KITARAN
            </h3>
            {project.postCycleFollowUp && (
              <p>
                <strong>Tindakan Susulan Pasca-Kitaran:</strong> {project.postCycleFollowUp}
              </p>
            )}
            {project.executiveSummary && (
              <div className="whitespace-pre-wrap text-slate-800 leading-relaxed bg-slate-50 border border-slate-200 rounded p-4">
                {project.executiveSummary}
              </div>
            )}
          </div>
        )}

        <div className="border-t border-slate-200 pt-4 flex items-center justify-between text-[11px] text-slate-500">
          <span>Semakan Terkini (2023)</span>
          <span>PENSIJILAN PROGRAM MASTER TRAINER | Certified Coach</span>
        </div>
      </div>
    </div>
  );
}
