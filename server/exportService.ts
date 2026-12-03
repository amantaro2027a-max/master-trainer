import fs from 'node:fs';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  TabStopPosition,
  TabStopType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import type {
  CoachingProject,
  CoachingSession,
  TKC2Contract,
  TKC6Feedback,
} from '../src/shared/tkcSchema.ts';
import {
  TKC5_PENGENDALIAN_ELEMENTS,
  TKC5_KEBERHASILAN_ELEMENTS,
} from '../src/shared/tkcSchema.ts';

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

export interface ExportPayload {
  exportType: ExportType;
  sessionNumber?: number;
  project: CoachingProject;
  tkc2: TKC2Contract | null;
  sessions: CoachingSession[];
  tkc6: TKC6Feedback | null;
}

export function sanitizeFilename(projectTitle: string, mode: string, ext: 'docx' | 'pdf'): string {
  const safeTitle =
    (projectTitle || 'Projek_TKC')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9\s_-]/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 48) || 'Projek_TKC';
  const dateStr = new Date().toISOString().slice(0, 10);
  const safeMode = mode === 'SIMULASI' ? 'SIMULASI' : 'REKOD_SEBENAR';
  return `TKC_${safeTitle}_${safeMode}_${dateStr}.${ext}`;
}

const SIMULATION_WATERMARK = 'DOKUMEN SIMULASI – BUKAN REKOD SEBENAR';
const FOOTER_REF_TEXT = 'Semakan Terkini (2023) | PENSIJILAN PROGRAM MASTER TRAINER | Certified Coach';

const TKC2_CLOSING_DECLARATION =
  'Tandatangan Coach dan Coachee pada perjanjian ini menunjukkan pemahaman penuh tentang maklumat yang dinyatakan di atas.';
const TKC3_NOTE_TEXT =
  'Catatan: Coach perlu melakarkan dalam Minda (Mental Sketch) semasa sesi coaching berjalan. Borang ini diisi oleh Coach selepas tamat satu sesi coaching.';
const TKC4_FUFT_NOTE =
  '*FUFT: Diisi oleh Coach semasa sesi susulan: Kompetensi yang ke-10, Standard Kompetensi Coach IAB (Penyeliaan Perkembangan Pelan Tindakan bersama Coachee).';
const TKC5_INSTRUCTION_TEXT =
  'Tandakan ( √ ) domain yang dilakukan refleksi dalam sesi coaching yang dilaksanakan.';
const TKC5_FOOTNOTE_MAIN = '**Borang ini diisi setiap kali sesi coaching.';
const TKC5_FOOTNOTE_DESC =
  'Refleksi kendiri terhadap proses coaching yang telah dilaksanakan bertujuan memberi kesedaran dan membantu coach merancang sesi coaching akan datang dengan lebih baik dan berkesan. Penilaian kendiri diambil dari sudut pandangan Coach.';
const TKC6_NOTE_1 = "* Diisi oleh Coachee setelah selesai 'cycle' coaching dan dianalisa.";
const TKC6_NOTE_2 =
  '* Diserahkan semula pada Coach dan dimasukkan dalam dokumen Laporan Sesi Coaching.';

const NAVY_HEX = '0F2744';
const TEAL_HEX = '0D9488';
const LIGHT_BG_HEX = 'F1F5F9';
const ALT_ROW_HEX = 'F8FAFC';
const WARN_BG_HEX = 'FEF3C7';
const BORDER_COLOR = '94A3B8';

function formatOptionChecks(options: readonly string[], selected: string): string {
  return options.map((opt) => `${selected === opt ? '[√]' : '[ ]'} ${opt}`).join('    ');
}

function cellBorders() {
  return {
    top: { style: BorderStyle.SINGLE, size: 6, color: BORDER_COLOR },
    bottom: { style: BorderStyle.SINGLE, size: 6, color: BORDER_COLOR },
    left: { style: BorderStyle.SINGLE, size: 6, color: BORDER_COLOR },
    right: { style: BorderStyle.SINGLE, size: 6, color: BORDER_COLOR },
  };
}

function makeParagraph(
  text: string,
  opts?: {
    bold?: boolean;
    italic?: boolean;
    size?: number;
    color?: string;
    spaceBefore?: number;
    spaceAfter?: number;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
  }
) {
  const lines = (text || '').split(/\r?\n/);
  const runs: TextRun[] = [];
  lines.forEach((line, idx) => {
    if (idx > 0) {
      runs.push(new TextRun({ break: 1 }));
    }
    runs.push(
      new TextRun({
        text: line,
        bold: opts?.bold,
        italics: opts?.italic,
        size: opts?.size ?? 20,
        color: opts?.color ?? '1E293B',
        font: 'Calibri',
      })
    );
  });

  return new Paragraph({
    alignment: opts?.align ?? AlignmentType.LEFT,
    spacing: { before: opts?.spaceBefore ?? 0, after: opts?.spaceAfter ?? 110, line: 270 },
    children: runs,
  });
}

function makeHeading(text: string, codeLabel?: string, subtitle?: string) {
  const children: TextRun[] = [];
  if (codeLabel) {
    children.push(
      new TextRun({
        text: `${codeLabel}  `,
        bold: true,
        size: 24,
        color: TEAL_HEX,
        font: 'Calibri',
      })
    );
  }
  children.push(
    new TextRun({
      text,
      bold: true,
      size: 26,
      color: NAVY_HEX,
      font: 'Calibri',
    })
  );
  if (subtitle) {
    children.push(
      new TextRun({
        text: `  ${subtitle}`,
        bold: true,
        size: 20,
        color: '475569',
        font: 'Calibri',
      })
    );
  }
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 160, after: 120 },
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 8, color: TEAL_HEX },
    },
    children,
  });
}

function makeSimBannerDocx(isSim: boolean): Paragraph[] {
  if (!isSim) return [];
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 40, after: 140 },
      shading: { type: ShadingType.CLEAR, fill: WARN_BG_HEX },
      border: {
        top: { style: BorderStyle.SINGLE, size: 8, color: 'D97706' },
        bottom: { style: BorderStyle.SINGLE, size: 8, color: 'D97706' },
        left: { style: BorderStyle.SINGLE, size: 8, color: 'D97706' },
        right: { style: BorderStyle.SINGLE, size: 8, color: 'D97706' },
      },
      children: [
        new TextRun({
          text: `  ${SIMULATION_WATERMARK}  `,
          bold: true,
          size: 19,
          color: '92400E',
          font: 'Calibri',
        }),
      ],
    }),
  ];
}

function makeHeaderCell(
  text: string,
  widthPct: number,
  opts?: {
    columnSpan?: number;
    rowSpan?: number;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    size?: number;
    fill?: string;
  }
) {
  return new TableCell({
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    columnSpan: opts?.columnSpan,
    rowSpan: opts?.rowSpan,
    shading: { type: ShadingType.CLEAR, fill: opts?.fill ?? NAVY_HEX },
    borders: cellBorders(),
    margins: { top: 85, bottom: 85, left: 90, right: 90 },
    children: [
      new Paragraph({
        alignment: opts?.align ?? AlignmentType.LEFT,
        children: [
          new TextRun({
            text,
            bold: true,
            size: opts?.size ?? 18,
            color: 'FFFFFF',
            font: 'Calibri',
          }),
        ],
      }),
    ],
  });
}

function makeBodyCell(
  lines: string[],
  widthPct: number,
  shade?: string,
  opts?: {
    columnSpan?: number;
    boldFirstLine?: boolean;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    size?: number;
  }
) {
  return new TableCell({
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    columnSpan: opts?.columnSpan,
    shading: shade ? { type: ShadingType.CLEAR, fill: shade } : undefined,
    borders: cellBorders(),
    margins: { top: 80, bottom: 80, left: 90, right: 90 },
    children: (lines.length ? lines : ['']).map(
      (line, idx) =>
        new Paragraph({
          alignment: opts?.align ?? AlignmentType.LEFT,
          spacing: { after: idx === lines.length - 1 ? 0 : 50, line: 255 },
          children: [
            new TextRun({
              text: line,
              bold: Boolean(opts?.boldFirstLine && idx === 0),
              size: opts?.size ?? 18,
              color: '0F172A',
              font: 'Calibri',
            }),
          ],
        })
    ),
  });
}

function filterSessions(sessions: CoachingSession[], sessionNumber?: number): CoachingSession[] {
  const sorted = [...sessions].sort((a, b) => a.sessionNumber - b.sessionNumber);
  if (sessionNumber !== undefined) {
    return sorted.filter((s) => s.sessionNumber === sessionNumber);
  }
  return sorted;
}

export async function generateDocxBuffer(payload: ExportPayload): Promise<Buffer> {
  const { project, tkc2, sessions, tkc6, exportType, sessionNumber } = payload;
  const isSim = project.mode === 'SIMULASI';
  const sortedSessions = filterSessions(sessions, sessionNumber);
  const allSortedSessions = filterSessions(sessions);

  const children: Array<Paragraph | Table> = [];

  const addPageBreak = () => {
    children.push(new Paragraph({ children: [new PageBreak()] }));
  };

  // Cover & Borang Taksiran Rekod Coaching
  if (
    exportType === 'full_package' ||
    exportType === 'simulation_report' ||
    exportType === 'executive_summary'
  ) {
    children.push(...makeSimBannerDocx(isSim));
    children.push(
      makeParagraph('BORANG TAKSIRAN REKOD COACHING (TKC)', {
        bold: true,
        size: 30,
        color: NAVY_HEX,
        align: AlignmentType.CENTER,
        spaceAfter: 80,
      })
    );
    children.push(
      makeParagraph('DOKUMEN COACHING', {
        bold: true,
        size: 25,
        color: TEAL_HEX,
        align: AlignmentType.CENTER,
        spaceAfter: 180,
      })
    );

    children.push(makeParagraph(`Tajuk Projek: ${project.title}`, { bold: true }));
    children.push(makeParagraph(`Nama Coach: ${project.coachName}`));
    children.push(
      makeParagraph(
        `Nama Coachee: ${project.coacheeName} (${project.coacheePosition} – ${project.organization})`
      )
    );
    children.push(
      makeParagraph(
        `Bil. Sesi Dipersetujui: ${project.agreedSessionCount}  |  Model: ${project.coachingModel}  |  Mod Rekod: ${
          isSim ? 'SIMULASI' : 'REKOD SEBENAR'
        }`
      )
    );
    children.push(
      makeParagraph(`Isu Utama Coaching: ${project.coachingIssue}`, { spaceAfter: 160 })
    );

    const checklistRows = [
      new TableRow({
        tableHeader: true,
        children: [
          makeHeaderCell('Bil.', 9, { align: AlignmentType.CENTER }),
          makeHeaderCell('Perkara', 53),
          makeHeaderCell('Kod', 15, { align: AlignmentType.CENTER }),
          makeHeaderCell('Status (Tandakan √)', 23, { align: AlignmentType.CENTER }),
        ],
      }),
      ...[
        ['1', 'Log Coaching', 'TKC 1', allSortedSessions.length > 0 ? '√' : 'Belum Lengkap'],
        ['2', 'Kontrak Coaching', 'TKC 2', tkc2 ? '√' : 'Belum Lengkap'],
        [
          '3',
          'Borang Lakaran Minda Coaching',
          'TKC 3',
          allSortedSessions.every((s) => s.tkc3?.fokusCoaching) && allSortedSessions.length > 0
            ? '√'
            : 'Belum Lengkap',
        ],
        [
          '4',
          'Pelan Tindakan Coaching',
          'TKC 4',
          allSortedSessions.every((s) => s.tkc4?.actions?.length > 0) &&
          allSortedSessions.length > 0
            ? '√'
            : 'Belum Lengkap',
        ],
        [
          '5',
          'Refleksi Coach',
          'TKC 5',
          allSortedSessions.every((s) => s.tkc5?.catatanRefleksi) && allSortedSessions.length > 0
            ? '√'
            : 'Belum Lengkap',
        ],
        ['6', 'Borang Maklum Balas Coachee', 'TKC 6', tkc6 ? '√' : 'Belum Lengkap'],
      ].map(
        (row, idx) =>
          new TableRow({
            cantSplit: true,
            children: [
              makeBodyCell([row[0]], 9, idx % 2 === 1 ? ALT_ROW_HEX : undefined, {
                align: AlignmentType.CENTER,
              }),
              makeBodyCell([row[1]], 53, idx % 2 === 1 ? ALT_ROW_HEX : undefined),
              makeBodyCell([row[2]], 15, idx % 2 === 1 ? ALT_ROW_HEX : undefined, {
                align: AlignmentType.CENTER,
                boldFirstLine: true,
              }),
              makeBodyCell([row[3]], 23, idx % 2 === 1 ? ALT_ROW_HEX : undefined, {
                align: AlignmentType.CENTER,
                boldFirstLine: row[3] === '√',
              }),
            ],
          })
      ),
    ];

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: checklistRows,
      })
    );
    children.push(makeParagraph('', { spaceAfter: 80 }));

    if (exportType === 'executive_summary') {
      children.push(makeHeading('Ringkasan Eksekutif Projek Coaching'));
      children.push(makeParagraph(`Latar Belakang: ${project.background || '-'}`));
      children.push(makeParagraph(`Situasi Semasa: ${project.currentSituation || '-'}`));
      children.push(makeParagraph(`Situasi Diingini: ${project.desiredOutcome || '-'}`));
      children.push(
        makeParagraph(`Rumusan Eksekutif:\n${project.executiveSummary || 'Belum dijana.'}`)
      );
      if (project.postCycleFollowUp) {
        children.push(
          makeParagraph(
            `Tindakan Susulan Pasca-Kitaran (dari TKC 4 Sesi Akhir): ${project.postCycleFollowUp}`,
            { bold: true, color: NAVY_HEX }
          )
        );
      }
    }

    if (exportType === 'full_package' || exportType === 'simulation_report') {
      addPageBreak();
    }
  }

  // TKC 1 – LOG COACHING
  if (exportType === 'tkc1' || exportType === 'full_package' || exportType === 'simulation_report') {
    children.push(...makeSimBannerDocx(isSim));
    children.push(makeHeading('LOG COACHING', 'TKC 1'));

    const tkc1Rows = [
      new TableRow({
        tableHeader: true,
        children: [
          makeHeaderCell('No.', 5, { align: AlignmentType.CENTER, size: 16 }),
          makeHeaderCell('Tarikh', 11, { size: 16 }),
          makeHeaderCell('Nama Coachee', 14.5, { size: 16 }),
          makeHeaderCell('No. Telefon', 12, { size: 16 }),
          makeHeaderCell('Lokasi Pertemuan', 13, { size: 16 }),
          makeHeaderCell('Tandatangan Coachee', 14, { size: 16 }),
          makeHeaderCell('Waktu Sesi Mula', 8.5, { size: 16 }),
          makeHeaderCell('Waktu Sesi Tamat', 9, { size: 16 }),
          makeHeaderCell('* Kaedah Penyampaian Coaching', 13, { size: 16 }),
        ],
      }),
      ...(allSortedSessions.length > 0
        ? allSortedSessions.map(
            (s, idx) =>
              new TableRow({
                cantSplit: true,
                children: [
                  makeBodyCell([String(s.sessionNumber)], 5, idx % 2 === 1 ? ALT_ROW_HEX : undefined, {
                    align: AlignmentType.CENTER,
                    size: 17,
                  }),
                  makeBodyCell([s.date], 11, idx % 2 === 1 ? ALT_ROW_HEX : undefined, { size: 17 }),
                  makeBodyCell([project.coacheeName], 14.5, idx % 2 === 1 ? ALT_ROW_HEX : undefined, {
                    size: 17,
                  }),
                  makeBodyCell(
                    [project.coacheePhone || '-'],
                    12,
                    idx % 2 === 1 ? ALT_ROW_HEX : undefined,
                    { size: 17 }
                  ),
                  makeBodyCell([s.location], 13, idx % 2 === 1 ? ALT_ROW_HEX : undefined, {
                    size: 17,
                  }),
                  makeBodyCell(
                    [
                      isSim
                        ? 'SIMULASI (Tiada Tandatangan Sebenar)'
                        : s.coacheeSignatureStatus || 'Disahkan',
                    ],
                    14,
                    idx % 2 === 1 ? ALT_ROW_HEX : undefined,
                    { size: 17 }
                  ),
                  makeBodyCell([s.startTime], 8.5, idx % 2 === 1 ? ALT_ROW_HEX : undefined, {
                    size: 17,
                  }),
                  makeBodyCell([s.endTime], 9, idx % 2 === 1 ? ALT_ROW_HEX : undefined, {
                    size: 17,
                  }),
                  makeBodyCell([s.deliveryMethod], 13, idx % 2 === 1 ? ALT_ROW_HEX : undefined, {
                    size: 17,
                  }),
                ],
              })
          )
        : [
            new TableRow({
              cantSplit: true,
              children: [
                makeBodyCell(['Tiada rekod sesi lagi.'], 100, undefined, {
                  columnSpan: 9,
                  align: AlignmentType.CENTER,
                }),
              ],
            }),
          ]),
    ];

    children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: tkc1Rows }));
    children.push(
      makeParagraph('*Bersemuka / Perbincangan / GM Online / eCoaching', {
        italic: true,
        size: 18,
        spaceBefore: 100,
      })
    );

    if (exportType === 'full_package' || exportType === 'simulation_report') addPageBreak();
  }

  // TKC 2 – KONTRAK COACHING
  if (exportType === 'tkc2' || exportType === 'full_package') {
    children.push(...makeSimBannerDocx(isSim));
    children.push(makeHeading('KONTRAK COACHING', 'TKC 2'));
    if (tkc2) {
      children.push(
        makeParagraph(
          `Perjanjian ini adalah antara Coach: ${tkc2.coachName} dan Coachee: ${tkc2.coacheeName}`,
          { bold: true }
        )
      );
      children.push(
        makeParagraph(
          `Tarikh sesi pertama: ${tkc2.firstSessionDate}   |   Jumlah sesi yang dipersetujui: ${tkc2.agreedSessionCount}   |   Model: ${tkc2.coachingModel}`
        )
      );

      children.push(makeParagraph('Peranan & Tanggungjawab Coach:', { bold: true, spaceAfter: 60 }));
      tkc2.coachResponsibilities.forEach((r) =>
        children.push(makeParagraph(`• ${r}`, { spaceAfter: 60 }))
      );

      children.push(makeParagraph('Gaya Coaching:', { bold: true, spaceBefore: 80, spaceAfter: 60 }));
      tkc2.coachingStyle.forEach((g) => children.push(makeParagraph(`• ${g}`, { spaceAfter: 60 })));

      children.push(makeParagraph('Coach bersetuju:', { bold: true, spaceBefore: 80, spaceAfter: 60 }));
      children.push(makeParagraph(`• ${tkc2.confidentialityAgreement}`, { spaceAfter: 60 }));
      children.push(makeParagraph(`• ${tkc2.mutualCommitment}`, { spaceAfter: 60 }));

      children.push(
        makeParagraph('Coachee bersetuju:', { bold: true, spaceBefore: 80, spaceAfter: 60 })
      );
      tkc2.coacheeResponsibilities.forEach((c) =>
        children.push(makeParagraph(`• ${c}`, { spaceAfter: 60 }))
      );

      children.push(
        makeParagraph('Coach dan Coachee bersetuju:', {
          bold: true,
          spaceBefore: 80,
          spaceAfter: 60,
        })
      );
      children.push(makeParagraph(`• ${tkc2.reschedulingNotice}`, { spaceAfter: 140 }));

      children.push(
        makeParagraph(TKC2_CLOSING_DECLARATION, { italic: true, spaceAfter: 160 })
      );

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              cantSplit: true,
              children: [
                makeBodyCell(
                  [
                    'Tandatangan Coach:',
                    isSim
                      ? 'Status: [SIMULASI – BUKAN TANDATANGAN SEBENAR]'
                      : 'Tandatangan: ___________________________',
                    `Nama: ${tkc2.coachSignatureName || tkc2.coachName}`,
                    `Tarikh: ${tkc2.coachSignatureDate || tkc2.firstSessionDate}`,
                  ],
                  50,
                  LIGHT_BG_HEX,
                  { boldFirstLine: true }
                ),
                makeBodyCell(
                  [
                    'Tandatangan Coachee:',
                    isSim
                      ? 'Status: [SIMULASI – BUKAN TANDATANGAN SEBENAR]'
                      : 'Tandatangan: ___________________________',
                    `Nama: ${tkc2.coacheeSignatureName || tkc2.coacheeName}`,
                    `Tarikh: ${tkc2.coacheeSignatureDate || tkc2.firstSessionDate}`,
                  ],
                  50,
                  LIGHT_BG_HEX,
                  { boldFirstLine: true }
                ),
              ],
            }),
          ],
        })
      );
    } else {
      children.push(makeParagraph('Kontrak Coaching (TKC 2) belum dilengkapkan.'));
    }

    if (exportType === 'full_package') addPageBreak();
  }

  // TKC 3 – BORANG LAKARAN MINDA COACH
  if (exportType === 'tkc3' || exportType === 'full_package') {
    if (sortedSessions.length === 0) {
      children.push(...makeSimBannerDocx(isSim));
      children.push(makeHeading('BORANG LAKARAN MINDA COACH', 'TKC 3', '— SEMASA SESI COACHING'));
      children.push(makeParagraph('Tiada rekod sesi coaching ditemui untuk Borang TKC 3.'));
      if (exportType === 'full_package') addPageBreak();
    } else {
      sortedSessions.forEach((s, idx) => {
        children.push(...makeSimBannerDocx(isSim));
        children.push(
          makeHeading(
            `BORANG LAKARAN MINDA COACH (SESI ${s.sessionNumber})`,
            'TKC 3',
            '— SEMASA SESI COACHING'
          )
        );
        const sigName = s.tkc3.coachSignature || project.coachName;
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                cantSplit: true,
                children: [
                  makeBodyCell([`Nama Coachee: ${s.tkc3.coacheeName}`], 62, LIGHT_BG_HEX, {
                    boldFirstLine: true,
                  }),
                  makeBodyCell(
                    [`Tarikh: ${s.tkc3.date}  |  No. Sesi: ${s.sessionNumber}`],
                    38,
                    LIGHT_BG_HEX,
                    { boldFirstLine: true }
                  ),
                ],
              }),
              new TableRow({
                cantSplit: true,
                children: [
                  makeBodyCell(['Fokus Coaching'], 32, ALT_ROW_HEX, { boldFirstLine: true }),
                  makeBodyCell([s.tkc3.fokusCoaching], 68),
                ],
              }),
              new TableRow({
                cantSplit: true,
                children: [
                  makeBodyCell(
                    [
                      'Tujuan Sesi Coaching',
                      '(Apa yang Coach ingin capai dalam mengupayakan Coachee)',
                    ],
                    32,
                    ALT_ROW_HEX,
                    { boldFirstLine: true }
                  ),
                  makeBodyCell(
                    s.tkc3.tujuanSesiCoaching.map((t, i) => `${i + 1}. ${t}`),
                    68
                  ),
                ],
              }),
              new TableRow({
                cantSplit: true,
                children: [
                  makeBodyCell(
                    [
                      'Hasil daripada Sesi Coaching',
                      '(Apa yang Coachee boleh capai di akhir sesi coaching)',
                    ],
                    32,
                    ALT_ROW_HEX,
                    { boldFirstLine: true }
                  ),
                  makeBodyCell(
                    s.tkc3.hasilDaripadaSesiCoaching.map((h, i) => `${i + 1}. ${h}`),
                    68
                  ),
                ],
              }),
              new TableRow({
                cantSplit: true,
                children: [
                  makeBodyCell(['Catatan Lakaran Minda (Mental Sketch)'], 32, ALT_ROW_HEX, {
                    boldFirstLine: true,
                  }),
                  makeBodyCell([s.tkc3.mentalSketchNotes || '-'], 68),
                ],
              }),
              new TableRow({
                cantSplit: true,
                children: [
                  makeBodyCell(['Tandatangan Coach: (Cap Jawatan)'], 32, ALT_ROW_HEX, {
                    boldFirstLine: true,
                  }),
                  makeBodyCell(
                    isSim
                      ? [`${sigName} [SIMULASI – BUKAN TANDATANGAN SEBENAR]`]
                      : ['Tandatangan / Cap Jawatan: __________________________', `Nama: ${sigName}`],
                    68
                  ),
                ],
              }),
            ],
          })
        );
        children.push(makeParagraph(TKC3_NOTE_TEXT, { italic: true, size: 18, spaceBefore: 100 }));
        if (exportType === 'full_package' || idx < sortedSessions.length - 1) addPageBreak();
      });
    }
  }

  // TKC 4 – PELAN TINDAKAN COACHEE (WAY FORWARD)
  if (exportType === 'tkc4' || exportType === 'full_package') {
    if (sortedSessions.length === 0) {
      children.push(...makeSimBannerDocx(isSim));
      children.push(makeHeading('PELAN TINDAKAN COACHEE (WAY FORWARD)', 'TKC 4'));
      children.push(makeParagraph('Tiada rekod sesi coaching ditemui untuk Borang TKC 4.'));
      if (exportType === 'full_package') addPageBreak();
    } else {
      sortedSessions.forEach((s, idx) => {
        children.push(...makeSimBannerDocx(isSim));
        children.push(
          makeHeading(`PELAN TINDAKAN COACHEE (WAY FORWARD) – SESI ${s.sessionNumber}`, 'TKC 4')
        );
        children.push(
          makeParagraph(
            `Nama Coachee: ${s.tkc4.coacheeName}   |   Tarikh: ${s.tkc4.date}   |   No. Sesi: ${s.sessionNumber}`,
            { bold: true, spaceAfter: 80 }
          )
        );
        children.push(
          makeParagraph(
            `Matlamat / Objektif yang dihasratkan oleh Coachee (Goal): ${s.tkc4.goal}`,
            { spaceAfter: 130 }
          )
        );

        const tkc4Rows = [
          new TableRow({
            tableHeader: true,
            children: [
              makeHeaderCell("Tindakan-tindakan Coachee bagi Melaksanakan 'Way Forward'", 32, {
                rowSpan: 2,
              }),
              makeHeaderCell(
                'Eviden (Apakah bukti yang boleh menunjukkan tindakan telah dilaksanakan)',
                28,
                { rowSpan: 2 }
              ),
              makeHeaderCell('*FUFT', 40, {
                columnSpan: 2,
                align: AlignmentType.CENTER,
                fill: '1E3A5F',
              }),
            ],
          }),
          new TableRow({
            tableHeader: true,
            children: [
              makeHeaderCell('Status Pelaksanaan', 15, { align: AlignmentType.CENTER }),
              makeHeaderCell('Catatan Tindakan Susulan', 25),
            ],
          }),
          ...s.tkc4.actions.map(
            (a, rowIdx) =>
              new TableRow({
                cantSplit: true,
                children: [
                  makeBodyCell([a.actionText], 32, rowIdx % 2 === 1 ? ALT_ROW_HEX : undefined),
                  makeBodyCell(
                    [a.evidenceText || '-'],
                    28,
                    rowIdx % 2 === 1 ? ALT_ROW_HEX : undefined
                  ),
                  makeBodyCell([a.status], 15, rowIdx % 2 === 1 ? ALT_ROW_HEX : undefined, {
                    align: AlignmentType.CENTER,
                    boldFirstLine: true,
                  }),
                  makeBodyCell(
                    [a.followUpNote || '-'],
                    25,
                    rowIdx % 2 === 1 ? ALT_ROW_HEX : undefined
                  ),
                ],
              })
          ),
        ];

        children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: tkc4Rows }));
        if (s.tkc4.fuftSummary) {
          children.push(
            makeParagraph(`Ringkasan FUFT Coach: ${s.tkc4.fuftSummary}`, { spaceBefore: 100 })
          );
        }
        children.push(
          makeParagraph(TKC4_FUFT_NOTE, { italic: true, size: 18, spaceBefore: 60 })
        );
        if (s.nextSessionFocus) {
          const focusLabel =
            s.sessionNumber >= project.agreedSessionCount
              ? 'Tindakan Susulan Pasca-Kitaran (dari TKC 4 Sesi Akhir)'
              : `Fokus Sesi ${s.sessionNumber + 1}`;
          children.push(
            makeParagraph(`${focusLabel}: ${s.nextSessionFocus}`, {
              bold: true,
              color: NAVY_HEX,
            })
          );
        }
        if (exportType === 'full_package' || idx < sortedSessions.length - 1) addPageBreak();
      });
    }
  }

  // TKC 5 – REFLEKSI COACH
  if (exportType === 'tkc5' || exportType === 'full_package') {
    if (sortedSessions.length === 0) {
      children.push(...makeSimBannerDocx(isSim));
      children.push(
        makeHeading('REFLEKSI COACH', 'TKC 5', '— (Penilaian Kendiri sesi Coaching)')
      );
      children.push(makeParagraph('Tiada rekod sesi coaching ditemui untuk Borang TKC 5.'));
      if (exportType === 'full_package') addPageBreak();
    } else {
      sortedSessions.forEach((s, idx) => {
        children.push(...makeSimBannerDocx(isSim));
        children.push(
          makeHeading(
            `REFLEKSI COACH (SESI ${s.sessionNumber})`,
            'TKC 5',
            '— (Penilaian Kendiri sesi Coaching)'
          )
        );
        children.push(
          makeParagraph(`Tarikh: ${s.tkc5.date}   |   No. Sesi: ${s.tkc5.sessionNumber}`, {
            bold: true,
            spaceAfter: 70,
          })
        );
        children.push(makeParagraph(TKC5_INSTRUCTION_TEXT, { italic: true, spaceAfter: 100 }));

        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                tableHeader: true,
                children: [
                  makeHeaderCell('Tanda', 10, { align: AlignmentType.CENTER }),
                  makeHeaderCell('Domain Refleksi Coach', 90),
                ],
              }),
              new TableRow({
                cantSplit: true,
                children: [
                  makeBodyCell(
                    [s.tkc5.pengendalianSesiCoaching.length ? '√' : '☐'],
                    10,
                    LIGHT_BG_HEX,
                    { align: AlignmentType.CENTER, boldFirstLine: true, size: 22 }
                  ),
                  makeBodyCell(
                    [
                      'PENGENDALIAN SESI COACHING',
                      `(${TKC5_PENGENDALIAN_ELEMENTS.join(' / ')})`,
                      `Elemen Dipilih: ${s.tkc5.pengendalianSesiCoaching.join(', ') || '-'}`,
                    ],
                    90,
                    undefined,
                    { boldFirstLine: true }
                  ),
                ],
              }),
              new TableRow({
                cantSplit: true,
                children: [
                  makeBodyCell([s.tkc5.keberhasilanCoaching.length ? '√' : '☐'], 10, LIGHT_BG_HEX, {
                    align: AlignmentType.CENTER,
                    boldFirstLine: true,
                    size: 22,
                  }),
                  makeBodyCell(
                    [
                      'KEBERHASILAN COACHING',
                      `(${TKC5_KEBERHASILAN_ELEMENTS.join(' / ')})`,
                      `Elemen Dipilih: ${s.tkc5.keberhasilanCoaching.join(', ') || '-'}`,
                    ],
                    90,
                    undefined,
                    { boldFirstLine: true }
                  ),
                ],
              }),
            ],
          })
        );

        // Critical spacer paragraph so Word does not merge adjacent tables
        children.push(makeParagraph('', { spaceAfter: 120 }));

        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                tableHeader: true,
                children: [
                  makeHeaderCell('CATATAN REFLEKSI', 50),
                  makeHeaderCell('PERLUKAN PENAMBAHBAIKAN', 50),
                ],
              }),
              new TableRow({
                cantSplit: true,
                children: [
                  makeBodyCell([s.tkc5.catatanRefleksi], 50),
                  makeBodyCell([s.tkc5.perlukanPenambahbaikan], 50),
                ],
              }),
            ],
          })
        );
        children.push(
          makeParagraph(TKC5_FOOTNOTE_MAIN, { bold: true, size: 18, spaceBefore: 100, spaceAfter: 40 })
        );
        children.push(makeParagraph(TKC5_FOOTNOTE_DESC, { italic: true, size: 18 }));
        if (exportType === 'full_package' || idx < sortedSessions.length - 1) addPageBreak();
      });
    }
  }

  // Simulation Report: GROW analysis & Coaching Dialogue
  if (exportType === 'simulation_report') {
    if (sortedSessions.length === 0) {
      children.push(...makeSimBannerDocx(isSim));
      children.push(makeHeading('LAPORAN SIMULASI GROW & DIALOG'));
      children.push(makeParagraph('Tiada rekod sesi coaching ditemui lagi.'));
      addPageBreak();
    } else {
      sortedSessions.forEach((s) => {
        children.push(...makeSimBannerDocx(isSim));
        children.push(makeHeading(`LAPORAN SIMULASI GROW & DIALOG – SESI ${s.sessionNumber}`));
        children.push(makeParagraph(`Fokus Sesi: ${s.tkc3.fokusCoaching}`, { bold: true }));
        children.push(makeParagraph(`G (Goal): ${s.growAnalysis.goal}`));
        children.push(makeParagraph(`R (Reality): ${s.growAnalysis.reality.join('; ')}`));
        children.push(makeParagraph(`O (Options): ${s.growAnalysis.options.join('; ')}`));
        children.push(makeParagraph(`W (Way Forward): ${s.growAnalysis.wayForward.join('; ')}`));
        children.push(makeParagraph('Transkrip Dialog Coaching:', { bold: true }));
        s.dialogue.forEach((turn) => {
          children.push(
            makeParagraph(`${turn.speaker}${turn.phase ? ` [${turn.phase}]` : ''}: ${turn.text}`, {
              spaceAfter: 80,
            })
          );
        });
        addPageBreak();
      });
    }
  }

  // TKC 6 – BORANG MAKLUM BALAS COACHEE
  if (exportType === 'tkc6' || exportType === 'full_package' || exportType === 'simulation_report') {
    children.push(...makeSimBannerDocx(isSim));
    children.push(makeHeading('BORANG MAKLUM BALAS COACHEE', 'TKC 6'));
    children.push(makeParagraph(TKC6_NOTE_1, { italic: true, size: 18, spaceAfter: 40 }));
    children.push(makeParagraph(TKC6_NOTE_2, { italic: true, size: 18, spaceAfter: 130 }));

    if (tkc6) {
      children.push(
        makeParagraph(
          `Nama Coachee: ${tkc6.coacheeName}   |   Pengesahan Kitaran Selesai: ${
            tkc6.completedCycleConfirmed ? '√ Disahkan Selesai' : 'Belum Disahkan'
          }`,
          { bold: true, spaceAfter: 140 }
        )
      );

      children.push(
        makeParagraph(
          '1. Adakah sesi coaching yang anda lalui berupaya membuka minda anda untuk merancang tindakan yang akan anda ambil?',
          { bold: true, spaceAfter: 50 }
        )
      );
      children.push(
        makeParagraph(
          `Jawapan: ${formatOptionChecks(['Ya', 'Tidak', 'Kurang Pasti'], tkc6.q1MindOpening)}`,
          { spaceAfter: 120 }
        )
      );

      children.push(
        makeParagraph(
          '2. Apakah pencerahan yang anda perolehi berkaitan dengan pengurusan dan kepimpinan?',
          { bold: true, spaceAfter: 50 }
        )
      );
      children.push(makeParagraph(tkc6.q2ManagementInsights || '-', { spaceAfter: 120 }));

      children.push(
        makeParagraph(
          '3. Nyatakan tahap penglibatan anda dalam sesi coaching yang dilaksanakan?',
          { bold: true, spaceAfter: 50 }
        )
      );
      children.push(
        makeParagraph(
          `Jawapan: ${formatOptionChecks(['Tinggi', 'Sederhana', 'Rendah'], tkc6.q3InvolvementLevel)}`,
          { spaceAfter: 120 }
        )
      );

      children.push(
        makeParagraph('4. Apakah harapan anda bagi sesi coaching yang akan datang?', {
          bold: true,
          spaceAfter: 50,
        })
      );
      children.push(makeParagraph(tkc6.q4FutureExpectations || '-', { spaceAfter: 120 }));

      children.push(
        makeParagraph(
          '5. Adakah terdapat kesan sesi coaching kepada pemikiran / sikap / prestasi kerja harian anda?',
          { bold: true, spaceAfter: 50 }
        )
      );
      children.push(
        makeParagraph(
          `Jawapan: ${formatOptionChecks(['Ada', 'Tidak', 'Kurang Pasti'], tkc6.q5DailyWorkImpact)}`,
          { spaceAfter: 160 }
        )
      );

      children.push(
        makeParagraph(
          `Diserahkan oleh: ${tkc6.submittedBy || tkc6.coacheeName}${
            isSim ? ' [MAKLUM BALAS SIMULASI]' : ''
          }`,
          { bold: true, spaceAfter: isSim ? 80 : 120 }
        )
      );
      if (!isSim) {
        children.push(
          makeParagraph('Tandatangan Coachee: ______________________________     Tarikh: ______________', {
            spaceBefore: 60,
          })
        );
      }
    } else {
      children.push(
        makeParagraph('Borang TKC 6 belum dilengkapkan (hanya diisi selepas kitaran sesi selesai).')
      );
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: 11906, // A4 width in twips
              height: 16838, // A4 height in twips
            },
            margin: { top: 1080, right: 1000, bottom: 1080, left: 1000 },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                border: {
                  bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                },
                spacing: { after: 60 },
                children: [
                  new TextRun({
                    text: `Rekod Coaching | TKC  —  ${isSim ? 'SIMULASI' : 'REKOD SEBENAR'}`,
                    size: 16,
                    color: '64748B',
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                border: {
                  top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                },
                spacing: { before: 60 },
                tabStops: [
                  {
                    type: TabStopType.RIGHT,
                    position: TabStopPosition.MAX,
                  },
                ],
                children: [
                  new TextRun({
                    text: `${FOOTER_REF_TEXT}\tHalaman `,
                    size: 16,
                    color: '64748B',
                    font: 'Calibri',
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 16,
                    color: '64748B',
                    font: 'Calibri',
                  }),
                  new TextRun({
                    text: ' / ',
                    size: 16,
                    color: '64748B',
                    font: 'Calibri',
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    size: 16,
                    color: '64748B',
                    font: 'Calibri',
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  return Buffer.from(buffer);
}

// --- Deterministic Unicode A4 PDF Generator using pdf-lib ---

const DEJAVU_REGULAR = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';
const DEJAVU_BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
const DEJAVU_REGULAR_BYTES = fs.existsSync(DEJAVU_REGULAR) ? fs.readFileSync(DEJAVU_REGULAR) : null;
const DEJAVU_BOLD_BYTES = fs.existsSync(DEJAVU_BOLD) ? fs.readFileSync(DEJAVU_BOLD) : null;

function sanitizeWinAnsiFallback(text: string): string {
  return (text || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[√✓✔✅]/g, '[v]')
    .replace(/☐/g, '[ ]')
    .replace(/☑/g, '[v]')
    .replace(/[•●]/g, '-')
    .replace(/[–—]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/…/g, '...')
    .replace(/\t/g, '  ')
    .replace(/[^\x20-\x7E\xA0-\xFF\r\n]/g, '?');
}

function sanitizePdfUnicode(text: string, allowedCodePoints: Set<number>): string {
  const normalized = (text || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/✅/g, '√')
    .replace(/❌/g, 'X')
    .replace(/📌/g, '•')
    .replace(/\t/g, '  ');

  let out = '';
  for (const ch of normalized) {
    if (ch === '\n' || ch === '\r') {
      out += ch;
      continue;
    }
    const cp = ch.codePointAt(0);
    if (cp !== undefined && allowedCodePoints.has(cp)) {
      out += ch;
    }
  }
  return out;
}

function splitWordAtDelimiters(word: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  // Prefer wrapping cleanly after '-' or '/' before resorting to character-level wrap
  const parts = word.split(/(?<=[-/])/);
  const chunks: string[] = [];
  let buf = '';

  const flushHard = (token: string) => {
    let sub = '';
    for (const ch of token) {
      if (font.widthOfTextAtSize(sub + ch, fontSize) <= maxWidth) {
        sub += ch;
      } else {
        if (sub) chunks.push(sub);
        sub = ch;
      }
    }
    return sub;
  };

  for (const part of parts) {
    const candidate = buf + part;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      buf = candidate;
    } else {
      if (buf) {
        chunks.push(buf);
        buf = '';
      }
      if (font.widthOfTextAtSize(part, fontSize) <= maxWidth) {
        buf = part;
      } else {
        buf = flushHard(part);
      }
    }
  }
  if (buf) chunks.push(buf);
  return chunks;
}

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const safeMax = Math.max(12, maxWidth);
  const paragraphs = (text || '').split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= safeMax) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        if (font.widthOfTextAtSize(word, fontSize) > safeMax) {
          const splitParts = splitWordAtDelimiters(word, font, fontSize, safeMax);
          for (let i = 0; i < splitParts.length - 1; i++) {
            lines.push(splitParts[i]);
          }
          current = splitParts[splitParts.length - 1] ?? '';
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

interface DrawTableOptions {
  fontSize?: number;
  lineHeight?: number;
  padX?: number;
  padY?: number;
  zebra?: boolean;
  centerCols?: number[];
  superHeader?: {
    cells: Array<{
      label: string;
      colSpan: number;
      rowSpan2?: boolean;
      fill?: [number, number, number];
      align?: 'left' | 'center';
    }>;
  };
}

export async function generatePdfBuffer(payload: ExportPayload): Promise<Buffer> {
  const { project, tkc2, sessions, tkc6, exportType, sessionNumber } = payload;
  const isSim = project.mode === 'SIMULASI';
  const sortedSessions = filterSessions(sessions, sessionNumber);
  const allSortedSessions = filterSessions(sessions);

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`TKC Coaching - ${project.title}`);
  pdfDoc.setSubject('Sistem Pengurusan & Simulasi Coaching TKC');

  let regularFont: PDFFont;
  let boldFont: PDFFont;
  let supportsUnicode = false;
  const allowedCodePoints = new Set<number>();

  if (DEJAVU_REGULAR_BYTES && DEJAVU_BOLD_BYTES) {
    pdfDoc.registerFontkit(fontkit);
    regularFont = await pdfDoc.embedFont(DEJAVU_REGULAR_BYTES);
    boldFont = await pdfDoc.embedFont(DEJAVU_BOLD_BYTES);
    const boldSet = new Set(boldFont.getCharacterSet());
    for (const cp of regularFont.getCharacterSet()) {
      if (boldSet.has(cp)) allowedCodePoints.add(cp);
    }
    supportsUnicode = true;
  } else {
    regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  }

  const clean = (s: string) =>
    supportsUnicode ? sanitizePdfUnicode(s, allowedCodePoints) : sanitizeWinAnsiFallback(s);

  const A4_WIDTH = 595.28;
  const A4_HEIGHT = 841.89;
  const MARGIN_X = 36;
  const MARGIN_TOP = 58;
  const MARGIN_BOTTOM = 52;
  const CONTENT_WIDTH = A4_WIDTH - MARGIN_X * 2;

  const pages: PDFPage[] = [];
  let page = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
  pages.push(page);
  let y = A4_HEIGHT - MARGIN_TOP;

  const drawSimBanner = () => {
    if (!isSim) return;
    page.drawRectangle({
      x: MARGIN_X,
      y: y - 20,
      width: CONTENT_WIDTH,
      height: 22,
      color: rgb(0.996, 0.953, 0.78),
      borderColor: rgb(0.85, 0.47, 0.02),
      borderWidth: 1,
    });
    const bannerText = clean(SIMULATION_WATERMARK);
    const tw = boldFont.widthOfTextAtSize(bannerText, 9.5);
    page.drawText(bannerText, {
      x: MARGIN_X + (CONTENT_WIDTH - tw) / 2,
      y: y - 13,
      size: 9.5,
      font: boldFont,
      color: rgb(0.57, 0.25, 0.05),
    });
    y -= 30;
  };

  const newPage = () => {
    page = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
    pages.push(page);
    y = A4_HEIGHT - MARGIN_TOP;
    drawSimBanner();
  };

  const ensureSpace = (neededHeight: number) => {
    if (y - neededHeight < MARGIN_BOTTOM) {
      newPage();
    }
  };

  const drawHeading = (title: string, subtitle?: string) => {
    ensureSpace(subtitle ? 42 : 34);
    y -= 4;
    const cleanTitle = clean(title);
    page.drawText(cleanTitle, {
      x: MARGIN_X,
      y,
      size: 12.5,
      font: boldFont,
      color: rgb(0.06, 0.15, 0.27),
    });
    if (subtitle) {
      y -= 13;
      page.drawText(clean(subtitle), {
        x: MARGIN_X,
        y,
        size: 9,
        font: boldFont,
        color: rgb(0.28, 0.34, 0.41),
      });
    }
    y -= 6;
    page.drawLine({
      start: { x: MARGIN_X, y },
      end: { x: MARGIN_X + CONTENT_WIDTH, y },
      thickness: 1.1,
      color: rgb(0.05, 0.58, 0.53),
    });
    y -= 15;
  };

  const drawText = (
    text: string,
    opts?: {
      bold?: boolean;
      size?: number;
      color?: [number, number, number];
      spaceAfter?: number;
      indent?: number;
    }
  ) => {
    const size = opts?.size ?? 9.2;
    const indent = opts?.indent ?? 0;
    const font = opts?.bold ? boldFont : regularFont;
    const color = opts?.color ? rgb(...opts.color) : rgb(0.12, 0.16, 0.23);
    const wrapped = wrapText(clean(text), font, size, CONTENT_WIDTH - indent);
    const lineHeight = size * 1.42;

    for (const line of wrapped) {
      ensureSpace(lineHeight + 4);
      page.drawText(line, { x: MARGIN_X + indent, y, size, font, color });
      y -= lineHeight;
    }
    y -= opts?.spaceAfter ?? 5;
  };

  const drawTable = (
    headers: string[],
    rows: string[][],
    colWidthsPct: number[],
    opts?: DrawTableOptions
  ) => {
    const colWidths = colWidthsPct.map((p) => (CONTENT_WIDTH * p) / 100);
    const fontSize = opts?.fontSize ?? 8.2;
    const lineH = opts?.lineHeight ?? fontSize * 1.38;
    const padX = opts?.padX ?? 4.5;
    const padY = opts?.padY ?? 4.5;
    const centerSet = new Set(opts?.centerCols ?? []);

    const drawHeaderGroup = () => {
      if (opts?.superHeader) {
        // Two-tier header: first compute wrapped heights
        const sh = opts.superHeader.cells;
        // Tier 1 cells & Tier 2 sub-cells
        const subHeaderRowIndices: number[] = [];
        let cIdx = 0;
        const t1Wraps: string[][] = [];
        const t2Wraps: string[][] = [];
        const shWidths: number[] = [];
        for (const item of sh) {
          let w = 0;
          for (let k = 0; k < item.colSpan; k++) w += colWidths[cIdx + k];
          shWidths.push(w);
          t1Wraps.push(wrapText(clean(item.label), boldFont, fontSize, w - padX * 2));
          if (!item.rowSpan2) {
            for (let k = 0; k < item.colSpan; k++) {
              const col = cIdx + k;
              subHeaderRowIndices.push(col);
              t2Wraps.push(wrapText(clean(headers[col]), boldFont, fontSize, colWidths[col] - padX * 2));
            }
          }
          cIdx += item.colSpan;
        }
        const t1LinesMax = Math.max(1, ...t1Wraps.map((l) => l.length));
        const t2LinesMax = Math.max(1, ...t2Wraps.map((l) => l.length));
        const tier1H = t1LinesMax * lineH + padY * 2;
        const tier2H = t2LinesMax * lineH + padY * 2;
        const totalHeaderH = tier1H + tier2H;

        ensureSpace(totalHeaderH + 18);

        let x = MARGIN_X;
        let colCursor = 0;
        let subIdx = 0;
        for (let i = 0; i < sh.length; i++) {
          const item = sh[i];
          const w = shWidths[i];
          const fillColor = item.fill ? rgb(...item.fill) : rgb(0.06, 0.15, 0.27);
          if (item.rowSpan2) {
            page.drawRectangle({
              x,
              y: y - totalHeaderH,
              width: w,
              height: totalHeaderH,
              color: fillColor,
              borderColor: rgb(0.58, 0.64, 0.72),
              borderWidth: 0.7,
            });
            let ty = y - padY - fontSize * 0.85;
            for (const line of t1Wraps[i]) {
              const lw = boldFont.widthOfTextAtSize(line, fontSize);
              const tx = item.align === 'center' ? x + (w - lw) / 2 : x + padX;
              page.drawText(line, { x: tx, y: ty, size: fontSize, font: boldFont, color: rgb(1, 1, 1) });
              ty -= lineH;
            }
          } else {
            // Super-header top bar
            page.drawRectangle({
              x,
              y: y - tier1H,
              width: w,
              height: tier1H,
              color: fillColor,
              borderColor: rgb(0.58, 0.64, 0.72),
              borderWidth: 0.7,
            });
            let ty = y - padY - fontSize * 0.85;
            for (const line of t1Wraps[i]) {
              const lw = boldFont.widthOfTextAtSize(line, fontSize);
              const tx = x + (w - lw) / 2;
              page.drawText(line, { x: tx, y: ty, size: fontSize, font: boldFont, color: rgb(1, 1, 1) });
              ty -= lineH;
            }
            // Sub-header cells below
            let sx = x;
            for (let k = 0; k < item.colSpan; k++) {
              const sw = colWidths[colCursor + k];
              page.drawRectangle({
                x: sx,
                y: y - totalHeaderH,
                width: sw,
                height: tier2H,
                color: rgb(0.06, 0.15, 0.27),
                borderColor: rgb(0.58, 0.64, 0.72),
                borderWidth: 0.7,
              });
              let sty = y - tier1H - padY - fontSize * 0.85;
              const isCentered = centerSet.has(colCursor + k);
              for (const line of t2Wraps[subIdx]) {
                const lw = boldFont.widthOfTextAtSize(line, fontSize);
                const tx = isCentered ? sx + (sw - lw) / 2 : sx + padX;
                page.drawText(line, { x: tx, y: sty, size: fontSize, font: boldFont, color: rgb(1, 1, 1) });
                sty -= lineH;
              }
              subIdx += 1;
              sx += sw;
            }
          }
          colCursor += item.colSpan;
          x += w;
        }
        y -= totalHeaderH;
        return;
      }

      // Single-tier header
      const wrappedHeaders = headers.map((h, idx) =>
        wrapText(clean(h), boldFont, fontSize, colWidths[idx] - padX * 2)
      );
      const maxLines = Math.max(1, ...wrappedHeaders.map((l) => l.length));
      const rowHeight = maxLines * lineH + padY * 2;
      ensureSpace(rowHeight + 16);

      let x = MARGIN_X;
      for (let idx = 0; idx < headers.length; idx++) {
        const w = colWidths[idx];
        page.drawRectangle({
          x,
          y: y - rowHeight,
          width: w,
          height: rowHeight,
          color: rgb(0.06, 0.15, 0.27),
          borderColor: rgb(0.58, 0.64, 0.72),
          borderWidth: 0.7,
        });
        let textY = y - padY - fontSize * 0.85;
        for (const line of wrappedHeaders[idx]) {
          const lw = boldFont.widthOfTextAtSize(line, fontSize);
          const tx = centerSet.has(idx) ? x + (w - lw) / 2 : x + padX;
          page.drawText(line, { x: tx, y: textY, size: fontSize, font: boldFont, color: rgb(1, 1, 1) });
          textY -= lineH;
        }
        x += w;
      }
      y -= rowHeight;
    };

    drawHeaderGroup();

    const drawSlice = (wrappedCols: string[][], rowIndex: number) => {
      const maxLines = Math.max(1, ...wrappedCols.map((l) => l.length));
      const rowHeight = maxLines * lineH + padY * 2;
      const bg =
        opts?.zebra && rowIndex % 2 === 1 ? rgb(0.973, 0.98, 0.988) : rgb(1, 1, 1);

      let x = MARGIN_X;
      for (let idx = 0; idx < wrappedCols.length; idx++) {
        const w = colWidths[idx];
        page.drawRectangle({
          x,
          y: y - rowHeight,
          width: w,
          height: rowHeight,
          color: bg,
          borderColor: rgb(0.58, 0.64, 0.72),
          borderWidth: 0.7,
        });

        let textY = y - padY - fontSize * 0.85;
        for (const line of wrappedCols[idx]) {
          const lw = regularFont.widthOfTextAtSize(line, fontSize);
          const tx = centerSet.has(idx) ? x + (w - lw) / 2 : x + padX;
          page.drawText(line, {
            x: tx,
            y: textY,
            size: fontSize,
            font: regularFont,
            color: rgb(0.06, 0.09, 0.16),
          });
          textY -= lineH;
        }
        x += w;
      }
      y -= rowHeight;
    };

    for (let rIdx = 0; rIdx < rows.length; rIdx++) {
      const cells = rows[rIdx];
      const wrappedCells = cells.map((cellText, idx) =>
        wrapText(clean(cellText || '-'), regularFont, fontSize, colWidths[idx] - padX * 2)
      );
      const maxLines = Math.max(1, ...wrappedCells.map((l) => l.length));
      const rowHeight = maxLines * lineH + padY * 2;
      const maxPageUsable = A4_HEIGHT - MARGIN_TOP - MARGIN_BOTTOM - (isSim ? 35 : 0) - 45;

      if (rowHeight <= maxPageUsable) {
        if (y - rowHeight < MARGIN_BOTTOM) {
          newPage();
          drawHeaderGroup();
        }
        drawSlice(wrappedCells, rIdx);
      } else {
        // Split very tall row cleanly across pages
        let offset = 0;
        while (offset < maxLines) {
          const avail = y - MARGIN_BOTTOM - padY * 2;
          const fitLines = Math.floor(avail / lineH);
          if (fitLines < 2) {
            newPage();
            drawHeaderGroup();
            continue;
          }
          const take = Math.min(fitLines, maxLines - offset);
          const slice = wrappedCells.map((colLines) => colLines.slice(offset, offset + take));
          drawSlice(slice, rIdx);
          offset += take;
          if (offset < maxLines) {
            newPage();
            drawHeaderGroup();
          }
        }
      }
    }
    y -= 10;
  };

  // Start Page 1
  drawSimBanner();

  if (
    exportType === 'full_package' ||
    exportType === 'simulation_report' ||
    exportType === 'executive_summary'
  ) {
    drawHeading('BORANG TAKSIRAN REKOD COACHING (TKC) – DOKUMEN COACHING');
    drawText(`Tajuk Projek: ${project.title}`, { bold: true, size: 10.5 });
    drawText(`Nama Coach: ${project.coachName}`);
    drawText(
      `Nama Coachee: ${project.coacheeName} (${project.coacheePosition} – ${project.organization})`
    );
    drawText(
      `Bil. Sesi Dipersetujui: ${project.agreedSessionCount}  |  Model: ${project.coachingModel}  |  Mod: ${
        isSim ? 'SIMULASI' : 'REKOD SEBENAR'
      }`
    );
    drawText(`Isu Utama Coaching: ${project.coachingIssue}`, { spaceAfter: 10 });

    drawTable(
      ['Bil.', 'Perkara', 'Kod', 'Status (Tandakan √)'],
      [
        ['1', 'Log Coaching', 'TKC 1', allSortedSessions.length > 0 ? '√' : 'Belum Lengkap'],
        ['2', 'Kontrak Coaching', 'TKC 2', tkc2 ? '√' : 'Belum Lengkap'],
        [
          '3',
          'Borang Lakaran Minda Coaching',
          'TKC 3',
          allSortedSessions.every((s) => s.tkc3?.fokusCoaching) && allSortedSessions.length > 0
            ? '√'
            : 'Belum Lengkap',
        ],
        [
          '4',
          'Pelan Tindakan Coaching',
          'TKC 4',
          allSortedSessions.every((s) => s.tkc4?.actions?.length > 0) &&
          allSortedSessions.length > 0
            ? '√'
            : 'Belum Lengkap',
        ],
        [
          '5',
          'Refleksi Coach',
          'TKC 5',
          allSortedSessions.every((s) => s.tkc5?.catatanRefleksi) && allSortedSessions.length > 0
            ? '√'
            : 'Belum Lengkap',
        ],
        ['6', 'Borang Maklum Balas Coachee', 'TKC 6', tkc6 ? '√' : 'Belum Lengkap'],
      ],
      [9, 53, 15, 23],
      { zebra: true, centerCols: [0, 2, 3] }
    );

    if (exportType === 'executive_summary') {
      drawHeading('RINGKASAN EKSEKUTIF PROJEK COACHING');
      drawText(`Latar Belakang: ${project.background || '-'}`);
      drawText(`Situasi Semasa: ${project.currentSituation || '-'}`);
      drawText(`Situasi Diingini: ${project.desiredOutcome || '-'}`);
      drawText(`Rumusan Eksekutif:\n${project.executiveSummary || 'Belum dijana.'}`);
      if (project.postCycleFollowUp) {
        drawText(
          `Tindakan Susulan Pasca-Kitaran (dari TKC 4 Sesi Akhir): ${project.postCycleFollowUp}`,
          { bold: true }
        );
      }
    }

    if (exportType === 'full_package' || exportType === 'simulation_report') newPage();
  }

  // TKC 1
  if (exportType === 'tkc1' || exportType === 'full_package' || exportType === 'simulation_report') {
    drawHeading('TKC 1 – LOG COACHING');
    drawTable(
      [
        'No.',
        'Tarikh',
        'Nama Coachee',
        'No. Telefon',
        'Lokasi Pertemuan',
        'Tandatangan Coachee',
        'Waktu Sesi Mula',
        'Waktu Sesi Tamat',
        '* Kaedah Penyampaian Coaching',
      ],
      allSortedSessions.length
        ? allSortedSessions.map((s) => [
            String(s.sessionNumber),
            s.date,
            project.coacheeName,
            project.coacheePhone || '-',
            s.location,
            isSim
              ? 'SIMULASI (Tiada Tandatangan Sebenar)'
              : s.coacheeSignatureStatus || 'Disahkan',
            s.startTime,
            s.endTime,
            s.deliveryMethod,
          ])
        : [['-', '-', 'Tiada rekod sesi lagi', '-', '-', '-', '-', '-', '-']],
      [4.5, 11, 15.5, 12, 13.5, 14, 8, 8.5, 13],
      { fontSize: 7.4, lineHeight: 10.5, padX: 3.5, padY: 4, zebra: true, centerCols: [0] }
    );
    drawText('*Bersemuka / Perbincangan / GM Online / eCoaching', { size: 8.5 });
    if (exportType === 'full_package' || exportType === 'simulation_report') newPage();
  }

  // TKC 2
  if (exportType === 'tkc2' || exportType === 'full_package') {
    drawHeading('TKC 2 – KONTRAK COACHING');
    if (tkc2) {
      drawText(
        `Perjanjian ini adalah antara Coach: ${tkc2.coachName} dan Coachee: ${tkc2.coacheeName}`,
        { bold: true }
      );
      drawText(
        `Tarikh sesi pertama: ${tkc2.firstSessionDate}  |  Jumlah sesi yang dipersetujui: ${tkc2.agreedSessionCount}  |  Model: ${tkc2.coachingModel}`
      );
      drawText('Peranan & Tanggungjawab Coach:', { bold: true, spaceAfter: 3 });
      tkc2.coachResponsibilities.forEach((r) => drawText(`• ${r}`, { indent: 8, spaceAfter: 3 }));

      drawText('Gaya Coaching:', { bold: true, spaceAfter: 3 });
      tkc2.coachingStyle.forEach((g) => drawText(`• ${g}`, { indent: 8, spaceAfter: 3 }));

      drawText('Coach bersetuju:', { bold: true, spaceAfter: 3 });
      drawText(`• ${tkc2.confidentialityAgreement}`, { indent: 8, spaceAfter: 3 });
      drawText(`• ${tkc2.mutualCommitment}`, { indent: 8, spaceAfter: 3 });

      drawText('Coachee bersetuju:', { bold: true, spaceAfter: 3 });
      tkc2.coacheeResponsibilities.forEach((c) => drawText(`• ${c}`, { indent: 8, spaceAfter: 3 }));

      drawText('Coach dan Coachee bersetuju:', { bold: true, spaceAfter: 3 });
      drawText(`• ${tkc2.reschedulingNotice}`, { indent: 8, spaceAfter: 8 });

      drawText(TKC2_CLOSING_DECLARATION, { size: 8.8, spaceAfter: 10 });

      drawTable(
        ['Tandatangan Coach', 'Tandatangan Coachee'],
        [
          [
            `${
              isSim
                ? 'Status: [SIMULASI – BUKAN TANDATANGAN SEBENAR]'
                : 'Tandatangan: ___________________________'
            }\nNama: ${tkc2.coachSignatureName || tkc2.coachName}\nTarikh: ${
              tkc2.coachSignatureDate || tkc2.firstSessionDate
            }`,
            `${
              isSim
                ? 'Status: [SIMULASI – BUKAN TANDATANGAN SEBENAR]'
                : 'Tandatangan: ___________________________'
            }\nNama: ${tkc2.coacheeSignatureName || tkc2.coacheeName}\nTarikh: ${
              tkc2.coacheeSignatureDate || tkc2.firstSessionDate
            }`,
          ],
        ],
        [50, 50]
      );
    } else {
      drawText('Kontrak Coaching (TKC 2) belum dilengkapkan.');
    }
    if (exportType === 'full_package') newPage();
  }

  // TKC 3
  if (exportType === 'tkc3' || exportType === 'full_package') {
    if (sortedSessions.length === 0) {
      drawHeading('TKC 3 – BORANG LAKARAN MINDA COACH', 'SEMASA SESI COACHING');
      drawText('Tiada rekod sesi coaching ditemui untuk Borang TKC 3.');
      if (exportType === 'full_package') newPage();
    } else {
      sortedSessions.forEach((s, idx) => {
        drawHeading(
          `TKC 3 – BORANG LAKARAN MINDA COACH (SESI ${s.sessionNumber})`,
          'SEMASA SESI COACHING'
        );
        const sigName = s.tkc3.coachSignature || project.coachName;
        drawTable(
          ['Bahagian Borang TKC 3', 'Kandungan'],
          [
            [
              'Nama Coachee / Tarikh / No. Sesi',
              `${s.tkc3.coacheeName}  |  Tarikh: ${s.tkc3.date}  |  Sesi: ${s.sessionNumber}`,
            ],
            ['Fokus Coaching', s.tkc3.fokusCoaching],
            [
              'Tujuan Sesi Coaching\n(Apa yang Coach ingin capai dalam mengupayakan Coachee)',
              s.tkc3.tujuanSesiCoaching.map((t, i) => `${i + 1}. ${t}`).join('\n'),
            ],
            [
              'Hasil daripada Sesi Coaching\n(Apa yang Coachee boleh capai di akhir sesi coaching)',
              s.tkc3.hasilDaripadaSesiCoaching.map((h, i) => `${i + 1}. ${h}`).join('\n'),
            ],
            ['Catatan Lakaran Minda (Mental Sketch)', s.tkc3.mentalSketchNotes || '-'],
            [
              'Tandatangan Coach: (Cap Jawatan)',
              isSim
                ? `${sigName} [SIMULASI – BUKAN TANDATANGAN SEBENAR]`
                : `Tandatangan / Cap Jawatan: ________________________\nNama: ${sigName}`,
            ],
          ],
          [34, 66],
          { zebra: true }
        );
        drawText(TKC3_NOTE_TEXT, { size: 8.5 });
        if (exportType === 'full_package' || idx < sortedSessions.length - 1) newPage();
      });
    }
  }

  // TKC 4
  if (exportType === 'tkc4' || exportType === 'full_package') {
    if (sortedSessions.length === 0) {
      drawHeading('TKC 4 – PELAN TINDAKAN COACHEE (WAY FORWARD)');
      drawText('Tiada rekod sesi coaching ditemui untuk Borang TKC 4.');
      if (exportType === 'full_package') newPage();
    } else {
      sortedSessions.forEach((s, idx) => {
        drawHeading(`TKC 4 – PELAN TINDAKAN COACHEE (WAY FORWARD) – SESI ${s.sessionNumber}`);
        drawText(
          `Nama Coachee: ${s.tkc4.coacheeName}  |  Tarikh: ${s.tkc4.date}  |  No. Sesi: ${s.sessionNumber}`,
          { bold: true }
        );
        drawText(
          `Matlamat / Objektif yang dihasratkan oleh Coachee (Goal): ${s.tkc4.goal}`,
          { spaceAfter: 8 }
        );
        drawTable(
          [
            "Tindakan-tindakan Coachee bagi Melaksanakan 'Way Forward'",
            'Eviden (Apakah bukti yang boleh menunjukkan tindakan telah dilaksanakan)',
            'Status Pelaksanaan',
            'Catatan Tindakan Susulan',
          ],
          s.tkc4.actions.map((a) => [
            a.actionText,
            a.evidenceText || '-',
            a.status,
            a.followUpNote || '-',
          ]),
          [32, 28, 15, 25],
          {
            zebra: true,
            centerCols: [2],
            superHeader: {
              cells: [
                {
                  label: "Tindakan-tindakan Coachee bagi Melaksanakan 'Way Forward'",
                  colSpan: 1,
                  rowSpan2: true,
                },
                {
                  label: 'Eviden (Apakah bukti yang boleh menunjukkan tindakan telah dilaksanakan)',
                  colSpan: 1,
                  rowSpan2: true,
                },
                {
                  label: '*FUFT',
                  colSpan: 2,
                  fill: [0.12, 0.23, 0.37],
                  align: 'center',
                },
              ],
            },
          }
        );
        if (s.tkc4.fuftSummary) {
          drawText(`Ringkasan FUFT Coach: ${s.tkc4.fuftSummary}`);
        }
        drawText(TKC4_FUFT_NOTE, { size: 8.5 });
        if (s.nextSessionFocus) {
          const focusLabel =
            s.sessionNumber >= project.agreedSessionCount
              ? 'Tindakan Susulan Pasca-Kitaran (dari TKC 4 Sesi Akhir)'
              : `Fokus Sesi ${s.sessionNumber + 1}`;
          drawText(`${focusLabel}: ${s.nextSessionFocus}`, { bold: true });
        }
        if (exportType === 'full_package' || idx < sortedSessions.length - 1) newPage();
      });
    }
  }

  // TKC 5
  if (exportType === 'tkc5' || exportType === 'full_package') {
    if (sortedSessions.length === 0) {
      drawHeading('TKC 5 – REFLEKSI COACH', '(Penilaian Kendiri sesi Coaching)');
      drawText('Tiada rekod sesi coaching ditemui untuk Borang TKC 5.');
      if (exportType === 'full_package') newPage();
    } else {
      sortedSessions.forEach((s, idx) => {
        drawHeading(
          `TKC 5 – REFLEKSI COACH (SESI ${s.sessionNumber})`,
          '(Penilaian Kendiri sesi Coaching)'
        );
        drawText(`Tarikh: ${s.tkc5.date}  |  No. Sesi: ${s.tkc5.sessionNumber}`, { bold: true });
        drawText(TKC5_INSTRUCTION_TEXT, { size: 8.8, spaceAfter: 6 });

        drawTable(
          ['Tanda', 'Domain Refleksi Coach'],
          [
            [
              s.tkc5.pengendalianSesiCoaching.length ? '√' : '☐',
              `PENGENDALIAN SESI COACHING (${TKC5_PENGENDALIAN_ELEMENTS.join(' / ')})\nElemen Dipilih: ${
                s.tkc5.pengendalianSesiCoaching.join(', ') || '-'
              }`,
            ],
            [
              s.tkc5.keberhasilanCoaching.length ? '√' : '☐',
              `KEBERHASILAN COACHING (${TKC5_KEBERHASILAN_ELEMENTS.join(' / ')})\nElemen Dipilih: ${
                s.tkc5.keberhasilanCoaching.join(', ') || '-'
              }`,
            ],
          ],
          [11, 89],
          { centerCols: [0] }
        );
        drawTable(
          ['CATATAN REFLEKSI', 'PERLUKAN PENAMBAHBAIKAN'],
          [[s.tkc5.catatanRefleksi, s.tkc5.perlukanPenambahbaikan]],
          [50, 50]
        );
        drawText(TKC5_FOOTNOTE_MAIN, { bold: true, size: 8.5, spaceAfter: 2 });
        drawText(TKC5_FOOTNOTE_DESC, { size: 8.3 });
        if (exportType === 'full_package' || idx < sortedSessions.length - 1) newPage();
      });
    }
  }

  // Simulation report section
  if (exportType === 'simulation_report') {
    if (sortedSessions.length === 0) {
      drawHeading('LAPORAN SIMULASI GROW & DIALOG');
      drawText('Tiada rekod sesi coaching ditemui lagi.');
      newPage();
    } else {
      for (const s of sortedSessions) {
        drawHeading(`LAPORAN SIMULASI GROW & DIALOG – SESI ${s.sessionNumber}`);
        drawText(`Fokus Sesi: ${s.tkc3.fokusCoaching}`, { bold: true });
        drawText(`G (Goal): ${s.growAnalysis.goal}`);
        drawText(`R (Reality): ${s.growAnalysis.reality.join('; ')}`);
        drawText(`O (Options): ${s.growAnalysis.options.join('; ')}`);
        drawText(`W (Way Forward): ${s.growAnalysis.wayForward.join('; ')}`, { spaceAfter: 8 });
        for (const turn of s.dialogue) {
          drawText(`${turn.speaker}${turn.phase ? ` [${turn.phase}]` : ''}: ${turn.text}`, {
            size: 8.8,
            spaceAfter: 3,
          });
        }
        newPage();
      }
    }
  }

  // TKC 6
  if (exportType === 'tkc6' || exportType === 'full_package' || exportType === 'simulation_report') {
    drawHeading('TKC 6 – BORANG MAKLUM BALAS COACHEE');
    drawText(TKC6_NOTE_1, { size: 8.5, spaceAfter: 2 });
    drawText(TKC6_NOTE_2, { size: 8.5, spaceAfter: 10 });

    if (tkc6) {
      drawText(
        `Nama Coachee: ${tkc6.coacheeName}  |  Pengesahan Kitaran Selesai: ${
          tkc6.completedCycleConfirmed ? '√ Disahkan Selesai' : 'Belum Disahkan'
        }`,
        { bold: true, spaceAfter: 10 }
      );

      drawText(
        '1. Adakah sesi coaching yang anda lalui berupaya membuka minda anda untuk merancang tindakan yang akan anda ambil?',
        { bold: true, spaceAfter: 3 }
      );
      drawText(
        `Jawapan: ${formatOptionChecks(['Ya', 'Tidak', 'Kurang Pasti'], tkc6.q1MindOpening)}`,
        { indent: 10, spaceAfter: 8 }
      );

      drawText(
        '2. Apakah pencerahan yang anda perolehi berkaitan dengan pengurusan dan kepimpinan?',
        { bold: true, spaceAfter: 3 }
      );
      drawText(tkc6.q2ManagementInsights || '-', { indent: 10, spaceAfter: 8 });

      drawText(
        '3. Nyatakan tahap penglibatan anda dalam sesi coaching yang dilaksanakan?',
        { bold: true, spaceAfter: 3 }
      );
      drawText(
        `Jawapan: ${formatOptionChecks(['Tinggi', 'Sederhana', 'Rendah'], tkc6.q3InvolvementLevel)}`,
        { indent: 10, spaceAfter: 8 }
      );

      drawText('4. Apakah harapan anda bagi sesi coaching yang akan datang?', {
        bold: true,
        spaceAfter: 3,
      });
      drawText(tkc6.q4FutureExpectations || '-', { indent: 10, spaceAfter: 8 });

      drawText(
        '5. Adakah terdapat kesan sesi coaching kepada pemikiran / sikap / prestasi kerja harian anda?',
        { bold: true, spaceAfter: 3 }
      );
      drawText(
        `Jawapan: ${formatOptionChecks(['Ada', 'Tidak', 'Kurang Pasti'], tkc6.q5DailyWorkImpact)}`,
        { indent: 10, spaceAfter: 12 }
      );

      drawText(
        `Diserahkan oleh: ${tkc6.submittedBy || tkc6.coacheeName}${
          isSim ? ' [MAKLUM BALAS SIMULASI]' : ''
        }`,
        { bold: true, spaceAfter: isSim ? 6 : 12 }
      );
      if (!isSim) {
        drawText('Tandatangan Coachee: ______________________________    Tarikh: ______________', {
          size: 9,
        });
      }
    } else {
      drawText('Borang TKC 6 belum dilengkapkan.');
    }
  }

  // Stamp consistent headers & footers with separated left/right alignment & rules across all pages
  const totalPages = pages.length;
  const headerRightText = clean(`Rekod Coaching | TKC  —  ${isSim ? 'SIMULASI' : 'REKOD SEBENAR'}`);
  const headerRightW = regularFont.widthOfTextAtSize(headerRightText, 7.8);
  const footerLeftText = clean(FOOTER_REF_TEXT);

  // Truncate left header title safely if super long so it never collides with right header
  let headerLeftText = clean(project.title || 'Projek Coaching TKC');
  const maxHeaderLeftW = CONTENT_WIDTH - headerRightW - 18;
  if (regularFont.widthOfTextAtSize(headerLeftText, 7.8) > maxHeaderLeftW) {
    while (
      headerLeftText.length > 3 &&
      regularFont.widthOfTextAtSize(`${headerLeftText}…`, 7.8) > maxHeaderLeftW
    ) {
      headerLeftText = headerLeftText.slice(0, -1);
    }
    headerLeftText = `${headerLeftText.trimEnd()}…`;
  }

  pages.forEach((p, idx) => {
    // Top Header
    p.drawText(headerLeftText, {
      x: MARGIN_X,
      y: A4_HEIGHT - 28,
      size: 7.8,
      font: regularFont,
      color: rgb(0.42, 0.48, 0.56),
    });
    p.drawText(headerRightText, {
      x: MARGIN_X + CONTENT_WIDTH - headerRightW,
      y: A4_HEIGHT - 28,
      size: 7.8,
      font: boldFont,
      color: rgb(0.28, 0.34, 0.42),
    });
    p.drawLine({
      start: { x: MARGIN_X, y: A4_HEIGHT - 34 },
      end: { x: MARGIN_X + CONTENT_WIDTH, y: A4_HEIGHT - 34 },
      thickness: 0.5,
      color: rgb(0.8, 0.84, 0.89),
    });

    // Bottom Footer
    p.drawLine({
      start: { x: MARGIN_X, y: 36 },
      end: { x: MARGIN_X + CONTENT_WIDTH, y: 36 },
      thickness: 0.5,
      color: rgb(0.8, 0.84, 0.89),
    });
    p.drawText(footerLeftText, {
      x: MARGIN_X,
      y: 23,
      size: 7.5,
      font: regularFont,
      color: rgb(0.42, 0.48, 0.56),
    });
    const pageNumText = clean(`Halaman ${idx + 1} / ${totalPages}`);
    const pageNumW = boldFont.widthOfTextAtSize(pageNumText, 7.5);
    p.drawText(pageNumText, {
      x: MARGIN_X + CONTENT_WIDTH - pageNumW,
      y: 23,
      size: 7.5,
      font: boldFont,
      color: rgb(0.28, 0.34, 0.42),
    });
  });

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}
