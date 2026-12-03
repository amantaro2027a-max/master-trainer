import { auth } from './firebase';
import type {
  AIActualAssistResponse,
  AISimulatedSessionResponse,
  CoachingMode,
  CoachingProject,
  CoachingSession,
  TKC2Contract,
  TKC3Data,
  TKC4Data,
  TKC5Data,
  TKC6Feedback,
} from '../shared/tkcSchema';
import type { ContinuityValidationResult } from '../shared/continuityEngine';

async function getBearerHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sila log masuk untuk meneruskan.');
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const headers = await getBearerHeaders();
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  const payload = await res.json();
  if (!res.ok || payload.ok === false) {
    const details = Array.isArray(payload.details) ? ` (${payload.details.join(', ')})` : '';
    throw new Error((payload.error || 'Permintaan pelayan gagal.') + details);
  }
  return payload as T;
}

export async function apiGenerateIssue(input: {
  category: string;
  coacheePosition: string;
  organization: string;
  customHint?: string;
  mode: CoachingMode;
  model?: string;
}) {
  const res = await postJson<{
    ok: true;
    data: {
      coachingIssue: string;
      background: string;
      currentSituation: string;
      desiredOutcome: string;
    };
  }>('/api/ai/generate-issue', input);
  return res.data;
}

export async function apiGenerateContract(input: {
  coachName: string;
  coacheeName: string;
  coachingModel: string;
  agreedSessionCount: number;
  coachingIssue: string;
  model?: string;
}) {
  const res = await postJson<{
    ok: true;
    data: {
      coachResponsibilities: string[];
      coacheeResponsibilities: string[];
      coachingStyle: string[];
      confidentialityAgreement: string;
      mutualCommitment: string;
      reschedulingNotice: string;
    };
  }>('/api/ai/generate-contract', input);
  return res.data;
}

export async function apiGenerateSimulatedSession(input: {
  mode: 'SIMULASI';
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
  existingSessions: Array<{
    sessionNumber: number;
    tkc4: TKC4Data;
    nextSessionFocus: string;
  }>;
  model?: string;
}) {
  return postJson<{
    ok: true;
    data: AISimulatedSessionResponse;
    sessionFocusSource: string;
  }>('/api/ai/generate-session', input);
}

export async function apiGenerateActualAssist(input: {
  mode: 'REKOD_SEBENAR';
  coachName: string;
  coacheeName: string;
  coacheePosition: string;
  coachingIssue: string;
  sessionNumber: number;
  agreedSessionCount: number;
  previousUnfinishedAction: string | null;
  userNotes: string;
  model?: string;
}) {
  const res = await postJson<{ ok: true; data: AIActualAssistResponse }>(
    '/api/ai/generate-actual-assist',
    input
  );
  return res.data;
}

export async function apiGenerateSimulatedTKC6(input: {
  mode: 'SIMULASI';
  coacheeName: string;
  coacheePosition: string;
  coachingIssue: string;
  agreedSessionCount: number;
  model?: string;
}) {
  const res = await postJson<{
    ok: true;
    data: {
      q1MindOpening: 'Ya' | 'Tidak' | 'Kurang Pasti';
      q2ManagementInsights: string;
      q3InvolvementLevel: 'Tinggi' | 'Sederhana' | 'Rendah';
      q4FutureExpectations: string;
      q5DailyWorkImpact: 'Ada' | 'Tidak' | 'Kurang Pasti';
    };
  }>('/api/ai/generate-tkc6-simulasi', input);
  return res.data;
}

export async function apiGenerateFinalReport(input: {
  mode: CoachingMode;
  projectTitle: string;
  coachName: string;
  coacheeName: string;
  coacheePosition: string;
  organization: string;
  coachingIssue: string;
  postCycleFollowUp: string;
  sessionsSummary: Array<{
    sessionNumber: number;
    date: string;
    tkc3: TKC3Data;
    tkc4: TKC4Data;
    tkc5: TKC5Data;
  }>;
  model?: string;
}) {
  const res = await postJson<{
    ok: true;
    data: {
      executiveSummary: string;
      keyAchievements: string[];
      postCycleRecommendations: string[];
    };
  }>('/api/ai/generate-final-report', input);
  return res.data;
}

export async function apiGenerateCoachingDialogue(input: {
  mode: 'SIMULASI';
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
  const res = await postJson<{
    ok: true;
    data: {
      growAnalysis: {
        goal: string;
        reality: string;
        options: string;
        wayForward: string;
      };
      dialogue: Array<{ speaker: 'Coach' | 'Coachee'; text: string }>;
    };
  }>('/api/ai/generate-dialogue', input);
  return res.data;
}

export async function apiGenerateTKC3(input: {
  mode: CoachingMode;
  coacheeName: string;
  sessionNumber: number;
  focusText: string;
  userNotes?: string;
  model?: string;
}) {
  const res = await postJson<{ ok: true; data: TKC3Data }>('/api/ai/generate-tkc3', input);
  return res.data;
}

export async function apiGenerateTKC4(input: {
  mode: CoachingMode;
  coacheeName: string;
  sessionNumber: number;
  agreedSessionCount: number;
  focusText: string;
  userNotes?: string;
  model?: string;
}) {
  const res = await postJson<{
    ok: true;
    data: {
      actions: TKC4Data['actions'];
      fuftSummary: string;
    };
  }>('/api/ai/generate-tkc4', input);
  return res.data;
}

export async function apiGenerateTKC5(input: {
  mode: CoachingMode;
  sessionNumber: number;
  focusText: string;
  userNotes?: string;
  model?: string;
}) {
  const res = await postJson<{ ok: true; data: TKC5Data }>('/api/ai/generate-tkc5', input);
  return res.data;
}

export async function apiValidateContinuity(input: {
  mode: CoachingMode;
  sessionNumber: number;
  agreedSessionCount: number;
  tkc4: TKC4Data;
  declaredNextSessionFocus?: string;
  declaredPostCycleFollowUp?: string;
  previousUnfinishedAction?: string;
  declaredSessionFocusSource?: string;
}) {
  return postJson<ContinuityValidationResult & { ok: boolean }>('/api/continuity/validate', input);
}

export type ExportType =
  | 'tkc1'
  | 'tkc2'
  | 'tkc3'
  | 'tkc4'
  | 'tkc5'
  | 'tkc6'
  | 'full_package'
  | 'simulation_report'
  | 'executive_summary';

export async function apiDownloadExport(params: {
  format: 'docx' | 'pdf';
  exportType: ExportType;
  sessionNumber?: number;
  project: CoachingProject;
  tkc2: TKC2Contract | null;
  sessions: CoachingSession[];
  tkc6: TKC6Feedback | null;
}): Promise<void> {
  const headers = await getBearerHeaders();
  const res = await fetch(`/api/export/${params.format}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      exportType: params.exportType,
      sessionNumber: params.sessionNumber,
      project: params.project,
      tkc2: params.tkc2,
      sessions: params.sessions,
      tkc6: params.tkc6,
    }),
  });

  if (!res.ok) {
    let errMsg = 'Gagal mengeksport dokumen.';
    try {
      const errJson = await res.json();
      errMsg = errJson.error || errMsg;
    } catch {
      // ignore json parse failure
    }
    throw new Error(errMsg);
  }

  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="([^"]+)"/);
  const filename = match ? match[1] : `TKC_Export.${params.format}`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
