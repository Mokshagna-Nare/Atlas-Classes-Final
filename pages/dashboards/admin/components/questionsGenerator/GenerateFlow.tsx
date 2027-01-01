import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useOngoingTask } from '../../../../../contexts/BackgroundTasks';
import { QGError, qgJson, sleep } from './api';
import ProviderPicker from './ProviderPicker';
import { PageResult, QGConfig, Question, RunResult, countQuestions } from './types';
import { BusyPanel, Card, Checkbox, Notice, Panel, PanelSection, PrimaryButton, ProgressBar, SecondaryButton, Select, TextInput, fileInputCls } from './ui';
import { ICONS, IconTile, Svg } from '../../../../../components/ui/admin';

interface PreparedFigure {
  index: number;
  image: string;
  size_kb: number;
  details: string;
}

interface PreparedPage {
  page_number: number;
  has_text: boolean;
  chars: number;
  preview: string | null;
  figures: PreparedFigure[];
  figures_skipped?: boolean;
}

interface Prepared {
  doc_id: string;
  file_name: string;
  page_count: number;
  pages: PreparedPage[];
}

interface PageSetting {
  selected: boolean;
  count: number;
  subtopic: string;
  figures: number[];
}

interface PageResponse {
  questions: Question[];
  rejected: string[];
  missing_figures: string[];
  error: string | null;
  fatal: boolean;
  previous_questions: string[];
  previous_concepts: unknown[];
  notes: { kind: string; text: string }[];
}

interface PageLog {
  page_number: number;
  messages: { kind: 'warning' | 'error' | 'info'; text: string }[];
  rejected: string[];
}

const formatEta = (seconds: number) =>
  seconds < 60 ? `approximately ${seconds.toFixed(0)} seconds remaining` : `approximately ${(seconds / 60).toFixed(1)} minutes remaining`;

const GenerateFlow: React.FC<{ config: QGConfig; onDone: (result: RunResult) => void }> = ({ config, onDone }) => {
  const firstProvider = config.providers.find((p) => p.configured);
  const [provider, setProvider] = useState(firstProvider?.name || config.providers[0]?.name || '');
  const [model, setModel] = useState(firstProvider?.default_model || '');
  const [sizePreset, setSizePreset] = useState(config.default_figure_size_preset);
  const [labelMode, setLabelMode] = useState(config.default_figure_label_mode);
  const [sendFigures, setSendFigures] = useState(false);
  const [examMode, setExamMode] = useState(config.default_exam_mode);
  const [subject, setSubject] = useState(config.default_subject);
  const [grade, setGrade] = useState('11');
  const [topic, setTopic] = useState('');
  const [questionType, setQuestionType] = useState(config.question_types[0]);
  const [difficulty, setDifficulty] = useState(config.difficulty_mixes[0]);
  const [skipPreviews, setSkipPreviews] = useState(false);

  const [file, setFile] = useState<File | null>(null);
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [prepareError, setPrepareError] = useState<string | null>(null);
  const [settings, setSettings] = useState<Record<number, PageSetting>>({});

  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ value: 0, text: '' });
  const [status, setStatus] = useState('');
  const [eta, setEta] = useState('');
  const [conceptsText, setConceptsText] = useState('');
  const [logs, setLogs] = useState<PageLog[]>([]);
  const [runError, setRunError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const preparedFor = useRef('');

  // Lets the admin panel keep a run going while another section is open.
  useOngoingTask('generate', running || preparing || file
    ? {
        label: `Questions generator${file ? ` · ${file.name}` : ''}`,
        busy: running || preparing,
        detail: running ? progress.text || 'Generating questions…' : preparing ? 'Reading the PDF…' : 'Source chosen, not generated yet',
      }
    : null);

  // Upload (or re-read after a figure option changes) -> pages + figures.
  const prepare = async (target: File, signal?: AbortSignal): Promise<Prepared> => {
    const form = new FormData();
    form.append('file', target);
    form.append('label_mode', labelMode);
    form.append('size_preset', sizePreset);
    form.append('previews', skipPreviews ? 'false' : 'true');
    return qgJson<Prepared>('/generate/prepare', { form, signal });
  };

  useEffect(() => {
    if (!file) return;
    const signature = `${file.name}|${file.size}|${file.lastModified}|${labelMode}|${sizePreset}|${skipPreviews}`;
    if (preparedFor.current === signature) return;
    const controller = new AbortController();
    setPreparing(true);
    setPrepareError(null);

    prepare(file, controller.signal)
      .then((data) => {
        preparedFor.current = signature;
        setPrepared(data);
        setSettings((previous) => {
          const next: Record<number, PageSetting> = {};
          for (const page of data.pages) {
            const old = previous[page.page_number];
            next[page.page_number] = old
              ? { ...old, figures: old.figures.filter((index) => index <= page.figures.length) }
              : { selected: page.has_text, count: 4, subtopic: '', figures: [] };
          }
          return next;
        });
      })
      .catch((error) => {
        if (error?.name === 'AbortError') return;
        setPrepared(null);
        setPrepareError(error.message);
      })
      .finally(() => !controller.signal.aborted && setPreparing(false));

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, labelMode, sizePreset, skipPreviews]);

  useEffect(() => {
    if (!running) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [running]);

  const updatePage = (pageNumber: number, patch: Partial<PageSetting>) =>
    setSettings((previous) => ({ ...previous, [pageNumber]: { ...previous[pageNumber], ...patch } }));

  const selectedRows = useMemo(() => {
    if (!prepared) return [];
    return prepared.pages
      .filter((page) => settings[page.page_number]?.selected)
      .map((page) => {
        const setting = settings[page.page_number];
        return {
          page,
          count: Math.max(setting.count || 1, setting.figures.length),
          subtopic: setting.subtopic.trim(),
          figures: setting.figures,
        };
      });
  }, [prepared, settings]);

  const requestedTotal = selectedRows.reduce((total, row) => total + row.count, 0);
  const providerReady = Boolean(config.providers.find((p) => p.name === provider)?.configured && model.trim());
  const canStart =
    Boolean(prepared) &&
    providerReady &&
    Boolean(topic.trim()) &&
    selectedRows.length > 0 &&
    requestedTotal <= config.max_total_questions &&
    selectedRows.every((row) => row.subtopic);

  const start = async () => {
    if (!prepared || !file) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
    setRunError(null);
    setLogs([]);
    setEta('');
    setConceptsText('');

    let docId = prepared.doc_id;
    let previousQuestions: string[] = [];
    let previousConcepts: unknown[] = [];
    let completed = 0;
    let finishedPages = 0;
    const runStarted = performance.now();
    const results: PageResult[] = [];
    const total = selectedRows.length;
    const parallel = Math.max(1, Math.min(4, config.parallel_pages || 1, total));
    let stopped = false;

    // Pages run side by side, so each answer carries the questions / concepts it was sent plus
    // its own: merge, don't overwrite (another page may have finished in between).
    const mergeUnique = <T,>(base: T[], extra: T[] | undefined) => {
      const seen = new Set(base.map((item) => JSON.stringify(item)));
      const merged = [...base];
      for (const item of extra || []) {
        const key = JSON.stringify(item);
        if (!seen.has(key)) {
          seen.add(key);
          merged.push(item);
        }
      }
      return merged;
    };

    // One page, start to finish. Returns false if the run must stop.
    const runPage = async (row: (typeof selectedRows)[number], index: number, retry: boolean) => {
      const pageStart = performance.now();
      const log: PageLog = { page_number: row.page.page_number, messages: [], rejected: [] };
      setProgress({
        value: finishedPages / total,
        text: retry
          ? `Re-trying page ${row.page.page_number} (it failed earlier)...`
          : parallel > 1
            ? `Generating questions (${parallel} pages at a time) — ${finishedPages} of ${total} page(s) done...`
            : `Generating questions for page ${row.page.page_number}...`,
      });
      setStatus(`${finishedPages} of ${total} page(s) done • ${completed}/${requestedTotal} questions completed`);

      const body = {
        page_number: row.page.page_number,
        count: row.count,
        subtopic: row.subtopic,
        figure_indexes: row.figures,
        provider,
        model: model.trim(),
        exam_mode: examMode,
        subject,
        topic: topic.trim(),
        question_type: questionType,
        difficulty_mix: difficulty,
        send_figure_images: sendFigures,
        label_mode: labelMode,
        size_preset: sizePreset,
        previous_questions: previousQuestions,
        previous_concepts: previousConcepts,
      };

      let response: PageResponse;
      try {
        response = await qgJson<PageResponse>('/generate/page', { json: { ...body, doc_id: docId }, signal: controller.signal });
      } catch (error: any) {
        // The server forgot the upload (restart / idle cleanup): send it again once.
        if (error instanceof QGError && error.status === 409) {
          docId = (await prepare(file, controller.signal)).doc_id;
          response = await qgJson<PageResponse>('/generate/page', { json: { ...body, doc_id: docId }, signal: controller.signal });
        } else {
          throw error;
        }
      }

      previousQuestions = mergeUnique(previousQuestions, response.previous_questions);
      previousConcepts = mergeUnique(previousConcepts, response.previous_concepts);
      completed += response.questions.length;
      const failed = !response.fatal && !response.questions.length && Boolean(response.error);

      for (const note of response.notes || []) {
        log.messages.push({ kind: note.kind === 'error' ? 'error' : note.kind === 'warning' ? 'warning' : 'info', text: note.text });
      }
      // A run-stopping error is shown once, as the run's error below — not again in the log.
      if (response.error && !response.fatal) {
        log.messages.push({
          kind: 'warning',
          text: failed && !retry ? `${response.error} — it will be re-tried automatically at the end of the run.` : response.error,
        });
      }
      if (response.missing_figures.length) {
        log.messages.push({
          kind: 'warning',
          text: `Page ${row.page.page_number}: the AI did not frame a question for selected figure(s) ${response.missing_figures.join(', ')} even after a dedicated retry — those figures are not in the document. Try again, or use a different model.`,
        });
      }
      if (!response.questions.length && !response.fatal && !failed) {
        log.messages.push({ kind: 'warning', text: `Page ${row.page.page_number}: the model didn't produce any usable questions for this page.` });
      }
      if (retry && response.questions.length) {
        log.messages.push({ kind: 'info', text: `Page ${row.page.page_number}: succeeded on the re-try.` });
      }
      log.rejected = response.rejected;
      setLogs((previous) => [...previous, log]);

      if (response.fatal) {
        setRunError(response.error);
        return { stop: true, failed: false };
      }

      if (!failed || retry) {
        resultsByPage.set(row.page.page_number, { page_number: row.page.page_number, subtopic: row.subtopic, questions: response.questions });
      }

      const elapsed = (performance.now() - pageStart) / 1000;
      if (!retry) finishedPages += 1;
      // Real elapsed time per finished page (pages overlap), times the pages still to do.
      const perPage = (performance.now() - runStarted) / 1000 / Math.max(1, finishedPages);
      setProgress({ value: finishedPages / total, text: `${finishedPages} of ${total} page(s) done...` });
      setStatus(`${finishedPages} of ${total} page(s) done • ${completed}/${requestedTotal} questions completed`);
      setEta(
        `⏱️ Estimated time remaining: ${formatEta(perPage * Math.max(0, total - finishedPages))}. Page ${row.page.page_number} took ${elapsed.toFixed(1)} seconds.`,
      );
      setConceptsText(`${previousConcepts.length} distinct concept(s) tested so far — later pages are steered away from repeating these.`);
      return { stop: false, failed };
    };

    const resultsByPage = new Map<number, PageResult>();
    const failedRows: { row: (typeof selectedRows)[number]; index: number }[] = [];

    try {
      // A few pages at a time (the AI call is the slow part); starts are staggered a little.
      let next = 0;
      const worker = async (slot: number) => {
        if (slot) await sleep(slot * config.min_request_delay * 1000, controller.signal);
        while (!stopped) {
          const index = next++;
          if (index >= total) return;
          try {
            const outcome = await runPage(selectedRows[index], index, false);
            if (outcome.stop) stopped = true;
            else if (outcome.failed) failedRows.push({ row: selectedRows[index], index });
          } catch (error) {
            stopped = true;
            throw error;
          }
        }
      };
      const settled = await Promise.allSettled(Array.from({ length: parallel }, (_, slot) => worker(slot)));
      const crashed = settled.find((outcome): outcome is PromiseRejectedResult => outcome.status === 'rejected');
      if (crashed) throw crashed.reason;

      // Provider outages are usually short: give failed pages one more go.
      if (!stopped && failedRows.length) {
        setProgress({ value: 1, text: `Waiting 30 seconds, then re-trying ${failedRows.length} failed page(s)...` });
        await sleep(30000, controller.signal);

        for (const { row, index } of failedRows) {
          const outcome = await runPage(row, index, true);
          if (outcome.stop) {
            stopped = true;
            break;
          }
          await sleep(config.min_request_delay * 1000, controller.signal);
        }
      }
    } catch (error: any) {
      if (error?.name === 'AbortError') {
        stopped = true;
        setRunError('Generation stopped.');
      } else {
        setRunError(error.message);
        stopped = true;
      }
    }

    // Keep the original page order.
    for (const row of selectedRows) {
      const result = resultsByPage.get(row.page.page_number);
      if (result) results.push(result);
    }

    if (stopped && countQuestions(results) === 0) {
      setRunning(false);
      return;
    }

    try {
      setProgress({ value: 1, text: 'Running the final duplicate review...' });
      const final = await qgJson<{ results: PageResult[]; flagged: number }>('/generate/finalize', { json: { results } });
      const totalQuestions = countQuestions(final.results);

      if (totalQuestions === 0) {
        setRunError(`No valid questions were generated. Check the ${provider} model and the PDF's text.`);
        setRunning(false);
        return;
      }

      const notices: string[] = [];
      if (stopped) notices.push(`The run stopped early — this result contains the ${final.results.length} page(s) finished before that.`);
      if (final.flagged) {
        notices.push(
          `Flagged ${final.flagged} additional question(s) as possible cross-page duplicates in #Review Notes* — nothing was removed, check those notes before use.`,
        );
      }

      onDone({
        mode: 'generate',
        pages: final.results,
        grade,
        subject,
        topic: topic.trim(),
        source_name: prepared.file_name,
        notices,
      });
    } catch (error: any) {
      setRunError(error.message);
      setRunning(false);
    }
  };

  if (running) {
    return (
      <Card>
        <div className="space-y-4">
          <ProgressBar value={progress.value} text={progress.text} />
          {status && <Notice kind="info">{status}</Notice>}
          {eta && <p className="text-xs text-gray-400">{eta}</p>}
          {conceptsText && <p className="text-xs text-gray-400">{conceptsText}</p>}
          <PageLogs logs={logs} />
          {runError && <Notice kind="error">{runError}</Notice>}
          <SecondaryButton onClick={() => abortRef.current?.abort()}>Stop</SecondaryButton>
          <p className="text-xs text-gray-500">Keep this tab open until generation finishes.</p>
        </div>
      </Card>
    );
  }

  // The first thing still missing before generation can start (shown in the floating bar).
  const missingSubtopics = selectedRows.filter((row) => !row.subtopic).map((row) => row.page.page_number);
  const blocker = !prepared
    ? 'Upload a PDF to start.'
    : !topic.trim()
      ? 'Enter the global topic (Paper details, above).'
      : !selectedRows.length
        ? 'Select at least one page.'
        : missingSubtopics.length
          ? `Enter a sub-topic for page ${missingSubtopics.slice(0, 5).join(', ')}${missingSubtopics.length > 5 ? '…' : ''}.`
          : requestedTotal > config.max_total_questions
            ? `Too many questions: ${requestedTotal} requested, the maximum per run is ${config.max_total_questions}.`
            : !providerReady
              ? 'Choose the AI model (Advanced settings, above).'
              : null;

  const setAllSelected = (selected: boolean) =>
    setSettings((previous) => Object.fromEntries(Object.entries(previous).map(([page, setting]) => [page, { ...setting, selected }])));
  const applyToSelected = (patch: Partial<PageSetting>) =>
    setSettings((previous) =>
      Object.fromEntries(Object.entries(previous).map(([page, setting]) => [page, setting.selected ? { ...setting, ...patch } : setting])),
    );

  return (
    <div className="min-w-0 space-y-6">
      <Panel>
        <PanelSection icon={ICONS.doc} title="Paper details">
          <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-12">
            <div className="sm:col-span-2 lg:col-span-6"><TextInput label="Global topic" value={topic} onChange={setTopic} placeholder="Example: Animal tissues" /></div>
            <div className="lg:col-span-3"><Select label="Exam mode" value={examMode} options={config.exam_modes} onChange={setExamMode} /></div>
            <div className="lg:col-span-3"><TextInput label="Grade" value={grade} onChange={setGrade} /></div>
            <div className="lg:col-span-4"><Select label="Subject" value={subject} options={config.subjects} onChange={setSubject} /></div>
            <div className="lg:col-span-4"><Select label="Question type" value={questionType} options={config.question_types} onChange={setQuestionType} /></div>
            <div className="sm:col-span-2 lg:col-span-4"><Select label="Difficulty mix" value={difficulty} options={config.difficulty_mixes} onChange={setDifficulty} /></div>
          </div>
          <div className="mt-4 space-y-3 empty:hidden">
            {examMode === 'NEET' && subject === 'Mathematics' && <Notice kind="warning">Mathematics is not a standard NEET subject.</Notice>}
            {examMode.startsWith('JEE') && subject === 'Biology' && <Notice kind="warning">Biology is not a standard JEE subject.</Notice>}
          </div>
        </PanelSection>

        <PanelSection icon={ICONS.upload} title={`Upload a PDF (maximum ${config.max_pdf_pages} pages)`}>
          <div className="space-y-4">
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => {
                const chosen = e.target.files?.[0] || null;
                preparedFor.current = '';
                setPrepared(null);
                setSettings({});
                setFile(chosen);
              }}
              className={fileInputCls}
              aria-label="Choose a PDF"
            />
            <Checkbox
              label={<span className="inline-flex items-center gap-1.5"><Svg d={ICONS.bolt} className="h-4 w-4 text-amber-300" /> Skip page image previews for faster loading</span>}
              checked={skipPreviews}
              onChange={setSkipPreviews}
            />
            {preparing && (
              <BusyPanel
                className="mt-1"
                title="Reading the PDF — please wait"
                detail="Reading the text and finding the figures on every page. Usually 10–60 seconds; longer for big or scanned PDFs, or if the service was asleep."
              />
            )}
            {prepareError && <Notice kind="error">{prepareError}</Notice>}
            {!prepared && !preparing && (
              <p className="rounded-xl bg-amber-400/[0.05] px-4 py-3 text-center text-sm font-medium text-amber-300 ring-1 ring-inset ring-amber-400/20">{blocker}</p>
            )}
          </div>
        </PanelSection>

        <div className="flex flex-wrap items-start justify-between gap-4 p-5 sm:px-6">
          {/* Rarely changed: folded away, opened automatically if the model still needs choosing. */}
          <details className="group min-w-0 flex-[1_1_18rem] rounded-xl bg-black/20 ring-1 ring-inset ring-white/10 sm:max-w-md open:max-w-none open:basis-full light:bg-gray-950 light:ring-gray-700" open={!providerReady}>
            <summary className="flex h-12 cursor-pointer list-none items-center gap-3 rounded-xl px-3.5 text-sm font-bold text-gray-200 outline-none transition hover:text-white focus-visible:ring-2 focus-visible:ring-emerald-400/60 [&::-webkit-details-marker]:hidden">
              <IconTile icon={ICONS.sliders} tone="slate" className="h-7 w-7" />
              Advanced settings
              <span className="ml-auto truncate text-xs font-medium text-gray-400 group-open:hidden">
                {model ? `Model: ${model}` : 'AI model, figures'}
              </span>
              <Svg d={ICONS.chevronDown} className="h-4 w-4 text-gray-500 transition-transform group-open:ml-auto group-open:rotate-180" />
            </summary>
          <div className="grid gap-5 border-t border-white/[0.07] p-4 lg:grid-cols-2 light:border-gray-700">
            <ProviderPicker
              providers={config.providers}
              provider={provider}
              model={model}
              onChange={(nextProvider, nextModel) => {
                setProvider(nextProvider);
                setModel(nextModel);
              }}
            />
            <div className="space-y-4">
              <Select
                label="Figure image size in the Word file"
                value={sizePreset}
                options={config.figure_size_presets}
                onChange={setSizePreset}
                hint="Every figure is compressed to stay within this size per image."
              />
              <Select
                label="Labels on figure images"
                value={labelMode}
                options={config.figure_label_modes}
                onChange={setLabelMode}
                hint="Printed part names, panel letters, figure numbers and captions are never shown."
              />
              <Checkbox label="Let the AI see the selected figures (vision models only)" checked={sendFigures} onChange={setSendFigures} />
            </div>
          </div>
          </details>
          {/* Once the pages are listed below, this button moves to the bar that stays in view. */}
          {!prepared && (
            <PrimaryButton className="!h-12 w-full sm:ml-auto sm:w-72" disabled={!canStart} onClick={start}>
              <Svg d={ICONS.rocket} className="h-5 w-5" /> Generate question bank
            </PrimaryButton>
          )}
        </div>
      </Panel>

      {prepared && (
        <div>
          <h3 className="text-lg font-bold text-white mb-1">Choose pages</h3>
          <p className="text-sm text-gray-400 mb-3">
            Tick the pages to use, then set how many questions and a sub-topic for each — or set them for all selected pages at once.
          </p>
          <BulkBar
            total={prepared.pages.length}
            selected={selectedRows.length}
            onSelectAll={() => setAllSelected(true)}
            onSelectNone={() => setAllSelected(false)}
            onApply={applyToSelected}
            maxQuestions={config.max_total_questions}
          />
          <div className="space-y-4 mt-4">
            {prepared.pages.map((page) => (
              <PageCard
                key={page.page_number}
                page={page}
                setting={settings[page.page_number]}
                maxQuestions={config.max_total_questions}
                skipPreviews={skipPreviews}
                onChange={(patch) => updatePage(page.page_number, patch)}
              />
            ))}
          </div>
        </div>
      )}

      <PageLogs logs={logs} />
      {runError && <Notice kind="error">{runError}</Notice>}

      {/* Always in view at the bottom: what's selected, what's missing, and the Generate button. */}
      {prepared && (
        <div className="form-action-bar sticky bottom-4 z-20 flex flex-col gap-3 rounded-2xl p-3 pl-5 backdrop-blur-xl sm:-mx-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-sm text-gray-300">
              <b className="text-white">{selectedRows.length}</b> of {prepared.page_count} pages ·{' '}
              <b className={requestedTotal > config.max_total_questions ? 'text-rose-300' : 'text-green-400'}>{requestedTotal}</b> /{' '}
              {config.max_total_questions} questions
            </p>
            <p className={`text-xs ${blocker ? 'text-amber-300' : 'text-green-400'}`}>{blocker || 'Ready — everything is set.'}</p>
          </div>
          <PrimaryButton className="!h-12 sm:w-72" disabled={!canStart} onClick={start}>
              <Svg d={ICONS.rocket} className="h-5 w-5" /> Generate question bank
            </PrimaryButton>
        </div>
      )}
    </div>
  );
};

// Bulk actions for long PDFs: select all/none, and set the question count or sub-topic
// for every selected page in one go.
const BulkBar: React.FC<{
  total: number;
  selected: number;
  maxQuestions: number;
  onSelectAll: () => void;
  onSelectNone: () => void;
  onApply: (patch: Partial<PageSetting>) => void;
}> = ({ total, selected, maxQuestions, onSelectAll, onSelectNone, onApply }) => {
  const [count, setCount] = useState('4');
  const [subtopic, setSubtopic] = useState('');
  const field = 'h-9 rounded-lg border border-gray-700 bg-gray-900 px-3 text-sm text-white outline-none focus:border-green-500';
  const small = 'h-9 rounded-lg border border-gray-700 bg-gray-800 px-3 text-xs font-bold text-gray-200 hover:border-gray-500 disabled:opacity-40';

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-gray-700/80 bg-gray-800/40 light:bg-paper p-3 xl:flex-row xl:flex-wrap xl:items-center">
      <div className="flex items-center gap-2">
        <span className="text-xs text-gray-400">
          <b className="text-white">{selected}</b>/{total} selected
        </span>
        <button type="button" className={small} onClick={onSelectAll}>
          Select all
        </button>
        <button type="button" className={small} onClick={onSelectNone}>
          None
        </button>
      </div>
      <div className="flex items-center gap-2">
        <input
          type="number"
          min={1}
          max={maxQuestions}
          value={count}
          onChange={(e) => setCount(e.target.value)}
          className={`${field} w-20`}
          aria-label="Questions per selected page"
        />
        <button
          type="button"
          className={small}
          disabled={!selected || !(Number(count) >= 1)}
          onClick={() => onApply({ count: Math.min(maxQuestions, Math.max(1, Math.floor(Number(count)))) })}
        >
          Set questions for selected
        </button>
      </div>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <input
          value={subtopic}
          onChange={(e) => setSubtopic(e.target.value)}
          placeholder="Sub-topic for selected pages"
          className={`${field} min-w-0 flex-1`}
          aria-label="Sub-topic for selected pages"
        />
        <button type="button" className={small} disabled={!selected || !subtopic.trim()} onClick={() => onApply({ subtopic: subtopic.trim() })}>
          Apply
        </button>
      </div>
    </div>
  );
};

const PageLogs: React.FC<{ logs: PageLog[] }> = ({ logs }) => (
  <>
    {logs.map((log) => (
      <div key={log.page_number} className="space-y-2">
        {log.messages.map((message, index) => (
          <Notice key={index} kind={message.kind}>
            {message.text}
          </Notice>
        ))}
        {log.rejected.length > 0 && (
          <details className="bg-gray-800/40 light:bg-paper border border-gray-700 rounded-xl px-4 py-2 text-sm text-gray-300">
            <summary className="cursor-pointer">Skipped items — page {log.page_number}</summary>
            <p className="text-xs text-gray-500 mt-2">
              These items had nothing usable to include (empty or unparseable) — everything else the model produced is in the
              document, flagged for review rather than dropped.
            </p>
            <ul className="list-disc ml-5 mt-2 space-y-1">
              {log.rejected.map((reason, index) => (
                <li key={index}>{reason}</li>
              ))}
            </ul>
          </details>
        )}
      </div>
    ))}
  </>
);

const PageCard: React.FC<{
  page: PreparedPage;
  setting?: PageSetting;
  maxQuestions: number;
  skipPreviews: boolean;
  onChange: (patch: Partial<PageSetting>) => void;
}> = ({ page, setting, maxQuestions, skipPreviews, onChange }) => {
  if (!setting) return null;
  const effective = Math.max(setting.count || 1, setting.figures.length);
  const toggleFigure = (index: number, checked: boolean) =>
    onChange({ figures: checked ? [...setting.figures, index].sort((a, b) => a - b) : setting.figures.filter((i) => i !== index) });

  return (
    <div className="bg-gray-800/40 light:bg-paper border border-gray-700/80 rounded-2xl p-5 grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1.85fr)] gap-6">
      <div>
        <h4 className="font-bold text-white mb-2">Page {page.page_number} preview</h4>
        {page.preview ? (
          <img src={page.preview} alt={`Page ${page.page_number}`} className="w-full rounded-lg border border-gray-700 bg-[#ffffff]" />
        ) : (
          <p className="text-xs text-gray-500">
            {skipPreviews ? "Preview skipped for faster loading — the page's text is still fully available for generation." : 'This page could not be rendered.'}
          </p>
        )}
      </div>

      <div className="space-y-4 min-w-0">
        <Checkbox label={<b>Use page {page.page_number}</b>} checked={setting.selected} onChange={(selected) => onChange({ selected })} />
        <TextInput
          label="Questions for this page"
          type="number"
          min={1}
          max={maxQuestions}
          value={String(setting.count)}
          onChange={(value) => onChange({ count: Math.min(maxQuestions, Math.max(1, parseInt(value, 10) || 1)) })}
        />
        <TextInput
          label="Sub-topic for this page"
          value={setting.subtopic}
          onChange={(subtopic) => onChange({ subtopic })}
          placeholder="Example: Mechanism of double fertilisation"
        />

        {page.figures.length > 0 ? (
          <div className="border border-gray-700 rounded-xl p-4 bg-gray-900/40">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-sm font-bold text-gray-200">
                {page.figures.length} figure(s) found on page {page.page_number} — tick the ones to use
              </span>
              <div className="flex gap-2">
                <SecondaryButton className="!py-1.5 text-xs" onClick={() => onChange({ figures: page.figures.map((f) => f.index) })}>
                  Select all
                </SecondaryButton>
                <SecondaryButton className="!py-1.5 text-xs" onClick={() => onChange({ figures: [] })}>
                  Clear
                </SecondaryButton>
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {page.figures.map((figure) => (
                <div key={figure.index} className="bg-[#ffffff] rounded-lg p-2 flex flex-col">
                  <img src={figure.image} alt={`Figure ${figure.index}`} className="w-full h-32 object-contain" />
                  <p className="text-[11px] text-[#4b5563] mt-1">
                    Figure {figure.index} · {figure.size_kb} KB{figure.details ? ` · ${figure.details}` : ''}
                  </p>
                  <label className="flex items-center gap-2 text-xs font-bold text-[#1f2937] mt-1 cursor-pointer">
                    <input
                      type="checkbox"
                      className="accent-green-600"
                      checked={setting.figures.includes(figure.index)}
                      onChange={(e) => toggleFigure(figure.index, e.target.checked)}
                    />
                    Use figure {figure.index}
                  </label>
                </div>
              ))}
            </div>
            {setting.figures.length > 0 && (
              <div className="mt-3">
                <Notice kind="success">
                  {setting.figures.length} of {page.figures.length} figure(s) selected — one question will be framed from each, with
                  the figure placed inside that question.
                </Notice>
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-gray-500">
            {page.figures_skipped
              ? "This page's figures were too large for the server to process, so they were skipped — the page's text can still be used."
              : 'No figures found on this page.'}
          </p>
        )}

        {effective > setting.count && (
          <Notice kind="info">Questions for this page raised to {effective} so every selected figure gets its own question.</Notice>
        )}
        <p className="text-xs text-gray-500">
          {page.has_text ? `Extracted text: ${page.chars.toLocaleString()} characters` : '⚠️ No extractable text was found on this page.'}
        </p>
      </div>
    </div>
  );
};

export default GenerateFlow;
