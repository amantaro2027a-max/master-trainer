import type { CoachingMode, TKC4Data, TKC3Data, TKC5Data } from './tkcSchema.ts';

export interface ContinuityValidationResult {
  valid: boolean;
  errors: string[];
  unfinishedActionText: string | null;
  isFinalSession: boolean;
  canCreateNextSession: boolean;
  nextSessionNumber: number | null;
  postCycleFollowUp: string | null;
}

export interface CycleValidationSessionInput {
  sessionNumber: number;
  sessionFocusSource?: string;
  tkc4: TKC4Data;
  nextSessionFocus: string;
}

export interface CycleContinuityValidationResult {
  valid: boolean;
  errors: string[];
  sessionResults: Array<{
    sessionNumber: number;
    valid: boolean;
    unfinishedActionText: string | null;
    carriedToNextFocus: string | null;
    isFinalSession: boolean;
  }>;
  isCycleComplete: boolean;
  canCreateNextSession: boolean;
  nextSessionNumber: number | null;
  postCycleFollowUp: string | null;
}

/**
 * Enforces TKC 4 continuity rules strictly on both backend and frontend:
 * - sessionNumber must be within 1..agreedSessionCount.
 * - In SIMULASI mode:
 *   - Must have 2 to 4 actions.
 *   - Exactly ONE action must have status === 'Belum Selesai'.
 *   - All other actions must have status === 'Selesai'.
 *   - Every action must have non-empty evidenceText.
 *   - The exact unfinished actionText becomes nextSessionFocus verbatim without modification.
 *   - If sessionNumber === agreedSessionCount, the unfinished action becomes postCycleFollowUp
 *     and NO next session may be created (canCreateNextSession = false, nextSessionNumber = null).
 * - In REKOD_SEBENAR mode:
 *   - Does not force the simulated 1-unfinished rule; user confirms actual statuses.
 */
export function validateTKC4AndDeriveContinuity(params: {
  mode: CoachingMode;
  sessionNumber: number;
  agreedSessionCount: number;
  tkc4: TKC4Data;
  declaredNextSessionFocus?: string;
  declaredPostCycleFollowUp?: string;
  previousUnfinishedAction?: string;
  declaredSessionFocusSource?: string;
}): ContinuityValidationResult {
  const {
    mode,
    sessionNumber,
    agreedSessionCount,
    tkc4,
    declaredNextSessionFocus,
    declaredPostCycleFollowUp,
    previousUnfinishedAction,
    declaredSessionFocusSource,
  } = params;
  const errors: string[] = [];

  if (!Number.isInteger(agreedSessionCount) || agreedSessionCount < 1) {
    errors.push('Bilangan sesi dipersetujui mestilah sekurang-kurangnya 1.');
  }
  if (!Number.isInteger(sessionNumber) || sessionNumber < 1) {
    errors.push('Nombor sesi mestilah sekurang-kurangnya 1.');
  } else if (Number.isInteger(agreedSessionCount) && agreedSessionCount >= 1 && sessionNumber > agreedSessionCount) {
    errors.push(
      `Sesi ${sessionNumber} melebihi had ${agreedSessionCount} sesi yang dipersetujui dalam kontrak TKC 2.`
    );
  }

  if (!tkc4.goal || tkc4.goal.trim().length < 3) {
    errors.push('Matlamat (Goal) dalam TKC 4 wajib diisi.');
  }

  const actions = tkc4.actions || [];
  if (actions.length === 0) {
    errors.push('TKC 4 mesti mengandungi sekurang-kurangnya satu tindakan Coachee.');
  }

  const unfinishedActions = actions.filter((a) => a.status === 'Belum Selesai');
  const finishedActions = actions.filter((a) => a.status === 'Selesai');

  if (mode === 'SIMULASI') {
    if (actions.length < 2 || actions.length > 4) {
      errors.push(
        `Mod Simulasi memerlukan antara 2 hingga 4 tindakan dalam TKC 4 (ditemui: ${actions.length}).`
      );
    }

    if (unfinishedActions.length !== 1 || finishedActions.length !== actions.length - 1) {
      errors.push(
        `Mod Simulasi mewajibkan TEPAT SATU (1) tindakan berstatus "Belum Selesai" dalam TKC 4 (ditemui: ${unfinishedActions.length}).`
      );
    }

    for (let i = 0; i < actions.length; i++) {
      const act = actions[i];
      if (!act.actionText || act.actionText.trim().length < 3) {
        errors.push(`Tindakan #${i + 1} dalam TKC 4 tidak boleh kosong.`);
      }
      if (!act.evidenceText || act.evidenceText.trim().length < 3) {
        errors.push(
          `Eviden bagi Tindakan #${i + 1} wajib diisi dalam Mod Simulasi (contoh eviden simulasi).`
        );
      }
    }
  } else {
    for (let i = 0; i < actions.length; i++) {
      const act = actions[i];
      if (!act.actionText || act.actionText.trim().length < 3) {
        errors.push(`Tindakan #${i + 1} dalam TKC 4 tidak boleh kosong.`);
      }
    }
  }

  const exactUnfinished = unfinishedActions.length === 1
    ? unfinishedActions[0].actionText
    : unfinishedActions.length > 0
      ? unfinishedActions[0].actionText
      : null;

  const isFinalSession = Number.isInteger(agreedSessionCount) && sessionNumber >= agreedSessionCount;

  if (
    mode === 'SIMULASI' &&
    sessionNumber > 1 &&
    previousUnfinishedAction !== undefined &&
    declaredSessionFocusSource !== undefined &&
    declaredSessionFocusSource !== previousUnfinishedAction
  ) {
    errors.push(
      `Fokus Sesi ${sessionNumber} mesti menggunakan teks asal tindakan "Belum Selesai" daripada Sesi ${sessionNumber - 1} secara tepat tanpa perubahan.`
    );
  }

  if (mode === 'SIMULASI' && exactUnfinished && declaredNextSessionFocus !== undefined) {
    if (!isFinalSession) {
      if (declaredNextSessionFocus !== exactUnfinished) {
        errors.push(
          'Fokus sesi seterusnya mesti menggunakan teks asal tindakan "Belum Selesai" daripada TKC 4 secara tepat tanpa perubahan.'
        );
      }
    } else if (declaredNextSessionFocus.length > 0 && declaredNextSessionFocus !== exactUnfinished) {
      errors.push(
        'Fokus susulan sesi terakhir mesti menggunakan teks asal tindakan "Belum Selesai" secara tepat tanpa perubahan.'
      );
    }
  }

  if (
    mode === 'SIMULASI' &&
    isFinalSession &&
    exactUnfinished &&
    declaredPostCycleFollowUp !== undefined &&
    declaredPostCycleFollowUp !== exactUnfinished
  ) {
    errors.push(
      'Tindakan susulan selepas kitaran mesti menggunakan teks asal tindakan "Belum Selesai" daripada sesi terakhir tanpa perubahan.'
    );
  }

  const hasValidRange = Number.isInteger(sessionNumber) && Number.isInteger(agreedSessionCount) && sessionNumber >= 1 && sessionNumber <= agreedSessionCount;
  const canCreateNextSession = hasValidRange && !isFinalSession;
  const nextSessionNumber = canCreateNextSession ? sessionNumber + 1 : null;
  const postCycleFollowUp = hasValidRange && isFinalSession ? exactUnfinished : null;

  return {
    valid: errors.length === 0,
    errors,
    unfinishedActionText: exactUnfinished,
    isFinalSession,
    canCreateNextSession,
    nextSessionNumber,
    postCycleFollowUp,
  };
}

/**
 * Validates that a new session number respects the agreed contract and prior session continuity.
 */
export function validateSessionCreationOrder(params: {
  mode: CoachingMode;
  targetSessionNumber: number;
  agreedSessionCount: number;
  existingSessions: CycleValidationSessionInput[];
}): { valid: boolean; errors: string[]; requiredFocusText: string | null } {
  const { mode, targetSessionNumber, agreedSessionCount, existingSessions } = params;
  const errors: string[] = [];

  if (!Number.isInteger(agreedSessionCount) || agreedSessionCount < 1) {
    errors.push('Bilangan sesi kontrak mestilah sekurang-kurangnya 1.');
  }

  if (!Number.isInteger(targetSessionNumber) || targetSessionNumber < 1) {
    errors.push('Nombor sesi mestilah sekurang-kurangnya 1.');
  }

  if (targetSessionNumber > agreedSessionCount) {
    errors.push(
      `Tidak boleh menjana Sesi ${targetSessionNumber} kerana kontrak TKC 2 hanya menetapkan ${agreedSessionCount} sesi.`
    );
  }

  const outOfRange = existingSessions.filter((s) => s.sessionNumber > agreedSessionCount || s.sessionNumber < 1);
  if (outOfRange.length > 0) {
    errors.push(
      `Terdapat rekod sesi di luar julat kontrak 1–${agreedSessionCount} (${outOfRange.map((s) => `Sesi ${s.sessionNumber}`).join(', ')}).`
    );
  }

  const duplicate = existingSessions.find((s) => s.sessionNumber === targetSessionNumber);
  if (duplicate) {
    errors.push(`Sesi ${targetSessionNumber} telah wujud untuk projek ini.`);
  }

  let requiredFocusText: string | null = null;
  let prevUnfinishedForSource: string | undefined;

  if (targetSessionNumber > 1) {
    for (let num = 1; num < targetSessionNumber; num++) {
      const prior = existingSessions.find((s) => s.sessionNumber === num);
      if (!prior) {
        errors.push(
          `Sesi ${num} mesti dilengkapkan terlebih dahulu sebelum memulakan Sesi ${targetSessionNumber}.`
        );
        prevUnfinishedForSource = undefined;
        continue;
      }

      const priorCheck = validateTKC4AndDeriveContinuity({
        mode,
        sessionNumber: prior.sessionNumber,
        agreedSessionCount,
        tkc4: prior.tkc4,
        declaredNextSessionFocus: mode === 'SIMULASI' ? prior.nextSessionFocus : undefined,
        previousUnfinishedAction: num > 1 ? prevUnfinishedForSource : undefined,
        declaredSessionFocusSource: num > 1 ? prior.sessionFocusSource : undefined,
      });

      if (!priorCheck.valid) {
        errors.push(...priorCheck.errors.map((e) => `Sesi ${prior.sessionNumber}: ${e}`));
      }

      if (mode === 'SIMULASI' && !priorCheck.unfinishedActionText) {
        errors.push(
          `Tiada tindakan "Belum Selesai" ditemui dalam TKC 4 Sesi ${prior.sessionNumber} untuk dibawa ke Sesi ${num + 1}.`
        );
      }

      prevUnfinishedForSource = priorCheck.unfinishedActionText ?? undefined;
      if (num === targetSessionNumber - 1) {
        requiredFocusText = priorCheck.unfinishedActionText;
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    requiredFocusText,
  };
}

/**
 * Validates an entire multi-session simulation cycle end-to-end (e.g. 3 sessions):
 * - Enforces no extra sessions beyond agreedSessionCount
 * - Verifies every session has valid TKC 4 (2-4 actions, exact 1 Belum Selesai in SIMULASI)
 * - Verifies exact verbatim carry-forward from Session k -> Session k+1 without modification
 * - Verifies final session derives postCycleFollowUp and disallows creating session N+1
 */
export function validateSimulationCycleContinuity(params: {
  mode: CoachingMode;
  agreedSessionCount: number;
  sessions: CycleValidationSessionInput[];
  projectPostCycleFollowUp?: string;
}): CycleContinuityValidationResult {
  const { mode, agreedSessionCount, sessions, projectPostCycleFollowUp } = params;
  const errors: string[] = [];
  const sessionResults: CycleContinuityValidationResult['sessionResults'] = [];

  if (!Number.isInteger(agreedSessionCount) || agreedSessionCount < 1) {
    errors.push('Bilangan sesi kontrak mestilah sekurang-kurangnya 1.');
  }

  const sorted = [...sessions].sort((a, b) => a.sessionNumber - b.sessionNumber);

  if (sorted.length > agreedSessionCount) {
    errors.push(
      `Bilangan sesi (${sorted.length}) melebihi had ${agreedSessionCount} sesi yang dipersetujui dalam kontrak.`
    );
  }

  const seenNumbers = new Set<number>();
  let prevUnfinished: string | undefined;

  for (let idx = 0; idx < sorted.length; idx++) {
    const sess = sorted[idx];
    const expectedNum = idx + 1;

    if (seenNumbers.has(sess.sessionNumber)) {
      errors.push(`Sesi ${sess.sessionNumber} berulang dalam kitaran.`);
    }
    seenNumbers.add(sess.sessionNumber);

    if (sess.sessionNumber !== expectedNum) {
      errors.push(
        `Turutan sesi tidak lengkap: menjangkakan Sesi ${expectedNum} tetapi ditemui Sesi ${sess.sessionNumber}.`
      );
    }

    const isFinal = sess.sessionNumber === agreedSessionCount;
    const res = validateTKC4AndDeriveContinuity({
      mode,
      sessionNumber: sess.sessionNumber,
      agreedSessionCount,
      tkc4: sess.tkc4,
      declaredNextSessionFocus: mode === 'SIMULASI' ? sess.nextSessionFocus : undefined,
      declaredPostCycleFollowUp:
        isFinal && mode === 'SIMULASI' ? projectPostCycleFollowUp : undefined,
      previousUnfinishedAction: sess.sessionNumber > 1 ? prevUnfinished : undefined,
      declaredSessionFocusSource: sess.sessionNumber > 1 ? sess.sessionFocusSource : undefined,
    });

    if (!res.valid) {
      errors.push(...res.errors.map((e) => `Sesi ${sess.sessionNumber}: ${e}`));
    }

    sessionResults.push({
      sessionNumber: sess.sessionNumber,
      valid: res.valid,
      unfinishedActionText: res.unfinishedActionText,
      carriedToNextFocus: isFinal ? null : res.unfinishedActionText,
      isFinalSession: res.isFinalSession,
    });

    prevUnfinished = res.unfinishedActionText ?? undefined;
  }

  const isCycleComplete = sorted.length === agreedSessionCount;
  const lastResult = sessionResults[sessionResults.length - 1];
  const canCreateNextSession = !isCycleComplete && sorted.length < agreedSessionCount;
  const nextSessionNumber = canCreateNextSession ? sorted.length + 1 : null;
  const postCycleFollowUp = isCycleComplete ? (lastResult?.unfinishedActionText ?? null) : null;

  return {
    valid: errors.length === 0,
    errors,
    sessionResults,
    isCycleComplete,
    canCreateNextSession,
    nextSessionNumber,
    postCycleFollowUp,
  };
}

/**
 * Validates completeness of TKC 3, TKC 4, TKC 5, and TKC 6 rules.
 */
export function validateSessionCompleteness(params: {
  mode: CoachingMode;
  sessionNumber: number;
  agreedSessionCount: number;
  tkc3: TKC3Data;
  tkc4: TKC4Data;
  tkc5: TKC5Data;
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const { mode, sessionNumber, agreedSessionCount, tkc3, tkc4, tkc5 } = params;

  if (!tkc3.fokusCoaching?.trim()) errors.push('TKC 3: Fokus Coaching wajib diisi.');
  if (!tkc3.tujuanSesiCoaching?.length) errors.push('TKC 3: Tujuan Sesi Coaching wajib diisi.');
  if (!tkc3.hasilDaripadaSesiCoaching?.length)
    errors.push('TKC 3: Hasil daripada Sesi Coaching wajib diisi.');

  const tkc4Check = validateTKC4AndDeriveContinuity({
    mode,
    sessionNumber,
    agreedSessionCount,
    tkc4,
  });
  if (!tkc4Check.valid) {
    errors.push(...tkc4Check.errors);
  }

  if (!tkc5.catatanRefleksi?.trim()) errors.push('TKC 5: Catatan Refleksi Coach wajib diisi.');
  if (!tkc5.perlukanPenambahbaikan?.trim())
    errors.push('TKC 5: Ruangan Perlukan Penambahbaikan wajib diisi.');
  if (
    (!tkc5.pengendalianSesiCoaching || tkc5.pengendalianSesiCoaching.length === 0) &&
    (!tkc5.keberhasilanCoaching || tkc5.keberhasilanCoaching.length === 0)
  ) {
    errors.push('TKC 5: Tandakan sekurang-kurangnya satu domain refleksi Coach.');
  }

  return { valid: errors.length === 0, errors };
}

export function validateTKC6Eligibility(params: {
  agreedSessionCount: number;
  completedSessionsCount: number;
}): { eligible: boolean; reason: string | null } {
  if (params.completedSessionsCount < params.agreedSessionCount) {
    return {
      eligible: false,
      reason: `TKC 6 hanya boleh dilengkapkan oleh Coachee setelah kitaran penuh (${params.agreedSessionCount} sesi dipersetujui) selesai. Sesi semasa: ${params.completedSessionsCount}/${params.agreedSessionCount}.`,
    };
  }
  return { eligible: true, reason: null };
}
