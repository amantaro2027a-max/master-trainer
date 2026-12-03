import { z } from 'zod';

export const CoachingModeSchema = z.enum(['SIMULASI', 'REKOD_SEBENAR']);
export type CoachingMode = z.infer<typeof CoachingModeSchema>;

export const ProjectStatusSchema = z.enum(['Draf', 'Aktif', 'Selesai']);
export type ProjectStatus = z.infer<typeof ProjectStatusSchema>;

export const RecordStatusSchema = z.enum(['Draf', 'Disemak', 'Dimuktamadkan']);
export type RecordStatus = z.infer<typeof RecordStatusSchema>;

export const DeliveryMethodSchema = z.enum([
  'Bersemuka',
  'Perbincangan',
  'GM Online',
  'eCoaching',
]);
export type DeliveryMethod = z.infer<typeof DeliveryMethodSchema>;

export const ActionStatusSchema = z.enum(['Selesai', 'Belum Selesai']);
export type ActionStatus = z.infer<typeof ActionStatusSchema>;

export const COACHING_ISSUE_CATEGORIES = [
  'Kepimpinan Strategik PGB',
  'Pengurusan dan Pentadbiran Sekolah',
  'Pengurusan Sumber Manusia',
  'Kepimpinan Instruksional',
  'Pengurusan Kurikulum',
  'Kemenjadian Murid',
  'Data-Driven Decision Making (DDDM)',
  'Hal Ehwal Murid (HEM)',
  'Kokurikulum',
  'Kewangan, Aset dan Fasiliti',
  'Kepimpinan Digital dan AI',
  'Pembangunan Profesional Pemimpin Pendidikan',
  'Pengurusan Latihan dan Pembangunan Organisasi',
  'Isu Lain',
] as const;

export const COACHING_MODELS = ['GROW', 'OSKAR', 'CLEAR'] as const;

export const TKC5_PENGENDALIAN_ELEMENTS = [
  'Persetujuan bersama',
  'Komunikasi berkesan',
  'Pendengar yang aktif',
  'Penyoalan bermakna',
] as const;

export const TKC5_KEBERHASILAN_ELEMENTS = [
  'Penetapan matlamat bersama Coachee',
  'Perancangan tindakan bersama Coachee',
  'Penyeliaan perkembangan pelan tindakan bersama Coachee',
] as const;

export const DEFAULT_TKC2_PRINCIPLES = {
  coachResponsibilities: [
    'Coach akan membantu mengupayakan coachee mengenal pasti dan menetapkan matlamat yang hendak dicapai, membina pelan tindakan dan melaksanakannya untuk mencapai matlamat tersebut.',
    'Kepelbagaian teknik yang digunakan oleh coach adalah untuk merangsang pemikiran sehingga coachee dapat menyatakan dengan jelas tentang pilihan dan tindakan yang akan diambil. Coachee sendiri yang bertanggungjawab menetapkan pilihan dan penyelesaiannya.',
  ],
  coachingStyle: [
    'Coaching bukanlah merupakan perkhidmatan kaunseling atau pun mentoring.',
    'Coach akan menggunakan pelbagai alat dan pendekatan seperti model GROW.',
    'Coach akan mengemukakan pertanyaan yang bersesuaian untuk mendapatkan maklum balas positif coachee bagi mengekalkan fokus pada matlamat dan meningkatkan keberkesanan coaching.',
  ],
  coachAgreements: [
    'mewujudkan persekitaran yang selamat dan dipercayai, termasuk mendengar dengan aktif dan memberikan komitmen yang sepenuhnya untuk membantu dalam pencapaian matlamat.',
    'menyimpan kerahsiaan coachee dan tidak mendedahkan maklumat kepada mana-mana pihak.',
    'membenarkan coachee pada bila-bila masa melihat nota yang diambil oleh coach bagi membantu mengekalkan fokus sesi. Walau bagaimanapun coachee diminta menggunakan nota sendiri, khususnya berkaitan matlamat dan tindakan-tindakan yang ditetapkannya pada setiap sesi.',
  ],
  coacheeResponsibilities: [
    'memastikan proses coaching dilaksanakan dengan jujur.',
    'memberitahu coach pada bila-bila masa, sekiranya coachee percaya bahawa proses coaching tidak berjalan seperti yang dikehendaki.',
    'bertemu atau menghubungi coach pada masa yang telah dipersetujui.',
    'bertanggungjawab untuk menjalankan tindakan-tindakan yang ditetapkan dalam setiap sesi.',
  ],
  reschedulingNotice:
    'Memaklumkan satu sama lain, jika terdapat keperluan untuk menyusun semula jadual sesi coaching yang telah dipersetujui bersama sebelumnya, dalam tempoh sekurang-kurangnya 48 jam.',
};

// --- Entity Schemas ---

export const TKC4ActionSchema = z.object({
  actionId: z.string().min(1).max(64),
  actionText: z.string().min(3, 'Teks tindakan diperlukan').max(800),
  evidenceText: z.string().max(1000),
  status: ActionStatusSchema,
  followUpNote: z.string().max(800),
});
export type TKC4Action = z.infer<typeof TKC4ActionSchema>;

export const TKC3Schema = z.object({
  coacheeName: z.string().min(1).max(150),
  date: z.string().min(1).max(30),
  sessionNumber: z.number().int().min(1).max(12),
  fokusCoaching: z.string().min(3, 'Fokus Coaching diperlukan').max(1500),
  tujuanSesiCoaching: z.array(z.string().min(1).max(600)).min(1).max(8),
  hasilDaripadaSesiCoaching: z.array(z.string().min(1).max(600)).min(1).max(8),
  mentalSketchNotes: z.string().max(3000),
  coachSignature: z.string().max(150),
});
export type TKC3Data = z.infer<typeof TKC3Schema>;

export const TKC4Schema = z.object({
  coacheeName: z.string().min(1).max(150),
  date: z.string().min(1).max(30),
  goal: z.string().min(3, 'Matlamat (Goal) Coachee diperlukan').max(1500),
  actions: z.array(TKC4ActionSchema).min(1).max(10),
  fuftSummary: z.string().max(1500).optional().default(''),
});
export type TKC4Data = z.infer<typeof TKC4Schema>;

export const TKC5Schema = z.object({
  date: z.string().min(1).max(30),
  sessionNumber: z.number().int().min(1).max(12),
  pengendalianSesiCoaching: z.array(z.string().min(1).max(200)).max(10),
  keberhasilanCoaching: z.array(z.string().min(1).max(200)).max(10),
  catatanRefleksi: z.string().min(3, 'Catatan refleksi Coach diperlukan').max(3000),
  perlukanPenambahbaikan: z.string().min(3, 'Ruangan penambahbaikan diperlukan').max(3000),
});
export type TKC5Data = z.infer<typeof TKC5Schema>;

export const GrowAnalysisSchema = z.object({
  goal: z.string().max(1500),
  reality: z.array(z.string().max(600)).max(10),
  options: z.array(z.string().max(600)).max(10),
  wayForward: z.array(z.string().max(600)).max(10),
});
export type GrowAnalysis = z.infer<typeof GrowAnalysisSchema>;

export const DialogueTurnSchema = z.object({
  speaker: z.enum(['Coach', 'Coachee']),
  phase: z.enum(['Goal', 'Reality', 'Options', 'Way Forward', 'Pembukaan', 'Penutup']).optional(),
  text: z.string().min(1).max(2000),
});
export type DialogueTurn = z.infer<typeof DialogueTurnSchema>;

export const SessionPlanSchema = z.object({
  sessionTitle: z.string().max(300),
  objectives: z.array(z.string().max(500)).max(6),
  growQuestions: z.object({
    goal: z.array(z.string().max(500)).max(5),
    reality: z.array(z.string().max(500)).max(5),
    options: z.array(z.string().max(500)).max(5),
    wayForward: z.array(z.string().max(500)).max(5),
  }),
});
export type SessionPlan = z.infer<typeof SessionPlanSchema>;

export const CoachingSessionSchema = z.object({
  id: z.string().optional(),
  ownerUserId: z.string().min(1).max(128),
  projectId: z.string().min(1).max(128),
  mode: CoachingModeSchema,
  sessionNumber: z.number().int().min(1).max(12),
  date: z.string().min(1).max(30),
  startTime: z.string().min(1).max(30),
  endTime: z.string().min(1).max(30),
  location: z.string().min(1).max(150),
  deliveryMethod: z.string().min(1).max(60),
  coacheeSignatureStatus: z.string().max(80),
  sessionFocusSource: z.string().max(1000),
  sessionPlan: SessionPlanSchema,
  growAnalysis: GrowAnalysisSchema,
  dialogue: z.array(DialogueTurnSchema).max(40),
  tkc3: TKC3Schema,
  tkc4: TKC4Schema,
  tkc5: TKC5Schema,
  nextSessionFocus: z.string().max(1000),
  recordStatus: RecordStatusSchema,
});
export type CoachingSession = z.infer<typeof CoachingSessionSchema>;

export const TKC2ContractSchema = z.object({
  id: z.string().optional(),
  ownerUserId: z.string().min(1).max(128),
  projectId: z.string().min(1).max(128),
  mode: CoachingModeSchema,
  coachName: z.string().min(1).max(150),
  coacheeName: z.string().min(1).max(150),
  firstSessionDate: z.string().min(1).max(30),
  agreedSessionCount: z.number().int().min(1).max(12),
  coachResponsibilities: z.array(z.string().min(1).max(1000)).min(1).max(10),
  coacheeResponsibilities: z.array(z.string().min(1).max(1000)).min(1).max(10),
  coachingStyle: z.array(z.string().min(1).max(1000)).min(1).max(10),
  coachingModel: z.string().min(1).max(60),
  confidentialityAgreement: z.string().min(3).max(1500),
  mutualCommitment: z.string().min(3).max(1500),
  reschedulingNotice: z.string().min(3).max(500),
  coachSignatureName: z.string().max(150),
  coachSignatureDate: z.string().max(30),
  coacheeSignatureName: z.string().max(150),
  coacheeSignatureDate: z.string().max(30),
  approvalStatus: RecordStatusSchema,
});
export type TKC2Contract = z.infer<typeof TKC2ContractSchema>;

export const TKC6FeedbackSchema = z.object({
  id: z.string().optional(),
  ownerUserId: z.string().min(1).max(128),
  projectId: z.string().min(1).max(128),
  mode: CoachingModeSchema,
  coacheeName: z.string().min(1).max(150),
  completedCycleConfirmed: z.boolean(),
  q1MindOpening: z.enum(['Ya', 'Tidak', 'Kurang Pasti']),
  q2ManagementInsights: z.string().max(3000),
  q3InvolvementLevel: z.enum(['Tinggi', 'Sederhana', 'Rendah']),
  q4FutureExpectations: z.string().max(3000),
  q5DailyWorkImpact: z.enum(['Ada', 'Tidak', 'Kurang Pasti']),
  submittedBy: z.string().max(150),
  recordStatus: RecordStatusSchema,
});
export type TKC6Feedback = z.infer<typeof TKC6FeedbackSchema>;

export interface CoachProfile {
  id: string;
  ownerUserId: string;
  name: string;
  position: string;
  organization: string;
  phone: string;
  email: string;
  certification: string;
}

export interface CoacheeProfile {
  id: string;
  ownerUserId: string;
  name: string;
  position: string;
  organization: string;
  district: string;
  state: string;
  phone: string;
  email: string;
}

export interface CoachingProject {
  id: string;
  ownerUserId: string;
  mode: CoachingMode;
  title: string;
  coachId: string;
  coacheeId: string;
  coachName: string;
  coacheeName: string;
  coacheePosition: string;
  organization: string;
  district: string;
  state: string;
  coacheePhone: string;
  coachingIssueCategory: string;
  coachingIssue: string;
  background: string;
  currentSituation: string;
  desiredOutcome: string;
  agreedSessionCount: number;
  plannedDates: string[];
  deliveryMethod: string;
  coachingModel: string;
  status: ProjectStatus;
  postCycleFollowUp: string;
  executiveSummary: string;
}

export interface AuditLogEntry {
  id: string;
  ownerUserId: string;
  projectId: string;
  userId: string;
  action: string;
  entityType: string;
  entityId: string;
  changeSummary: string;
  timestamp: unknown;
}

// --- AI Structured Output Schemas ---

export const AISimulatedSessionResponseSchema = z.object({
  mode: z.literal('SIMULASI'),
  sessionNumber: z.number().int().min(1).max(12),
  sessionTitle: z.string().min(3).max(300),
  grow: GrowAnalysisSchema,
  growQuestions: SessionPlanSchema.shape.growQuestions,
  objectives: z.array(z.string().min(1).max(500)).min(1).max(6),
  dialogue: z.array(DialogueTurnSchema).min(6).max(30),
  tkc3: z.object({
    fokusCoaching: z.string().min(3).max(1500),
    tujuanSesiCoaching: z.array(z.string().min(1).max(600)).min(1).max(6),
    hasilDaripadaSesiCoaching: z.array(z.string().min(1).max(600)).min(1).max(6),
    mentalSketchNotes: z.string().min(3).max(3000),
  }),
  tkc4: z.object({
    goal: z.string().min(3).max(1500),
    actions: z
      .array(
        z.object({
          actionText: z.string().min(3).max(800),
          evidenceText: z.string().min(3).max(1000),
          status: ActionStatusSchema,
          followUpNote: z.string().min(3).max(800),
        })
      )
      .min(2)
      .max(4),
  }),
  tkc5: z.object({
    pengendalianSesiCoaching: z.array(z.string().min(1).max(200)).min(1).max(4),
    keberhasilanCoaching: z.array(z.string().min(1).max(200)).min(1).max(3),
    catatanRefleksi: z.string().min(5).max(3000),
    perlukanPenambahbaikan: z.string().min(5).max(3000),
  }),
  nextSessionFocus: z.string().max(1000),
});
export type AISimulatedSessionResponse = z.infer<typeof AISimulatedSessionResponseSchema>;

export const AIActualAssistResponseSchema = z.object({
  mode: z.literal('REKOD_SEBENAR'),
  sessionTitle: z.string().min(3).max(300),
  growQuestions: SessionPlanSchema.shape.growQuestions,
  objectives: z.array(z.string().min(1).max(500)).min(1).max(6),
  tkc3Draft: z.object({
    fokusCoaching: z.string().min(3).max(1500),
    tujuanSesiCoaching: z.array(z.string().min(1).max(600)).min(1).max(6),
    hasilDaripadaSesiCoaching: z.array(z.string().min(1).max(600)).min(1).max(6),
    mentalSketchNotes: z.string().max(3000),
  }),
  tkc5Draft: z.object({
    pengendalianSesiCoaching: z.array(z.string().min(1).max(200)).min(1).max(4),
    keberhasilanCoaching: z.array(z.string().min(1).max(200)).min(1).max(3),
    catatanRefleksi: z.string().min(5).max(3000),
    perlukanPenambahbaikan: z.string().min(5).max(3000),
  }),
  draftNotice: z.string(),
});
export type AIActualAssistResponse = z.infer<typeof AIActualAssistResponseSchema>;
