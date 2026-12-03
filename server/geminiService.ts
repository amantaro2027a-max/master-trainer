import { GoogleGenAI, Type } from '@google/genai';
import { z } from 'zod';
import {
  AISimulatedSessionResponseSchema,
  AIActualAssistResponseSchema,
  type AISimulatedSessionResponse,
  type AIActualAssistResponse,
  type CoachingMode,
  type TKC4Data,
  type TKC3Data,
  type TKC5Data,
  TKC5_PENGENDALIAN_ELEMENTS,
  TKC5_KEBERHASILAN_ELEMENTS,
} from '../src/shared/tkcSchema.ts';
import { validateTKC4AndDeriveContinuity } from '../src/shared/continuityEngine.ts';

const ALLOWED_MODELS = new Set(['gemini-4-hydrogen', 'gemini-3.1-flash-lite']);
const DEFAULT_MODEL = process.env.GEMINI_COACHING_MODEL && ALLOWED_MODELS.has(process.env.GEMINI_COACHING_MODEL)
  ? process.env.GEMINI_COACHING_MODEL
  : 'gemini-4-hydrogen';

function resolveModel(requestedModel?: string): string {
  if (requestedModel && ALLOWED_MODELS.has(requestedModel)) {
    return requestedModel;
  }
  return DEFAULT_MODEL;
}

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi pada pelayan.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const SYSTEM_INSTRUCTION_COACHING = `Anda ialah Pakar Coaching Pendidikan Malaysia (Certified Coach IAB / Master Trainer KPM) yang fasih dalam Bahasa Melayu profesional sektor pendidikan Malaysia (Pengetua, Guru Besar, PPD, JPN, IAB, KPM).

PRINSIP WAJIB COACHING TKC:
1. Coaching BUKAN perkhidmatan kaunseling atau mentoring.
2. Coach bertindak sebagai pemudah cara yang merangsang pemikiran melalui soalan terbuka, mendalam (probing), reflektif, dan berimpak tinggi berpandukan Model GROW (Goal, Reality, Options, Way Forward).
3. Coach TIDAK memberi jawapan terus, arahan, atau syarahan. Coachee sendiri yang meneroka realiti, menjana pilihan, dan memiliki pelan tindakan (Way Forward).
4. Semua output mestilah dalam Bahasa Melayu yang jelas, profesional, autentik kepada konteks pengurusan sekolah di Malaysia.
5. Jangan pernah mendakwa peristiwa simulasi sebagai rekod sebenar.`;

async function callGeminiJson<T>(params: {
  model?: string;
  prompt: string;
  responseSchema: Record<string, unknown>;
  zodSchema: z.ZodType<T>;
}): Promise<T> {
  const ai = getGenAIClient();
  const modelName = resolveModel(params.model);

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: params.prompt,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION_COACHING,
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Respons JSON kosong daripada Gemini AI.');
      }

      const parsedJson = JSON.parse(rawText);
      return params.zodSchema.parse(parsedJson);
    } catch (err) {
      lastError = err;
    }
  }

  throw new Error(
    `Penjanaan AI gagal atau struktur JSON tidak sah: ${
      lastError instanceof Error ? lastError.message : 'Ralat tidak diketahui'
    }`
  );
}

const IssueDraftSchema = z.object({
  coachingIssue: z.string().min(5).max(800),
  background: z.string().min(10).max(2500),
  currentSituation: z.string().min(10).max(2500),
  desiredOutcome: z.string().min(10).max(2500),
});

export async function generateCoachingIssue(input: {
  category: string;
  coacheePosition: string;
  organization: string;
  customHint?: string;
  mode: CoachingMode;
  model?: string;
}) {
  const prompt = `Jana cadangan isu coaching pendidikan bagi konteks berikut:
- Kategori Isu: ${input.category}
- Jawatan Coachee: ${input.coacheePosition}
- Organisasi/Sekolah: ${input.organization}
- Mod: ${input.mode === 'SIMULASI' ? 'SIMULASI (senario latihan fiksyen)' : 'REKOD SEBENAR (draf penstrukturan bahasa untuk disemak pengguna)'}
${input.customHint ? `- Petunjuk pengguna: ${input.customHint}` : ''}

Pastikan huraian menyentuh isu kepimpinan/pengurusan sekolah di Malaysia yang realistik, situasi semasa yang objektif, dan situasi diingini yang boleh diukur.`;

  return callGeminiJson({
    model: input.model,
    prompt,
    zodSchema: IssueDraftSchema,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        coachingIssue: { type: Type.STRING, description: 'Pernyataan isu coaching utama yang jelas.' },
        background: { type: Type.STRING, description: 'Latar belakang isu di sekolah/organisasi.' },
        currentSituation: { type: Type.STRING, description: 'Situasi semasa secara objektif.' },
        desiredOutcome: { type: Type.STRING, description: 'Situasi diingini selepas kitaran coaching.' },
      },
      required: ['coachingIssue', 'background', 'currentSituation', 'desiredOutcome'],
    },
  });
}

const ContractDraftSchema = z.object({
  coachResponsibilities: z.array(z.string()).min(2).max(5),
  coacheeResponsibilities: z.array(z.string()).min(3).max(5),
  coachingStyle: z.array(z.string()).min(2).max(4),
  confidentialityAgreement: z.string().min(10).max(1200),
  mutualCommitment: z.string().min(10).max(1200),
  reschedulingNotice: z.string().min(10).max(400),
});

export async function generateCoachingContract(input: {
  coachName: string;
  coacheeName: string;
  coachingModel: string;
  agreedSessionCount: number;
  coachingIssue: string;
  model?: string;
}) {
  const prompt = `Sediakan draf TKC 2 (Kontrak Coaching) berdasarkan dokumen standard Certified Coach IAB bagi:
- Coach: ${input.coachName}
- Coachee: ${input.coacheeName}
- Model: ${input.coachingModel}
- Bilangan Sesi Dipersetujui: ${input.agreedSessionCount}
- Fokus Isu: ${input.coachingIssue}

WAJIB mengekalkan prinsip kontrak TKC 2:
1. Coaching bukan kaunseling atau mentoring.
2. Coach membantu mengupayakan Coachee; Coachee sendiri menetapkan pilihan dan penyelesaian.
3. Kerahsiaan Coachee dipelihara sepenuhnya.
4. Notis penjadualan semula sekurang-kurangnya 48 jam.`;

  return callGeminiJson({
    model: input.model,
    prompt,
    zodSchema: ContractDraftSchema,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        coachResponsibilities: { type: Type.ARRAY, items: { type: Type.STRING } },
        coacheeResponsibilities: { type: Type.ARRAY, items: { type: Type.STRING } },
        coachingStyle: { type: Type.ARRAY, items: { type: Type.STRING } },
        confidentialityAgreement: { type: Type.STRING },
        mutualCommitment: { type: Type.STRING },
        reschedulingNotice: { type: Type.STRING },
      },
      required: [
        'coachResponsibilities',
        'coacheeResponsibilities',
        'coachingStyle',
        'confidentialityAgreement',
        'mutualCommitment',
        'reschedulingNotice',
      ],
    },
  });
}

export async function generateSimulatedSession(input: {
  projectTitle: string;
  coachName: string;
  coacheeName: string;
  coacheePosition: string;
  organization: string;
  coachingIssue: string;
  desiredOutcome: string;
  coachingModel: string;
  sessionNumber: number;
  agreedSessionCount: number;
  previousUnfinishedAction: string | null;
  model?: string;
}): Promise<AISimulatedSessionResponse> {
  if (!Number.isInteger(input.sessionNumber) || input.sessionNumber < 1) {
    throw new Error('Nombor sesi simulasi mestilah sekurang-kurangnya 1.');
  }
  if (input.sessionNumber > input.agreedSessionCount) {
    throw new Error(
      `Tidak boleh menjana Sesi ${input.sessionNumber} kerana kontrak hanya menetapkan ${input.agreedSessionCount} sesi.`
    );
  }
  if (input.sessionNumber > 1 && (!input.previousUnfinishedAction || !input.previousUnfinishedAction.trim())) {
    throw new Error(
      `Tindakan "Belum Selesai" daripada Sesi ${input.sessionNumber - 1} diperlukan sebelum menjana Sesi ${input.sessionNumber}.`
    );
  }

  const focusInstruction =
    input.sessionNumber === 1
      ? `Ini ialah SESI 1 daripada ${input.agreedSessionCount}. Fokus utama adalah isu projek: "${input.coachingIssue}".`
      : `Ini ialah SESI ${input.sessionNumber} daripada ${input.agreedSessionCount}.
ATURAN KESELANJARAN MANDATORI:
Tindakan berstatus "Belum Selesai" daripada TKC 4 Sesi ${input.sessionNumber - 1} ialah:
"${input.previousUnfinishedAction}"
Sesi ${input.sessionNumber} MESTI memfokuskan secara khusus kepada tindakan yang belum selesai ini!
Jangan ubah atau parafrasa teks tindakan ini dalam medan nextSessionFocus sebelumnya.`;

  const prompt = `Jana satu SESI COACHING SIMULASI LENGKAP (MOD: SIMULASI) untuk projek pendidikan berikut:
- Tajuk Projek: ${input.projectTitle}
- Coach: ${input.coachName}
- Coachee: ${input.coacheeName} (${input.coacheePosition}, ${input.organization})
- Isu Utama: ${input.coachingIssue}
- Hasil Diingini: ${input.desiredOutcome}
- Model: ${input.coachingModel}
${focusInstruction}

SYARAT KETAT OUTPUT JSON:
1. "mode" mestilah "SIMULASI" dan "sessionNumber" mestilah ${input.sessionNumber}.
2. "dialogue": Bina dialog realistik (10 hingga 14 giliran Coach & Coachee) mengikut fasa GROW. Coach menyoal secara terbuka dan probing; Coachee menemui kesedaran dan memilih tindakan sendiri.
3. "tkc3":
   - fokusCoaching: Fokus sesi (jika Sesi > 1, mesti berteraskan tindakan belum selesai dari sesi sebelumnya).
   - tujuanSesiCoaching: 1-3 butiran apa yang Coach ingin capai dalam mengupayakan Coachee.
   - hasilDaripadaSesiCoaching: 2-3 butiran nilai tambah/hasil yang Coachee capai di akhir sesi.
   - mentalSketchNotes: Catatan lakaran minda (Mental Sketch) Coach semasa sesi.
4. "tkc4" (AMAT KRITIKAL):
   - actions mestilah mempunyai antara 2 hingga 4 tindakan sahaja (disyorkan 3 tindakan).
   - TEPAT SATU (1) tindakan MESTI berstatus "Belum Selesai" dan semua tindakan lain MESTI berstatus "Selesai".
   - Setiap tindakan MESTI mempunyai "evidenceText" (contoh eviden simulasi yang spesifik seperti fail unit, minit mesyuarat, rekod data) dan "followUpNote" (catatan FUFT).
   - Bagi tindakan "Belum Selesai", nyatakan contoh eviden yang sedang dirancang/dalam proses dan catatan FUFT bahawa ia akan dibawa ke sesi akan datang (atau susulan pasca-kitaran jika ini sesi terakhir).
5. "tkc5" (Refleksi dari sudut pandangan Coach):
   - pengendalianSesiCoaching: pilih daripada ${JSON.stringify(TKC5_PENGENDALIAN_ELEMENTS)}
   - keberhasilanCoaching: pilih daripada ${JSON.stringify(TKC5_KEBERHASILAN_ELEMENTS)}
   - catatanRefleksi & perlukanPenambahbaikan: tulis refleksi kendiri Coach yang jujur dan konstruktif.
6. "nextSessionFocus": Salin TEKS ASAL SEPENUHNYA bagi tindakan yang berstatus "Belum Selesai" dalam tkc4.actions.`;

  const result = await callGeminiJson({
    model: input.model,
    prompt,
    zodSchema: AISimulatedSessionResponseSchema,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        mode: { type: Type.STRING, enum: ['SIMULASI'] },
        sessionNumber: { type: Type.INTEGER },
        sessionTitle: { type: Type.STRING },
        grow: {
          type: Type.OBJECT,
          properties: {
            goal: { type: Type.STRING },
            reality: { type: Type.ARRAY, items: { type: Type.STRING } },
            options: { type: Type.ARRAY, items: { type: Type.STRING } },
            wayForward: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['goal', 'reality', 'options', 'wayForward'],
        },
        growQuestions: {
          type: Type.OBJECT,
          properties: {
            goal: { type: Type.ARRAY, items: { type: Type.STRING } },
            reality: { type: Type.ARRAY, items: { type: Type.STRING } },
            options: { type: Type.ARRAY, items: { type: Type.STRING } },
            wayForward: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['goal', 'reality', 'options', 'wayForward'],
        },
        objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
        dialogue: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              speaker: { type: Type.STRING, enum: ['Coach', 'Coachee'] },
              phase: {
                type: Type.STRING,
                enum: ['Pembukaan', 'Goal', 'Reality', 'Options', 'Way Forward', 'Penutup'],
              },
              text: { type: Type.STRING },
            },
            required: ['speaker', 'text'],
          },
        },
        tkc3: {
          type: Type.OBJECT,
          properties: {
            fokusCoaching: { type: Type.STRING },
            tujuanSesiCoaching: { type: Type.ARRAY, items: { type: Type.STRING } },
            hasilDaripadaSesiCoaching: { type: Type.ARRAY, items: { type: Type.STRING } },
            mentalSketchNotes: { type: Type.STRING },
          },
          required: ['fokusCoaching', 'tujuanSesiCoaching', 'hasilDaripadaSesiCoaching', 'mentalSketchNotes'],
        },
        tkc4: {
          type: Type.OBJECT,
          properties: {
            goal: { type: Type.STRING },
            actions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  actionText: { type: Type.STRING },
                  evidenceText: { type: Type.STRING },
                  status: { type: Type.STRING, enum: ['Selesai', 'Belum Selesai'] },
                  followUpNote: { type: Type.STRING },
                },
                required: ['actionText', 'evidenceText', 'status', 'followUpNote'],
              },
            },
          },
          required: ['goal', 'actions'],
        },
        tkc5: {
          type: Type.OBJECT,
          properties: {
            pengendalianSesiCoaching: { type: Type.ARRAY, items: { type: Type.STRING } },
            keberhasilanCoaching: { type: Type.ARRAY, items: { type: Type.STRING } },
            catatanRefleksi: { type: Type.STRING },
            perlukanPenambahbaikan: { type: Type.STRING },
          },
          required: [
            'pengendalianSesiCoaching',
            'keberhasilanCoaching',
            'catatanRefleksi',
            'perlukanPenambahbaikan',
          ],
        },
        nextSessionFocus: { type: Type.STRING },
      },
      required: [
        'mode',
        'sessionNumber',
        'sessionTitle',
        'grow',
        'growQuestions',
        'objectives',
        'dialogue',
        'tkc3',
        'tkc4',
        'tkc5',
        'nextSessionFocus',
      ],
    },
  });

  // Normalize & enforce exact-one-unfinished invariant deterministically
  const actions = result.tkc4.actions.slice(0, 4).map((a) => ({
    ...a,
    actionText: a.actionText.trim(),
    evidenceText: a.evidenceText.trim(),
    followUpNote: a.followUpNote.trim(),
  }));

  if (actions.length < 2 || actions.length > 4) {
    throw new Error(`TKC 4 simulasi mestilah mengandungi 2 hingga 4 tindakan (ditemui: ${actions.length}).`);
  }

  const unfinishedIdx = actions.findIndex((a) => a.status === 'Belum Selesai');
  if (unfinishedIdx === -1) {
    actions[actions.length - 1].status = 'Belum Selesai';
  } else {
    actions.forEach((a, idx) => {
      a.status = idx === unfinishedIdx ? 'Belum Selesai' : 'Selesai';
    });
  }

  const normalizedTkc4: TKC4Data = {
    coacheeName: input.coacheeName,
    date: '',
    goal: result.tkc4.goal.trim(),
    actions: actions.map((a, idx) => ({
      actionId: `act-${input.sessionNumber}-${idx + 1}`,
      actionText: a.actionText,
      evidenceText: a.evidenceText,
      status: a.status,
      followUpNote: a.followUpNote,
    })),
    fuftSummary: '',
  };

  const continuity = validateTKC4AndDeriveContinuity({
    mode: 'SIMULASI',
    sessionNumber: input.sessionNumber,
    agreedSessionCount: input.agreedSessionCount,
    tkc4: normalizedTkc4,
  });

  if (!continuity.valid || !continuity.unfinishedActionText) {
    throw new Error(`Validasi keselanjaran AI gagal: ${continuity.errors.join(' ')}`);
  }

  // Always overwrite AI's nextSessionFocus with the exact unfinished actionText from TKC 4
  return {
    ...result,
    sessionNumber: input.sessionNumber,
    tkc4: {
      goal: normalizedTkc4.goal,
      actions,
    },
    nextSessionFocus: continuity.unfinishedActionText,
  };
}

export async function generateActualSessionAssist(input: {
  coachName: string;
  coacheeName: string;
  coacheePosition: string;
  coachingIssue: string;
  sessionNumber: number;
  agreedSessionCount: number;
  previousUnfinishedAction: string | null;
  userNotes: string;
  model?: string;
}): Promise<AIActualAssistResponse> {
  const prompt = `Anda membantu Coach menyusun DRAF bahasa dan soalan GROW bagi MOD REKOD SEBENAR (bukan simulasi).
PERATURAN TEGAS MOD REKOD SEBENAR:
- JANGAN REKA peristiwa sebenar, kehadiran, tandatangan, eviden, atau status selesai.
- Bantu susun soalan GROW dan draf ringkas TKC 3 serta draf refleksi TKC 5 berdasarkan nota sebenar Coach sahaja.

Konteks:
- Coach: ${input.coachName}
- Coachee: ${input.coacheeName} (${input.coacheePosition})
- Sesi ke-${input.sessionNumber} daripada ${input.agreedSessionCount}
- Isu Projek: ${input.coachingIssue}
${input.previousUnfinishedAction ? `- Tindakan belum selesai sesi terdahulu: ${input.previousUnfinishedAction}` : ''}
- Nota / Input Sebenar Pengguna: ${input.userNotes || 'Tiada nota tambahan diberikan lagi; sediakan panduan soalan GROW sahaja.'}`;

  return callGeminiJson({
    model: input.model,
    prompt,
    zodSchema: AIActualAssistResponseSchema,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        mode: { type: Type.STRING, enum: ['REKOD_SEBENAR'] },
        sessionTitle: { type: Type.STRING },
        growQuestions: {
          type: Type.OBJECT,
          properties: {
            goal: { type: Type.ARRAY, items: { type: Type.STRING } },
            reality: { type: Type.ARRAY, items: { type: Type.STRING } },
            options: { type: Type.ARRAY, items: { type: Type.STRING } },
            wayForward: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['goal', 'reality', 'options', 'wayForward'],
        },
        objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
        tkc3Draft: {
          type: Type.OBJECT,
          properties: {
            fokusCoaching: { type: Type.STRING },
            tujuanSesiCoaching: { type: Type.ARRAY, items: { type: Type.STRING } },
            hasilDaripadaSesiCoaching: { type: Type.ARRAY, items: { type: Type.STRING } },
            mentalSketchNotes: { type: Type.STRING },
          },
          required: ['fokusCoaching', 'tujuanSesiCoaching', 'hasilDaripadaSesiCoaching', 'mentalSketchNotes'],
        },
        tkc5Draft: {
          type: Type.OBJECT,
          properties: {
            pengendalianSesiCoaching: { type: Type.ARRAY, items: { type: Type.STRING } },
            keberhasilanCoaching: { type: Type.ARRAY, items: { type: Type.STRING } },
            catatanRefleksi: { type: Type.STRING },
            perlukanPenambahbaikan: { type: Type.STRING },
          },
          required: [
            'pengendalianSesiCoaching',
            'keberhasilanCoaching',
            'catatanRefleksi',
            'perlukanPenambahbaikan',
          ],
        },
        draftNotice: { type: Type.STRING },
      },
      required: ['mode', 'sessionTitle', 'growQuestions', 'objectives', 'tkc3Draft', 'tkc5Draft', 'draftNotice'],
    },
  });
}

const TKC6DraftSchema = z.object({
  q1MindOpening: z.enum(['Ya', 'Tidak', 'Kurang Pasti']),
  q2ManagementInsights: z.string().min(5).max(2500),
  q3InvolvementLevel: z.enum(['Tinggi', 'Sederhana', 'Rendah']),
  q4FutureExpectations: z.string().min(5).max(2500),
  q5DailyWorkImpact: z.enum(['Ada', 'Tidak', 'Kurang Pasti']),
});

export async function generateSimulatedTKC6(input: {
  coacheeName: string;
  coacheePosition: string;
  coachingIssue: string;
  agreedSessionCount: number;
  model?: string;
}) {
  const prompt = `Jana contoh maklum balas Coachee SIMULASI bagi Borang TKC 6 selepas tamat kitaran penuh (${input.agreedSessionCount} sesi).
Coachee: ${input.coacheeName} (${input.coacheePosition})
Isu Coaching: ${input.coachingIssue}
Gunakan perspektif Coachee ("saya") dalam Bahasa Melayu yang autentik dan profesional.`;

  return callGeminiJson({
    model: input.model,
    prompt,
    zodSchema: TKC6DraftSchema,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        q1MindOpening: { type: Type.STRING, enum: ['Ya', 'Tidak', 'Kurang Pasti'] },
        q2ManagementInsights: { type: Type.STRING },
        q3InvolvementLevel: { type: Type.STRING, enum: ['Tinggi', 'Sederhana', 'Rendah'] },
        q4FutureExpectations: { type: Type.STRING },
        q5DailyWorkImpact: { type: Type.STRING, enum: ['Ada', 'Tidak', 'Kurang Pasti'] },
      },
      required: [
        'q1MindOpening',
        'q2ManagementInsights',
        'q3InvolvementLevel',
        'q4FutureExpectations',
        'q5DailyWorkImpact',
      ],
    },
  });
}

const FinalReportSchema = z.object({
  executiveSummary: z.string().min(30).max(6000),
  keyAchievements: z.array(z.string()).min(2).max(6),
  postCycleRecommendations: z.array(z.string()).min(2).max(5),
});

export async function generateFinalReport(input: {
  mode: CoachingMode;
  projectTitle: string;
  coachName: string;
  coacheeName: string;
  coacheePosition: string;
  organization: string;
  coachingIssue: string;
  sessionsSummary: Array<{
    sessionNumber: number;
    date: string;
    tkc3: TKC3Data;
    tkc4: TKC4Data;
    tkc5: TKC5Data;
  }>;
  postCycleFollowUp: string;
  model?: string;
}) {
  const prompt = `Sediakan Ringkasan Eksekutif & Laporan Akhir Projek Coaching TKC berdasarkan data tersimpan berikut (JANGAN reka fakta baharu di luar data yang diberikan):
- Mod: ${input.mode}
- Tajuk Projek: ${input.projectTitle}
- Coach: ${input.coachName}
- Coachee: ${input.coacheeName} (${input.coacheePosition}, ${input.organization})
- Isu Utama: ${input.coachingIssue}
- Tindakan Susulan Pasca-Kitaran: ${input.postCycleFollowUp || 'Tiada'}
- Ringkasan Sesi: ${JSON.stringify(
    input.sessionsSummary.map((s) => ({
      sesi: s.sessionNumber,
      tarikh: s.date,
      fokus: s.tkc3.fokusCoaching,
      tindakan: s.tkc4.actions.map((a) => `${a.actionText} [${a.status}]`),
      refleksi: s.tkc5.catatanRefleksi,
    }))
  )}

Hasilkan rumusan eksekutif yang bernas dalam Bahasa Melayu rasmi sektor pendidikan.`;

  return callGeminiJson({
    model: input.model,
    prompt,
    zodSchema: FinalReportSchema,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        executiveSummary: { type: Type.STRING },
        keyAchievements: { type: Type.ARRAY, items: { type: Type.STRING } },
        postCycleRecommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ['executiveSummary', 'keyAchievements', 'postCycleRecommendations'],
    },
  });
}

const DialogueAndGrowSchema = z.object({
  sessionTitle: z.string().min(3).max(300),
  objectives: z.array(z.string().min(1).max(500)).min(1).max(6),
  grow: z.object({
    goal: z.string().min(3).max(1500),
    reality: z.array(z.string().max(600)).min(1).max(8),
    options: z.array(z.string().max(600)).min(1).max(8),
    wayForward: z.array(z.string().max(600)).min(1).max(8),
  }),
  growQuestions: z.object({
    goal: z.array(z.string().max(500)).min(1).max(5),
    reality: z.array(z.string().max(500)).min(1).max(5),
    options: z.array(z.string().max(500)).min(1).max(5),
    wayForward: z.array(z.string().max(500)).min(1).max(5),
  }),
  dialogue: z.array(
    z.object({
      speaker: z.enum(['Coach', 'Coachee']),
      phase: z.enum(['Pembukaan', 'Goal', 'Reality', 'Options', 'Way Forward', 'Penutup']).optional(),
      text: z.string().min(1).max(2000),
    })
  ).min(6).max(24),
});

export async function generateCoachingDialogue(input: {
  mode: CoachingMode;
  coachName: string;
  coacheeName: string;
  coacheePosition: string;
  organization: string;
  coachingModel: string;
  sessionNumber: number;
  agreedSessionCount: number;
  focusText: string;
  userNotes?: string;
  model?: string;
}) {
  if (input.mode !== 'SIMULASI') {
    throw new Error('Penjanaan transkrip dialog penuh hanya dibenarkan dalam Mod Simulasi.');
  }
  const prompt = `Jana transkrip dialog coaching dan analisis Model ${input.coachingModel} (SIMULASI) untuk Sesi ${input.sessionNumber}/${input.agreedSessionCount}:
- Coach: ${input.coachName}
- Coachee: ${input.coacheeName} (${input.coacheePosition}, ${input.organization})
- Fokus Sesi: ${input.focusText}
${input.userNotes ? `- Nota tambahan: ${input.userNotes}` : ''}

Bina 8 hingga 14 giliran dialog autentik (Coach menyoal secara terbuka & probing; Coachee menemui pilihan dan pelan tindakan sendiri).`;

  return callGeminiJson({
    model: input.model,
    prompt,
    zodSchema: DialogueAndGrowSchema,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        sessionTitle: { type: Type.STRING },
        objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
        grow: {
          type: Type.OBJECT,
          properties: {
            goal: { type: Type.STRING },
            reality: { type: Type.ARRAY, items: { type: Type.STRING } },
            options: { type: Type.ARRAY, items: { type: Type.STRING } },
            wayForward: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['goal', 'reality', 'options', 'wayForward'],
        },
        growQuestions: {
          type: Type.OBJECT,
          properties: {
            goal: { type: Type.ARRAY, items: { type: Type.STRING } },
            reality: { type: Type.ARRAY, items: { type: Type.STRING } },
            options: { type: Type.ARRAY, items: { type: Type.STRING } },
            wayForward: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['goal', 'reality', 'options', 'wayForward'],
        },
        dialogue: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              speaker: { type: Type.STRING, enum: ['Coach', 'Coachee'] },
              phase: { type: Type.STRING, enum: ['Pembukaan', 'Goal', 'Reality', 'Options', 'Way Forward', 'Penutup'] },
              text: { type: Type.STRING },
            },
            required: ['speaker', 'text'],
          },
        },
      },
      required: ['sessionTitle', 'objectives', 'grow', 'growQuestions', 'dialogue'],
    },
  });
}

const TKC3DraftOnlySchema = z.object({
  fokusCoaching: z.string().min(3).max(1500),
  tujuanSesiCoaching: z.array(z.string().min(1).max(600)).min(1).max(6),
  hasilDaripadaSesiCoaching: z.array(z.string().min(1).max(600)).min(1).max(6),
  mentalSketchNotes: z.string().min(3).max(3000),
});

export async function generateMindSketch(input: {
  mode: CoachingMode;
  coacheeName: string;
  sessionNumber: number;
  focusText: string;
  userNotes?: string;
  model?: string;
}) {
  const prompt = `Sediakan ${input.mode === 'SIMULASI' ? 'kandungan simulasi' : 'draf penstrukturan bahasa (berdasarkan nota pengguna sahaja tanpa mereka fakta)'} bagi TKC 3 (Borang Lakaran Minda Coach) untuk Sesi ${input.sessionNumber}:
- Nama Coachee: ${input.coacheeName}
- Fokus Sesi: ${input.focusText}
- Catatan / Input Sesi: ${input.userNotes || 'Susun tujuan dan hasil sesi selaras dengan fokus coaching di atas.'}

Kekalkan 3 bahagian rasmi TKC 3: Fokus Coaching, Tujuan Sesi Coaching (apa Coach ingin capai dalam mengupayakan Coachee), dan Hasil daripada Sesi Coaching (nilai tambah kepada Coachee).`;

  return callGeminiJson({
    model: input.model,
    prompt,
    zodSchema: TKC3DraftOnlySchema,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        fokusCoaching: { type: Type.STRING },
        tujuanSesiCoaching: { type: Type.ARRAY, items: { type: Type.STRING } },
        hasilDaripadaSesiCoaching: { type: Type.ARRAY, items: { type: Type.STRING } },
        mentalSketchNotes: { type: Type.STRING },
      },
      required: ['fokusCoaching', 'tujuanSesiCoaching', 'hasilDaripadaSesiCoaching', 'mentalSketchNotes'],
    },
  });
}

const TKC4DraftOnlySchema = z.object({
  goal: z.string().min(3).max(1500),
  actions: z
    .array(
      z.object({
        actionText: z.string().min(3).max(800),
        evidenceText: z.string().max(1000),
        status: z.enum(['Selesai', 'Belum Selesai']),
        followUpNote: z.string().max(800),
      })
    )
    .min(2)
    .max(4),
});

export async function generateWayForward(input: {
  mode: CoachingMode;
  coacheeName: string;
  sessionNumber: number;
  agreedSessionCount: number;
  focusText: string;
  userNotes?: string;
  model?: string;
}) {
  if (input.mode === 'SIMULASI') {
    const prompt = `Jana TKC 4 (Pelan Tindakan Coachee / Way Forward) bagi MOD SIMULASI untuk Sesi ${input.sessionNumber}/${input.agreedSessionCount}:
- Coachee: ${input.coacheeName}
- Fokus Sesi: ${input.focusText}
${input.userNotes ? `- Konteks tambahan: ${input.userNotes}` : ''}

SYARAT MANDATORI:
- Jana 3 tindakan (2 hingga 4 tindakan).
- TEPAT SATU (1) tindakan berstatus "Belum Selesai" dan yang lain berstatus "Selesai".
- Setiap tindakan wajib ada contoh eviden simulasi dan catatan FUFT.`;

    const res = await callGeminiJson({
      model: input.model,
      prompt,
      zodSchema: TKC4DraftOnlySchema,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          goal: { type: Type.STRING },
          actions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                actionText: { type: Type.STRING },
                evidenceText: { type: Type.STRING },
                status: { type: Type.STRING, enum: ['Selesai', 'Belum Selesai'] },
                followUpNote: { type: Type.STRING },
              },
              required: ['actionText', 'evidenceText', 'status', 'followUpNote'],
            },
          },
        },
        required: ['goal', 'actions'],
      },
    });

    const actions = res.actions.slice(0, 4).map((a) => ({
      ...a,
      actionText: a.actionText.trim(),
      evidenceText: a.evidenceText.trim() || 'Rekod pelaksanaan simulasi unit sekolah',
      followUpNote: a.followUpNote.trim() || 'Diselia bersama Coachee dalam sesi susulan',
    }));
    const unfinishedIdx = actions.findIndex((a) => a.status === 'Belum Selesai');
    if (unfinishedIdx === -1) {
      actions[actions.length - 1].status = 'Belum Selesai';
    } else {
      actions.forEach((a, i) => {
        a.status = i === unfinishedIdx ? 'Belum Selesai' : 'Selesai';
      });
    }

    const continuity = validateTKC4AndDeriveContinuity({
      mode: 'SIMULASI',
      sessionNumber: input.sessionNumber,
      agreedSessionCount: input.agreedSessionCount,
      tkc4: {
        coacheeName: input.coacheeName,
        date: '',
        goal: res.goal.trim(),
        actions: actions.map((a, idx) => ({
          actionId: `act-${input.sessionNumber}-${idx + 1}`,
          ...a,
        })),
        fuftSummary: '',
      },
    });
    if (!continuity.valid || !continuity.unfinishedActionText) {
      throw new Error(`Validasi TKC 4 gagal: ${continuity.errors.join(' ')}`);
    }

    return {
      goal: res.goal.trim(),
      actions,
      fuftSummary: '',
      nextSessionFocus: continuity.unfinishedActionText,
    };
  }

  // REKOD_SEBENAR: Draft actions only without fabricating evidence or completion!
  const prompt = `Susun DRAF bahasa bagi TKC 4 (Pelan Tindakan Coachee) untuk MOD REKOD SEBENAR berdasarkan catatan Coach:
- Coachee: ${input.coacheeName}
- Fokus Sesi: ${input.focusText}
- Catatan Pengguna: ${input.userNotes || 'Susun draf matlamat dan 2-3 cadangan pernyataan tindakan untuk disemak dan disahkan Coachee.'}

PERATURAN TEGAS: JANGAN reka eviden sebenar atau mengesahkan tindakan telah selesai. Tetapkan evidenceText sebagai "" (kosong) dan status sebagai "Belum Selesai" supaya pengguna mengesahkan fakta sebenar secara manual.`;

  const res = await callGeminiJson({
    model: input.model,
    prompt,
    zodSchema: TKC4DraftOnlySchema,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        goal: { type: Type.STRING },
        actions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              actionText: { type: Type.STRING },
              evidenceText: { type: Type.STRING },
              status: { type: Type.STRING, enum: ['Selesai', 'Belum Selesai'] },
              followUpNote: { type: Type.STRING },
            },
            required: ['actionText', 'evidenceText', 'status', 'followUpNote'],
          },
        },
      },
      required: ['goal', 'actions'],
    },
  });

  return {
    goal: res.goal,
    actions: res.actions.map((a) => ({
      actionText: a.actionText,
      evidenceText: '',
      status: 'Belum Selesai' as const,
      followUpNote: a.followUpNote || 'Menunggu pengesahan pelaksanaan sebenar oleh Coachee/Coach',
    })),
  };
}

const TKC5DraftOnlySchema = z.object({
  pengendalianSesiCoaching: z.array(z.string().min(1).max(200)).min(1).max(4),
  keberhasilanCoaching: z.array(z.string().min(1).max(200)).min(1).max(3),
  catatanRefleksi: z.string().min(5).max(3000),
  perlukanPenambahbaikan: z.string().min(5).max(3000),
});

export async function generateCoachReflection(input: {
  mode: CoachingMode;
  sessionNumber: number;
  focusText: string;
  userNotes?: string;
  model?: string;
}) {
  const prompt = `Sediakan ${input.mode === 'SIMULASI' ? 'contoh refleksi simulasi' : 'draf refleksi kendiri'} bagi TKC 5 (Refleksi Coach) dari perspektif Coach untuk Sesi ${input.sessionNumber}:
- Fokus Sesi: ${input.focusText}
- Nota Sesi: ${input.userNotes || 'Refleksi kendiri pengendalian sesi coaching dan keberhasilan bimbingan.'}
- Pilihan pengendalianSesiCoaching MESTI daripada: ${JSON.stringify(TKC5_PENGENDALIAN_ELEMENTS)}
- Pilihan keberhasilanCoaching MESTI daripada: ${JSON.stringify(TKC5_KEBERHASILAN_ELEMENTS)}`;

  const res = await callGeminiJson({
    model: input.model,
    prompt,
    zodSchema: TKC5DraftOnlySchema,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        pengendalianSesiCoaching: { type: Type.ARRAY, items: { type: Type.STRING } },
        keberhasilanCoaching: { type: Type.ARRAY, items: { type: Type.STRING } },
        catatanRefleksi: { type: Type.STRING },
        perlukanPenambahbaikan: { type: Type.STRING },
      },
      required: [
        'pengendalianSesiCoaching',
        'keberhasilanCoaching',
        'catatanRefleksi',
        'perlukanPenambahbaikan',
      ],
    },
  });

  const validPengendalian = res.pengendalianSesiCoaching.filter((x) =>
    (TKC5_PENGENDALIAN_ELEMENTS as readonly string[]).includes(x)
  );
  const validKeberhasilan = res.keberhasilanCoaching.filter((x) =>
    (TKC5_KEBERHASILAN_ELEMENTS as readonly string[]).includes(x)
  );

  return {
    pengendalianSesiCoaching: validPengendalian.length
      ? validPengendalian
      : [TKC5_PENGENDALIAN_ELEMENTS[1], TKC5_PENGENDALIAN_ELEMENTS[2]],
    keberhasilanCoaching: validKeberhasilan.length
      ? validKeberhasilan
      : [TKC5_KEBERHASILAN_ELEMENTS[0]],
    catatanRefleksi: res.catatanRefleksi,
    perlukanPenambahbaikan: res.perlukanPenambahbaikan,
  };
}

