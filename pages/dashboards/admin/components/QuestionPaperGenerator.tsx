import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Card, Chip, Field, ICONS, IconTile, PageHeader, SUBJECT_TILES, Svg, Toggle, dangerBtn, inputCls, primaryBtn, secondaryBtn } from '../../../../components/ui/admin';
import SelectMenu from '../../../../components/ui/SelectMenu';
import { CursorArrowRippleIcon, PrinterTile, Tile } from '../../../../components/appIcons';
import { supabase } from '../../../../services/supabase';
import { MCQ } from '../../../../types';
import { markersToHtml, RichMathText } from '../../../../utils/renderMath';
import {
  TrashIcon, AcademicCapIcon, ArrowLeftIcon, ArrowPathIcon, ArrowRightIcon, ChevronRightIcon, ClipboardDocumentListIcon, ClockIcon, DocumentTextIcon, DownloadIcon, EyeIcon, LockIcon, PlusIcon, UserIcon, XIcon,
} from '../../../../components/appIcons';
import ModalPortal from '../../../../components/ModalPortal';
import PaperQuestionReview from './paperGenerator/PaperQuestionReview';
import { useOngoingTask } from '../../../../contexts/BackgroundTasks';
import { saveAs } from 'file-saver';
const downloadBlob = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

// --- Type Definition for Offline Paper History ---
interface OfflinePaper {
  id: string;
  title: string;
  exam_date?: string; // NEW: Exam Date
  duration: number;
  total_marks: number;
  subject: string;
  grade: string;
  section?: string;
  assessment_type?: string;
  exam_type?: string;
  tracks_enabled?: boolean;
  subject_config?: any;
  question_allocations?: any; // NEW: Structured storage for cart
  question_ids: string[]; // Flat list maintained for legacy/download compatibility
  created_at: string;
  downloads: number;
  student_downloads?: number;
  teacher_downloads?: number;
  status?: string; // Tracks 'Draft' vs 'Finalized'
}

const ALL_SUBJECTS = ['Physics', 'Chemistry', 'Biology', 'Mathematics'];
const QUESTION_TYPE_OPTIONS = ['Multiple Choice', 'True/False'];
const DIFFICULTY_OPTIONS = ['Easy', 'Medium', 'Hard'];

type TabView = 'generator' | 'history';
type SubjectConfigType = Record<string, { track1: number | ''; track2: number | '' }>;
type AllocationsType = Record<string, { track1: string[]; track2: string[] }>;

/** Tick box used in the multi-select menus and topic lists (the row itself is the button). */
const Tick: React.FC<{ on: boolean }> = ({ on }) => (
  <span aria-hidden="true" className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md ring-1 ring-inset transition ${on ? 'bg-emerald-400 text-gray-950 ring-emerald-400 light:bg-atlas-primary light:text-on-accent light:ring-atlas-primary' : 'bg-black/25 ring-white/20 light:bg-paper light:ring-field-line/60'}`}>
    {on && <Svg d={ICONS.check} className="h-3.5 w-3.5" />}
  </span>
);

// --- Premium Reusable Multi-Select Dropdown Component ---
const MultiSelectDropdown = ({ 
  label, options, selected, setSelected, disabled = false 
}: { 
  label: string, options: string[], selected: string[], setSelected: React.Dispatch<React.SetStateAction<string[]>>, disabled?: boolean
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleToggle = (opt: string) => setSelected(prev => prev.includes(opt) ? prev.filter(x => x !== opt) : [...prev, opt]);

  return (
    <div className={`relative ${disabled ? 'pointer-events-none opacity-50' : ''}`} ref={dropdownRef} onKeyDown={e => { if (e.key === 'Escape') setIsOpen(false); }}>
      <Field label={label}>
        <button type="button" disabled={disabled} onClick={() => setIsOpen(!isOpen)} aria-haspopup="listbox" aria-expanded={isOpen} aria-label={`${label}: ${selected.length ? selected.join(', ') : 'All'}`} className={`${inputCls} flex items-center gap-3 text-left focus-visible:ring-2`}>
          <span className={`flex-1 truncate ${selected.length ? 'font-semibold text-white' : 'text-gray-400'}`}>{selected.length === 0 ? 'All' : selected.join(', ')}</span>
          <Svg d={ICONS.chevronDown} className={`h-4 w-4 text-gray-500 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
        </button>
      </Field>
      {isOpen && (
        <div role="listbox" aria-multiselectable="true" aria-label={label} className="absolute left-0 right-0 top-full z-50 mt-2 space-y-0.5 rounded-2xl bg-gray-900 p-1.5 shadow-2xl ring-1 ring-inset ring-white/10 animate-fade-in light:bg-paper light:ring-gray-700">
          {options.map(opt => {
            const isSelected = selected.includes(opt);
            return (
              <button type="button" role="option" aria-selected={isSelected} key={opt} onClick={() => handleToggle(opt)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm outline-none transition hover:bg-white/[0.05] focus-visible:bg-white/[0.05] light:hover:bg-brand-pale light:focus-visible:bg-brand-pale">
                <Tick on={isSelected} />
                <span className={isSelected ? 'font-semibold text-white light:text-brand-deep' : 'text-gray-300'}>{opt}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

const GRADES = ['10', '11', '12'].map(value => ({ value, label: `Grade ${value}` }));
const ASSESSMENT_TYPES = [{ value: 'Assignment', label: 'Assignment' }, { value: 'Test', label: 'Competitive Test' }];
const EXAM_PATTERNS = [
  { value: 'NEET', label: 'NEET' }, { value: 'JEE', label: 'JEE Main' },
  { value: 'KCET-Eng', label: 'KCET (Engineering)' }, { value: 'KCET-Agri', label: 'KCET (Agriculture)' },
];
const blueBtn = 'inline-flex h-12 items-center justify-center gap-2.5 rounded-xl bg-gradient-to-b from-blue-500 to-blue-600 px-8 text-[15px] font-bold text-on-accent shadow-[0_14px_32px_-12px_rgba(37,99,235,0.9),inset_0_1px_0_rgba(255,255,255,0.25)] outline-none transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-blue-300/70 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none';
/** Easy / Medium / Hard: the same three colours wherever difficulty is set. */
const LEVELS = [
  { key: 'easy', label: 'Easy', text: 'text-emerald-300', bar: 'bg-emerald-400', accent: 'accent-emerald-500' },
  { key: 'medium', label: 'Medium', text: 'text-amber-300', bar: 'bg-amber-400', accent: 'accent-amber-500' },
  { key: 'hard', label: 'Hard', text: 'text-rose-300', bar: 'bg-rose-400', accent: 'accent-rose-500' },
] as const;
type Track = 'track1' | 'track2';
/** Sentence-style labels for the exam details form. */
const plainLabels = '[&>div>span]:!text-[13px] [&>div>span]:!font-semibold [&>div>span]:!normal-case [&>div>span]:!tracking-normal [&>div>span]:!text-gray-200';
const countCls = `${inputCls} !w-20 !px-2 text-center text-base font-bold tabular-nums`;

const QuestionPaperGenerator: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabView>('generator');
  useEffect(() => { setMessage(null); }, [activeTab]);
  const saveDraftRef = useRef<HTMLButtonElement>(null);

  // --- FLOW STATES ---
  const [creationStep, setCreationStep] = useState<1 | 2>(1);
  const [draftPaperId, setDraftPaperId] = useState<string | null>(null);

  const [examName, setExamName] = useState('');
  const [examDate, setExamDate] = useState('');
  const [grade, setGrade] = useState('');
  const [section, setSection] = useState('');
  const [assessmentType, setAssessmentType] = useState<'Assignment' | 'Test'>('Assignment');
  const [examType, setExamType] = useState('');
  const [duration, setDuration] = useState<number | string>(60);

  const [tracksEnabled, setTracksEnabled] = useState(false);
  const [subjectConfig, setSubjectConfig] = useState<SubjectConfigType>({});

  // --- ITERATIVE CART STATES ---
  const [questionAllocations, setQuestionAllocations] = useState<AllocationsType>({});
  const [currentTarget, setCurrentTarget] = useState<string | null>(null); // e.g., "Physics|track1"
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [fullDraftQuestions, setFullDraftQuestions] = useState<MCQ[]>([]);
  const [loadingFullDraft, setLoadingFullDraft] = useState(false);

  // --- Filter States ---
  const [selectedGrades, setSelectedGrades] = useState<string[]>([]);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [selectedDifficulties, setSelectedDifficulties] = useState<string[]>([]);
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [selectedSubTopics, setSelectedSubTopics] = useState<string[]>([]);

  const [topicSearch, setTopicSearch] = useState('');
  const [subTopicSearch, setSubTopicSearch] = useState('');
  const [subTopicConfig, setSubTopicConfig] = useState<Record<string, { easy: string; medium: string; hard: string }>>({});

  const [useDistribution, setUseDistribution] = useState(false);
  const [easyPercent, setEasyPercent] = useState(50);
  const [mediumPercent, setMediumPercent] = useState(30);
  const [hardPercent, setHardPercent] = useState(20);

  const [metadataPool, setMetadataPool] = useState<any[]>([]);
  const [loadingPool, setLoadingPool] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [downloadingPDF, setDownloadingPDF] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [generatedPaper, setGeneratedPaper] = useState<MCQ[]>([]); // "Stash" of pending items
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  // --- History & Modal States ---
  const [paperHistory, setPaperHistory] = useState<OfflinePaper[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyQuestionsOpen, setHistoryQuestionsOpen] = useState(false);
  const [historyActivePaper, setHistoryActivePaper] = useState<OfflinePaper | null>(null);
  const [historyQuestions, setHistoryQuestions] = useState<MCQ[]>([]);
  const [loadingHistoryQuestions, setLoadingHistoryQuestions] = useState(false);
  const [historyQuestionsError, setHistoryQuestionsError] = useState<string | null>(null);

  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [downloadType, setDownloadType] = useState<'student' | 'teacher'>('student');
  const [downloadData, setDownloadData] = useState<{ questions: MCQ[], title: string, duration: number, subject: string, paperId?: string } | null>(null);
  const [formatModalOpen, setFormatModalOpen] = useState(false);
  const [selectedFormat, setSelectedFormat] = useState<'pdf' | 'docx'>('pdf');

  // --- COMPUTED TARGET METRICS ---
  const targetSubj = currentTarget?.split('|')[0] || '';
  const targetTrck = (currentTarget?.split('|')[1] as 'track1' | 'track2') || 'track1';
  const currentBucketQuota = currentTarget ? (Number(subjectConfig[targetSubj]?.[targetTrck]) || 0) : 0;
  const currentBucketFilled = currentTarget ? (questionAllocations[targetSubj]?.[targetTrck]?.length || 0) : 0;
  const remainingInBucket = currentBucketQuota - currentBucketFilled;

  const totalQuestionsNeeded = Object.values(subjectConfig).reduce((sum, c) => sum + (Number(c.track1) || 0) + (tracksEnabled ? (Number(c.track2) || 0) : 0), 0);
  const totalQuestionsFilled = Object.values(questionAllocations).reduce((sum, c) => sum + (c.track1?.length || 0) + (tracksEnabled ? (c.track2?.length || 0) : 0), 0);
  /** "Physics", or "Physics · Track 2" when the paper has tracks. */
  const targetLabel = (subj: string, track: Track) => (tracksEnabled ? `${subj} · Track ${track === 'track2' ? 2 : 1}` : subj);
  /** Every subject (and track) that needs questions, in paper order. */
  const targets = Object.keys(subjectConfig).flatMap(subj =>
    (tracksEnabled ? ['track1', 'track2'] as Track[] : ['track1'] as Track[])
      .map(track => ({ id: `${subj}|${track}`, subj, track, need: Number(subjectConfig[subj][track]) || 0, filled: questionAllocations[subj]?.[track]?.length || 0 }))
      .filter(target => target.need > 0));
  const nextTarget = targets.find(target => target.id !== currentTarget && target.filled < target.need);

  /** Topics belong to one subject and picked questions to one target, so neither may carry over. */
  const clearPicker = () => {
    setGeneratedPaper([]);
    setSelectedTopics([]); setSelectedSubTopics([]); setSubTopicConfig({});
    setTopicSearch(''); setSubTopicSearch('');
  };

  const chooseTarget = (id: string) => {
    if (id === currentTarget) return;
    if (generatedPaper.length > 0 && !window.confirm(`${generatedPaper.length} picked question(s) for ${targetLabel(targetSubj, targetTrck)} have not been added yet. Switch and discard them?`)) return;
    setMessage(null);
    if (id.split('|')[0] !== targetSubj) clearPicker();
    else setGeneratedPaper([]);
    setCurrentTarget(id);
  };

  // Bring freshly picked questions into view: they appear below the filters.
  const pickedRef = useRef<HTMLDivElement>(null);
  const hasPicked = generatedPaper.length > 0;
  useEffect(() => {
    if (hasPicked) pickedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hasPicked]);

  const isDraftComplete = totalQuestionsNeeded > 0 && totalQuestionsFilled === totalQuestionsNeeded;

  // Background-task status: a paper being built (or an exam being set up) is work in progress.
  const examLabel = `Question paper${examName.trim() ? ` · ${examName.trim()}` : ''}`;
  useOngoingTask('paper', creationStep === 2 && draftPaperId
    ? {
        label: examLabel,
        busy: generating || saving || downloadingPDF,
        detail: generating ? 'Generating questions…'
          : saving ? 'Saving to the draft…'
          : downloadingPDF ? 'Preparing the download…'
          : generatedPaper.length > 0 ? `${generatedPaper.length} generated question${generatedPaper.length === 1 ? '' : 's'} waiting for review`
          : `${totalQuestionsFilled} of ${totalQuestionsNeeded} questions added`,
      }
    : creationStep === 1 && examName.trim()
      ? { label: examLabel, detail: 'Setting up the exam details' }
      : null);

  const distributionTotal = easyPercent + mediumPercent + hardPercent;
  const isDistributionValid = distributionTotal === 100;
  const mix: Record<'easy' | 'medium' | 'hard', [number, React.Dispatch<React.SetStateAction<number>>]> = {
    easy: [easyPercent, setEasyPercent], medium: [mediumPercent, setMediumPercent], hard: [hardPercent, setHardPercent],
  };
  const safeDuration = Number(duration) || 0;

  const requestedSpecificQuestions = selectedSubTopics.reduce((acc, sub) => {
    const config = subTopicConfig[sub];
    if (!config) return acc;
    return acc + (parseInt(config.easy) || 0) + (parseInt(config.medium) || 0) + (parseInt(config.hard) || 0);
  }, 0);

  // --- STEP 1: AUTO-FILL SUBJECT CONFIG LOGIC ---
  useEffect(() => {
    if (assessmentType === 'Assignment') {
      setExamType('');
      setSubjectConfig({ Physics: { track1: 10, track2: 0 }, Chemistry: { track1: 10, track2: 0 }, Biology: { track1: 10, track2: 0 }, Mathematics: { track1: 10, track2: 0 }});
    } else if (assessmentType === 'Test') {
      if (examType === 'NEET') { setSubjectConfig({ Physics: { track1: 45, track2: 0 }, Chemistry: { track1: 45, track2: 0 }, Biology: { track1: 90, track2: 0 } }); setDuration(180); } 
      else if (examType === 'JEE') { setSubjectConfig({ Physics: { track1: 30, track2: 0 }, Chemistry: { track1: 30, track2: 0 }, Mathematics: { track1: 30, track2: 0 } }); setDuration(180); } 
      else if (examType === 'KCET-Eng') { setSubjectConfig({ Physics: { track1: 60, track2: 0 }, Chemistry: { track1: 60, track2: 0 }, Mathematics: { track1: 60, track2: 0 } }); setDuration(240); } 
      else if (examType === 'KCET-Agri') { setSubjectConfig({ Physics: { track1: 60, track2: 0 }, Chemistry: { track1: 60, track2: 0 }, Biology: { track1: 60, track2: 0 } }); setDuration(240); } 
      else { setSubjectConfig({}); }
    }
  }, [examType, assessmentType]);

  const updateSubjectTrack = (subject: string, track: 'track1' | 'track2', val: string) => {
    const num = val === '' ? '' : parseInt(val, 10);
    setSubjectConfig(prev => ({ ...prev, [subject]: { ...prev[subject], [track]: num } }));
  };

  // --- STEP 1 -> STEP 2 (SAVE DRAFT) ---
  const handleCreateExamProceed = async () => {
    if (!examName.trim()) return setMessage({ type: 'error', text: 'Exam Name is required.' });
    if (!examDate) return setMessage({ type: 'error', text: 'Exam Date is required.' });
    if (!grade) return setMessage({ type: 'error', text: 'Please select a Grade.' });
    if (totalQuestionsNeeded < 1) return setMessage({ type: 'error', text: 'Please allocate questions to at least one subject.' });
    if (!safeDuration || safeDuration < 1) return setMessage({ type: 'error', text: 'Valid Duration is required.' });
    
    setMessage(null); setSaving(true);
    
    try {
      await supabase.auth.refreshSession();
      const initialAllocations: AllocationsType = {};
      Object.keys(subjectConfig).forEach(subj => { initialAllocations[subj] = { track1: [], track2: [] }; });

      const payload = {
        title: examName,
        exam_date: examDate,
        duration: safeDuration,
        grade: grade,
        section: section,
        assessment_type: assessmentType,
        exam_type: assessmentType === 'Test' ? examType : null,
        tracks_enabled: tracksEnabled,
        subject_config: subjectConfig,
        question_allocations: initialAllocations,
        question_ids: [], 
        total_marks: 0,
        downloads: 0,
        student_downloads: 0,
        teacher_downloads: 0,
        subject: Object.keys(subjectConfig).join(', '),
        status: 'Draft' 
      };

      const { data, error } = await supabase.from('offline_papers').insert([payload]).select('id').single();
      
      if (error) throw new Error(error.message);
      
      if (data) {
        setDraftPaperId(data.id);
        clearPicker();
        setQuestionAllocations(initialAllocations);
        setSelectedGrades([grade]); 
        setCreationStep(2);
        
        // Auto-select first target
        const firstSubj = Object.keys(subjectConfig)[0];
        if (firstSubj) setCurrentTarget(`${firstSubj}|track1`);
        
        setMessage({ type: 'success', text: 'Draft saved. Choose a subject and add its questions.' });
      }
    } catch (err: any) { setMessage({ type: 'error', text: `Failed to create exam: ${err.message}` }); } 
    finally { setSaving(false); }
  };

  // --- RESUME DRAFT LOGIC ---
  const handleResumeDraft = (paper: OfflinePaper) => {
    setDraftPaperId(paper.id);
    clearPicker();
    setExamName(paper.title);
    setExamDate(paper.exam_date || '');
    setDuration(paper.duration);
    setGrade(paper.grade);
    setSection(paper.section || '');
    setAssessmentType((paper.assessment_type as 'Assignment' | 'Test') || 'Assignment');
    if (paper.exam_type) setExamType(paper.exam_type);
    setTracksEnabled(paper.tracks_enabled || false);
    if (paper.subject_config) setSubjectConfig(paper.subject_config);
    if (paper.question_allocations) setQuestionAllocations(paper.question_allocations);
    else {
      // Fallback if older draft has no allocations
      const init: AllocationsType = {};
      Object.keys(paper.subject_config || {}).forEach(s => init[s] = {track1: [], track2: []});
      setQuestionAllocations(init);
    }
    
    setSelectedGrades([paper.grade]);
    setCreationStep(2);
    setActiveTab('generator');
    
    // Auto-select first incomplete target
    let foundTarget = false;
    for (const subj of Object.keys(paper.subject_config || {})) {
      if ((paper.question_allocations?.[subj]?.track1?.length || 0) < (paper.subject_config[subj]?.track1 || 0)) { setCurrentTarget(`${subj}|track1`); foundTarget = true; break; }
      if (paper.tracks_enabled && (paper.question_allocations?.[subj]?.track2?.length || 0) < (paper.subject_config[subj]?.track2 || 0)) { setCurrentTarget(`${subj}|track2`); foundTarget = true; break; }
    }
    if (!foundTarget && Object.keys(paper.subject_config || {}).length > 0) setCurrentTarget(`${Object.keys(paper.subject_config || {})[0]}|track1`);
    
    setMessage({ type: 'success', text: `Resumed Draft: ${paper.title}.` });
  };

  // --- METADATA FETCHING (Step 2) ---
  useEffect(() => {
    const fetchPool = async () => {
      setLoadingPool(true);
      try {
        let query = supabase.from('mcqs').select('id, subject, topic, sub_topic, difficulty').eq('isFlagged', false).limit(10000);
        if (selectedGrades.length > 0) query = query.in('grade', selectedGrades);
        if (selectedTypes.length > 0) query = query.in('type', selectedTypes);
        // Force pool to only load matching subject to currentTarget
        if (targetSubj) query = query.eq('subject', targetSubj);
        
        const { data, error } = await query;
        if (error) throw error;
        if (data) setMetadataPool(data);
      } catch (err) { console.error('Error fetching metadata pool:', err); } 
      finally { setLoadingPool(false); }
    };
    if (creationStep === 2 && targetSubj) fetchPool();
  }, [selectedGrades, selectedTypes, creationStep, targetSubj]);

  const availableTopicsMap = useMemo(() => {
    const map: Record<string, { count: number, subject: string }> = {};
    metadataPool.forEach(q => {
      if (q.topic) {
        if (!map[q.topic]) map[q.topic] = { count: 0, subject: q.subject };
        map[q.topic].count += 1;
      }
    });
    return map;
  }, [metadataPool]);

  const availableSubTopicsMap = useMemo(() => {
    const map: Record<string, { total: number, easy: number, medium: number, hard: number, subject: string, topic: string }> = {};
    metadataPool.filter(q => selectedTopics.includes(q.topic)).forEach(q => {
        if (q.sub_topic) {
          if (!map[q.sub_topic]) map[q.sub_topic] = { total: 0, easy: 0, medium: 0, hard: 0, subject: q.subject, topic: q.topic };
          map[q.sub_topic].total += 1;
          if (q.difficulty === 'Easy') map[q.sub_topic].easy += 1;
          else if (q.difficulty === 'Medium') map[q.sub_topic].medium += 1;
          else if (q.difficulty === 'Hard') map[q.sub_topic].hard += 1;
        }
      });
    return map;
  }, [metadataPool, selectedTopics]);

  const availableTopics = useMemo(() => Object.keys(availableTopicsMap).sort((a, b) => a.localeCompare(b)), [availableTopicsMap]);
  const availableSubTopics = useMemo(() => Object.keys(availableSubTopicsMap).sort((a, b) => a.localeCompare(b)), [availableSubTopicsMap]);

  // --- HISTORY LOGIC ---
  const fetchHistory = async () => {
    setLoadingHistory(true);
    try {
      const { data, error } = await supabase.from('offline_papers').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      if (data) {
        const mappedData: OfflinePaper[] = data.map(paper => ({
          ...paper, student_downloads: paper.student_downloads || 0, teacher_downloads: paper.teacher_downloads || 0
        }));
        setPaperHistory(mappedData);
      }
    } catch (err) { console.error('Error fetching history:', err); setMessage({ type: 'error', text: 'Failed to load paper history.' }); } 
    finally { setLoadingHistory(false); }
  };

  useEffect(() => { if (activeTab === 'history') fetchHistory(); }, [activeTab]);

  // --- QUESTION GENERATION LOGIC (ITERATIVE STASH) ---
  const handleGenerate = async () => {
    setMessage(null); setGeneratedPaper([]);

    if (!currentTarget) return setMessage({ type: 'error', text: 'Choose a subject above first.' });
    if (remainingInBucket <= 0) return setMessage({ type: 'error', text: 'This subject already has all its questions.' });
    if (useDistribution && !isDistributionValid) return setMessage({ type: 'error', text: 'Difficulty percentages must add up to 100%.' });
    if (requestedSpecificQuestions > remainingInBucket) return setMessage({ type: 'error', text: `The sub-topic counts add up to more than the ${remainingInBucket} questions still needed.` });

    setGenerating(true);
    try {
      let query = supabase.from('mcqs').select('*').eq('isFlagged', false).eq('subject', targetSubj);

      if (selectedGrades.length > 0) query = query.in('grade', selectedGrades);
      if (selectedTypes.length > 0) query = query.in('type', selectedTypes);
      if (selectedTopics.length > 0) query = query.in('topic', selectedTopics);
      if (selectedSubTopics.length > 0) query = query.in('sub_topic', selectedSubTopics);
      if (!useDistribution && selectedDifficulties.length > 0) query = query.in('difficulty', selectedDifficulties);

      const { data, error } = await query;
      if (error) throw error;

      // Ensure we don't pick questions already in the entire draft (to prevent cross-track duplicates)
      const allUsedIds = new Set(Object.values(questionAllocations).flatMap(t => [...(t.track1 || []), ...(t.track2 || [])]));
      let pool = (data || []).filter(q => !allUsedIds.has(q.id));

      if (pool.length === 0) {
        setGenerating(false); return setMessage({ type: 'error', text: 'No fresh questions found matching your filters.' });
      }

      const shuffleArray = (arr: MCQ[]) => arr.sort(() => 0.5 - Math.random());
      let selectedQuestions: MCQ[] = [];

      for (const subTopic of selectedSubTopics) {
        const config = subTopicConfig[subTopic];
        if (config) {
          const pickSpecific = (diff: string, req: number) => {
            if (req === 0) return;
            const avail = pool.filter(q => q.sub_topic === subTopic && q.difficulty === diff);
            if (avail.length < req) throw new Error(`Not enough ${diff} questions for "${subTopic}". Required: ${req}, Available: ${avail.length}`);
            const picked = shuffleArray(avail).slice(0, req);
            selectedQuestions.push(...picked);
            pool = pool.filter(q => !picked.find(p => p.id === q.id)); 
          };
          pickSpecific('Easy', parseInt(config.easy) || 0); 
          pickSpecific('Medium', parseInt(config.medium) || 0); 
          pickSpecific('Hard', parseInt(config.hard) || 0);
        }
      }

      const remainingNeeded = remainingInBucket - selectedQuestions.length;
      if (remainingNeeded > 0) {
        if (useDistribution) {
          const eReq = Math.round((easyPercent / 100) * remainingNeeded);
          const mReq = Math.round((mediumPercent / 100) * remainingNeeded);
          const hReq = remainingNeeded - eReq - mReq; 

          const availE = pool.filter(q => q.difficulty === 'Easy');
          const availM = pool.filter(q => q.difficulty === 'Medium');
          const availH = pool.filter(q => q.difficulty === 'Hard');

          if (availE.length < eReq || availM.length < mReq || availH.length < hReq) {
            throw new Error(`Insufficient questions for distribution. Needed: ${remainingNeeded}. Required Easy:${eReq}, Medium:${mReq}, Hard:${hReq}.`);
          }

          selectedQuestions.push(...shuffleArray(availE).slice(0, eReq));
          selectedQuestions.push(...shuffleArray(availM).slice(0, mReq));
          selectedQuestions.push(...shuffleArray(availH).slice(0, hReq));
        } else {
          const shuffledPool = shuffleArray(pool);
          selectedQuestions.push(...shuffledPool.slice(0, Math.min(remainingNeeded, pool.length)));
        }
      }

      if (selectedQuestions.length > 0) {
        setGeneratedPaper(shuffleArray(selectedQuestions));
        setMessage({ type: 'success', text: `Found ${selectedQuestions.length} questions for ${targetLabel(targetSubj, targetTrck)}. Check them, then add them to the draft.` });
      }

    } catch (err: any) { setMessage({ type: 'error', text: err.message || 'Failed to generate paper.' }); } 
    finally { setGenerating(false); }
  };

  // --- ADD TO DRAFT BUCKET ---
  const handleAddToDraft = async () => {
    if (!currentTarget || generatedPaper.length === 0 || !draftPaperId) return;
    setSaving(true);
    try {
      await supabase.auth.refreshSession();
      const newIds = generatedPaper.map(q => q.id);
      
      const newAllocations = { ...questionAllocations };
      if (!newAllocations[targetSubj]) newAllocations[targetSubj] = { track1: [], track2: [] };
      newAllocations[targetSubj][targetTrck] = [...newAllocations[targetSubj][targetTrck], ...newIds];

      await supabase.from('offline_papers').update({ question_allocations: newAllocations }).eq('id', draftPaperId);
      
      setQuestionAllocations(newAllocations);
      setGeneratedPaper([]);
      setMessage({ type: 'success', text: `Added ${newIds.length} questions to ${targetLabel(targetSubj, targetTrck)}.` });
    } catch (err: any) { setMessage({ type: 'error', text: `Failed to add to draft: ${err.message}` }); }
    finally { setSaving(false); }
  };

  // --- REVIEW ACTIONS (pending list and final preview) ---
  /** Every question id already in the paper or waiting to be added. */
  const usedQuestionIds = () => new Set([
    ...Object.values(questionAllocations).flatMap(t => [...(t.track1 || []), ...(t.track2 || [])]),
    ...generatedPaper.map(q => q.id!),
  ]);

  /** A random unused question like `q`: same subject and difficulty, same topic when possible. */
  const findReplacement = async (q: MCQ): Promise<MCQ | null> => {
    const exclude = usedQuestionIds();
    const pick = async (withTopic: boolean) => {
      let query = supabase.from('mcqs').select('*').eq('isFlagged', false).eq('subject', q.subject).limit(300);
      if (q.difficulty) query = query.eq('difficulty', q.difficulty);
      if (withTopic && q.topic) query = query.eq('topic', q.topic);
      const { data, error } = await query;
      if (error) throw error;
      const candidates = (data || []).filter(c => !exclude.has(c.id));
      return candidates.length ? candidates[Math.floor(Math.random() * candidates.length)] as MCQ : null;
    };
    return (await pick(true)) || (q.topic ? await pick(false) : null);
  };

  const fetchQuestion = async (id: string): Promise<MCQ | null> => {
    const { data } = await supabase.from('mcqs').select('*').eq('id', id).maybeSingle();
    return (data as MCQ) || null;
  };

  const removePending = (index: number) => setGeneratedPaper(prev => prev.filter((_, i) => i !== index));

  const replacePending = async (index: number) => {
    try {
      const next = await findReplacement(generatedPaper[index]);
      if (!next) return setMessage({ type: 'error', text: 'No other unused question matches this one\'s subject and difficulty.' });
      setGeneratedPaper(prev => prev.map((q, i) => (i === index ? next : q)));
    } catch (err: any) { setMessage({ type: 'error', text: `Could not find a replacement: ${err.message}` }); }
  };

  const refreshPending = async (index: number) => {
    const fresh = await fetchQuestion(generatedPaper[index].id!);
    if (fresh) setGeneratedPaper(prev => prev.map((q, i) => (i === index ? fresh : q)));
  };

  /** Saves new allocations for the draft paper and keeps local state in step. */
  const saveAllocations = async (next: AllocationsType) => {
    await supabase.auth.refreshSession();
    const { error } = await supabase.from('offline_papers').update({ question_allocations: next }).eq('id', draftPaperId);
    if (error) throw error;
    setQuestionAllocations(next);
  };

  const bucketOf = (q: MCQ & { _trackContext?: string }): 'track1' | 'track2' => (q._trackContext === 'T2' ? 'track2' : 'track1');

  const removeFromDraft = async (q: MCQ & { _trackContext?: string }) => {
    const track = bucketOf(q);
    const next = { ...questionAllocations, [q.subject]: { ...questionAllocations[q.subject] } };
    next[q.subject][track] = (next[q.subject][track] || []).filter(id => id !== q.id);
    try {
      await saveAllocations(next);
      setFullDraftQuestions(prev => prev.filter(d => d !== q));
    } catch (err: any) { setMessage({ type: 'error', text: `Could not remove the question: ${err.message}` }); }
  };

  const replaceInDraft = async (q: MCQ & { _trackContext?: string }) => {
    try {
      const fresh = await findReplacement(q);
      if (!fresh) return setMessage({ type: 'error', text: 'No other unused question matches this one\'s subject and difficulty.' });
      const track = bucketOf(q);
      const next = { ...questionAllocations, [q.subject]: { ...questionAllocations[q.subject] } };
      next[q.subject][track] = (next[q.subject][track] || []).map(id => (id === q.id ? fresh.id! : id));
      await saveAllocations(next);
      setFullDraftQuestions(prev => prev.map(d => (d === q ? { ...fresh, _trackContext: q._trackContext } : d)));
    } catch (err: any) { setMessage({ type: 'error', text: `Could not replace the question: ${err.message}` }); }
  };

  const refreshInDraft = async (q: MCQ & { _trackContext?: string }) => {
    const fresh = await fetchQuestion(q.id!);
    if (fresh) setFullDraftQuestions(prev => prev.map(d => (d === q ? { ...fresh, _trackContext: q._trackContext } : d)));
  };

  const handleClearBucket = async (subj: string, track: 'track1' | 'track2') => {
    if (!window.confirm(`Clear all questions currently in ${targetLabel(subj, track)}?`)) return;
    try {
      await supabase.auth.refreshSession();
      const newAllocations = { ...questionAllocations };
      newAllocations[subj][track] = [];
      await supabase.from('offline_papers').update({ question_allocations: newAllocations }).eq('id', draftPaperId);
      setQuestionAllocations(newAllocations);
      if (targetSubj === subj && targetTrck === track) setGeneratedPaper([]); 
    } catch (err) { console.error(err); }
  };

  // --- FINAL PREVIEW MODAL ---
  const handleOpenReviewModal = async () => {
    setLoadingFullDraft(true); setReviewModalOpen(true);
    try {
      const allFlatIds: string[] = [];
      Object.keys(subjectConfig).forEach(subj => {
        allFlatIds.push(...(questionAllocations[subj]?.track1 || []));
        if (tracksEnabled) allFlatIds.push(...(questionAllocations[subj]?.track2 || []));
      });

      const { data, error } = await supabase.from('mcqs').select('*').in('id', allFlatIds);
      if (error) throw error;
      
      // Order strictly by how they are defined in allocations
      const orderedDraft: MCQ[] = [];
      Object.keys(subjectConfig).forEach(subj => {
        const t1 = questionAllocations[subj]?.track1 || [];
        t1.forEach(id => { const q = data.find(d => d.id === id); if(q) orderedDraft.push({...q, _trackContext: 'T1'}); });
        
        if (tracksEnabled) {
          const t2 = questionAllocations[subj]?.track2 || [];
          t2.forEach(id => { const q = data.find(d => d.id === id); if(q) orderedDraft.push({...q, _trackContext: 'T2'}); });
        }
      });
      setFullDraftQuestions(orderedDraft);
    } catch (err) { console.error(err); }
    finally { setLoadingFullDraft(false); }
  };

  // --- FINAL SAVE & LOCK EXAM ---
  const handleFinalizePaper = async () => {
    if (!draftPaperId) return;
    setSaving(true); setMessage(null);
    try {
      await supabase.auth.refreshSession();

      const flatIds = fullDraftQuestions.map(q => q.id);
      const totalMarks = fullDraftQuestions.reduce((sum, q) => sum + (q.marks || 1), 0);
      
      const payload = {
        question_ids: flatIds, 
        total_marks: totalMarks,
        status: 'Finalized' // Mark it as complete
      };
      
      const { error } = await supabase.from('offline_papers').update(payload).eq('id', draftPaperId);
      if (error) throw new Error(error.message);
      
      setMessage({ type: 'success', text: 'Exam Finalized & Locked! Moving to Database...' });
      setReviewModalOpen(false);
      setTimeout(() => { 
        setCreationStep(1); 
        setDraftPaperId(null);
        setExamName(''); 
        setExamDate('');
        setSection('');
        setMessage(null); 
        setActiveTab('history'); 
      }, 2500);
    } catch (err: any) {
      setMessage({ type: 'error', text: `Failed to finalize: ${err.message}` });
    } finally { setSaving(false); }
  };

  // ============ PDF / WORD EXPORT ============
  // Shared exporter: real formulas (Word equations / sharp images in the PDF) and the questions' images.
  const paperExportOptions = (questions: MCQ[], docTitle: string, docDuration: number, docSubject: string, copyType: 'student' | 'teacher') => ({
    title: copyType === 'teacher' ? `${docTitle} (Teacher Copy)` : docTitle,
    subtitleLines: [`Duration: ${docDuration} mins | Total Qs: ${questions.length}`, `Subject: ${docSubject}`],
    questions,
    withAnswers: copyType === 'teacher',
  });

  const generatePDFDocument = async (questions: MCQ[], docTitle: string, docDuration: number, docSubject: string, copyType: 'student' | 'teacher') => {
    const { buildPaperPdf } = await import('../../../../utils/math/paperExport');
    return buildPaperPdf(paperExportOptions(questions, docTitle, docDuration, docSubject, copyType));
  };

  const generateDOCXDocument = async (questions: MCQ[], docTitle: string, docDuration: number, docSubject: string, copyType: 'student' | 'teacher') => {
    const { buildPaperDocx } = await import('../../../../utils/math/paperExport');
    const blob = await buildPaperDocx(paperExportOptions(questions, docTitle, docDuration, docSubject, copyType));
    const fileNameSuffix = copyType === 'teacher' ? 'Teacher_Copy' : 'Student_Copy';
    saveAs(blob, `${docTitle.replace(/\s+/g, '_')}_${fileNameSuffix}_${new Date().toISOString().split('T')[0]}.docx`);
  };

  const extractOrderedQuestions = async (paper: OfflinePaper) => {
    const allIds: string[] = [];
    if (paper.question_allocations && Object.keys(paper.question_allocations).length > 0) {
      Object.keys(paper.subject_config || {}).forEach(subj => {
        allIds.push(...(paper.question_allocations[subj]?.track1 || []));
        if (paper.tracks_enabled) allIds.push(...(paper.question_allocations[subj]?.track2 || []));
      });
    } else { allIds.push(...(paper.question_ids || [])); } 

    const { data, error } = await supabase.from('mcqs').select('*').in('id', allIds);
    if (error) throw error;
    return allIds.map(id => data.find(q => q.id === id)).filter(Boolean) as MCQ[];
  };

  const handlePrepareHistoryDownload = async (paper: OfflinePaper) => {
    setDownloadingPDF(true); setMessage({ type: 'success', text: 'Preparing questions...' });
    try {
      const ordered = await extractOrderedQuestions(paper);
      setDownloadData({ questions: ordered, title: paper.title, duration: paper.duration, subject: paper.subject, paperId: paper.id });
      setDownloadType('student'); setDownloadModalOpen(true); setMessage(null);
    } catch (err: any) { setMessage({ type: 'error', text: err.message }); } 
    finally { setDownloadingPDF(false); }
  };

  const proceedToFormatSelection = () => { setDownloadModalOpen(false); setSelectedFormat('pdf'); setFormatModalOpen(true); };

  const executeDownload = async () => {
    if (!downloadData || exporting) return;
    setExporting(true);
    try {
      if (selectedFormat === 'pdf') {
        const pdfDoc = await generatePDFDocument(downloadData.questions, downloadData.title, downloadData.duration, downloadData.subject, downloadType);
        const fileNameSuffix = downloadType === 'teacher' ? 'Teacher_Copy' : 'Student_Copy';
        pdfDoc.save(`${downloadData.title.replace(/\s+/g, '_')}_${fileNameSuffix}_${new Date().toISOString().split('T')[0]}.pdf`);
      } else {
        await generateDOCXDocument(downloadData.questions, downloadData.title, downloadData.duration, downloadData.subject, downloadType);
      }

      if (downloadData.paperId) {
        const isTeacher = downloadType === 'teacher';
        const currentPaper = paperHistory.find(p => p.id === downloadData.paperId);
        let updatedStudentCount = currentPaper?.student_downloads || currentPaper?.downloads || 0;
        let updatedTeacherCount = currentPaper?.teacher_downloads || 0;

        if (isTeacher) updatedTeacherCount += 1;
        else updatedStudentCount += 1;
        
        setPaperHistory(prev => prev.map(p => p.id === downloadData.paperId ? { ...p, student_downloads: updatedStudentCount, teacher_downloads: updatedTeacherCount } : p));
        supabase.from('offline_papers').update(isTeacher ? { teacher_downloads: updatedTeacherCount } : { student_downloads: updatedStudentCount }).eq('id', downloadData.paperId).then();
      }

      setMessage({ type: 'success', text: `Downloaded ${downloadType === 'teacher' ? 'Teacher' : 'Student'} Copy as ${selectedFormat.toUpperCase()}!` });
      setFormatModalOpen(false); setTimeout(() => setMessage(null), 3000);
    } catch (err: any) { console.error(err); setMessage({ type: 'error', text: `Download failed: ${err.message}` }); }
    finally { setExporting(false); }
  };

  const handleDeletePaper = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this paper record?")) return;
    try {
      await supabase.from('offline_papers').delete().eq('id', id);
      setPaperHistory(prev => prev.filter(p => p.id !== id));
      setMessage({ type: 'success', text: 'Paper deleted!' });
      setTimeout(() => setMessage(null), 3000);
    } catch (err) { console.error(err); }
  };

  const handleViewPaperQuestions = async (paper: OfflinePaper) => {
    setHistoryActivePaper(paper); setHistoryQuestions([]); setHistoryQuestionsError(null); setHistoryQuestionsOpen(true);
    setLoadingHistoryQuestions(true);
    try {
      const ordered = await extractOrderedQuestions(paper);
      setHistoryQuestions(ordered);
    } catch (e: any) { setHistoryQuestionsError(e?.message); } 
    finally { setLoadingHistoryQuestions(false); }
  };

  const closeHistoryQuestions = () => {
    setHistoryQuestionsOpen(false);
    setTimeout(() => { setHistoryActivePaper(null); setHistoryQuestions([]); setHistoryQuestionsError(null); }, 200); 
  };

  const renderSearchableList = (
    title: string, items: string[], selected: string[], setSelected: React.Dispatch<React.SetStateAction<string[]>>,
    searchQuery: string, setSearchQuery: React.Dispatch<React.SetStateAction<string>>, disabled: boolean, emptyMessage: string, isLoading: boolean,
    countOf: (item: string) => number, renderExtra?: (item: string) => React.ReactNode, getItemTopic?: (item: string) => string | undefined
  ) => {
    const filteredItems = items.filter(item => item.toLowerCase().includes(searchQuery.toLowerCase()));
    const handleToggle = (val: string) => setSelected(prev => prev.includes(val) ? prev.filter(v => v !== val) : [...prev, val]);
    const handleSelectAll = () => { if (selected.length === items.length && items.length > 0) setSelected([]); else setSelected([...items]); };

    return (
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex h-7 items-center justify-between gap-3">
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-gray-400">
            {title}{selected.length > 0 && <span className="ml-2 normal-case tracking-normal text-emerald-300">{selected.length} selected</span>}
          </span>
          {!disabled && items.length > 0 && !isLoading && (
            <button type="button" onClick={handleSelectAll} className={`${secondaryBtn} h-7 !rounded-lg px-2.5 text-xs`}>
              {selected.length === items.length ? 'Deselect all' : 'Select all'}
            </button>
          )}
        </div>

        <div className={`overflow-hidden rounded-2xl bg-black/20 ring-1 ring-inset ring-white/10 transition light:bg-paper light:ring-gray-700 ${disabled ? 'opacity-60' : 'focus-within:ring-emerald-400/50'}`}>
          <div className="relative border-b border-white/[0.07] light:border-gray-700">
            <Svg d={ICONS.search} className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
            <input type="text" aria-label={`Search ${title.toLowerCase()}`} placeholder={`Search ${title.toLowerCase()}...`} value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="h-11 w-full bg-transparent pl-11 pr-4 text-sm text-white placeholder-gray-500 outline-none" disabled={disabled || isLoading} />
          </div>

          <div className="custom-scrollbar h-72 space-y-1 overflow-y-auto p-2">
            {isLoading ? (
              <div className="flex animate-pulse flex-col gap-3 p-3">
                {[75, 55, 65, 45].map(width => (<div key={width} className="flex items-center gap-3"><div className="h-5 w-5 shrink-0 rounded-md bg-white/10 light:bg-gray-700" /><div className="h-4 rounded bg-white/10 light:bg-gray-700" style={{ width: `${width}%` }} /></div>))}
              </div>
            ) : disabled || items.length === 0 || filteredItems.length === 0 ? (
              <div className="flex h-full items-center justify-center p-4">
                <p className="text-center text-sm text-gray-500">{disabled ? emptyMessage : items.length === 0 ? 'No questions in the bank match these filters' : `No match for "${searchQuery}"`}</p>
              </div>
            ) : (
              filteredItems.map(item => {
                const isSelected = selected.includes(item);
                const topic = getItemTopic?.(item);
                return (
                  <div key={item} className={`rounded-xl ring-1 ring-inset transition ${isSelected ? 'bg-emerald-400/[0.08] ring-emerald-400/25 light:bg-brand-pale light:ring-brand-line' : 'ring-transparent hover:bg-white/[0.04] light:hover:bg-gray-950'}`}>
                    <button type="button" aria-pressed={isSelected} onClick={() => handleToggle(item)} className="flex w-full items-start gap-3 rounded-xl p-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60">
                      <Tick on={isSelected} />
                      <span className="min-w-0 flex-1">
                        <span className={`block break-words text-sm leading-5 ${isSelected ? 'font-semibold text-white' : 'text-gray-300'}`}>{item}</span>
                        {topic && <span className="mt-0.5 block truncate text-xs text-gray-500">{topic}</span>}
                      </span>
                      <span className="rounded-lg bg-white/[0.05] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-gray-400 ring-1 ring-inset ring-white/10 light:bg-gray-950 light:ring-gray-700" title="Questions in the bank">{countOf(item)}</span>
                    </button>
                    {isSelected && renderExtra?.(item)}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderSubTopicConfig = (subTopic: string) => {
    const stats = availableSubTopicsMap[subTopic] || { easy: 0, medium: 0, hard: 0, total: 0 };
    const config = subTopicConfig[subTopic] || { easy: '', medium: '', hard: '' };
    const handleChange = (diff: 'easy' | 'medium' | 'hard', val: string) => setSubTopicConfig(prev => ({ ...prev, [subTopic]: { ...prev[subTopic], [diff]: val } }));
    
    return (
      <div className="grid grid-cols-3 gap-2.5 pb-3 pl-[2.625rem] pr-2.5 animate-fade-in">
        {LEVELS.map(level => {
          const available = stats[level.key];
          const tooMany = (parseInt(config[level.key]) || 0) > available;
          return (
            <label key={level.key} className="flex min-w-0 flex-col gap-1">
              <span className={`text-[11px] font-semibold ${level.text}`}>{level.label}</span>
              <input type="number" min="0" max={available} value={config[level.key]} onChange={e => handleChange(level.key, e.target.value)} placeholder={`of ${available}`} aria-label={`${level.label} questions from ${subTopic}, ${available} available`} aria-invalid={tooMany} className={`${inputCls} !h-9 !px-2.5 tabular-nums ${tooMany ? '!text-rose-300 !ring-rose-400/60' : ''}`} />
            </label>
          );
        })}
      </div>
    );
  };

  // The floating Task button sits in the bottom 80px of the screen. While Save Draft is in that
  // strip it is marked, and styles.css lifts the Task button so it never covers it.
  useEffect(() => {
    const save = saveDraftRef.current;
    if (!save) return;
    let observer: IntersectionObserver | undefined;
    const watch = () => {
      observer?.disconnect();
      observer = new IntersectionObserver(([entry]) => save.toggleAttribute('data-beside-task-button', entry.isIntersecting), {
        rootMargin: `-${Math.max(0, window.innerHeight - 80)}px 0px 0px 0px`,
      });
      observer.observe(save);
    };
    watch();
    window.addEventListener('resize', watch);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', watch);
    };
  }, [creationStep, activeTab]);

  return (
    <div className="text-white relative min-h-screen">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 mb-8 reveal-on-scroll">
        <PageHeader icon={PrinterTile} title="Question Paper" subtitle="Generate tailored question papers or manage history." />

        <div className="bg-gray-900/60 backdrop-blur-xl p-1.5 rounded-2xl border border-gray-800/80 shadow-inner flex items-center gap-1 w-full lg:w-auto overflow-hidden">
          <button onClick={() => setActiveTab('generator')} className={`flex-1 lg:w-48 py-2.5 px-4 rounded-xl text-sm font-bold transition-all duration-300 relative ${activeTab === 'generator' ? 'text-white bg-gray-800 shadow-md border border-gray-700/50' : 'text-gray-500 hover:text-gray-300 hover:bg-gray-800/50 border border-transparent'}`}>
            <span className="relative z-10 flex items-center justify-center gap-2"><PlusIcon className="w-4 h-4" /> Generator</span>
          </button>
          <button onClick={() => setActiveTab('history')} className={`flex-1 lg:w-48 py-2.5 px-4 rounded-xl text-sm font-bold transition-all duration-300 relative ${activeTab === 'history' ? 'text-white bg-gray-800 shadow-md border border-gray-700/50' : 'text-gray-500 hover:text-gray-300 hover:bg-gray-800/50 border border-transparent'}`}>
            <span className="relative z-10 flex items-center justify-center gap-2"><ClockIcon className="w-4 h-4" /> Database</span>
          </button>
        </div>
      </div>

      <div className="relative">
        {activeTab === 'generator' && (
          <div className={`animate-fade-in max-w-6xl mx-auto ${creationStep === 1 || remainingInBucket <= 0 ? 'pb-24' : ''}`}>
            
            {/* ================================= STEP 1: SETUP ================================= */}
            {creationStep === 1 && (
              <div className="space-y-5">
                <Card banded hintBelow prominent step={1} title="Exam Draft Details" subtitle="Configure the blueprint and rules. You can save this draft and resume adding questions later.">
                  <div className={`grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2 xl:grid-cols-4 ${plainLabels}`}>
                    <Field label="Exam name" required className="xl:col-span-2">
                      <input type="text" aria-label="Exam name" placeholder="e.g., Mid-Term Assessment" value={examName} onChange={e => setExamName(e.target.value)} className={inputCls} />
                    </Field>
                    <Field label="Exam date" required className="xl:col-span-2">
                      <input type="date" aria-label="Exam date" value={examDate} onChange={e => setExamDate(e.target.value)} className={`${inputCls} cursor-pointer [color-scheme:dark] light:[color-scheme:light]`} />
                    </Field>
                    <Field label="Grade" required>
                      <SelectMenu title="Grade" ariaLabel="Grade" value={grade} onChange={setGrade} options={GRADES} placeholder="Choose grade" />
                    </Field>
                    <Field label="Section" optional>
                      <input type="text" aria-label="Section (optional)" placeholder="e.g. A" value={section} onChange={e => setSection(e.target.value)} className={inputCls} />
                    </Field>
                    <Field label="Assessment type">
                      <SelectMenu title="Assessment type" ariaLabel="Assessment type" value={assessmentType} onChange={value => setAssessmentType(value as any)} options={ASSESSMENT_TYPES} placeholder="Choose type" />
                    </Field>
                    <Field label="Exam pattern" hint={assessmentType === 'Assignment' ? <span className="font-medium normal-case tracking-normal text-gray-500">tests only</span> : undefined}>
                      <SelectMenu title="Exam pattern" ariaLabel="Exam pattern" value={examType} onChange={setExamType} options={EXAM_PATTERNS} placeholder="Exam pattern" disabled={assessmentType === 'Assignment'} />
                    </Field>
                  </div>
                </Card>

                <Card
                  banded
                  hintBelow
                  prominent
                  step={2}
                  title="Subject Breakdown"
                  subtitle="Allocate questions per subject based on your pattern."
                  aside={
                    <div className="flex items-center rounded-xl bg-black/25 px-3.5 py-2 ring-1 ring-inset ring-white/10 light:bg-paper light:ring-gray-700">
                      <Toggle checked={tracksEnabled} onChange={setTracksEnabled} label="Enable Tracks" />
                    </div>
                  }
                >
                  <div className="grid grid-cols-1 gap-3 md:gap-4 lg:grid-cols-2">
                    {Object.keys(subjectConfig).length === 0 ? (
                      <p className="rounded-xl border border-dashed border-white/15 px-4 py-6 text-center text-sm text-gray-400 lg:col-span-2 light:border-gray-600">{assessmentType === 'Test' ? 'Choose an exam pattern to set up the subjects.' : 'Select an assessment type to configure subjects.'}</p>
                    ) : (
                      Object.entries(subjectConfig).map(([subj, counts]) => {
                        const tile = SUBJECT_TILES[subj.toLowerCase()];
                        return (
                          <div key={subj} className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-gradient-to-r from-emerald-400/[0.07] to-emerald-400/[0.02] p-3 pr-4 ring-1 ring-inset ring-emerald-400/15 transition hover:ring-emerald-400/35 light:from-paper light:to-paper light:ring-gray-700 light:hover:ring-brand-line">
                            <IconTile icon={tile?.icon ?? ICONS.book} tone={tile?.tone} className="h-11 w-11" />
                            <span className="min-w-0 flex-1 truncate text-base font-bold text-white">{subj}</span>
                            <div className="flex items-center gap-4">
                              <label className="flex items-center gap-2">
                                {tracksEnabled && <span className="text-[11px] font-bold text-gray-400">T1</span>}
                                <input type="number" min="0" aria-label={`${subj} questions${tracksEnabled ? ', track 1' : ''}`} value={counts.track1} onChange={e => updateSubjectTrack(subj, 'track1', e.target.value)} className={countCls} />
                              </label>
                              {tracksEnabled && (
                                <label className="flex items-center gap-2 animate-fade-in">
                                  <span className="text-[11px] font-bold text-gray-400">T2</span>
                                  <input type="number" min="0" aria-label={`${subj} questions, track 2`} value={counts.track2} onChange={e => updateSubjectTrack(subj, 'track2', e.target.value)} className={countCls} />
                                </label>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="mt-5 grid grid-cols-1 rounded-2xl bg-gradient-to-r from-emerald-400/[0.09] to-emerald-400/[0.03] ring-1 ring-inset ring-emerald-400/20 sm:grid-cols-2 light:from-brand-pale/70 light:to-brand-pale/30 light:ring-brand-line/60">
                    <div className="flex items-center gap-4 p-4 sm:px-6">
                      <IconTile icon={ICONS.layers} tone="emerald" className="h-11 w-11" />
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-gray-400">Total questions</p>
                        <p className="text-2xl font-bold tabular-nums text-emerald-300" aria-live="polite">{totalQuestionsNeeded}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 border-t border-emerald-400/15 p-4 sm:border-l sm:border-t-0 sm:px-6 light:border-brand-line/60">
                      <IconTile icon={ICONS.clock} tone="amber" className="h-11 w-11" />
                      <label className="block">
                        <span className="mb-1 block text-[11px] font-bold uppercase tracking-[0.14em] text-gray-400">Duration (mins) <span className="text-rose-400">*</span></span>
                        <input type="number" min="1" value={duration} onChange={e => setDuration(e.target.value === '' ? '' : parseInt(e.target.value, 10))} className={`${inputCls} !h-10 !w-28 !px-3 !text-2xl font-bold tabular-nums !text-amber-300`} />
                      </label>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-col gap-4 border-t border-white/[0.07] pt-5 sm:flex-row sm:items-center sm:justify-between light:border-gray-700">
                    <div className="min-w-0 flex-1" aria-live="polite">
                      {message && <p className={`text-sm font-bold animate-fade-in ${message.type === 'error' ? 'text-red-400' : 'text-green-400'}`}>{message.text}</p>}
                    </div>
                    <button ref={saveDraftRef} onClick={handleCreateExamProceed} disabled={saving} className={`${blueBtn} sm:min-w-[22rem]`}>
                      {saving ? 'Creating Draft...' : 'Save Draft & Proceed'} <ArrowRightIcon className="w-4 h-4" />
                    </button>
                  </div>
                </Card>
              </div>
            )}

            {/* ================================= STEP 2: ITERATIVE GENERATION ================================= */}
            {creationStep === 2 && (
              <div className="space-y-5 animate-fade-in">
                {/* --- PROGRESS: what the paper needs, and which subject is being filled --- */}
                <Card
                  banded
                  hintBelow
                  icon={ICONS.clipboard}
                  title={examName}
                  subtitle={[`Grade ${grade}${section ? ` ${section}` : ''}`, EXAM_PATTERNS.find(p => p.value === examType)?.label || 'Assignment', `${safeDuration} mins`].join(' · ')}
                  aside={
                    <button type="button" onClick={() => setCreationStep(1)} className={`${secondaryBtn} h-10 px-4 text-sm`}>
                      <ArrowLeftIcon className="h-4 w-4" /> Edit Blueprint
                    </button>
                  }
                >
                  <div className="mb-5">
                    <div className="mb-2 flex items-baseline justify-between gap-4">
                      <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-gray-400">Questions added</span>
                      <span className="text-sm tabular-nums text-gray-400"><b className="text-xl text-emerald-300">{totalQuestionsFilled}</b> / {totalQuestionsNeeded}</span>
                    </div>
                    <div role="progressbar" aria-label="Questions added" aria-valuemin={0} aria-valuemax={totalQuestionsNeeded} aria-valuenow={totalQuestionsFilled} className="h-2 overflow-hidden rounded-full bg-black/30 ring-1 ring-inset ring-white/[0.07] light:bg-gray-800 light:ring-gray-700">
                      <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-300 transition-[width] duration-700 light:from-atlas-primary light:to-emerald-500" style={{ width: `${totalQuestionsNeeded ? Math.min(100, (totalQuestionsFilled / totalQuestionsNeeded) * 100) : 0}%` }} />
                    </div>
                  </div>

                  <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${new Set(targets.map(target => target.subj)).size === 3 ? 'lg:grid-cols-3' : 'xl:grid-cols-4'}`}>
                    {Object.keys(subjectConfig).map(subj => {
                      const rows = targets.filter(target => target.subj === subj);
                      if (rows.length === 0) return null;
                      const tile = SUBJECT_TILES[subj.toLowerCase()];
                      return (
                        <div key={subj} className="rounded-2xl bg-gradient-to-b from-emerald-400/[0.06] to-emerald-400/[0.015] p-3.5 ring-1 ring-inset ring-emerald-400/15 light:from-paper light:to-paper light:ring-gray-700">
                          <div className="mb-3 flex items-center gap-3">
                            <IconTile icon={tile?.icon ?? ICONS.book} tone={tile?.tone} className="h-9 w-9" />
                            <span className="min-w-0 truncate text-[15px] font-bold text-white">{subj}</span>
                          </div>
                          <div className="space-y-2">
                            {rows.map(({ id, track, need, filled }) => {
                              const active = id === currentTarget;
                              const full = filled >= need;
                              return (
                                <button key={id} type="button" onClick={() => chooseTarget(id)} aria-pressed={active} aria-label={`${targetLabel(subj, track)}: ${filled} of ${need} questions added`} className={`block w-full rounded-xl px-3 py-2.5 text-left outline-none ring-inset transition focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${active ? 'bg-emerald-400/[0.14] ring-2 ring-emerald-400/70 light:bg-brand-pale light:ring-atlas-primary/70' : 'bg-black/25 ring-1 ring-white/10 hover:ring-white/25 light:bg-gray-950 light:ring-gray-700 light:hover:ring-brand-line'}`}>
                                  <span className="flex items-center justify-between gap-2 text-[13px]">
                                    <span className={`font-semibold ${active ? 'text-white light:text-brand-deep' : 'text-gray-300'}`}>{tracksEnabled ? `Track ${track === 'track2' ? 2 : 1}` : active ? 'Adding now' : full ? 'Complete' : 'Add questions'}</span>
                                    <span className={`inline-flex items-center gap-1.5 font-bold tabular-nums ${full ? 'text-emerald-300' : 'text-amber-300'}`}>
                                      {full && <Svg d={ICONS.done} className="h-4 w-4" />}{filled} / {need}
                                    </span>
                                  </span>
                                  <span className="mt-2 block h-1 overflow-hidden rounded-full bg-white/10 light:bg-gray-700">
                                    <span className="block h-full rounded-full bg-emerald-400 transition-[width] duration-700 light:bg-atlas-primary" style={{ width: `${Math.min(100, (filled / need) * 100)}%` }} />
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-5 flex flex-col gap-4 border-t border-white/[0.07] pt-5 sm:flex-row sm:items-center sm:justify-between light:border-gray-700">
                    <p className="text-sm text-gray-400">{isDraftComplete ? 'Every subject is complete. Review the paper, then publish it.' : 'Choose a subject above to add its questions. You can finalize once every subject is complete.'}</p>
                    <button type="button" onClick={handleOpenReviewModal} disabled={!isDraftComplete} className={`${blueBtn} shrink-0`}>
                      {!isDraftComplete && <LockIcon className="h-4 w-4" />} Review & Finalize {isDraftComplete && <ArrowRightIcon className="h-4 w-4" />}
                    </button>
                  </div>
                </Card>

                {/* --- PICKER for the chosen subject --- */}
                {currentTarget && remainingInBucket > 0 ? (
                  <>
                    <Card
                      raised
                      banded
                      hintBelow
                      icon={SUBJECT_TILES[targetSubj.toLowerCase()]?.icon ?? ICONS.book}
                      title={`Add questions to ${targetLabel(targetSubj, targetTrck)}`}
                      subtitle={`${remainingInBucket} more needed. Leave the topics empty to pick from the whole subject.`}
                      aside={currentBucketFilled > 0 && (
                        <button type="button" onClick={() => handleClearBucket(targetSubj, targetTrck)} className={`${dangerBtn} h-9 px-3.5 text-xs`}>
                          <TrashIcon className="h-3.5 w-3.5" /> Clear {currentBucketFilled} added
                        </button>
                      )}
                    >
                      <div className="grid grid-cols-1 gap-x-5 gap-y-5 md:grid-cols-2">
                        <MultiSelectDropdown label="Question type" options={QUESTION_TYPE_OPTIONS} selected={selectedTypes} setSelected={setSelectedTypes} />
                        <MultiSelectDropdown label={useDistribution ? 'Difficulty (set by the mix below)' : 'Difficulty'} options={DIFFICULTY_OPTIONS} selected={selectedDifficulties} setSelected={setSelectedDifficulties} disabled={useDistribution} />
                        {renderSearchableList('Topics', availableTopics, selectedTopics, setSelectedTopics, topicSearch, setTopicSearch, false, '', loadingPool, item => availableTopicsMap[item]?.count || 0)}
                        {renderSearchableList('Sub-topics', availableSubTopics, selectedSubTopics, setSelectedSubTopics, subTopicSearch, setSubTopicSearch, selectedTopics.length === 0, 'Choose at least one topic first', loadingPool, item => availableSubTopicsMap[item]?.total || 0, renderSubTopicConfig, item => availableSubTopicsMap[item]?.topic)}
                      </div>

                      <div className="mt-5 divide-y divide-white/[0.07] rounded-2xl bg-black/20 ring-1 ring-inset ring-white/[0.07] light:divide-gray-700 light:bg-gray-950 light:ring-gray-700">
                        <div className="p-4 sm:px-5">
                          <div className="flex items-center justify-between gap-4 text-sm">
                            <span className="font-semibold text-gray-300">Exact counts set by sub-topic</span>
                            <span className={`shrink-0 font-bold tabular-nums ${requestedSpecificQuestions > remainingInBucket ? 'text-rose-300' : 'text-emerald-300'}`}>{requestedSpecificQuestions} / {remainingInBucket}</span>
                          </div>
                          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/10 light:bg-gray-700">
                            <div className={`h-full rounded-full transition-[width] duration-300 ${requestedSpecificQuestions > remainingInBucket ? 'bg-rose-400' : 'bg-emerald-400 light:bg-atlas-primary'}`} style={{ width: `${Math.min((requestedSpecificQuestions / remainingInBucket) * 100, 100)}%` }} />
                          </div>
                        </div>

                        <div className="p-4 sm:px-5">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <Toggle
                              checked={useDistribution}
                              onChange={setUseDistribution}
                              label={<><span className="block">Set a difficulty mix</span><span className="block text-xs font-normal text-gray-500">For the questions not already counted by sub-topic.</span></>}
                            />
                            {useDistribution && <Chip tone={isDistributionValid ? 'emerald' : 'rose'}>{isDistributionValid ? 'Adds up to 100%' : `${distributionTotal}% — must be 100%`}</Chip>}
                          </div>
                          {useDistribution && (
                            <div className="mt-5 animate-fade-in">
                              <div aria-hidden="true" className="mb-5 flex h-2 overflow-hidden rounded-full bg-white/10 light:bg-gray-700">
                                {LEVELS.map(level => <span key={level.key} className={`${level.bar} transition-[width] duration-300`} style={{ width: `${(mix[level.key][0] / Math.max(distributionTotal, 100)) * 100}%` }} />)}
                              </div>
                              <div className="grid grid-cols-1 gap-5 sm:grid-cols-3 sm:gap-8">
                                {LEVELS.map(level => (
                                  <label key={level.key} className="flex flex-col gap-3">
                                    <span className={`flex items-baseline justify-between text-sm font-semibold ${level.text}`}>{level.label}<span className="text-base font-bold tabular-nums">{mix[level.key][0]}%</span></span>
                                    <input type="range" aria-label={`${level.label} percent`} min={0} max={100} step={5} value={mix[level.key][0]} onChange={e => mix[level.key][1](parseInt(e.target.value, 10))} className={`h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 light:bg-gray-700 ${level.accent}`} />
                                  </label>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </Card>

                    {generatedPaper.length > 0 && (
                      <div ref={pickedRef} className="scroll-mt-24">
                        <Card banded hintBelow icon={ICONS.list} title="Check the picked questions" subtitle="Preview, edit, replace or remove any of them before adding them to the draft." aside={<Chip tone="emerald">{generatedPaper.length} question{generatedPaper.length === 1 ? '' : 's'}</Chip>} bodyClassName="">
                          <PaperQuestionReview questions={generatedPaper} onRemove={removePending} onReplace={replacePending} onEdited={refreshPending} />
                        </Card>
                      </div>
                    )}

                    {/* Always in view: the next thing to do for this subject. */}
                    <div className="form-action-bar sticky bottom-4 z-20 flex flex-col gap-3 rounded-2xl p-3 pl-5 backdrop-blur-xl sm:-mx-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 flex-1" aria-live="polite">
                        <p className="text-sm text-gray-300"><b className="text-white">{targetLabel(targetSubj, targetTrck)}</b> · {generatedPaper.length > 0 ? `${generatedPaper.length} picked, not added yet` : `${remainingInBucket} more needed`}</p>
                        {message && <p className={`text-xs animate-fade-in ${message.type === 'error' ? 'text-rose-300' : 'text-emerald-300'}`}>{message.text}</p>}
                      </div>
                      <div className="flex flex-col gap-3 sm:flex-row">
                        <button type="button" onClick={handleGenerate} disabled={generating || saving || (useDistribution && !isDistributionValid) || loadingPool} className={generatedPaper.length > 0 ? `${secondaryBtn} h-12 px-5 text-sm` : `${primaryBtn} h-12 px-7 text-sm`}>
                          <Svg d={generatedPaper.length > 0 ? ICONS.refresh : ICONS.sparkles} className={`h-4 w-4 ${generating ? 'animate-pulse' : ''}`} />
                          {generating ? 'Searching bank…' : generatedPaper.length > 0 ? 'Pick again' : `Generate ${remainingInBucket} question${remainingInBucket === 1 ? '' : 's'}`}
                        </button>
                        {generatedPaper.length > 0 && (
                          <button type="button" onClick={handleAddToDraft} disabled={saving || generating} className={`${primaryBtn} h-12 px-7 text-sm`}>
                            <Svg d={ICONS.plus} className="h-4 w-4" /> {saving ? 'Adding…' : `Add ${generatedPaper.length} to draft`}
                          </button>
                        )}
                      </div>
                    </div>
                  </>
                ) : currentTarget ? (
                  <Card banded icon={ICONS.done} title={`${targetLabel(targetSubj, targetTrck)} is complete`}>
                    <div className="flex flex-col items-center gap-5 py-4 text-center">
                      <IconTile icon={ICONS.check} tone="emerald" className="h-14 w-14" />
                      <div className="max-w-md space-y-1.5" aria-live="polite">
                        <p className="text-sm leading-relaxed text-gray-300">All {currentBucketQuota} questions are in the draft. {nextTarget ? `${targetLabel(nextTarget.subj, nextTarget.track)} still needs ${nextTarget.need - nextTarget.filled}.` : 'Every subject is complete — review the paper and publish it.'}</p>
                        {message && <p className={`text-sm font-semibold ${message.type === 'error' ? 'text-rose-300' : 'text-emerald-300'}`}>{message.text}</p>}
                      </div>
                      <div className="flex flex-col-reverse gap-3 sm:flex-row">
                        <button type="button" onClick={() => handleClearBucket(targetSubj, targetTrck)} className={`${dangerBtn} h-12 px-5 text-sm`}><TrashIcon className="h-4 w-4" /> Clear and start over</button>
                        {nextTarget
                          ? <button type="button" onClick={() => chooseTarget(nextTarget.id)} className={`${primaryBtn} h-12 px-7 text-sm`}>Continue with {targetLabel(nextTarget.subj, nextTarget.track)} <ArrowRightIcon className="h-4 w-4" /></button>
                          : isDraftComplete && <button type="button" onClick={handleOpenReviewModal} className={blueBtn}>Review & Finalize <ArrowRightIcon className="h-4 w-4" /></button>}
                      </div>
                    </div>
                  </Card>
                ) : (
                  <div className="flex flex-col items-center rounded-2xl bg-black/20 p-10 text-center ring-1 ring-inset ring-white/[0.07] animate-fade-in light:bg-paper light:ring-gray-700">
                    <Tile icon={CursorArrowRippleIcon} tone="emerald" className="mb-4 h-14 w-14" />
                    <p className="text-sm text-gray-400">Choose a subject above to start adding questions.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ================================= HISTORY TAB ================================= */}
        {activeTab === 'history' && (
          <div className="bg-gray-900/40 border border-gray-800 rounded-3xl overflow-hidden shadow-2xl animate-fade-in">
            <div className="p-6 md:p-8 bg-gray-800/40 border-b border-gray-800 flex justify-between items-center backdrop-blur-md">
              <div>
                <h3 className="text-2xl font-bold text-white tracking-wide">Paper Database</h3>
                <p className="text-sm text-gray-400 mt-1">Review finalized papers or resume incomplete drafts.</p>
              </div>
              <button onClick={fetchHistory} className="text-sm text-green-500 hover:text-green-400 font-bold transition-colors flex items-center gap-2 bg-green-500/10 hover:bg-green-500/20 px-4 py-2.5 rounded-xl border border-green-500/20">
                <ArrowPathIcon className="w-4 h-4" />
                Refresh
              </button>
            </div>

            <div className="overflow-x-auto w-full pb-10">
              <table className="w-full text-left min-w-[800px]">
                <thead>
                  <tr className="bg-gray-800/20 border-b border-gray-800">
                    <th className="p-6 text-xs font-extrabold text-gray-500 uppercase tracking-widest w-1/3">Title & Status</th>
                    <th className="p-6 text-xs font-extrabold text-gray-500 uppercase tracking-widest">Metadata</th>
                    <th className="p-6 text-xs font-extrabold text-gray-500 uppercase tracking-widest">Exam Date</th>
                    <th className="p-6 text-xs font-extrabold text-gray-500 uppercase tracking-widest text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/50">
                  {loadingHistory ? (
                    <tr><td colSpan={4} className="p-16 text-center text-gray-500 text-base font-medium">Loading history...</td></tr>
                  ) : paperHistory.length === 0 ? (
                    <tr><td colSpan={4} className="p-16 text-center text-gray-500 text-base font-medium flex flex-col items-center justify-center">
                      <DocumentTextIcon className="w-12 h-12 mb-4 opacity-50" />
                      No saved papers found.
                    </td></tr>
                  ) : (
                    paperHistory.map((paper) => {
                      // Calculate filled vs total
                      const needed = Object.values(paper.subject_config || {}).reduce((sum: number, c: any) => sum + (Number(c.track1) || 0) + (paper.tracks_enabled ? (Number(c.track2) || 0) : 0), 0) as number;
                      let filled = 0;
                      if (paper.question_allocations) {
                        filled = Object.values(paper.question_allocations).reduce((sum: number, c: any) => sum + (c.track1?.length || 0) + (paper.tracks_enabled ? (c.track2?.length || 0) : 0), 0) as number;
                      } else {
                         filled = paper.question_ids?.length || 0;
                      }

                      return (
                      <tr key={paper.id} className="hover:bg-white/[0.02] transition-colors group">
                        <td className="p-6">
                          <p className="text-base font-bold text-gray-200 group-hover:text-white transition-colors">{paper.title}</p>
                          <div className="flex gap-2 items-center flex-wrap mt-2">
                             {paper.status === 'Draft' || filled < needed ? (
                               <span className="bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 px-2.5 py-1 rounded text-[10px] font-bold tracking-wide">DRAFT ({filled}/{needed})</span>
                             ) : (
                               <span className="bg-green-500/20 text-green-400 border border-green-500/30 px-2.5 py-1 rounded text-[10px] font-bold tracking-wide">FINALIZED</span>
                             )}
                            <span className="text-[11px] text-gray-400 font-medium bg-gray-800/80 px-2.5 py-1 rounded border border-gray-700/80">
                              {paper.duration} Mins
                            </span>
                            {((paper.student_downloads || paper.downloads || 0) > 0 || (paper.teacher_downloads || 0) > 0) && (
                              <span className="text-[10px] font-bold bg-gray-800/50 px-2 py-1 rounded border border-gray-700/50 flex items-center gap-1.5" title="Downloads">
                                <DownloadIcon className="h-3 w-3 text-gray-500" />
                                <span className="text-purple-400">{paper.student_downloads || paper.downloads || 0} S</span>
                                <span className="text-gray-600">|</span>
                                <span className="text-green-400">{paper.teacher_downloads || 0} T</span>
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-6">
                          <div className="flex gap-2 flex-wrap">
                            {paper.exam_type && <span className="px-2.5 py-1 bg-purple-500/10 text-purple-400 border border-purple-500/20 text-[10px] font-bold rounded uppercase tracking-wider">{paper.exam_type}</span>}
                            {paper.grade && paper.grade !== 'All' && <span className="px-2.5 py-1 bg-gray-800/50 text-gray-300 border border-gray-700/50 text-[10px] font-bold rounded">G{paper.grade}</span>}
                          </div>
                        </td>
                        <td className="p-6 text-sm text-gray-300 font-bold bg-gray-900/40 rounded-xl border border-gray-800/50 text-center">
                          {paper.exam_date ? new Date(paper.exam_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'N/A'}
                        </td>
                        <td className="p-6 text-right">
                          <div className="flex justify-end gap-3 items-center">
                            {paper.status === 'Draft' || filled < needed ? (
                               <button onClick={() => handleResumeDraft(paper)} className="bg-blue-600 hover:bg-blue-500 text-on-accent px-4 py-2.5 rounded-xl text-xs font-bold transition-all shadow-lg shadow-blue-900/20 whitespace-nowrap transform active:scale-95 flex items-center gap-2">
                                 Resume Draft <ArrowRightIcon className="w-3.5 h-3.5" />
                               </button>
                            ) : (
                               <>
                                <button onClick={() => handleViewPaperQuestions(paper)} className="p-2.5 text-emerald-400 hover:text-white bg-emerald-500/10 hover:bg-emerald-500/30 rounded-xl transition-all border border-emerald-500/20 transform active:scale-95" title="View Questions">
                                  <EyeIcon className="w-4 h-4" />
                                </button>
                                <button onClick={() => handlePrepareHistoryDownload(paper)} disabled={downloadingPDF} className="p-2.5 text-purple-400 hover:text-white bg-purple-500/10 hover:bg-purple-500/30 rounded-xl transition-all disabled:opacity-50 border border-purple-500/20 transform active:scale-95" title="Download Options">
                                  <DownloadIcon className="w-4 h-4" />
                                </button>
                               </>
                            )}
                            <button onClick={() => handleDeletePaper(paper.id)} className="p-2.5 text-red-400 hover:text-white bg-red-500/10 hover:bg-red-500/30 rounded-xl transition-all border border-red-500/20 transform active:scale-95" title="Delete Record">
                              <TrashIcon className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* --- FULL REVIEW & FINALIZE MODAL --- */}
      {reviewModalOpen && (
        <ModalPortal>
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 sm:p-6 animate-fade-in">
          <div className="absolute inset-0 bg-black/80 backdrop-blur-md transition-opacity" onClick={() => setReviewModalOpen(false)}/>
          <div className="relative w-full max-w-5xl max-h-[90vh] flex flex-col bg-gray-900 border border-gray-700 rounded-3xl shadow-2xl overflow-hidden animate-scale-in">
            <div className="p-6 border-b border-gray-800 bg-gray-800/40 flex justify-between items-center">
              <div>
                <h3 className="text-2xl font-bold text-white tracking-wide">Final Exam Preview: {examName}</h3>
                <p className="text-sm text-gray-400 mt-1">Review all {fullDraftQuestions.length} questions before locking the final exam.</p>
              </div>
              <button onClick={() => setReviewModalOpen(false)} className="p-2.5 rounded-xl border border-gray-700/50 bg-gray-800/60 hover:bg-gray-700 hover:text-white text-gray-400 transition-all">
                <XIcon className="w-5 h-5" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 md:p-8 custom-scrollbar bg-gray-900/30 relative">
              {loadingFullDraft ? (
                <div className="flex flex-col items-center justify-center py-20 animate-pulse">
                   <div className="w-10 h-10 border-4 border-gray-700 border-t-blue-500 rounded-full animate-spin mb-4"></div>
                   <p className="text-gray-400 font-bold tracking-widest uppercase">Assembling Paper...</p>
                </div>
              ) : (
               Object.keys(subjectConfig).map(subj => {
                 const qs = fullDraftQuestions.filter(q => q.subject === subj);
                 if (qs.length === 0) return null;
                 return (
                   <div key={subj} className="mb-10 bg-gray-800/20 p-6 rounded-2xl border border-gray-700/30 shadow-inner">
                     <h4 className="mb-2 flex items-center gap-3 text-lg font-bold text-white">
                       <IconTile icon={SUBJECT_TILES[subj.toLowerCase()]?.icon ?? ICONS.book} tone={SUBJECT_TILES[subj.toLowerCase()]?.tone} className="h-9 w-9" /> {subj} <Chip>{qs.length} question{qs.length === 1 ? '' : 's'}</Chip>
                     </h4>
                     <div className="-mx-6 -mb-6">
                       <PaperQuestionReview
                         questions={qs}
                         onRemove={i => removeFromDraft(qs[i])}
                         onReplace={i => replaceInDraft(qs[i])}
                         onEdited={i => refreshInDraft(qs[i])}
                       />
                     </div>
                   </div>
                 );
               })
              )}
            </div>

            <div className="p-5 sm:p-6 border-t border-gray-800 bg-gray-800/60 flex flex-col gap-4 sm:flex-row sm:justify-between sm:items-center">
              <p className="text-sm text-gray-400">Please review carefully before locking. This action cannot be easily undone.</p>
              <div className="flex shrink-0 flex-wrap gap-3">
                <button onClick={() => setReviewModalOpen(false)} className={`${secondaryBtn} h-12 px-5 text-sm`}>Cancel & Edit</button>
                <button onClick={handleFinalizePaper} disabled={saving} className={blueBtn}>
                  {saving ? 'Locking...' : 'Lock & Publish Exam'} <LockIcon className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* --- DOWNLOAD SELECTION MODAL --- */}
      {downloadModalOpen && (
        <ModalPortal>
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6 animate-fade-in">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm transition-opacity" onClick={() => setDownloadModalOpen(false)}/>
          <div className="relative w-full max-w-lg flex flex-col bg-gray-900 border border-gray-700 rounded-3xl shadow-2xl overflow-hidden animate-scale-in">
            <div className="p-6 border-b border-gray-800 flex justify-between items-center bg-gray-800/30">
              <h3 className="text-xl font-bold text-white">Select Paper Format</h3>
              <button onClick={() => setDownloadModalOpen(false)} className="text-gray-400 hover:text-white transition-colors">
                <XIcon className="w-6 h-6" />
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              <p className="text-sm text-gray-400 mb-2">Choose which version to generate for <span className="font-bold text-white">{downloadData?.title}</span>.</p>
              
              <div onClick={() => setDownloadType('student')} className={`p-5 rounded-2xl border-2 cursor-pointer transition-all flex items-start gap-4 ${downloadType === 'student' ? 'border-purple-500 bg-purple-500/10' : 'border-gray-700 bg-gray-800/40 hover:border-gray-500'}`}>
                <div className={`p-3 rounded-xl flex-shrink-0 ${downloadType === 'student' ? 'bg-purple-500 text-on-accent' : 'bg-gray-700 text-gray-400'}`}>
                  <UserIcon className="w-6 h-6" />
                </div>
                <div>
                  <h4 className={`text-base font-bold ${downloadType === 'student' ? 'text-purple-400' : 'text-gray-200'}`}>Student Copy (Test Paper)</h4>
                  <p className="text-xs text-gray-400 mt-1 leading-relaxed">Clean format containing only the questions and multiple-choice options. Ideal for distributing to students during an exam.</p>
                </div>
              </div>

              <div onClick={() => setDownloadType('teacher')} className={`p-5 rounded-2xl border-2 cursor-pointer transition-all flex items-start gap-4 ${downloadType === 'teacher' ? 'border-green-500 bg-green-500/10' : 'border-gray-700 bg-gray-800/40 hover:border-gray-500'}`}>
                <div className={`p-3 rounded-xl flex-shrink-0 ${downloadType === 'teacher' ? 'bg-green-500 text-on-accent' : 'bg-gray-700 text-gray-400'}`}>
                  <AcademicCapIcon className="w-6 h-6" />
                </div>
                <div>
                  <h4 className={`text-base font-bold ${downloadType === 'teacher' ? 'text-green-400' : 'text-gray-200'}`}>Teacher Copy (Answer Key)</h4>
                  <p className="text-xs text-gray-400 mt-1 leading-relaxed">Includes everything in the student copy, plus Question ID, correct answer, difficulty level, and topic metadata.</p>
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-gray-800 bg-gray-800/30 flex justify-end gap-3">
              <button onClick={() => setDownloadModalOpen(false)} className="px-5 py-2.5 rounded-xl text-sm font-bold text-gray-400 hover:text-white hover:bg-gray-800 transition-colors">Cancel</button>
              <button onClick={proceedToFormatSelection} className={`px-6 py-2.5 rounded-xl text-sm font-bold text-white transition-all shadow-lg transform active:scale-95 flex items-center gap-2 ${downloadType === 'student' ? 'bg-purple-600 hover:bg-purple-500 shadow-purple-900/20' : 'bg-green-600 hover:bg-green-500 shadow-green-900/20'}`}>
                Continue <ChevronRightIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* --- FORMAT SELECTION MODAL --- */}
      {formatModalOpen && (
        <ModalPortal>
        <div className="fixed inset-0 z-[71] flex items-center justify-center p-4 sm:p-6 animate-fade-in">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm transition-opacity" onClick={() => setFormatModalOpen(false)}/>
          <div className="relative w-full max-w-lg flex flex-col bg-gray-900 border border-gray-700 rounded-3xl shadow-2xl overflow-hidden animate-scale-in">
            <div className="p-6 border-b border-gray-800 flex justify-between items-center bg-gray-800/30">
              <h3 className="text-xl font-bold text-white">Download Format</h3>
              <button onClick={() => setFormatModalOpen(false)} className="text-gray-400 hover:text-white transition-colors">
                <XIcon className="w-6 h-6" />
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              <p className="text-sm text-gray-400 mb-2">Choose your preferred file format to download.</p>
              <div onClick={() => setSelectedFormat('pdf')} className={`p-5 rounded-2xl border-2 cursor-pointer transition-all flex items-start gap-4 ${selectedFormat === 'pdf' ? 'border-red-500 bg-red-500/10' : 'border-gray-700 bg-gray-800/40 hover:border-gray-500'}`}>
                <div className={`p-3 rounded-xl flex-shrink-0 ${selectedFormat === 'pdf' ? 'bg-red-500 text-on-accent' : 'bg-gray-700 text-gray-400'}`}>
                  <DocumentTextIcon className="w-6 h-6" />
                </div>
                <div>
                  <h4 className={`text-base font-bold ${selectedFormat === 'pdf' ? 'text-red-400' : 'text-gray-200'}`}>PDF Format</h4>
                  <p className="text-xs text-gray-400 mt-1 leading-relaxed">Universal format. Best for printing and sharing. Preserves formatting across all devices.</p>
                </div>
              </div>
              <div onClick={() => setSelectedFormat('docx')} className={`p-5 rounded-2xl border-2 cursor-pointer transition-all flex items-start gap-4 ${selectedFormat === 'docx' ? 'border-blue-500 bg-blue-500/10' : 'border-gray-700 bg-gray-800/40 hover:border-gray-500'}`}>
                <div className={`p-3 rounded-xl flex-shrink-0 ${selectedFormat === 'docx' ? 'bg-blue-500 text-on-accent' : 'bg-gray-700 text-gray-400'}`}>
                  <ClipboardDocumentListIcon className="w-6 h-6" />
                </div>
                <div>
                  <h4 className={`text-base font-bold ${selectedFormat === 'docx' ? 'text-blue-400' : 'text-gray-200'}`}>DOCX Format</h4>
                  <p className="text-xs text-gray-400 mt-1 leading-relaxed">Microsoft Word format. Fully editable. Perfect for further customization and annotations.</p>
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-gray-800 bg-gray-800/30 flex justify-end gap-3">
              <button onClick={() => setFormatModalOpen(false)} className="px-5 py-2.5 rounded-xl text-sm font-bold text-gray-400 hover:text-white hover:bg-gray-800 transition-colors">Cancel</button>
              <button onClick={executeDownload} disabled={exporting} aria-busy={exporting} className={`px-6 py-2.5 rounded-xl text-sm font-bold text-white transition-all shadow-lg transform active:scale-95 flex items-center gap-2 disabled:opacity-70 disabled:cursor-wait ${selectedFormat === 'pdf' ? 'bg-red-600 hover:bg-red-500 shadow-red-900/20' : 'bg-blue-600 hover:bg-blue-500 shadow-blue-900/20'}`}>
                {exporting ? (
                  <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.3" strokeWidth="3" /><path d="M21 12a9 9 0 00-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
                ) : (
                  <DownloadIcon className="w-4 h-4" />
                )}
                {exporting ? 'Preparing formulas…' : `Download ${selectedFormat.toUpperCase()}`}
              </button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* --- VIEW QUESTIONS MODAL (History) --- */}
      {historyQuestionsOpen && (
        <ModalPortal>
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-6 animate-fade-in">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity" onClick={closeHistoryQuestions}/>
          <div className="relative w-full max-w-4xl max-h-[90vh] flex flex-col bg-gray-900/90 border border-gray-700/60 rounded-3xl shadow-2xl overflow-hidden animate-scale-in backdrop-blur-xl">
            <div className="p-5 md:p-6 border-b border-gray-800 bg-gray-800/40 flex items-start justify-between gap-4">
              <div>
                <h3 className="text-xl md:text-2xl font-extrabold text-white tracking-wide">{historyActivePaper?.title || 'Paper Preview'}</h3>
                <div className="flex gap-3 items-center mt-2 text-sm">
                  <span className="text-gray-400 font-medium">{historyQuestions.length} Questions</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-gray-600"></span><span className="text-gray-400 font-medium">{historyActivePaper?.duration || 0} Mins</span>
                </div>
              </div>
              <button onClick={closeHistoryQuestions} className="p-2.5 rounded-xl border border-gray-700/50 bg-gray-800/60 hover:bg-gray-700 hover:text-white text-gray-400 transition-all">
                <XIcon className="w-5 h-5" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-5 md:p-6 custom-scrollbar">
              {historyQuestionsError && <div className="mb-6 rounded-2xl border border-red-500/20 bg-red-500/10 px-5 py-4 text-sm font-medium text-red-400">{historyQuestionsError}</div>}
              {loadingHistoryQuestions ? (
                <div className="space-y-4 animate-pulse">
                  {[1, 2, 3].map(n => (
                    <div key={n} className="rounded-2xl border border-gray-800 bg-gray-800/30 p-5 md:p-6">
                      <div className="flex justify-between items-start gap-4 mb-4">
                        <div className="w-full"><div className="h-4 w-full bg-gray-700/50 rounded mb-2" /><div className="h-4 w-3/4 bg-gray-700/50 rounded" /></div>
                        <div className="h-6 w-16 bg-gray-700/50 rounded flex-shrink-0" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : historyQuestions.length === 0 && !historyQuestionsError ? (
                <div className="text-center text-gray-500 py-16 flex flex-col items-center">
                  <DocumentTextIcon className="h-12 w-12 mb-4 text-gray-600" />
                  <p className="font-medium">No question data available.</p>
                </div>
              ) : (
                <div className="space-y-5">
                  {historyQuestions.map((q, idx) => (
                    <div key={q.id} className="rounded-2xl border border-gray-700/50 bg-gray-800/30 hover:bg-gray-800/50 transition-colors p-5 md:p-6">
                      <div className="flex items-start justify-between gap-4">
                        <div className="text-[15px] text-gray-200 font-medium leading-relaxed flex-1 prose prose-invert max-w-none">
                          <span className="text-green-500 font-bold mr-2 select-none">Q{idx + 1}.</span>
                          <span className="qtext font-question" dangerouslySetInnerHTML={{ __html: markersToHtml(q.question) }} />
                        </div>
                        <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                          <span className={`text-[10px] px-2 py-0.5 rounded border font-bold uppercase tracking-wider ${q.difficulty === 'Easy' ? 'bg-green-500/10 text-green-400 border-green-500/20' : q.difficulty === 'Medium' ? 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20' : q.difficulty === 'Hard' ? 'bg-red-500/10 text-red-400 border-red-500/20' : 'bg-gray-700/30 text-gray-400 border-gray-600/50'}`}>{q.difficulty || 'N/A'}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded bg-gray-900/50 border border-gray-700 text-gray-400">{q.type}</span>
                        </div>
                      </div>
                      {q.type === 'Multiple Choice' && Array.isArray(q.options) && q.options.length > 0 && (
                        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-3">
                          {q.options.map((opt: string, i: number) => (
                            <div key={`${q.id}-opt-${i}`} className="text-sm text-gray-300 bg-gray-900/50 border border-gray-700/50 rounded-xl px-4 py-3 flex items-start gap-3">
                              <span className="text-gray-500 font-bold bg-gray-800 w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0">{String.fromCharCode(65 + i)}</span><span className="mt-0.5"><RichMathText text={opt} /></span>
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="mt-5 pt-4 border-t border-gray-700/30 flex flex-wrap gap-x-4 gap-y-2 text-[11px] font-medium text-gray-500">
                        {q.subject && <div className="flex items-center gap-1.5"><span className="w-1 h-1 rounded-full bg-gray-600"></span>Subj: <span className="text-gray-400">{q.subject}</span></div>}
                        {q.topic && <div className="flex items-center gap-1.5"><span className="w-1 h-1 rounded-full bg-gray-600"></span>Topic: <span className="text-gray-400">{q.topic}</span></div>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background-color: rgb(var(--c-gray-700)); border-radius: 20px; }
        .custom-scrollbar:hover::-webkit-scrollbar-thumb { background-color: rgb(var(--c-gray-600)); }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes scaleIn { from { opacity: 0; transform: scale(0.96) translateY(10px); } to { opacity: 1; transform: scale(1) translateY(0); } }
        .animate-fade-in { animation: fadeIn 0.4s ease-out forwards; }
        .animate-scale-in { animation: scaleIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
      `}} />
    </div>
  );
};

export default QuestionPaperGenerator;