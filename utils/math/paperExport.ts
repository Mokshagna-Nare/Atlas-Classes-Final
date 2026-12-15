// Question papers as PDF and Word files, with real formulas and the questions' images.
// Used by the Question Paper Generator and the Question Bank downloads.

import type { MCQ } from '../../types';
import { getCorrectAnswerText, getCorrectOptionIndex } from '../mcqAnswer';
import { getOptionImages, getQuestionImages } from '../mcqContent';
import { ContentPiece, contentPieces, loadImagesFor } from './exportContent';

export interface PaperExportOptions {
  title: string;
  subtitleLines?: string[];
  questions: MCQ[];
  /** Teacher copy: correct answer and question details under each question. */
  withAnswers?: boolean;
  /** Prefix for question numbers: "Q" → "Q1.", "" → "1." */
  numberPrefix?: string;
}

interface PreparedQuestion {
  question: ContentPiece[];
  options: ContentPiece[][];
  answerLabel: string | null; // "Option 2: " or "Not specified"
  answer: ContentPiece[];
  meta: string;
}

const isMultipleChoice = (q: MCQ) => (!q.type || q.type === 'Multiple Choice') && Array.isArray(q.options) && q.options.length > 0;

function prepare(questions: MCQ[], withAnswers: boolean): PreparedQuestion[] {
  return questions.map((q) => {
    const options = isMultipleChoice(q)
      ? q.options.map((option, index) => contentPieces(option, getOptionImages(q as any, index)))
      : [];
    let answerLabel: string | null = null;
    let answer: ContentPiece[] = [];

    if (withAnswers) {
      const index = getCorrectOptionIndex(q);
      if (index === null) answerLabel = 'Not specified';
      else {
        answerLabel = `Option ${index + 1}: `;
        const text = getCorrectAnswerText(q) ?? '';
        answer = text ? contentPieces(text) : [{ kind: 'text', text: '[Image option]' }];
      }
    }

    const code = q.question_code || (q.id ? q.id.substring(0, 8) : '');
    return {
      question: contentPieces(q.question, getQuestionImages(q as any)),
      options,
      answerLabel,
      answer,
      meta: `[ID: ${code} | Diff: ${q.difficulty || 'N/A'} | Subj: ${q.subject || ''} | Topic: ${q.topic || 'General'}]`,
    };
  });
}

const allPieces = (prepared: PreparedQuestion[]) =>
  prepared.flatMap((p) => [p.question, ...p.options, p.answer]);

// ---------------------------------------------------------------------------------------------
export async function buildPaperPdf(options: PaperExportOptions) {
  const [{ jsPDF }, { preparePdfAssets, writePdfContent }] = await Promise.all([import('jspdf'), import('./pdfMath')]);
  const prepared = prepare(options.questions, !!options.withAnswers);
  const images = await loadImagesFor(allPieces(prepared));
  const assets = await preparePdfAssets(allPieces(prepared), images);

  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const top = 18;
  const bottom = pageHeight - 15;
  const prefix = options.numberPrefix ?? 'Q';

  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(0);
  doc.text(options.title, pageWidth / 2, 20, { align: 'center' });
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  let y = 28;
  for (const line of options.subtitleLines || []) {
    doc.text(line, pageWidth / 2, y, { align: 'center' });
    y += 6;
  }
  doc.setDrawColor(200);
  doc.line(margin, y - 2, pageWidth - margin, y - 2);
  y += 6;

  prepared.forEach((q, index) => {
    // Keep a question's first lines with its number.
    if (y > bottom - 25) { doc.addPage(); y = top; }

    y = writePdfContent(doc, q.question, y, assets, {
      x: margin + 10,
      width: pageWidth - margin * 2 - 10,
      fontSize: 11,
      color: [0, 0, 0],
      top,
      bottom,
      lead: { text: `${prefix}${index + 1}.`, x: margin, bold: true },
    });

    q.options.forEach((option, i) => {
      y = writePdfContent(doc, option, y, assets, {
        lead: { text: `${String.fromCharCode(65 + i)})`, x: margin + 12 },
        color: [0, 0, 0],
        x: margin + 19,
        width: pageWidth - margin * 2 - 19,
        fontSize: 11,
        top,
        bottom,
        maxImageHeight: 45,
      });
    });

    if (q.answerLabel !== null) {
      y += 1;
      const green: [number, number, number] = [22, 163, 74];
      y = writePdfContent(doc, [{ kind: 'text', text: `Correct Answer: ${q.answerLabel}` }, ...q.answer], y, assets, {
        x: margin + 10,
        width: pageWidth - margin * 2 - 10,
        fontSize: 10,
        fontStyle: 'bold',
        color: green,
        top,
        bottom,
        maxImageHeight: 30,
      });
      y = writePdfContent(doc, [{ kind: 'text', text: q.meta }], y, assets, {
        x: margin + 10,
        width: pageWidth - margin * 2 - 10,
        fontSize: 8,
        color: [120, 120, 120],
        top,
        bottom,
      });
      doc.setTextColor(0);
    }

    y += 5;
  });

  return doc;
}

// ---------------------------------------------------------------------------------------------
export async function buildPaperDocx(options: PaperExportOptions): Promise<Blob> {
  const [{ Document, Packer, Paragraph, TextRun, BorderStyle, AlignmentType }, { docxRuns }] = await Promise.all([
    import('docx'),
    import('./docxMath'),
  ]);
  const prepared = prepare(options.questions, !!options.withAnswers);
  const images = await loadImagesFor(allPieces(prepared));
  const font = 'Helvetica';
  const prefix = options.numberPrefix ?? 'Q';
  const children: any[] = [];

  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
      children: [new TextRun({ text: options.title, size: 36, bold: true, font })],
    }),
  );
  (options.subtitleLines || []).forEach((line, index, lines) =>
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: index === lines.length - 1 ? 400 : 100 },
        border:
          index === lines.length - 1
            ? { bottom: { style: BorderStyle.SINGLE, size: 12, color: 'CCCCCC', space: 10 } }
            : undefined,
        children: [new TextRun({ text: line, size: 20, font })],
      }),
    ),
  );

  prepared.forEach((q, index) => {
    children.push(
      new Paragraph({
        spacing: { before: 300, after: 100 },
        keepNext: true,
        children: [
          new TextRun({ text: `${prefix}${index + 1}. `, bold: true, size: 22, font }),
          ...docxRuns(q.question, { size: 22, font }, images),
        ],
      }),
    );

    q.options.forEach((option, i) =>
      children.push(
        new Paragraph({
          spacing: { after: 80 },
          indent: { left: 400 },
          children: [
            new TextRun({ text: `${String.fromCharCode(65 + i)}) `, size: 22, font }),
            ...docxRuns(option, { size: 22, font }, images, 260),
          ],
        }),
      ),
    );

    if (q.answerLabel !== null) {
      const style = { bold: true, size: 20, font, color: '16A34A' };
      children.push(
        new Paragraph({
          spacing: { before: 100, after: 40 },
          indent: { left: 400 },
          children: [new TextRun({ ...style, text: `Correct Answer: ${q.answerLabel}` }), ...docxRuns(q.answer, style, images, 200)],
        }),
      );
      children.push(
        new Paragraph({
          spacing: { after: 200 },
          indent: { left: 400 },
          children: [new TextRun({ text: q.meta, size: 16, font, color: '777777' })],
        }),
      );
    } else {
      children.push(new Paragraph({ spacing: { after: 200 } }));
    }
  });

  const doc = new Document({
    sections: [{ properties: { page: { margin: { top: 720, bottom: 720, left: 720, right: 720 } } }, children }],
  });
  return Packer.toBlob(doc);
}
