import React, { useEffect, useRef, useState } from 'react';
import { useOngoingTask } from '../../../../../contexts/BackgroundTasks';
import { QGError, qgJson, sleep } from './api';
import { plainMath } from './MathText';
import ProviderPicker from './ProviderPicker';
import MathEditor from '../../../../../components/math/MathEditor';
import { ExtractMethod, PageResult, QGConfig, Question, RunResult, countQuestions } from './types';
import { BusyPanel, Card, Checkbox, Label, Modal, Notice, PrimaryButton, ProgressBar, SecondaryButton, Select, TextArea, TextInput } from './ui';

interface SourcePage {
  doc_id: string;
  kind: 'pdf' | 'image';
  page_number: number | null;
  label: string;
  mode: 'text' | 'image';
  page_text: string | null;
  preview: string | null;
  mime?: string;
  subtopic: string;
}

interface ExtractResponse {
  label: string;
  questions: Question[];
  text_read: string | null;
  error: string | null;
  fatal: boolean;
  notes?: { kind: string; text: string }[];
  page_checks?: string[];
}

interface ExtractedPage {
  label: string;
  subtopic: string;
  questions: Question[];
  /** Page-wide things to check: missing question numbers, text that's in no question. */
  checks?: string[];
}

// A question still to be compared with the page: the service found something that may be wrong
// (see qpg-service/text_checks.py) and nobody has confirmed it yet.
const needsCheck = (question: Question) => Array.isArray(question.checks) && question.checks.length > 0 && !question.reviewed;
const questionAnchor = (p: number, q: number) => `qg-review-${p}-${q}`;

interface MissingItem {
  id: string;
  label: string;
  question: string;
  options: string[];
  question_type: string;
}

const MISSING_FLAG =
  'MISSING ANSWER KEY — the source did not show a visible answer for this question. Fill in the correct answer before use.';
const BLANK_FLAG = 'Answer intentionally left blank by the reviewer — verify before use.';

const ExtractFlow: React.FC<{ config: QGConfig; onDone: (result: RunResult) => void }> = ({ config, onDone }) => {
  // Default: OCR + AI clean-up when an AI key is configured, else plain OCR.
  const defaultMethod =
    config.extraction_methods.find((m) => m.value === 'ocr_ai') ||
    config.extraction_methods.find((m) => m.value === 'ocr') ||
    config.extraction_methods[0];
  const [method, setMethod] = useState<ExtractMethod>(defaultMethod?.value || 'ocr');
  const [sendImage, setSendImage] = useState(false);
  const usesAI = method !== 'ocr';
  const firstProvider = config.providers.find((p) => p.configured);
  const [provider, setProvider] = useState(firstProvider?.name || config.providers[0]?.name || '');
  const [model, setModel] = useState(firstProvider?.default_model || '');
  const [subject, setSubject] = useState(config.default_subject);
  const [grade, setGrade] = useState('11');
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState(config.plain_difficulties[1] || config.plain_difficulties[0]);
  const [bloom, setBloom] = useState(config.bloom_levels[1] || config.bloom_levels[0]);

  const [files, setFiles] = useState<File[]>([]);
  const [pages, setPages] = useState<SourcePage[]>([]);
  const [sourceName, setSourceName] = useState('');
  const [preparing, setPreparing] = useState(false);
  const [prepareError, setPrepareError] = useState<string | null>(null);

  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ value: 0, text: '' });
  const [messages, setMessages] = useState<{ kind: 'error' | 'warning' | 'info'; text: string; detail?: string }[]>([]);
  const [bulkSubtopic, setBulkSubtopic] = useState('');
  const [extracted, setExtracted] = useState<ExtractedPage[] | null>(null);
  const [ackBlank, setAckBlank] = useState<Record<string, boolean>>({});
  const [dialogOpen, setDialogOpen] = useState(false);
  const [building, setBuilding] = useState(false);
  const [pendingBuild, setPendingBuild] = useState(false);

  // Lets the admin panel keep an extraction going while another section is open.
  useOngoingTask('extract', running || preparing || building || files.length > 0
    ? {
        label: `Questions extraction${sourceName ? ` · ${sourceName}` : files[0] ? ` · ${files[0].name}` : ''}`,
        busy: running || preparing || building,
        detail: running ? progress.text || 'Extracting questions…' : preparing ? 'Reading the files…' : building ? 'Building the paper…'
          : extracted ? 'Extracted questions waiting for review' : 'Files chosen, not extracted yet',
      }
    : null);
  const abortRef = useRef<AbortController | null>(null);

  const prepare = async (targets: File[], signal?: AbortSignal) => {
    const form = new FormData();
    targets.forEach((target) => form.append('files', target));
    return qgJson<{ pages: Omit<SourcePage, 'subtopic'>[]; source_name: string }>('/extract/prepare', { form, signal });
  };

  useEffect(() => {
    if (!files.length) return;
    const controller = new AbortController();
    setPreparing(true);
    setPrepareError(null);
    setExtracted(null);

    prepare(files, controller.signal)
      .then((data) => {
        setPages(data.pages.map((page) => ({ ...page, subtopic: '' })));
        setSourceName(data.source_name);
      })
      .catch((error) => {
        if (error?.name === 'AbortError') return;
        setPages([]);
        setPrepareError(error.message);
      })
      .finally(() => !controller.signal.aborted && setPreparing(false));

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files]);

  useEffect(() => {
    if (!running) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [running]);

  const providerReady =
    !usesAI || Boolean(config.providers.find((p) => p.name === provider)?.configured && model.trim());
  const subtopicsReady = pages.length > 0 && pages.every((page) => page.subtopic.trim());

  const extract = async () => {
    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
    setMessages([]);
    const collected: ExtractedPage[] = [];
    let failed = 0;
    let current = pages;

    const call = (page: SourcePage) =>
      qgJson<ExtractResponse>('/extract/page', {
        signal: controller.signal,
        json: {
          doc_id: page.doc_id,
          kind: page.kind,
          page_number: page.page_number,
          label: page.label,
          mode: page.mode,
          mime: page.mime,
          method,
          provider: usesAI ? provider : null,
          model: usesAI ? model.trim() : null,
          send_image: method === 'ocr_ai' && sendImage,
          difficulty,
          bloom_level: bloom,
        },
      });

    try {
      for (let index = 0; index < current.length; index++) {
        const page = current[index];
        setProgress({
          value: index / current.length,
          text:
            method === 'ocr'
              ? `Reading ${page.label} (${index + 1} of ${current.length}) with built-in OCR...`
              : method === 'ocr_ai'
              ? `Reading ${page.label} (${index + 1} of ${current.length}) — OCR, then AI clean-up...`
              : `Extracting ${page.label} (${index + 1} of ${current.length}) — waiting for the AI's reply...`,
        });

        let response: ExtractResponse;
        try {
          response = await call(page);
        } catch (error: any) {
          if (error instanceof QGError && error.status === 409) {
            // The server forgot the uploads: send them again and continue.
            const fresh = await prepare(files, controller.signal);
            current = current.map((old) => {
              const match = fresh.pages.find((p) => p.label === old.label);
              return match ? { ...old, doc_id: match.doc_id } : old;
            });
            response = await call(current[index]);
          } else {
            throw error;
          }
        }

        const notes = (response.notes || []).filter((note) => note.kind === 'warning' || note.kind === 'error');
        if (notes.length) {
          setMessages((previous) => [
            ...previous,
            ...notes.map((note) => ({ kind: (note.kind === 'error' ? 'error' : 'warning') as 'error' | 'warning', text: note.text })),
          ]);
        }

        if (response.error) {
          failed++;
          setMessages((previous) => [...previous, { kind: 'error', text: response.error! }]);
          if (response.fatal) break;
          continue;
        }

        if (!response.questions.length) {
          failed++;
          setMessages((previous) => [
            ...previous,
            method !== 'ai'
              ? {
                  kind: 'warning',
                  text: `No numbered questions were recognised on ${page.label}. If the text read (below) looks right, the layout is unusual (try the AI method); if it looks garbled, try a sharper image.`,
                  detail: response.text_read || '(no text found)',
                }
              : { kind: 'warning', text: `No questions were found on ${page.label}.` },
          ]);
          continue;
        }

        collected.push({ label: page.label, subtopic: page.subtopic.trim(), questions: response.questions, checks: response.page_checks || [] });
        if (usesAI && index < current.length - 1) await sleep(config.min_request_delay * 1000, controller.signal);
      }
    } catch (error: any) {
      setMessages((previous) => [...previous, { kind: 'error', text: error?.name === 'AbortError' ? 'Extraction stopped.' : error.message }]);
    }

    setProgress({ value: 1, text: 'Extraction finished.' });
    setRunning(false);

    if (!countQuestions(collected)) {
      if (!failed) {
        setMessages((previous) => [
          ...previous,
          { kind: 'error', text: 'No questions were found in the uploaded file(s). Check the images are clear and contain questions, then try again.' },
        ]);
      }
      return;
    }

    if (collected.length < current.length) {
      setMessages((previous) => [
        ...previous,
        { kind: 'warning', text: `Extracted ${collected.length} of ${current.length} page(s); the rest can be re-tried by extracting again.` },
      ]);
    }

    setAckBlank({});
    setExtracted(collected);
  };

  const editQuestion = (pageIndex: number, questionIndex: number, patch: Partial<Question>) =>
    setExtracted((previous) =>
      previous!.map((page, p) =>
        p !== pageIndex ? page : { ...page, questions: page.questions.map((q, i) => (i === questionIndex ? { ...q, ...patch } : q)) },
      ),
    );

  const missingItems: MissingItem[] = [];
  (extracted || []).forEach((page, p) =>
    page.questions.forEach((question, q) => {
      const id = `${p}_${q}`;
      if (!String(question.key || '').trim() && !ackBlank[id]) {
        missingItems.push({ id, label: page.label, question: question.question, options: question.options, question_type: question.question_type });
      }
    }),
  );

  // The same review flags the Streamlit app writes into #Review Notes*.
  const finalPages = (): PageResult[] =>
    (extracted || []).map((page, p) => ({
      label: page.label,
      subtopic: page.subtopic.trim(),
      questions: page.questions.map((question, q) => {
        const id = `${p}_${q}`;
        const flags = (question.review_flags || []).filter((flag) => !flag.includes('MISSING ANSWER KEY'));
        if (!String(question.key || '').trim()) flags.push(ackBlank[id] ? BLANK_FLAG : MISSING_FLAG);
        // Checks nobody confirmed travel with the question (Word file review notes, bank flag).
        if (needsCheck(question)) flags.push(...(question.checks as string[]).map((check) => `CHECK AGAINST SOURCE: ${check}`));
        // The page crop and check details are only for this review; keep the result light.
        const { source_crop, checks, fixes, reviewed, ...rest } = question;
        return { ...rest, key: String(question.key || '').trim(), difficulty, bloom_level: bloom, review_flags: flags };
      }),
    }));

  const finish = () => {
    setBuilding(true);
    onDone({ mode: 'extract', pages: finalPages(), grade, subject, topic: topic.trim(), source_name: sourceName, notices: [] });
  };

  const create = () => {
    if (missingItems.length) {
      setPendingBuild(true);
      setDialogOpen(true);
    } else finish();
  };

  // After the missing-answer dialog is saved, carry on creating the paper.
  useEffect(() => {
    if (pendingBuild && !dialogOpen && extracted && missingItems.length === 0) {
      setPendingBuild(false);
      finish();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingBuild, dialogOpen, extracted, ackBlank]);

  const settingsPanel = (
    <div className="space-y-6 xl:sticky xl:top-24 xl:max-h-[calc(100vh-8rem)] xl:overflow-y-auto xl:pr-1 custom-scrollbar">
      <Card title="Paper details">
        <div className="space-y-4">
          <Select label="Subject" value={subject} options={config.subjects} onChange={setSubject} />
          <TextInput label="Grade" value={grade} onChange={setGrade} />
          <TextInput label="Global topic" value={topic} onChange={setTopic} />
          <Select
            label="Difficulty (applied to every extracted question)"
            value={difficulty}
            options={config.plain_difficulties}
            onChange={setDifficulty}
          />
          <Select label="Bloom's level (applied to every extracted question)" value={bloom} options={config.bloom_levels} onChange={setBloom} />
        </div>
      </Card>

      <Card title="Extraction method">
        <div className="space-y-2">
          {config.extraction_methods.map((option) => (
            <label key={option.value} className="flex items-start gap-2.5 text-sm text-gray-300 cursor-pointer">
              <input
                type="radio"
                name="qg-extract-method"
                className="mt-1 accent-green-500"
                checked={method === option.value}
                onChange={() => setMethod(option.value)}
              />
              <span>{option.label}</span>
            </label>
          ))}
          {method !== 'ai' && !config.ocr_available && (
            <Notice kind="error">The built-in OCR engine isn't installed on the server. Use the AI method or redeploy the service.</Notice>
          )}
        </div>
        {usesAI && (
          <div className="mt-4 space-y-3">
            <ProviderPicker
              providers={config.providers}
              provider={provider}
              model={model}
              onChange={(nextProvider, nextModel) => {
                setProvider(nextProvider);
                setModel(nextModel);
              }}
            />
            {method === 'ocr_ai' ? (
              <>
                <Checkbox
                  label="Also send the page image to the AI (vision models only) — best for maths symbols and exponents"
                  checked={sendImage}
                  onChange={setSendImage}
                />
                <p className="text-xs text-gray-500">
                  The page is read on the server first (PDF text, or OCR for images and scans); the AI then fixes the question / option /
                  answer structure and OCR slips. Any text model works. If the AI is unavailable, the built-in reader's result is used.
                </p>
              </>
            ) : (
              <p className="text-xs text-gray-500">
                Pages with a real text layer are sent as plain text (any model works). Scanned pages and image uploads are sent as an
                image, which needs a vision-capable model.
              </p>
            )}
          </div>
        )}
      </Card>

    </div>
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[320px_1fr] gap-6 items-start">
      {settingsPanel}

      <div className="space-y-6 min-w-0">
        <Card title={`Upload the question paper — a PDF, or page images (maximum ${config.max_pdf_pages} pages/images)`}>
          <input
            type="file"
            multiple
            accept="application/pdf,.pdf,image/*,.heic,.heif,.webp,.avif,.bmp,.tif,.tiff,.gif,.jfif"
            disabled={running}
            onChange={(e) => setFiles(Array.from(e.target.files || []))}
            className="block w-full text-sm text-gray-300 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:font-bold file:bg-green-600 file:text-on-accent hover:file:bg-green-500"
          />
          <p className="text-xs text-gray-500 mt-2">
            Any image works: phone photos (including iPhone HEIC), screenshots and scans in JPG, PNG, WEBP, AVIF, BMP, TIFF or GIF.
            Every question is transcribed exactly as printed — nothing is invented. If a solution isn't visible, you'll be asked for it
            before the paper is created.
          </p>
          {preparing && (
            <BusyPanel
              className="mt-3"
              title="Reading your upload — please wait"
              detail="Opening each page or image and preparing it for extraction. Usually a few seconds per page."
            />
          )}
          {prepareError && (
            <div className="mt-3">
              <Notice kind="error">{prepareError}</Notice>
            </div>
          )}
        </Card>

        {pages.length > 0 && !extracted && (
          <div>
            <h3 className="text-lg font-bold text-white mb-3">📄 Pages to extract</h3>
            {pages.length > 1 && (
              <div className="mb-3 flex items-center gap-2 rounded-2xl border border-gray-700/80 bg-gray-800/40 p-3">
                <input
                  value={bulkSubtopic}
                  onChange={(e) => setBulkSubtopic(e.target.value)}
                  placeholder={`Sub-topic for all ${pages.length} pages`}
                  aria-label="Sub-topic for all pages"
                  className="h-9 min-w-0 flex-1 rounded-lg border border-gray-700 bg-gray-900 px-3 text-sm text-white outline-none focus:border-green-500"
                />
                <button
                  type="button"
                  disabled={!bulkSubtopic.trim()}
                  onClick={() => setPages((previous) => previous.map((p) => ({ ...p, subtopic: bulkSubtopic.trim() })))}
                  className="h-9 rounded-lg border border-gray-700 bg-gray-800 px-3 text-xs font-bold text-gray-200 hover:border-gray-500 disabled:opacity-40"
                >
                  Apply to all
                </button>
              </div>
            )}
            <div className="space-y-3">
              {pages.map((page, index) => (
                <div key={`${page.doc_id}-${page.page_number}-${index}`} className="bg-gray-800/40 border border-gray-700/80 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-[3fr_2fr] gap-4">
                  <div className="min-w-0">
                    <p className="text-xs text-gray-400 mb-2">
                      {page.label} —{' '}
                      {page.mode === 'text'
                        ? 'extracted text'
                        : method === 'ocr'
                        ? 'image — read with built-in OCR'
                        : method === 'ocr_ai'
                        ? 'image — OCR, then AI clean-up'
                        : 'image — sent to the AI model'}
                    </p>
                    {page.mode === 'text' ? (
                      <pre className="text-xs text-gray-300 bg-gray-900 border border-gray-700 rounded-lg p-3 h-36 overflow-auto whitespace-pre-wrap">
                        {page.page_text}
                      </pre>
                    ) : (
                      page.preview && <img src={page.preview} alt={page.label} className="w-full max-h-72 object-contain rounded-lg border border-gray-700 bg-gray-950" />
                    )}
                  </div>
                  <TextInput
                    label="Sub-topic for this page"
                    value={page.subtopic}
                    onChange={(value) => setPages((previous) => previous.map((p, i) => (i === index ? { ...p, subtopic: value } : p)))}
                  />
                </div>
              ))}
            </div>
          </div>
        )}


        {messages.map((message, index) => (
          <div key={index} className="space-y-2">
            <Notice kind={message.kind}>{message.text}</Notice>
            {message.detail !== undefined && (
              <details className="bg-gray-800/40 border border-gray-700 rounded-xl px-4 py-2 text-sm text-gray-300">
                <summary className="cursor-pointer">Text that was read</summary>
                <pre className="whitespace-pre-wrap text-xs mt-2">{message.detail}</pre>
              </details>
            )}
          </div>
        ))}

        {pages.length > 0 && !extracted && (
          // Always in view at the bottom: progress while extracting, otherwise what's missing + Extract.
          // Space is kept on the right (below on phones) for the floating Task button.
          <div className="sticky bottom-0 z-10 -mx-2 rounded-2xl border border-gray-700/80 bg-gray-900/95 px-3 pt-3 pb-20 shadow-[0_-12px_30px_-12px_rgba(0,0,0,0.6)] backdrop-blur sm:pb-3 sm:pr-48">
            {running ? (
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                <div className="min-w-0 flex-1">
                  <ProgressBar value={progress.value} text={progress.text} />
                </div>
                <SecondaryButton onClick={() => abortRef.current?.abort()}>Stop</SecondaryButton>
              </div>
            ) : (
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                <p className={`min-w-0 flex-1 text-xs ${!subtopicsReady || !providerReady ? 'text-amber-300' : 'text-green-400'}`}>
                  <b className="text-white">{pages.length}</b> page(s) ·{' '}
                  {!subtopicsReady
                    ? 'Enter a sub-topic for every page.'
                    : !providerReady
                      ? 'Choose the AI model (Extraction method, on the left).'
                      : 'Ready — everything is set.'}
                </p>
                <PrimaryButton className="lg:w-80" disabled={running || !providerReady || !subtopicsReady} onClick={extract}>
                  🔎 Extract questions
                </PrimaryButton>
              </div>
            )}
          </div>
        )}

        {extracted && (
          <ReviewSection
            extracted={extracted}
            subject={subject}
            ackBlank={ackBlank}
            onEdit={editQuestion}
            onEditSubtopic={(pageIndex, value) =>
              setExtracted((previous) => previous!.map((page, p) => (p === pageIndex ? { ...page, subtopic: value } : page)))
            }
          />
        )}

        {extracted && (
          <div className="space-y-3">
            {!topic.trim() && <Notice kind="info">Enter a global topic in the document settings.</Notice>}
            {(() => {
              const open = extracted.reduce((total, page) => total + page.questions.filter(needsCheck).length, 0);
              return open > 0 ? (
                <Notice kind="warning">
                  {open} question(s) are still marked "to check". You can still create the paper — they'll be flagged in the Word file's
                  review notes and in the question bank until someone confirms them.
                </Notice>
              ) : null;
            })()}
            {extracted.some((page) => !page.subtopic.trim()) && <Notice kind="warning">Enter a sub-topic for every page.</Notice>}
            {/* Stays in view while the review is scrolled, and keeps clear of the floating
                Task button (bottom-right): space is reserved on its right (below it on phones). */}
            <div className="sticky bottom-0 z-10 -mx-2 flex flex-col gap-3 rounded-2xl border border-gray-800 bg-gray-900/95 px-2 pt-3 pb-20 backdrop-blur sm:flex-row sm:pb-3 sm:pr-48">
              <SecondaryButton onClick={() => setExtracted(null)}>← Back to pages</SecondaryButton>
              <PrimaryButton
                className="flex-1"
                disabled={building || !topic.trim() || extracted.some((page) => !page.subtopic.trim())}
                onClick={create}
              >
                🚀 Create question paper from extracted questions
              </PrimaryButton>
            </div>
          </div>
        )}
      </div>

      {dialogOpen && (
        <MissingKeysDialog
          items={missingItems}
          onCancel={() => {
            setPendingBuild(false);
            setDialogOpen(false);
          }}
          onSave={(answers, blanks) => {
            setExtracted((previous) =>
              previous!.map((page, p) => ({
                ...page,
                questions: page.questions.map((question, q) => (answers[`${p}_${q}`] ? { ...question, key: answers[`${p}_${q}`] } : question)),
              })),
            );
            setAckBlank((previous) => ({ ...previous, ...blanks }));
            setDialogOpen(false);
          }}
        />
      )}
    </div>
  );
};

const ReviewSection: React.FC<{
  extracted: ExtractedPage[];
  subject: string;
  ackBlank: Record<string, boolean>;
  onEdit: (pageIndex: number, questionIndex: number, patch: Partial<Question>) => void;
  onEditSubtopic: (pageIndex: number, value: string) => void;
}> = ({ extracted, subject, ackBlank, onEdit, onEditSubtopic }) => {
  const [onlyToCheck, setOnlyToCheck] = useState(false);
  const total = extracted.reduce((sum, page) => sum + page.questions.length, 0);
  const toCheck = extracted.reduce((sum, page) => sum + page.questions.filter(needsCheck).length, 0);
  const pageNotes = extracted.reduce((sum, page) => sum + (page.checks?.length || 0), 0);
  const noAnswer = extracted.reduce((sum, page) => sum + page.questions.filter((question) => !String(question.key || '').trim()).length, 0);

  // Scrolls to the next question still to check (below the current view, else the first one).
  const nextToCheck = () => {
    const anchors: HTMLElement[] = [];
    extracted.forEach((page, p) =>
      page.questions.forEach((question, q) => {
        const element = needsCheck(question) ? document.getElementById(questionAnchor(p, q)) : null;
        if (element) anchors.push(element);
      }),
    );
    const target = anchors.find((element) => element.getBoundingClientRect().top > 140) || anchors[0];
    if (!target) return;
    const section = target.closest('details');
    if (section && !section.open) section.open = true;
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div>
      <h3 className="text-lg font-bold text-white mb-1">✏️ Review & edit extracted questions</h3>
      <p className="text-sm text-gray-400 mb-4">
        Each question is shown next to the part of the page it was read from. Questions the checker isn't sure about are marked{' '}
        <b className="text-amber-300">to check</b> with the reason — compare those with the page, fix anything wrong, then click{' '}
        <b className="text-gray-200">Looks right</b>. Run-together words are split automatically.
      </p>

      {/* Summary: what needs attention across every page. */}
      <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-gray-700/80 bg-gray-800/40 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-gray-300">
          <b className="text-white">{total}</b> question(s) ·{' '}
          <b className="text-green-400">{total - toCheck}</b> look fine ·{' '}
          <b className={toCheck ? 'text-amber-300' : 'text-green-400'}>{toCheck}</b> to check
          {pageNotes > 0 && (
            <>
              {' '}· <b className="text-amber-300">{pageNotes}</b> page note(s)
            </>
          )}
          {noAnswer > 0 && (
            <>
              {' '}· <b className="text-gray-200">{noAnswer}</b> without an answer
            </>
          )}
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Checkbox checked={onlyToCheck} onChange={setOnlyToCheck} label="Show only questions to check" />
          {toCheck > 0 && <SecondaryButton onClick={nextToCheck}>Next to check ↓</SecondaryButton>}
        </div>
      </div>
      {onlyToCheck && toCheck === 0 && <Notice kind="success">✅ Nothing left to check. Untick the filter to see every question.</Notice>}

      <div className="space-y-3">
        {extracted.map((page, p) => {
          const flaggedHere = page.questions.filter(needsCheck).length;
          return (
            <details
              key={p}
              className="bg-gray-800/40 border border-gray-700/80 rounded-2xl px-5 py-3"
              open={p === 0 || flaggedHere > 0 || (page.checks?.length || 0) > 0}
            >
              <summary className="cursor-pointer font-bold text-gray-200">
                {page.label} — {page.questions.length} question(s)
                {flaggedHere > 0 && <span className="ml-2 text-xs font-bold text-amber-300">· {flaggedHere} to check</span>}
              </summary>
              <div className="mt-4 space-y-6">
                <TextInput label="Sub-topic" value={page.subtopic} onChange={(value) => onEditSubtopic(p, value)} />
                {(page.checks || []).map((check, index) => (
                  <Notice key={index} kind="warning">
                    📄 {check}
                  </Notice>
                ))}
                {page.questions.map((question, q) => {
                  if (onlyToCheck && !needsCheck(question)) return null;
                  const id = `${p}_${q}`;
                  const keyMissing = !String(question.key || '').trim();
                  const flagged = needsCheck(question);
                  const crop = typeof question.source_crop === 'string' ? question.source_crop : null;
                  const fixes = Array.isArray(question.fixes) ? (question.fixes as string[]) : [];
                  return (
                    <div key={q} id={questionAnchor(p, q)} className="scroll-mt-24 space-y-3 border-t border-gray-700 pt-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-gray-200">Question {q + 1}</p>
                        {flagged ? (
                          <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold text-amber-300">⚠ To check</span>
                        ) : question.reviewed ? (
                          <span className="rounded-full bg-green-500/15 px-2.5 py-0.5 text-xs font-bold text-green-400">✓ Checked</span>
                        ) : (
                          <span className="rounded-full bg-green-500/10 px-2.5 py-0.5 text-xs font-bold text-green-500/80">✓ Looks fine</span>
                        )}
                      </div>
                      {flagged && (
                        <div className="flex flex-col gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
                          <ul className="list-disc space-y-1 pl-4 text-sm text-amber-200">
                            {(question.checks as string[]).map((check, index) => (
                              <li key={index}>{check}</li>
                            ))}
                          </ul>
                          <SecondaryButton onClick={() => onEdit(p, q, { reviewed: true })}>✓ Looks right</SecondaryButton>
                        </div>
                      )}
                      <div className={crop ? 'grid grid-cols-1 gap-4 lg:grid-cols-2' : ''}>
                        {crop && (
                          <div className="lg:sticky lg:top-20 self-start">
                            <Label>Source — as printed on the page</Label>
                            <img
                              src={crop}
                              alt={`Question ${q + 1} on the page`}
                              className="max-h-[32rem] w-full rounded-lg bg-[#ffffff] object-contain object-left-top p-1"
                            />
                          </div>
                        )}
                        <div className="space-y-3 min-w-0">
                          <div>
                            <Label>Question</Label>
                            <MathEditor value={question.question} onChange={(value) => onEdit(p, q, { question: value })} rows={3} subject={subject} ariaLabel={`Question ${q + 1}`} />
                          </div>
                          {fixes.length > 0 && (
                            <p className="text-xs text-gray-500">Auto-fixed run-together words: {fixes.join(', ')}</p>
                          )}
                          {question.figure?.image && (
                            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                              <div>
                                <Label>Figure (cropped from the page)</Label>
                                <img src={question.figure.image} alt="Question figure" className="max-h-64 max-w-full rounded-lg bg-[#ffffff] p-1" />
                              </div>
                              <SecondaryButton onClick={() => onEdit(p, q, { figure: null })}>Remove figure</SecondaryButton>
                            </div>
                          )}
                          {question.question_type === 'MCQ' ? (
                            <>
                              {/* One below the other, each growing to fit its text, so every option can be
                                  read in full and checked against the page. */}
                              <div className="space-y-3">
                                {[0, 1, 2, 3].map((o) => (
                                  <div key={o}>
                                    <Label>{`Option ${o + 1}${!keyMissing && String(question.key) === String(o + 1) ? ' — ✓ correct' : ''}`}</Label>
                                    <MathEditor
                                      singleLine
                                      value={question.options[o] || ''}
                                      subject={subject}
                                      ariaLabel={`Question ${q + 1}, option ${o + 1}`}
                                      onChange={(value) =>
                                        onEdit(p, q, { options: [0, 1, 2, 3].map((i) => (i === o ? value : question.options[i] || '')) })
                                      }
                                    />
                                  </div>
                                ))}
                              </div>
                              <Select
                                label="Correct option"
                                value={keyMissing ? '— missing —' : String(question.key)}
                                options={['— missing —', '1', '2', '3', '4']}
                                onChange={(value) => onEdit(p, q, { key: value === '— missing —' ? '' : value })}
                              />
                            </>
                          ) : (
                            <TextInput
                              label="Correct (numerical) answer — leave blank if missing"
                              value={String(question.key || '')}
                              onChange={(value) => onEdit(p, q, { key: value })}
                            />
                          )}
                          <div>
                            <Label>Explanation (optional)</Label>
                            <MathEditor
                              value={question.explanation || ''}
                              onChange={(value) => onEdit(p, q, { explanation: value })}
                              rows={2}
                              subject={subject}
                              ariaLabel={`Question ${q + 1}, explanation`}
                            />
                          </div>
                          {keyMissing && !ackBlank[id] && <Notice kind="warning">⚠️ No answer key set for this question yet.</Notice>}
                          {keyMissing && ackBlank[id] && <Notice kind="info">Answer left blank on purpose — it will be flagged for review.</Notice>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
};

const MissingKeysDialog: React.FC<{
  items: MissingItem[];
  onCancel: () => void;
  onSave: (answers: Record<string, string>, blanks: Record<string, boolean>) => void;
}> = ({ items, onCancel, onSave }) => {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [blanks, setBlanks] = useState<Record<string, boolean>>({});
  const [incomplete, setIncomplete] = useState(false);

  const save = () => {
    const missing = items.some((item) => !blanks[item.id] && !String(answers[item.id] || '').trim());
    setIncomplete(missing);
    if (missing) return;
    const cleanAnswers: Record<string, string> = {};
    const cleanBlanks: Record<string, boolean> = {};
    items.forEach((item) => {
      if (blanks[item.id]) cleanBlanks[item.id] = true;
      else cleanAnswers[item.id] = String(answers[item.id]).trim();
    });
    onSave(cleanAnswers, cleanBlanks);
  };

  return (
    <Modal title="Missing answer keys" onClose={onCancel}>
      <p className="text-sm text-gray-300 mb-4">
        {items.length} question(s) have no visible answer on the source. Choose the correct answer for each below, or explicitly leave it
        blank to flag it for manual review instead.
      </p>
      <div className="space-y-5">
        {items.map((item) => (
          <div key={item.id} className="border-b border-gray-800 pb-4 space-y-3">
            <p className="text-sm text-gray-200">
              <b>{item.label}</b> — {plainMath(item.question).slice(0, 220)}
            </p>
            <Checkbox
              label="Leave blank for now (flagged for manual review)"
              checked={Boolean(blanks[item.id])}
              onChange={(checked) => setBlanks((previous) => ({ ...previous, [item.id]: checked }))}
            />
            {!blanks[item.id] &&
              (item.question_type === 'MCQ' ? (
                <div>
                  <Label>Correct option</Label>
                  <select
                    value={answers[item.id] || ''}
                    onChange={(e) => setAnswers((previous) => ({ ...previous, [item.id]: e.target.value }))}
                    className="w-full px-3.5 py-2.5 bg-gray-800 border border-gray-700 rounded-xl text-sm text-white focus:border-green-500 outline-none"
                  >
                    <option value="">Choose the correct option...</option>
                    {item.options.map((option, index) => (
                      <option key={index} value={String(index + 1)}>
                        {index + 1}. {plainMath(option).trim() || '(blank)'}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <TextInput
                  label="Correct (numerical) answer"
                  value={answers[item.id] || ''}
                  onChange={(value) => setAnswers((previous) => ({ ...previous, [item.id]: value }))}
                />
              ))}
          </div>
        ))}
      </div>
      {incomplete && (
        <div className="mt-4">
          <Notice kind="warning">Choose an answer, or check "Leave blank", for every question above before continuing.</Notice>
        </div>
      )}
      <div className="flex flex-col sm:flex-row gap-3 mt-6">
        <PrimaryButton className="flex-1" onClick={save}>
          Save and continue
        </PrimaryButton>
        <SecondaryButton className="flex-1" onClick={onCancel}>
          Cancel (keep editing)
        </SecondaryButton>
      </div>
    </Modal>
  );
};

export default ExtractFlow;
