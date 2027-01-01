
export interface User {
  id: string;
  name: string;
  email?: string;
  role: 'institute' | 'student' | 'admin';
  institute_id?: string;
  class_id?: string | null;
  roll_no?: string | null;
  batch?: 'COMPASS' | 'AXIS' | 'NEXUS';
  logo_url?: string;
}


export interface AcademicClass {
  id: string;
  institute_id?: string;
  name: string;
  subjects: string[];
}

export interface WeeklySchedule {
  id: string;
  classId: string;
  weekNumber: number;
  subject: string;
  topic: string;
}

// Added Course interface to resolve export error
export interface Course {
  /** Atlas name for the programme, shown beside its plain title. */
  code?: string;
  id: number;
  title: string;
  description: string;
}

// Added FacultyMember interface to resolve export error
export interface FacultyMember {
  id: number;
  name: string;
  subject: string;
  subjects: string[];
  photoUrl: string;
  bio: string;
}

// Added Testimonial interface to resolve export error
export interface Testimonial {
  id: number;
  quote: string;
  author: string;
  title: string;
  rating: number;
}

// Added Student interface to resolve export error
export interface Student {
  id: string;
  name: string;
  email?: string;
  institute_id: string;
  class_id?: string | null;
  roll_no?: string | null;
  password?: string;
  created_at?: string;
}

export interface TestAssignment {
  id: string;
  test_id: string;
  class_id: string;
  assigned_at?: string;
  opens_at?: string | null;
  closes_at?: string | null;
}

export interface TestMark {
  id: string;
  testName: string;
  testId: string;
  date: string;
  studentId: string;
  classId: string;
  marks: Record<string, number>; // subject -> mark
  maxMarks: number; // per subject assuming uniform for simplicity or can be Record
}


export interface Institute {
  id: string;
  name: string;
  email: string;
  password?: string; // Added for institute login
  logo_url?: string;
}

export interface AdminQuestionPaper {
  id: string;
  subject: 'Physics' | 'Chemistry' | 'Botany' | 'Zoology';
  fileName: string;
  accessibleInstituteIds: string[];
  fileContent: string; // Base64 encoded file content
  mimeType: string;
}

// export interface MCQ extends Question {
//   subject: string;
//   topic: string;
//   difficulty: string;
//   marks: number;
//   isFlagged: boolean;
//   flagReason?: string;
//   createdAt: string;
//   updatedAt: string;
// }

export interface MCQ {
  id?: string;
  createdAt?: string;
  updatedAt?: string;

  question: string;
  options: string[];

  inline_images?: string[];
  option_images?: (string | null)[];
  option_inline_images?: string[][];

  answer: string;
  answer_index?: number | null;
  explanation?: string;

  // New fields from the DOCX format
  source?: string;
  remarks?: string;

  grade?: string;
  subject: string;
  topic?: string;
  sub_topic?: string;
  skill_type?: 'Understanding' | 'Knowledge Based' | 'Application' | 'Analytical';
  question_type?: string;
  difficulty?: string;
  marks?: number;
  question_code?: string;
  imageUrl?: string;
  type?: "Multiple Choice" | "Short Answer" | "True/False";
  isFlagged?: boolean;
  flagReason?: string;

  parser_meta?: {
    unresolved_question_object?: boolean;
    unresolved_option_objects?: boolean[];
    unresolved_math_objects?: number;
    has_omml?: boolean;
    option_has_omml?: boolean[];
    warnings?: string[];
  };
}


export interface Question {
  id?: string;
  question: string;
  type: 'Multiple Choice' | 'Short Answer' | 'True/False';
  options?: string[];
  answer: string;
  explanation?: string;
  diagramDescription?: string;
  diagramSvg?: string;
}

// export interface Test {
//     id: string;
//     title: string;
//     date: string;
//     status: 'Upcoming' | 'Completed' | 'Assigned';
//     institute_id: string;
//     subject: string;
//     pdfFileName?: string;
//     question_ids?: string[];
//     duration?: number;
// }

// adjust the file/path where your types are defined
export type Test = {
  id?: string;                 // DB will generate this
  title: string;
  duration?: number | null;
  institute_id: string | null;
  question_ids: string[];      // array of MCQ ids (empty for offline/paper tests)
  date?: string | null;        // 'YYYY-MM-DD'
  status?: 'scheduled' | 'completed' | 'cancelled' | 'Upcoming';
  subject?: string | null;
  // Online-test scheduling (set by admin's Create Online Test)
  start_window?: string | null;
  end_window?: string | null;
  duration_minutes?: number | null;
  created_at?: string;
  // Legacy frontend-only fields — not columns on the live `tests` table.
  total_marks?: number;
  batch?: 'COMPASS' | 'AXIS' | 'NEXUS';
  pdfFileName?: string;
  questions?: Question[];
};



// Backend-aligned Attempt structures
export interface TestAttempt {
    id: string;
    testId: string;
    studentId: string;
    startedAt: string;
    completedAt?: string;
    status: 'in_progress' | 'completed' | 'expired';
    score: number;
    maxScore: number;
    rank?: number;
    answers?: AttemptAnswer[];
}

export interface AttemptAnswer {
    questionIndex: number;
    selectedOption: string;
    isCorrect: boolean;
}

export interface TestResult {
testId: string;
    studentId: string;
    score: number;
    maxScore: number;
    rank: number;
    totalStudents: number;
    grade: 'A+' | 'A' | 'B' | 'C' | 'D';
    correctCount: number;
    wrongCount: number;
    unattemptedCount: number;
    subjectBreakdown: {
      [subject: string]: {
        score: number;
        maxScore: number;
      }
    };
    studentAnswers?: Record<string, string>;
}

export interface Payment {
    id: string;
    date: string;
    amount: number;
    status: 'Paid' | 'Due';
}



