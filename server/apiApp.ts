import express, { type RequestHandler } from 'express';
import { z } from 'zod';
import { requireAuth, aiRateLimit, type AuthenticatedRequest } from './authMiddleware.ts';
import {
  generateCoachingIssue,
  generateCoachingContract,
  generateSimulatedSession,
  generateActualSessionAssist,
  generateSimulatedTKC6,
  generateFinalReport,
  generateCoachingDialogue,
  generateMindSketch,
  generateWayForward,
  generateCoachReflection,
} from './geminiService.ts';
import {
  generateDocxBuffer,
  generatePdfBuffer,
  sanitizeFilename,
} from './exportService.ts';
import {
  validateTKC4AndDeriveContinuity,
  validateSessionCreationOrder,
  validateSimulationCycleContinuity,
} from '../src/shared/continuityEngine.ts';
import {
  CoachingModeSchema,
  TKC4Schema,
  TKC3Schema,
  TKC5Schema,
  CoachingSessionSchema,
  TKC2ContractSchema,
  TKC6FeedbackSchema,
} from '../src/shared/tkcSchema.ts';

export interface ApiAppDependencies {
  authMiddleware?: RequestHandler;
  rateLimiter?: RequestHandler;
  generateSimulatedSessionFn?: typeof generateSimulatedSession;
}

const GenerateIssueInputSchema = z.object({
  category: z.string().min(1).max(120),
  coacheePosition: z.string().min(1).max(150),
  organization: z.string().min(1).max(200),
  customHint: z.string().max(600).optional(),
  mode: CoachingModeSchema,
  model: z.string().max(80).optional(),
});

const GenerateContractInputSchema = z.object({
  coachName: z.string().min(1).max(150),
  coacheeName: z.string().min(1).max(150),
  coachingModel: z.string().min(1).max(60),
  agreedSessionCount: z.number().int().min(1).max(12),
  coachingIssue: z.string().min(1).max(1000),
  model: z.string().max(80).optional(),
});

const GenerateSimSessionInputSchema = z.object({
  mode: z.literal('SIMULASI'),
  projectTitle: z.string().min(1).max(200),
  coachName: z.string().min(1).max(150),
  coacheeName: z.string().min(1).max(150),
  coacheePosition: z.string().min(1).max(150),
  organization: z.string().min(1).max(200),
  coachingIssue: z.string().min(1).max(1000),
  desiredOutcome: z.string().max(3000).default(''),
  coachingModel: z.string().min(1).max(60),
  sessionNumber: z.number().int().min(1).max(12),
  agreedSessionCount: z.number().int().min(1).max(12),
  existingSessions: z.array(
    z.object({
      sessionNumber: z.number().int(),
      sessionFocusSource: z.string().optional(),
      tkc4: TKC4Schema,
      nextSessionFocus: z.string(),
    })
  ),
  model: z.string().max(80).optional(),
});

const GenerateActualAssistInputSchema = z.object({
  mode: z.literal('REKOD_SEBENAR'),
  coachName: z.string().min(1).max(150),
  coacheeName: z.string().min(1).max(150),
  coacheePosition: z.string().min(1).max(150),
  coachingIssue: z.string().min(1).max(1000),
  sessionNumber: z.number().int().min(1).max(12),
  agreedSessionCount: z.number().int().min(1).max(12),
  previousUnfinishedAction: z.string().nullable(),
  userNotes: z.string().max(3000).default(''),
  model: z.string().max(80).optional(),
});

const GenerateTKC6SimInputSchema = z.object({
  mode: z.literal('SIMULASI'),
  coacheeName: z.string().min(1).max(150),
  coacheePosition: z.string().min(1).max(150),
  coachingIssue: z.string().min(1).max(1000),
  agreedSessionCount: z.number().int().min(1).max(12),
  model: z.string().max(80).optional(),
});

const GenerateFinalReportInputSchema = z.object({
  mode: CoachingModeSchema,
  projectTitle: z.string().min(1).max(200),
  coachName: z.string().min(1).max(150),
  coacheeName: z.string().min(1).max(150),
  coacheePosition: z.string().min(1).max(150),
  organization: z.string().min(1).max(200),
  coachingIssue: z.string().min(1).max(1000),
  postCycleFollowUp: z.string().max(1500).default(''),
  sessionsSummary: z
    .array(
      z.object({
        sessionNumber: z.number().int(),
        date: z.string(),
        tkc3: TKC3Schema,
        tkc4: TKC4Schema,
        tkc5: TKC5Schema,
      })
    )
    .min(1, 'Sekurang-kurangnya satu sesi diperlukan untuk menjana laporan akhir.'),
  model: z.string().max(80).optional(),
});

const GenerateDialogueInputSchema = z.object({
  mode: CoachingModeSchema,
  coachName: z.string().min(1).max(150),
  coacheeName: z.string().min(1).max(150),
  coacheePosition: z.string().min(1).max(150),
  organization: z.string().min(1).max(200),
  coachingModel: z.string().min(1).max(60),
  sessionNumber: z.number().int().min(1).max(12),
  agreedSessionCount: z.number().int().min(1).max(12),
  focusText: z.string().min(1).max(1000),
  userNotes: z.string().max(3000).optional(),
  model: z.string().max(80).optional(),
});

const GenerateTKC3InputSchema = z.object({
  mode: CoachingModeSchema,
  coacheeName: z.string().min(1).max(150),
  sessionNumber: z.number().int().min(1).max(12),
  focusText: z.string().min(1).max(1000),
  userNotes: z.string().max(3000).optional(),
  model: z.string().max(80).optional(),
});

const GenerateTKC4InputSchema = z.object({
  mode: CoachingModeSchema,
  coacheeName: z.string().min(1).max(150),
  sessionNumber: z.number().int().min(1).max(12),
  agreedSessionCount: z.number().int().min(1).max(12),
  focusText: z.string().min(1).max(1000),
  userNotes: z.string().max(3000).optional(),
  model: z.string().max(80).optional(),
});

const GenerateTKC5InputSchema = z.object({
  mode: CoachingModeSchema,
  sessionNumber: z.number().int().min(1).max(12),
  focusText: z.string().min(1).max(1000),
  userNotes: z.string().max(3000).optional(),
  model: z.string().max(80).optional(),
});

const ValidateContinuityInputSchema = z.object({
  mode: CoachingModeSchema,
  sessionNumber: z.number().int().min(1).max(12),
  agreedSessionCount: z.number().int().min(1).max(12),
  tkc4: TKC4Schema,
  declaredNextSessionFocus: z.string().optional(),
  declaredPostCycleFollowUp: z.string().optional(),
  previousUnfinishedAction: z.string().optional(),
  declaredSessionFocusSource: z.string().optional(),
});

const ValidateCycleInputSchema = z.object({
  mode: CoachingModeSchema,
  agreedSessionCount: z.number().int().min(1).max(12),
  sessions: z.array(
    z.object({
      sessionNumber: z.number().int(),
      sessionFocusSource: z.string().optional(),
      tkc4: TKC4Schema,
      nextSessionFocus: z.string(),
    })
  ),
  projectPostCycleFollowUp: z.string().optional(),
});

const ExportRequestSchema = z.object({
  exportType: z.enum([
    'tkc1',
    'tkc2',
    'tkc3',
    'tkc4',
    'tkc5',
    'tkc6',
    'full_package',
    'simulation_report',
    'executive_summary',
  ]),
  sessionNumber: z.number().int().min(1).max(12).optional(),
  project: z.object({
    id: z.string(),
    ownerUserId: z.string(),
    mode: CoachingModeSchema,
    title: z.string().min(1).max(200),
    coachId: z.string(),
    coacheeId: z.string(),
    coachName: z.string(),
    coacheeName: z.string(),
    coacheePosition: z.string(),
    organization: z.string(),
    district: z.string(),
    state: z.string(),
    coacheePhone: z.string(),
    coachingIssueCategory: z.string(),
    coachingIssue: z.string(),
    background: z.string(),
    currentSituation: z.string(),
    desiredOutcome: z.string(),
    agreedSessionCount: z.number().int().min(1).max(12),
    plannedDates: z.array(z.string()),
    deliveryMethod: z.string(),
    coachingModel: z.string(),
    status: z.enum(['Draf', 'Aktif', 'Selesai']),
    postCycleFollowUp: z.string(),
    executiveSummary: z.string(),
  }),
  tkc2: TKC2ContractSchema.nullable(),
  sessions: z.array(CoachingSessionSchema),
  tkc6: TKC6FeedbackSchema.nullable(),
});

export function validateExportIntegrity(
  parsed: z.infer<typeof ExportRequestSchema>,
  uid?: string
): string | null {
  if (parsed.project.ownerUserId !== uid) {
    return 'Anda tidak dibenarkan mengeksport projek pengguna lain.';
  }
  if (parsed.sessions.length > parsed.project.agreedSessionCount) {
    return `Bilangan sesi (${parsed.sessions.length}) melebihi had kontrak ${parsed.project.agreedSessionCount} sesi.`;
  }
  const hasForeignSession = parsed.sessions.some(
    (s) =>
      s.projectId !== parsed.project.id ||
      s.ownerUserId !== uid ||
      s.mode !== parsed.project.mode ||
      s.sessionNumber > parsed.project.agreedSessionCount
  );
  if (hasForeignSession) {
    return 'Rekod sesi tidak sepadan dengan projek, mod, atau had sesi kontrak yang dipilih.';
  }
  if (
    parsed.tkc2 &&
    (parsed.tkc2.projectId !== parsed.project.id ||
      parsed.tkc2.ownerUserId !== uid ||
      parsed.tkc2.mode !== parsed.project.mode)
  ) {
    return 'Rekod TKC 2 tidak sepadan dengan projek atau mod yang dipilih.';
  }
  if (
    parsed.tkc6 &&
    (parsed.tkc6.projectId !== parsed.project.id ||
      parsed.tkc6.ownerUserId !== uid ||
      parsed.tkc6.mode !== parsed.project.mode)
  ) {
    return 'Rekod TKC 6 tidak sepadan dengan projek atau mod yang dipilih.';
  }
  return null;
}

function handleApiError(res: express.Response, err: unknown): void {
  if (err instanceof z.ZodError) {
    res.status(400).json({
      ok: false,
      error: 'Input tidak sah atau tidak lengkap.',
      details: err.issues.map((i) => i.message),
    });
    return;
  }
  const message = err instanceof Error ? err.message : 'Ralat pelayan dalaman.';
  const status = message.includes('429') || message.includes('RESOURCE_EXHAUSTED') ? 429 : 500;
  res.status(status).json({ ok: false, error: message });
}

export function createApiApp(deps?: ApiAppDependencies): express.Express {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  const authGuard: RequestHandler = deps?.authMiddleware ?? (requireAuth as RequestHandler);
  const limiter: RequestHandler = deps?.rateLimiter ?? (aiRateLimit as RequestHandler);
  const simSessionFn = deps?.generateSimulatedSessionFn ?? generateSimulatedSession;

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'tkc-coaching-system' });
  });

  // --- Server-Side AI Endpoints (Authenticated + Rate Limited + Zod Validated) ---

  app.post('/api/ai/generate-issue', authGuard, limiter, async (req: AuthenticatedRequest, res) => {
    try {
      const parsed = GenerateIssueInputSchema.parse(req.body);
      const data = await generateCoachingIssue(parsed);
      res.json({ ok: true, data });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/ai/generate-contract', authGuard, limiter, async (req: AuthenticatedRequest, res) => {
    try {
      const parsed = GenerateContractInputSchema.parse(req.body);
      const data = await generateCoachingContract(parsed);
      res.json({ ok: true, data });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/ai/generate-session', authGuard, limiter, async (req: AuthenticatedRequest, res) => {
    try {
      const parsed = GenerateSimSessionInputSchema.parse(req.body);

      const orderCheck = validateSessionCreationOrder({
        mode: 'SIMULASI',
        targetSessionNumber: parsed.sessionNumber,
        agreedSessionCount: parsed.agreedSessionCount,
        existingSessions: parsed.existingSessions,
      });

      if (!orderCheck.valid) {
        res.status(400).json({ ok: false, error: orderCheck.errors.join(' ') });
        return;
      }

      const generated = await simSessionFn({
        projectTitle: parsed.projectTitle,
        coachName: parsed.coachName,
        coacheeName: parsed.coacheeName,
        coacheePosition: parsed.coacheePosition,
        organization: parsed.organization,
        coachingIssue: parsed.coachingIssue,
        desiredOutcome: parsed.desiredOutcome,
        coachingModel: parsed.coachingModel,
        sessionNumber: parsed.sessionNumber,
        agreedSessionCount: parsed.agreedSessionCount,
        previousUnfinishedAction: orderCheck.requiredFocusText,
        model: parsed.model,
      });

      const generatedTkc4: z.infer<typeof TKC4Schema> = {
        coacheeName: parsed.coacheeName,
        date: '2026-01-01',
        goal: generated.tkc4.goal,
        actions: generated.tkc4.actions.map((a, idx) => ({
          actionId: `act-${parsed.sessionNumber}-${idx + 1}`,
          actionText: a.actionText,
          evidenceText: a.evidenceText,
          status: a.status,
          followUpNote: a.followUpNote,
        })),
        fuftSummary: '',
      };

      const continuity = validateTKC4AndDeriveContinuity({
        mode: 'SIMULASI',
        sessionNumber: parsed.sessionNumber,
        agreedSessionCount: parsed.agreedSessionCount,
        tkc4: generatedTkc4,
        declaredNextSessionFocus: generated.nextSessionFocus,
      });

      if (!continuity.valid) {
        res.status(422).json({
          ok: false,
          error: continuity.errors.join(' '),
          continuity,
        });
        return;
      }

      res.json({
        ok: true,
        data: generated,
        sessionFocusSource: orderCheck.requiredFocusText ?? parsed.coachingIssue,
        continuity,
      });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/ai/generate-actual-assist', authGuard, limiter, async (req: AuthenticatedRequest, res) => {
    try {
      const parsed = GenerateActualAssistInputSchema.parse(req.body);
      const data = await generateActualSessionAssist(parsed);
      res.json({ ok: true, data });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/ai/generate-tkc6-simulasi', authGuard, limiter, async (req: AuthenticatedRequest, res) => {
    try {
      const parsed = GenerateTKC6SimInputSchema.parse(req.body);
      const data = await generateSimulatedTKC6(parsed);
      res.json({ ok: true, data });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/ai/generate-final-report', authGuard, limiter, async (req: AuthenticatedRequest, res) => {
    try {
      const parsed = GenerateFinalReportInputSchema.parse(req.body);
      const data = await generateFinalReport(parsed);
      res.json({ ok: true, data });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/ai/generate-dialogue', authGuard, limiter, async (req: AuthenticatedRequest, res) => {
    try {
      const parsed = GenerateDialogueInputSchema.parse(req.body);
      if (parsed.mode !== 'SIMULASI') {
        res.status(400).json({ ok: false, error: 'Penjanaan dialog automatik hanya dibenarkan dalam Mod Simulasi.' });
        return;
      }
      const data = await generateCoachingDialogue(parsed);
      res.json({ ok: true, data });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/ai/generate-tkc3', authGuard, limiter, async (req: AuthenticatedRequest, res) => {
    try {
      const parsed = GenerateTKC3InputSchema.parse(req.body);
      const data = await generateMindSketch(parsed);
      res.json({ ok: true, data });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/ai/generate-tkc4', authGuard, limiter, async (req: AuthenticatedRequest, res) => {
    try {
      const parsed = GenerateTKC4InputSchema.parse(req.body);
      const data = await generateWayForward(parsed);
      res.json({ ok: true, data });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/ai/generate-tkc5', authGuard, limiter, async (req: AuthenticatedRequest, res) => {
    try {
      const parsed = GenerateTKC5InputSchema.parse(req.body);
      const data = await generateCoachReflection(parsed);
      res.json({ ok: true, data });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // --- Server-Side Continuity Validation Routes ---

  app.post('/api/continuity/validate', authGuard, (req: AuthenticatedRequest, res) => {
    try {
      const parsed = ValidateContinuityInputSchema.parse(req.body);
      const result = validateTKC4AndDeriveContinuity(parsed);
      if (!result.valid) {
        res.status(422).json({ ok: false, ...result });
        return;
      }
      res.json({ ok: true, ...result });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/continuity/validate-cycle', authGuard, (req: AuthenticatedRequest, res) => {
    try {
      const parsed = ValidateCycleInputSchema.parse(req.body);
      const result = validateSimulationCycleContinuity(parsed);
      if (!result.valid) {
        res.status(422).json({ ok: false, ...result });
        return;
      }
      res.json({ ok: true, ...result });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // --- Document Export Routes (DOCX & PDF) ---

  app.post('/api/export/docx', authGuard, async (req: AuthenticatedRequest, res) => {
    try {
      const parsed = ExportRequestSchema.parse(req.body);
      const integrityError = validateExportIntegrity(parsed, req.user?.uid);
      if (integrityError) {
        res.status(403).json({ error: integrityError });
        return;
      }
      const buffer = await generateDocxBuffer(parsed);
      const filename = sanitizeFilename(parsed.project.title, parsed.project.mode, 'docx');
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      );
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(buffer);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/export/pdf', authGuard, async (req: AuthenticatedRequest, res) => {
    try {
      const parsed = ExportRequestSchema.parse(req.body);
      const integrityError = validateExportIntegrity(parsed, req.user?.uid);
      if (integrityError) {
        res.status(403).json({ error: integrityError });
        return;
      }
      const buffer = await generatePdfBuffer(parsed);
      const filename = sanitizeFilename(parsed.project.title, parsed.project.mode, 'pdf');
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(buffer);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  return app;
}
