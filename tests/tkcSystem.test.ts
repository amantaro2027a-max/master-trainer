import http from 'node:http';
import type { AddressInfo } from 'node:net';
import zlib from 'node:zlib';
import { PDFDocument } from 'pdf-lib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  validateSessionCompleteness,
  validateSessionCreationOrder,
  validateSimulationCycleContinuity,
  validateTKC4AndDeriveContinuity,
  validateTKC6Eligibility,
} from '../src/shared/continuityEngine.ts';
import {
  generateDocxBuffer,
  generatePdfBuffer,
  sanitizeFilename,
  type ExportType,
} from '../server/exportService.ts';
import { createApiApp } from '../server/apiApp.ts';
import {
  CoachingSessionSchema,
  TKC2ContractSchema,
  TKC6FeedbackSchema,
  type AISimulatedSessionResponse,
  type CoachingProject,
  type CoachingSession,
  type TKC2Contract,
  type TKC4Data,
  type TKC6Feedback,
} from '../src/shared/tkcSchema.ts';

function makeTkc4(actions: TKC4Data['actions'], fuftSummary = ''): TKC4Data {
  return {
    coacheeName: 'ABCD',
    date: '2026-06-17',
    goal: 'Memperkasa pengurusan kokurikulum sekolah secara lebih berkesan.',
    actions,
    fuftSummary,
  };
}

describe('TKC 4 Continuity Engine & Session Lifecycle', () => {
  it('enforces 2-4 actions and exactly one Belum Selesai in SIMULASI mode', () => {
    const tooManyUnfinished = makeTkc4([
      {
        actionId: '1',
        actionText: 'Tindakan A yang belum diselesaikan',
        evidenceText: 'Fail unit',
        status: 'Belum Selesai',
        followUpNote: 'Susulan A',
      },
      {
        actionId: '2',
        actionText: 'Tindakan B yang belum diselesaikan',
        evidenceText: 'Minit mesyuarat',
        status: 'Belum Selesai',
        followUpNote: 'Susulan B',
      },
    ]);

    const resFail = validateTKC4AndDeriveContinuity({
      mode: 'SIMULASI',
      sessionNumber: 1,
      agreedSessionCount: 3,
      tkc4: tooManyUnfinished,
    });
    expect(resFail.valid).toBe(false);
    expect(resFail.errors.some((e) => e.includes('TEPAT SATU'))).toBe(true);

    const tooFewActions = makeTkc4([
      {
        actionId: '1',
        actionText: 'Satu tindakan sahaja',
        evidenceText: 'Laporan ringkas',
        status: 'Belum Selesai',
        followUpNote: 'Dibawa ke sesi 2',
      },
    ]);

    const resTooFew = validateTKC4AndDeriveContinuity({
      mode: 'SIMULASI',
      sessionNumber: 1,
      agreedSessionCount: 3,
      tkc4: tooFewActions,
    });
    expect(resTooFew.valid).toBe(false);
    expect(resTooFew.errors.some((e) => e.includes('2 hingga 4'))).toBe(true);

    const missingEvidence = makeTkc4([
      {
        actionId: '1',
        actionText: 'Tindakan A selesai',
        evidenceText: '',
        status: 'Selesai',
        followUpNote: 'Lengkap',
      },
      {
        actionId: '2',
        actionText: 'Tindakan B belum selesai',
        evidenceText: 'Rekod kehadiran',
        status: 'Belum Selesai',
        followUpNote: 'Dibawa ke sesi 2',
      },
    ]);

    const resMissingEv = validateTKC4AndDeriveContinuity({
      mode: 'SIMULASI',
      sessionNumber: 1,
      agreedSessionCount: 3,
      tkc4: missingEvidence,
    });
    expect(resMissingEv.valid).toBe(false);
    expect(resMissingEv.errors.some((e) => e.includes('Eviden'))).toBe(true);
  });

  it('rejects paraphrased nextSessionFocus and preserves exact unfinished action wording', () => {
    const exactText = 'Mengatasi kekurangan jurulatih bertauliah bagi sukan olahraga sekolah.';
    const tkc4 = makeTkc4([
      {
        actionId: '1',
        actionText: 'Mengemaskini fail pengurusan kokurikulum.',
        evidenceText: 'Fail unit kokurikulum',
        status: 'Selesai',
        followUpNote: 'Selesai disemak',
      },
      {
        actionId: '2',
        actionText: exactText,
        evidenceText: 'Analisis data dan sijil kejurulatihan guru',
        status: 'Belum Selesai',
        followUpNote: 'Akan dibincangkan pada sesi akan datang',
      },
      {
        actionId: '3',
        actionText: 'Menganalisis rekod kehadiran mingguan murid.',
        evidenceText: 'Rekod kehadiran kokurikulum',
        status: 'Selesai',
        followUpNote: 'Telah dibentangkan',
      },
    ]);

    const paraphrasedCheck = validateTKC4AndDeriveContinuity({
      mode: 'SIMULASI',
      sessionNumber: 1,
      agreedSessionCount: 3,
      tkc4,
      declaredNextSessionFocus: 'Latihan jurulatih sukan',
    });
    expect(paraphrasedCheck.valid).toBe(false);

    const validCheck = validateTKC4AndDeriveContinuity({
      mode: 'SIMULASI',
      sessionNumber: 1,
      agreedSessionCount: 3,
      tkc4,
      declaredNextSessionFocus: exactText,
    });
    expect(validCheck.valid).toBe(true);
    expect(validCheck.unfinishedActionText).toBe(exactText);
    expect(validCheck.nextSessionNumber).toBe(2);
    expect(validCheck.isFinalSession).toBe(false);
  });

  it('blocks skipping or duplicating session numbers', () => {
    const s1Tkc4 = makeTkc4([
      { actionId: '1', actionText: 'Audit stok.', evidenceText: 'Borang stok', status: 'Selesai', followUpNote: 'Selesai' },
      { actionId: '2', actionText: 'Pelan agihan dana.', evidenceText: 'Draf kertas kerja', status: 'Belum Selesai', followUpNote: 'Bawa ke Sesi 2' },
    ]);

    const skipRes = validateSessionCreationOrder({
      mode: 'SIMULASI',
      targetSessionNumber: 3,
      agreedSessionCount: 3,
      existingSessions: [{ sessionNumber: 1, tkc4: s1Tkc4, nextSessionFocus: 'Pelan agihan dana.' }],
    });
    expect(skipRes.valid).toBe(false);
    expect(skipRes.errors[0]).toContain('Sesi 2 mesti dilengkapkan');

    const dupRes = validateSessionCreationOrder({
      mode: 'SIMULASI',
      targetSessionNumber: 1,
      agreedSessionCount: 3,
      existingSessions: [{ sessionNumber: 1, tkc4: s1Tkc4, nextSessionFocus: 'Pelan agihan dana.' }],
    });
    expect(dupRes.valid).toBe(false);
    expect(dupRes.errors[0]).toContain('telah wujud');
  });

  it('verifies full 3-session simulation cycle and blocks session 4 creation', () => {
    const s1ActionB = 'Menyediakan pelan agihan dana peralatan sukan bersama PIBG.';
    const s2ActionC = 'Melaksanakan pemantauan kehadiran murid secara berkala setiap Rabu.';
    const s3ActionB = 'Menilai keberkesanan modul latihan jurulatih dalaman selepas kitaran.';

    const s1Tkc4 = makeTkc4([
      { actionId: '1', actionText: 'Audit stok peralatan.', evidenceText: 'Borang stok', status: 'Selesai', followUpNote: 'Selesai' },
      { actionId: '2', actionText: s1ActionB, evidenceText: 'Draf kertas kerja PIBG', status: 'Belum Selesai', followUpNote: 'Bawa ke Sesi 2' },
      { actionId: '3', actionText: 'Taklimat guru penasihat.', evidenceText: 'Minit taklimat', status: 'Selesai', followUpNote: 'Selesai' },
    ]);

    const order2 = validateSessionCreationOrder({
      mode: 'SIMULASI',
      targetSessionNumber: 2,
      agreedSessionCount: 3,
      existingSessions: [{ sessionNumber: 1, tkc4: s1Tkc4, nextSessionFocus: s1ActionB }],
    });
    expect(order2.valid).toBe(true);
    expect(order2.requiredFocusText).toBe(s1ActionB);

    const s2Tkc4 = makeTkc4([
      { actionId: '1', actionText: 'Membentang kertas kerja dana.', evidenceText: 'Minit mesyuarat PIBG', status: 'Selesai', followUpNote: 'Diluluskan' },
      { actionId: '2', actionText: 'Mengagih jadual latihan.', evidenceText: 'Jadual rasmi', status: 'Selesai', followUpNote: 'Diedarkan' },
      { actionId: '3', actionText: s2ActionC, evidenceText: 'Instrumen pemantauan draf', status: 'Belum Selesai', followUpNote: 'Bawa ke Sesi 3' },
    ]);

    const order3 = validateSessionCreationOrder({
      mode: 'SIMULASI',
      targetSessionNumber: 3,
      agreedSessionCount: 3,
      existingSessions: [
        { sessionNumber: 1, tkc4: s1Tkc4, nextSessionFocus: s1ActionB },
        { sessionNumber: 2, tkc4: s2Tkc4, nextSessionFocus: s2ActionC },
      ],
    });
    expect(order3.valid).toBe(true);
    expect(order3.requiredFocusText).toBe(s2ActionC);

    const s3Tkc4 = makeTkc4([
      { actionId: '1', actionText: 'Melaksana pemantauan mingguan.', evidenceText: 'Borang skor pemantauan', status: 'Selesai', followUpNote: 'Lengkap' },
      { actionId: '2', actionText: s3ActionB, evidenceText: 'Borang soal selidik guru', status: 'Belum Selesai', followUpNote: 'Susulan pasca-kitaran' },
      { actionId: '3', actionText: 'Merekod kehadiran murid meningkat.', evidenceText: 'Analisis APDM kokurikulum', status: 'Selesai', followUpNote: 'Meningkat 15%' },
    ]);

    const s3Check = validateTKC4AndDeriveContinuity({
      mode: 'SIMULASI',
      sessionNumber: 3,
      agreedSessionCount: 3,
      tkc4: s3Tkc4,
    });
    expect(s3Check.valid).toBe(true);
    expect(s3Check.isFinalSession).toBe(true);
    expect(s3Check.canCreateNextSession).toBe(false);
    expect(s3Check.postCycleFollowUp).toBe(s3ActionB);

    const order4 = validateSessionCreationOrder({
      mode: 'SIMULASI',
      targetSessionNumber: 4,
      agreedSessionCount: 3,
      existingSessions: [
        { sessionNumber: 1, tkc4: s1Tkc4, nextSessionFocus: s1ActionB },
        { sessionNumber: 2, tkc4: s2Tkc4, nextSessionFocus: s2ActionC },
        { sessionNumber: 3, tkc4: s3Tkc4, nextSessionFocus: s3ActionB },
      ],
    });
    expect(order4.valid).toBe(false);
    expect(order4.errors[0]).toContain('hanya menetapkan 3 sesi');
  });

  it('allows REKOD_SEBENAR without forcing simulated 1-unfinished status rule', () => {
    const actualTkc4 = makeTkc4([
      {
        actionId: '1',
        actionText: 'Menyemak fail unit kokurikulum bersama PK Kokurikulum.',
        evidenceText: 'Minit semakan fail',
        status: 'Selesai',
        followUpNote: 'Disahkan',
      },
      {
        actionId: '2',
        actionText: 'Mengemukakan permohonan peruntukan sukan.',
        evidenceText: 'Surat permohonan rasmi',
        status: 'Selesai',
        followUpNote: 'Selesai dihantar',
      },
    ]);

    const check = validateTKC4AndDeriveContinuity({
      mode: 'REKOD_SEBENAR',
      sessionNumber: 1,
      agreedSessionCount: 3,
      tkc4: actualTkc4,
    });
    expect(check.valid).toBe(true);
    expect(check.unfinishedActionText).toBeNull();
  });

  it('validates session completeness across TKC 3, TKC 4, and TKC 5', () => {
    const validTkc3 = {
      coacheeName: 'ABCD',
      date: '2026-06-17',
      sessionNumber: 1,
      fokusCoaching: 'Fokus pengurusan kokurikulum',
      tujuanSesiCoaching: ['Mengenal pasti punca isu'],
      hasilDaripadaSesiCoaching: ['Pelan tindakan berfasa'],
      mentalSketchNotes: '',
      coachSignature: 'COACH 1',
    };
    const validTkc4 = makeTkc4([
      { actionId: '1', actionText: 'Semak fail.', evidenceText: 'Fail unit', status: 'Selesai', followUpNote: 'Siap' },
      { actionId: '2', actionText: 'Bina jadual latihan.', evidenceText: 'Draf jadual', status: 'Belum Selesai', followUpNote: 'Sesi 2' },
    ]);
    const validTkc5 = {
      date: '2026-06-17',
      sessionNumber: 1,
      pengendalianSesiCoaching: ['Komunikasi berkesan'],
      keberhasilanCoaching: ['Penetapan matlamat bersama Coachee'],
      catatanRefleksi: 'Coachee responsif dan terbuka.',
      perlukanPenambahbaikan: 'Tingkatkan soalan probing.',
    };

    expect(
      validateSessionCompleteness({
        mode: 'SIMULASI',
        sessionNumber: 1,
        agreedSessionCount: 3,
        tkc3: validTkc3,
        tkc4: validTkc4,
        tkc5: validTkc5,
      }).valid
    ).toBe(true);

    const incomplete = validateSessionCompleteness({
      mode: 'SIMULASI',
      sessionNumber: 1,
      agreedSessionCount: 3,
      tkc3: { ...validTkc3, fokusCoaching: '', tujuanSesiCoaching: [] },
      tkc4: validTkc4,
      tkc5: { ...validTkc5, pengendalianSesiCoaching: [], keberhasilanCoaching: [], catatanRefleksi: '' },
    });
    expect(incomplete.valid).toBe(false);
    expect(incomplete.errors.length).toBeGreaterThanOrEqual(4);
  });

  it('enforces TKC 6 eligibility only after all agreed sessions complete', () => {
    expect(validateTKC6Eligibility({ agreedSessionCount: 3, completedSessionsCount: 2 }).eligible).toBe(false);
    expect(validateTKC6Eligibility({ agreedSessionCount: 3, completedSessionsCount: 3 }).eligible).toBe(true);
  });
});

describe('TKC Schema & Document Export Engine (DOCX & PDF)', () => {
  const sampleProject: CoachingProject = {
    id: 'proj_1',
    ownerUserId: 'user_1',
    mode: 'SIMULASI',
    title: 'Pemerkasaan Kokurikulum Sekolah',
    coachId: 'coach_1',
    coacheeId: 'coachee_1',
    coachName: 'COACH 1',
    coacheeName: 'ABCD',
    coacheePosition: 'Guru Besar',
    organization: 'SK Contoh Malaysia',
    district: 'Kinta Utara',
    state: 'Perak',
    coacheePhone: '011-3625288',
    coachingIssueCategory: 'Kokurikulum',
    coachingIssue: 'Pemerkasaan pengurusan kokurikulum sekolah secara lebih berkesan.',
    background: 'Kehadiran murid dan kejurulatihan memerlukan perhatian strategik.',
    currentSituation: 'Kekurangan jurulatih bertauliah dan kehadiran rendah.',
    desiredOutcome: 'Pengurusan kokurikulum sistematik dan kehadiran meningkat.',
    agreedSessionCount: 3,
    plannedDates: ['2026-06-17', '2026-07-01', '2026-07-16'],
    deliveryMethod: 'Bersemuka',
    coachingModel: 'GROW',
    status: 'Aktif',
    postCycleFollowUp: 'Susulan penilaian jurulatih dalaman',
    executiveSummary: 'Projek coaching berjalan mengikut Model GROW.',
  };

  const sampleTkc2: TKC2Contract = {
    ownerUserId: 'user_1',
    projectId: 'proj_1',
    mode: 'SIMULASI',
    coachName: 'COACH 1',
    coacheeName: 'ABCD',
    firstSessionDate: '2026-06-17',
    agreedSessionCount: 3,
    coachResponsibilities: ['Membantu mengupayakan coachee menetapkan matlamat.'],
    coacheeResponsibilities: ['Melaksanakan tindakan dengan jujur.'],
    coachingStyle: ['Coaching bukan perkhidmatan kaunseling atau mentoring.'],
    coachingModel: 'GROW',
    confidentialityAgreement: 'Menyimpan kerahsiaan coachee sepenuhnya.',
    mutualCommitment: 'Komitmen penuh kedua-dua pihak.',
    reschedulingNotice: 'Notis sekurang-kurangnya 48 jam sebelum menjadual semula.',
    coachSignatureName: 'COACH 1 (SIMULASI)',
    coachSignatureDate: '2026-06-17',
    coacheeSignatureName: 'ABCD (SIMULASI)',
    coacheeSignatureDate: '2026-06-17',
    approvalStatus: 'Disemak',
  };

  const sampleSession: CoachingSession = {
    id: 'session_1',
    ownerUserId: 'user_1',
    projectId: 'proj_1',
    mode: 'SIMULASI',
    sessionNumber: 1,
    date: '2026-06-17',
    startTime: '8.00mlm',
    endTime: '9.15mlm',
    location: 'GM',
    deliveryMethod: 'Bersemuka',
    coacheeSignatureStatus: 'SIMULASI',
    sessionFocusSource: sampleProject.coachingIssue,
    sessionPlan: {
      sessionTitle: 'Sesi 1: Mengenal Pasti Isu Kokurikulum',
      objectives: ['Mengenal pasti isu sebenar kokurikulum'],
      growQuestions: {
        goal: ['Apakah hasil yang ingin dicapai?'],
        reality: ['Apakah situasi semasa?'],
        options: ['Apakah pilihan yang ada?'],
        wayForward: ['Apakah langkah pertama anda?'],
      },
    },
    growAnalysis: {
      goal: 'Mengenal pasti punca isu kokurikulum.',
      reality: ['Tiada jurulatih bertauliah'],
      options: ['Bekerjasama dengan PPD dan PIBG'],
      wayForward: ['Audit fail kokurikulum'],
    },
    dialogue: [
      { speaker: 'Coach', phase: 'Goal', text: 'Apakah matlamat utama puan bagi sesi ini?' },
      { speaker: 'Coachee', phase: 'Goal', text: 'Saya mahu mengenal pasti punca kehadiran rendah.' },
    ],
    tkc3: {
      coacheeName: 'ABCD',
      date: '2026-06-17',
      sessionNumber: 1,
      fokusCoaching: 'Membantu coachee memperkasa pengurusan kokurikulum sekolah.',
      tujuanSesiCoaching: ['Mengenal pasti isu dan cabaran sebenar.'],
      hasilDaripadaSesiCoaching: ['Menganalisis keadaan semasa secara objektif.'],
      mentalSketchNotes: 'Coachee menunjukkan kesediaan meneroka data kehadiran.',
      coachSignature: 'COACH 1 [SIMULASI]',
    },
    tkc4: makeTkc4(
      [
        {
          actionId: '1',
          actionText: 'Menyemak fail unit kokurikulum.',
          evidenceText: 'Fail unit kokurikulum',
          status: 'Selesai',
          followUpNote: 'Lengkap disemak',
        },
        {
          actionId: '2',
          actionText: 'Menangani isu ketiadaan jurulatih bertauliah.',
          evidenceText: 'Analisis sijil kejurulatihan',
          status: 'Belum Selesai',
          followUpNote: 'Dibawa ke sesi 2',
        },
      ],
      'FUFT Sesi 1: Coachee telah menyemak fail unit kokurikulum dan sedang menyusun pelan jurulatih.'
    ),
    tkc5: {
      date: '2026-06-17',
      sessionNumber: 1,
      pengendalianSesiCoaching: ['Komunikasi berkesan', 'Pendengar yang aktif'],
      keberhasilanCoaching: ['Penetapan matlamat bersama Coachee'],
      catatanRefleksi: 'Coachee mematuhi etika coaching dengan baik.',
      perlukanPenambahbaikan: 'Memperdalam teknik penyoalan probing pada sesi kedua.',
    },
    nextSessionFocus: 'Menangani isu ketiadaan jurulatih bertauliah.',
    recordStatus: 'Disemak',
  };

  const sampleTkc6: TKC6Feedback = {
    ownerUserId: 'user_1',
    projectId: 'proj_1',
    mode: 'SIMULASI',
    coacheeName: 'ABCD',
    completedCycleConfirmed: true,
    q1MindOpening: 'Ya',
    q2ManagementInsights: 'Membantu saya menstruktur pelan kokurikulum berasaskan data.',
    q3InvolvementLevel: 'Tinggi',
    q4FutureExpectations: 'Sesi susulan berfokuskan pemantauan keberkesanan.',
    q5DailyWorkImpact: 'Ada',
    submittedBy: 'ABCD (SIMULASI)',
    recordStatus: 'Disemak',
  };

  it('validates TKC schemas strictly', () => {
    expect(TKC2ContractSchema.safeParse(sampleTkc2).success).toBe(true);
    expect(CoachingSessionSchema.safeParse(sampleSession).success).toBe(true);
    expect(TKC6FeedbackSchema.safeParse(sampleTkc6).success).toBe(true);
    expect(
      TKC6FeedbackSchema.safeParse({ ...sampleTkc6, q1MindOpening: 'Mungkin' }).success
    ).toBe(false);
  });

  it('sanitizes export filenames with diacritics and mode convention', () => {
    const name = sanitizeFilename('Projek Kokurikulum: Sekolah #1!', 'SIMULASI', 'docx');
    expect(name).toMatch(/^TKC_Projek_Kokurikulum_Sekolah_1_SIMULASI_\d{4}-\d{2}-\d{2}\.docx$/);

    const diacriticPdf = sanitizeFilename('Café Akademik — Sesi 1', 'REKOD_SEBENAR', 'pdf');
    expect(diacriticPdf).toMatch(/^TKC_Cafe_Akademik_Sesi_1_REKOD_SEBENAR_\d{4}-\d{2}-\d{2}\.pdf$/);
  });

  it('generates valid DOCX and PDF buffers across all 9 export types and empty sessions fallback', async () => {
    const allTypes: ExportType[] = [
      'tkc1',
      'tkc2',
      'tkc3',
      'tkc4',
      'tkc5',
      'tkc6',
      'full_package',
      'simulation_report',
      'executive_summary',
    ];

    for (const exportType of allTypes) {
      const payload = {
        exportType,
        sessionNumber: 1,
        project: sampleProject,
        tkc2: sampleTkc2,
        sessions: [sampleSession],
        tkc6: sampleTkc6,
      };
      const docxBuf = await generateDocxBuffer(payload);
      expect(docxBuf.length).toBeGreaterThan(1500);
      expect(docxBuf.subarray(0, 2).toString('utf-8')).toBe('PK');

      const pdfBuf = await generatePdfBuffer(payload);
      expect(pdfBuf.length).toBeGreaterThan(1000);
      expect(pdfBuf.subarray(0, 5).toString('utf-8')).toBe('%PDF-');
    }

    // Empty sessions fallback in REKOD_SEBENAR mode
    const emptyPayload = {
      exportType: 'full_package' as const,
      project: { ...sampleProject, mode: 'REKOD_SEBENAR' as const },
      tkc2: null,
      sessions: [],
      tkc6: null,
    };
    const emptyDocx = await generateDocxBuffer(emptyPayload);
    const emptyPdf = await generatePdfBuffer(emptyPayload);
    expect(emptyDocx.subarray(0, 2).toString('utf-8')).toBe('PK');
    expect(emptyPdf.subarray(0, 5).toString('utf-8')).toBe('%PDF-');
  }, 20000);

  function readDocxZipEntries(buf: Buffer): Record<string, string> {
    const entries: Record<string, string> = {};
    // Find End of Central Directory (PK\x05\x06)
    let eocdOffset = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65558); i--) {
      if (buf.readUInt32LE(i) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    expect(eocdOffset).toBeGreaterThan(-1);
    const cdSize = buf.readUInt32LE(eocdOffset + 12);
    const cdOffset = buf.readUInt32LE(eocdOffset + 16);
    let cursor = cdOffset;
    while (cursor < cdOffset + cdSize) {
      expect(buf.readUInt32LE(cursor)).toBe(0x02014b50);
      const method = buf.readUInt16LE(cursor + 10);
      const compSize = buf.readUInt32LE(cursor + 20);
      const nameLen = buf.readUInt16LE(cursor + 28);
      const extraLen = buf.readUInt16LE(cursor + 30);
      const commentLen = buf.readUInt16LE(cursor + 32);
      const localHeaderOffset = buf.readUInt32LE(cursor + 42);
      const name = buf.subarray(cursor + 46, cursor + 46 + nameLen).toString('utf-8');
      cursor += 46 + nameLen + extraLen + commentLen;

      if (!name.endsWith('.xml')) continue;
      const lfhNameLen = buf.readUInt16LE(localHeaderOffset + 26);
      const lfhExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + lfhNameLen + lfhExtraLen;
      const raw = buf.subarray(dataStart, dataStart + compSize);
      const content = method === 0 ? raw : zlib.inflateRawSync(raw);
      entries[name] = content.toString('utf-8');
    }
    return entries;
  }

  it('verifies DOCX OOXML integrity, TKC 1-6 official fields, Unicode, headers/footers, signatures, and PDF pagination/fonts', async () => {
    const threeSessions: CoachingSession[] = [1, 2, 3].map((num) => ({
      ...sampleSession,
      id: `session_${num}`,
      sessionNumber: num,
      date: ['2026-06-17', '2026-07-01', '2026-07-16'][num - 1],
      tkc3: {
        ...sampleSession.tkc3,
        date: ['2026-06-17', '2026-07-01', '2026-07-16'][num - 1],
        sessionNumber: num,
      },
      tkc4: {
        ...sampleSession.tkc4,
        date: ['2026-06-17', '2026-07-01', '2026-07-16'][num - 1],
      },
      tkc5: {
        ...sampleSession.tkc5,
        date: ['2026-06-17', '2026-07-01', '2026-07-16'][num - 1],
        sessionNumber: num,
      },
    }));

    const fullPayload = {
      exportType: 'full_package' as const,
      project: {
        ...sampleProject,
        title: 'Pemerkasaan Kokurikulum — Fasa 2026 ✅',
        mode: 'REKOD_SEBENAR' as const,
      },
      tkc2: { ...sampleTkc2, mode: 'REKOD_SEBENAR' as const },
      sessions: threeSessions.map((s) => ({ ...s, mode: 'REKOD_SEBENAR' as const })),
      tkc6: { ...sampleTkc6, mode: 'REKOD_SEBENAR' as const },
    };

    const docxBuf = await generateDocxBuffer(fullPayload);
    const xmlFiles = readDocxZipEntries(docxBuf);
    const docXml = xmlFiles['word/document.xml'];
    const headerXml = xmlFiles['word/header1.xml'];
    const footerXml = xmlFiles['word/footer1.xml'];

    expect(docXml).toBeTruthy();
    expect(headerXml).toContain('REKOD SEBENAR');
    expect(footerXml).toContain('Semakan Terkini (2023)');
    expect(footerXml).toContain('PAGE');
    expect(footerXml).toContain('NUMPAGES');

    // Adjacent tables must never occur directly (TKC 5 has spacer paragraph)
    expect(docXml).not.toMatch(/<\/w:tbl>\s*<w:tbl\b/);

    // Official TKC 1-6 fields & signature placeholders preserved
    expect(docXml).toContain('Lokasi Pertemuan');
    expect(docXml).toContain('* Kaedah Penyampaian Coaching');
    expect(docXml).toContain('Coach bersetuju:');
    expect(docXml).toContain('Coach dan Coachee bersetuju:');
    expect(docXml).toContain('Tandatangan Coach dan Coachee pada perjanjian ini menunjukkan pemahaman penuh');
    expect(docXml).toContain('Tandatangan: ___________________________');
    expect(docXml).toContain('SEMASA SESI COACHING');
    expect(docXml).toContain('*FUFT');
    expect(docXml).toContain('Tandakan ( √ ) domain yang dilakukan refleksi');
    expect(docXml.replace(/&apos;/g, "'").replace(/&amp;/g, '&')).toContain(
      "Diisi oleh Coachee setelah selesai 'cycle' coaching dan dianalisa."
    );
    expect(docXml).toContain('[√] Ya');
    expect(docXml).toContain('—');

    // Empty TKC 1 fallback must span all 9 grid columns cleanly
    const emptyTkc1Docx = await generateDocxBuffer({
      exportType: 'tkc1',
      project: fullPayload.project,
      tkc2: null,
      sessions: [],
      tkc6: null,
    });
    const emptyXml = readDocxZipEntries(emptyTkc1Docx)['word/document.xml'];
    expect(emptyXml).toContain('<w:gridSpan w:val="9"/>');

    // PDF verification: 13 pages for full 3-session package + DejaVuSans Unicode embedding
    const pdfBuf = await generatePdfBuffer(fullPayload);
    const parsedPdf = await PDFDocument.load(pdfBuf);
    expect(parsedPdf.getPageCount()).toBe(13);
    expect(pdfBuf.length).toBeGreaterThan(100_000);
    const fontObjectsText = Array.from(parsedPdf.context.enumerateIndirectObjects())
      .map(([, obj]) => obj.toString())
      .join('\n');
    expect(fontObjectsText).toContain('DejaVuSans');

    // Long multi-page TKC 4 cell should split safely across multiple PDF pages without error
    const stressPdfBuf = await generatePdfBuffer({
      exportType: 'tkc4',
      sessionNumber: 1,
      project: { ...sampleProject, agreedSessionCount: 1 },
      tkc2: sampleTkc2,
      sessions: [
        {
          ...threeSessions[0],
          tkc4: {
            ...threeSessions[0].tkc4,
            actions: [
              {
                actionId: 'stress-1',
                actionText: Array(30)
                  .fill('Pelaksanaan pelan tindakan pengurusan kokurikulum sekolah secara menyeluruh.')
                  .join(' '),
                evidenceText: 'Fail induk lengkap dan laporan bergambar',
                status: 'Selesai',
                followUpNote: 'Lengkap disemak',
              },
              threeSessions[0].tkc4.actions[1],
            ],
          },
        },
      ],
      tkc6: null,
    });
    const stressPdf = await PDFDocument.load(stressPdfBuf);
    expect(stressPdf.getPageCount()).toBeGreaterThanOrEqual(2);
  });
});

describe('Comprehensive 3-Session TKC 4 Simulation & Backend HTTP Validation', () => {
  const s1Unfinished = 'Menyediakan pelan agihan dana peralatan sukan bersama PIBG.';
  const s2Unfinished = 'Melaksanakan pemantauan kehadiran murid secara berkala setiap Rabu.';
  const s3Unfinished = 'Menilai keberkesanan modul latihan jurulatih dalaman selepas kitaran.';

  const makeActionsForCount = (count: number, unfinishedText: string): TKC4Data['actions'] => {
    const list: TKC4Data['actions'] = [];
    for (let i = 1; i <= count; i++) {
      const isLast = i === count;
      list.push({
        actionId: `act-${count}-${i}`,
        actionText: isLast ? unfinishedText : `Tindakan selesai #${i} bagi mencapai sasaran unit.`,
        evidenceText: `Eviden simulasi #${i} (fail dan rekod unit)`,
        status: isLast ? 'Belum Selesai' : 'Selesai',
        followUpNote: isLast ? 'Dibawa ke fokus berikutnya tanpa perubahan' : 'Disahkan selesai',
      });
    }
    return list;
  };

  let server: http.Server;
  let baseUrl = '';
  let generatorCalls = 0;

  const stubGenerateSession = async (input: {
    sessionNumber: number;
    agreedSessionCount: number;
    previousUnfinishedAction: string | null;
  }): Promise<AISimulatedSessionResponse> => {
    generatorCalls += 1;
    const actionCountBySession: Record<number, number> = { 1: 2, 2: 3, 3: 4 };
    const unfinishedBySession: Record<number, string> = {
      1: s1Unfinished,
      2: s2Unfinished,
      3: s3Unfinished,
    };
    const num = input.sessionNumber;
    const count = actionCountBySession[num] ?? 3;
    const unfinished = unfinishedBySession[num] ?? `Tindakan belum selesai sesi ${num}`;

    return {
      mode: 'SIMULASI',
      sessionNumber: num,
      sessionTitle: `Sesi ${num}: Simulasi Coaching TKC`,
      grow: {
        goal: input.previousUnfinishedAction || 'Memperkasa pengurusan kokurikulum sekolah.',
        reality: ['Analisis data kehadiran semasa'],
        options: ['Bengkel dalaman dan sokongan PIBG'],
        wayForward: ['Melaksanakan pelan tindakan berfasa'],
      },
      growQuestions: {
        goal: ['Apakah hasil khusus yang ingin dicapai?'],
        reality: ['Apakah cabaran utama yang dihadapi sekarang?'],
        options: ['Apakah alternatif yang paling realistik?'],
        wayForward: ['Bilakah tindakan ini akan dimulakan?'],
      },
      objectives: ['Mengupayakan Coachee merancang pelan tindakan konkrit'],
      dialogue: [
        { speaker: 'Coach', phase: 'Pembukaan', text: 'Selamat datang ke sesi coaching hari ini.' },
        { speaker: 'Coachee', phase: 'Pembukaan', text: 'Terima kasih Coach, saya bersedia.' },
        { speaker: 'Coach', phase: 'Goal', text: 'Apakah fokus utama yang ingin kita capai?' },
        { speaker: 'Coachee', phase: 'Goal', text: input.previousUnfinishedAction || 'Menyusun semula gerak kerja kokurikulum.' },
        { speaker: 'Coach', phase: 'Way Forward', text: 'Apakah komitmen tindakan anda selepas sesi ini?' },
        { speaker: 'Coachee', phase: 'Way Forward', text: 'Saya akan laksanakan semua tindakan yang dipersetujui.' },
      ],
      tkc3: {
        fokusCoaching: input.previousUnfinishedAction || 'Memperkasa pengurusan kokurikulum sekolah.',
        tujuanSesiCoaching: ['Membimbing Coachee mengenal pasti keutamaan tindakan.'],
        hasilDaripadaSesiCoaching: ['Coachee menetapkan pelan tindakan dengan eviden jelas.'],
        mentalSketchNotes: 'Coachee responsif terhadap penyoalan terbuka.',
      },
      tkc4: {
        goal: input.previousUnfinishedAction || 'Memperkasa pengurusan kokurikulum sekolah.',
        actions: makeActionsForCount(count, unfinished).map((a) => ({
          actionText: a.actionText,
          evidenceText: a.evidenceText,
          status: a.status,
          followUpNote: a.followUpNote,
        })),
      },
      tkc5: {
        pengendalianSesiCoaching: ['Komunikasi berkesan', 'Pendengar yang aktif'],
        keberhasilanCoaching: ['Penetapan matlamat bersama Coachee'],
        catatanRefleksi: 'Sesi berjalan lancar mengikut etika coaching.',
        perlukanPenambahbaikan: 'Memperdalam soalan probing pada fasa Options.',
      },
      nextSessionFocus: unfinished,
    };
  };

  beforeAll(async () => {
    const app = createApiApp({
      authMiddleware: (req, _res, next) => {
        (req as { user?: { uid: string; emailVerified: boolean } }).user = {
          uid: 'user_1',
          emailVerified: true,
        };
        next();
      },
      rateLimiter: (_req, _res, next) => next(),
      generateSimulatedSessionFn: stubGenerateSession as never,
    });
    server = app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', resolve));
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  async function postApi(path: string, body: unknown) {
    const res = await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await res.json() : await res.arrayBuffer();
    return { status: res.status, data };
  }

  it('rejects <2 actions, >4 actions, 0 Belum Selesai, 2 Belum Selesai, and modified focus text on backend', async () => {
    // 1 action (<2) -> 422
    const resOne = await postApi('/api/continuity/validate', {
      mode: 'SIMULASI',
      sessionNumber: 1,
      agreedSessionCount: 3,
      tkc4: makeTkc4(makeActionsForCount(1, s1Unfinished)),
      declaredNextSessionFocus: s1Unfinished,
    });
    expect(resOne.status).toBe(422);
    expect((resOne.data as { errors: string[] }).errors.some((e) => e.includes('2 hingga 4'))).toBe(true);

    // 5 actions (>4) -> 422
    const resFive = await postApi('/api/continuity/validate', {
      mode: 'SIMULASI',
      sessionNumber: 1,
      agreedSessionCount: 3,
      tkc4: makeTkc4(makeActionsForCount(5, s1Unfinished)),
      declaredNextSessionFocus: s1Unfinished,
    });
    expect(resFive.status).toBe(422);
    expect((resFive.data as { errors: string[] }).errors.some((e) => e.includes('2 hingga 4'))).toBe(true);

    // 0 Belum Selesai -> 422
    const zeroUnfinished = makeActionsForCount(3, s1Unfinished).map((a) => ({
      ...a,
      status: 'Selesai' as const,
    }));
    const resZero = await postApi('/api/continuity/validate', {
      mode: 'SIMULASI',
      sessionNumber: 1,
      agreedSessionCount: 3,
      tkc4: makeTkc4(zeroUnfinished),
    });
    expect(resZero.status).toBe(422);
    expect((resZero.data as { errors: string[] }).errors.some((e) => e.includes('TEPAT SATU'))).toBe(true);

    // 2 Belum Selesai -> 422
    const twoUnfinished = makeActionsForCount(3, s1Unfinished);
    twoUnfinished[0].status = 'Belum Selesai';
    const resTwo = await postApi('/api/continuity/validate', {
      mode: 'SIMULASI',
      sessionNumber: 1,
      agreedSessionCount: 3,
      tkc4: makeTkc4(twoUnfinished),
    });
    expect(resTwo.status).toBe(422);
    expect((resTwo.data as { errors: string[] }).errors.some((e) => e.includes('TEPAT SATU'))).toBe(true);

    // Modified / whitespace-altered / empty declaredNextSessionFocus -> 422
    const resWhitespace = await postApi('/api/continuity/validate', {
      mode: 'SIMULASI',
      sessionNumber: 1,
      agreedSessionCount: 3,
      tkc4: makeTkc4(makeActionsForCount(2, s1Unfinished)),
      declaredNextSessionFocus: `${s1Unfinished} `,
    });
    expect(resWhitespace.status).toBe(422);

    const resEmptyFocus = await postApi('/api/continuity/validate', {
      mode: 'SIMULASI',
      sessionNumber: 1,
      agreedSessionCount: 3,
      tkc4: makeTkc4(makeActionsForCount(2, s1Unfinished)),
      declaredNextSessionFocus: '',
    });
    expect(resEmptyFocus.status).toBe(422);

    // Session 4 on 3-session contract -> 422
    const resSession4 = await postApi('/api/continuity/validate', {
      mode: 'SIMULASI',
      sessionNumber: 4,
      agreedSessionCount: 3,
      tkc4: makeTkc4(makeActionsForCount(2, s3Unfinished)),
    });
    expect(resSession4.status).toBe(422);
  });

  it('executes full 3-session simulation via backend API with 2-4 actions, exact carry-forward, post-cycle follow-up, and blocks session 4', async () => {
    generatorCalls = 0;
    const createdSessions: Array<{
      sessionNumber: number;
      sessionFocusSource: string;
      tkc4: TKC4Data;
      nextSessionFocus: string;
    }> = [];

    const basePayload = {
      mode: 'SIMULASI' as const,
      projectTitle: 'Pemerkasaan Kokurikulum Sekolah',
      coachName: 'COACH 1',
      coacheeName: 'ABCD',
      coacheePosition: 'Guru Besar',
      organization: 'SK Contoh Malaysia',
      coachingIssue: 'Pemerkasaan pengurusan kokurikulum sekolah secara lebih berkesan.',
      desiredOutcome: 'Pengurusan kokurikulum sistematik.',
      coachingModel: 'GROW',
      agreedSessionCount: 3,
    };

    // Session 1 (2 actions, 1 Belum Selesai = s1Unfinished)
    const r1 = await postApi('/api/ai/generate-session', {
      ...basePayload,
      sessionNumber: 1,
      existingSessions: [],
    });
    expect(r1.status).toBe(200);
    const d1 = r1.data as {
      ok: true;
      data: AISimulatedSessionResponse;
      sessionFocusSource: string;
      continuity: ReturnType<typeof validateTKC4AndDeriveContinuity>;
    };
    expect(d1.data.tkc4.actions.length).toBe(2);
    expect(d1.data.tkc4.actions.filter((a) => a.status === 'Belum Selesai')).toHaveLength(1);
    expect(d1.data.nextSessionFocus).toBe(s1Unfinished);
    expect(d1.continuity.isFinalSession).toBe(false);
    expect(d1.continuity.canCreateNextSession).toBe(true);
    expect(d1.continuity.nextSessionNumber).toBe(2);
    expect(d1.continuity.postCycleFollowUp).toBeNull();

    createdSessions.push({
      sessionNumber: 1,
      sessionFocusSource: d1.sessionFocusSource,
      tkc4: makeTkc4(
        d1.data.tkc4.actions.map((a, idx) => ({ actionId: `s1-${idx + 1}`, ...a }))
      ),
      nextSessionFocus: d1.data.nextSessionFocus,
    });

    // Reject generating Session 2 if Session 1's nextSessionFocus was modified
    const tamperedS1Check = await postApi('/api/ai/generate-session', {
      ...basePayload,
      sessionNumber: 2,
      existingSessions: [
        { ...createdSessions[0], nextSessionFocus: 'Teks diubah suai secara manual' },
      ],
    });
    expect(tamperedS1Check.status).toBe(400);

    // Session 2 (3 actions, 1 Belum Selesai = s2Unfinished, focus verbatim from S1)
    const r2 = await postApi('/api/ai/generate-session', {
      ...basePayload,
      sessionNumber: 2,
      existingSessions: createdSessions,
    });
    expect(r2.status).toBe(200);
    const d2 = r2.data as typeof d1;
    expect(d2.sessionFocusSource).toBe(s1Unfinished);
    expect(d2.data.tkc4.actions.length).toBe(3);
    expect(d2.data.tkc4.actions.filter((a) => a.status === 'Belum Selesai')).toHaveLength(1);
    expect(d2.data.nextSessionFocus).toBe(s2Unfinished);
    expect(d2.continuity.isFinalSession).toBe(false);
    expect(d2.continuity.canCreateNextSession).toBe(true);
    expect(d2.continuity.nextSessionNumber).toBe(3);
    expect(d2.continuity.postCycleFollowUp).toBeNull();

    createdSessions.push({
      sessionNumber: 2,
      sessionFocusSource: d2.sessionFocusSource,
      tkc4: makeTkc4(
        d2.data.tkc4.actions.map((a, idx) => ({ actionId: `s2-${idx + 1}`, ...a }))
      ),
      nextSessionFocus: d2.data.nextSessionFocus,
    });

    // Session 3 (Final session: 4 actions, 1 Belum Selesai = s3Unfinished, focus verbatim from S2)
    const r3 = await postApi('/api/ai/generate-session', {
      ...basePayload,
      sessionNumber: 3,
      existingSessions: createdSessions,
    });
    expect(r3.status).toBe(200);
    const d3 = r3.data as typeof d1;
    expect(d3.sessionFocusSource).toBe(s2Unfinished);
    expect(d3.data.tkc4.actions.length).toBe(4);
    expect(d3.data.tkc4.actions.filter((a) => a.status === 'Belum Selesai')).toHaveLength(1);
    expect(d3.data.nextSessionFocus).toBe(s3Unfinished);
    expect(d3.continuity.isFinalSession).toBe(true);
    expect(d3.continuity.canCreateNextSession).toBe(false);
    expect(d3.continuity.nextSessionNumber).toBeNull();
    expect(d3.continuity.postCycleFollowUp).toBe(s3Unfinished);

    createdSessions.push({
      sessionNumber: 3,
      sessionFocusSource: d3.sessionFocusSource,
      tkc4: makeTkc4(
        d3.data.tkc4.actions.map((a, idx) => ({ actionId: `s3-${idx + 1}`, ...a }))
      ),
      nextSessionFocus: d3.data.nextSessionFocus,
    });

    // Attempting Session 4 MUST be rejected at backend without invoking generator
    const callsBeforeS4 = generatorCalls;
    const r4 = await postApi('/api/ai/generate-session', {
      ...basePayload,
      sessionNumber: 4,
      existingSessions: createdSessions,
    });
    expect(r4.status).toBe(400);
    expect(generatorCalls).toBe(callsBeforeS4);

    // Full cycle validation route confirms unbroken 3-session chain
    const cycleRes = await postApi('/api/continuity/validate-cycle', {
      mode: 'SIMULASI',
      agreedSessionCount: 3,
      sessions: createdSessions,
      projectPostCycleFollowUp: s3Unfinished,
    });
    expect(cycleRes.status).toBe(200);
    const cycleData = cycleRes.data as ReturnType<typeof validateSimulationCycleContinuity> & { ok: boolean };
    expect(cycleData.valid).toBe(true);
    expect(cycleData.isCycleComplete).toBe(true);
    expect(cycleData.canCreateNextSession).toBe(false);
    expect(cycleData.nextSessionNumber).toBeNull();
    expect(cycleData.postCycleFollowUp).toBe(s3Unfinished);
    expect(cycleData.sessionResults.map((s) => s.carriedToNextFocus)).toEqual([
      s1Unfinished,
      s2Unfinished,
      null,
    ]);

    // Reject if Session 3's focus source differs from Session 2's unfinished action
    const brokenChainRes = await postApi('/api/continuity/validate-cycle', {
      mode: 'SIMULASI',
      agreedSessionCount: 3,
      sessions: [
        createdSessions[0],
        createdSessions[1],
        { ...createdSessions[2], sessionFocusSource: 'Parafrasa yang diubah' },
      ],
      projectPostCycleFollowUp: s3Unfinished,
    });
    expect(brokenChainRes.status).toBe(422);

    // Reject if projectPostCycleFollowUp differs from Session 3 unfinished action
    const wrongFollowUpRes = await postApi('/api/continuity/validate-cycle', {
      mode: 'SIMULASI',
      agreedSessionCount: 3,
      sessions: createdSessions,
      projectPostCycleFollowUp: 'Susulan diubah suai',
    });
    expect(wrongFollowUpRes.status).toBe(422);

    // Reject extra 4th session in validate-cycle
    const extraSessionCycle = await postApi('/api/continuity/validate-cycle', {
      mode: 'SIMULASI',
      agreedSessionCount: 3,
      sessions: [
        ...createdSessions,
        {
          sessionNumber: 4,
          sessionFocusSource: s3Unfinished,
          tkc4: makeTkc4(makeActionsForCount(2, 'Tindakan tambahan sesi 4')),
          nextSessionFocus: 'Tindakan tambahan sesi 4',
        },
      ],
    });
    expect(extraSessionCycle.status).toBe(422);
  });

  it('rejects exporting extra sessions beyond agreedSessionCount', async () => {
    const baseSession: CoachingSession = {
      id: 'session_1',
      ownerUserId: 'user_1',
      projectId: 'proj_1',
      mode: 'SIMULASI',
      sessionNumber: 1,
      date: '2026-06-17',
      startTime: '8.00mlm',
      endTime: '9.15mlm',
      location: 'GM',
      deliveryMethod: 'Bersemuka',
      coacheeSignatureStatus: 'SIMULASI',
      sessionFocusSource: 'Isu asal',
      sessionPlan: {
        sessionTitle: 'Sesi 1',
        objectives: ['Objektif 1'],
        growQuestions: { goal: ['G?'], reality: ['R?'], options: ['O?'], wayForward: ['W?'] },
      },
      growAnalysis: { goal: 'G', reality: ['R'], options: ['O'], wayForward: ['W'] },
      dialogue: [{ speaker: 'Coach', phase: 'Goal', text: 'Soalan?' }],
      tkc3: {
        coacheeName: 'ABCD',
        date: '2026-06-17',
        sessionNumber: 1,
        fokusCoaching: 'Fokus',
        tujuanSesiCoaching: ['Tujuan'],
        hasilDaripadaSesiCoaching: ['Hasil'],
        mentalSketchNotes: '',
        coachSignature: 'COACH 1',
      },
      tkc4: makeTkc4(makeActionsForCount(2, s1Unfinished)),
      tkc5: {
        date: '2026-06-17',
        sessionNumber: 1,
        pengendalianSesiCoaching: ['Komunikasi berkesan'],
        keberhasilanCoaching: ['Penetapan matlamat bersama Coachee'],
        catatanRefleksi: 'Baik dan teratur.',
        perlukanPenambahbaikan: 'Teruskan penyoalan terbuka.',
      },
      nextSessionFocus: s1Unfinished,
      recordStatus: 'Disemak',
    };

    const project: CoachingProject = {
      id: 'proj_1',
      ownerUserId: 'user_1',
      mode: 'SIMULASI',
      title: 'Projek 3 Sesi',
      coachId: 'coach_1',
      coacheeId: 'coachee_1',
      coachName: 'COACH 1',
      coacheeName: 'ABCD',
      coacheePosition: 'Guru Besar',
      organization: 'SK Contoh',
      district: 'Kinta',
      state: 'Perak',
      coacheePhone: '012-3456789',
      coachingIssueCategory: 'Kokurikulum',
      coachingIssue: 'Isu kokurikulum',
      background: 'Latar belakang',
      currentSituation: 'Situasi semasa',
      desiredOutcome: 'Hasil diingini',
      agreedSessionCount: 3,
      plannedDates: ['2026-06-17', '2026-07-01', '2026-07-16'],
      deliveryMethod: 'Bersemuka',
      coachingModel: 'GROW',
      status: 'Aktif',
      postCycleFollowUp: s3Unfinished,
      executiveSummary: '',
    };

    const extraSessions = [1, 2, 3, 4].map((num) => ({
      ...baseSession,
      id: `session_${num}`,
      sessionNumber: num,
    }));

    const exportRes = await postApi('/api/export/docx', {
      exportType: 'full_package',
      project,
      tkc2: null,
      sessions: extraSessions,
      tkc6: null,
    });
    expect(exportRes.status).toBe(403);
  });
});
