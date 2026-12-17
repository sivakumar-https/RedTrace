export type TopicStatus = 'not_started' | 'in_progress' | 'mastered';

export type StudyCategory = 'theory' | 'lab' | 'ctf' | 'tooling';

export type WorkspaceTab =
  | 'overview'
  | 'roadmap'
  | 'analyzer'
  | 'progress'
  | 'reference';

export interface UserProfile {
  userId: string;
  displayName: string;
  activePhaseId: string;
  currentStreak: number;
  longestStreak: number;
  lastStudyDate: string;
  totalMinutes: number;
}

export interface TopicProgress {
  userId: string;
  topicId: string;
  phaseId: string;
  status: TopicStatus;
  completedLabs: string[];
  confidence: number;
  notes: string;
}

export interface StudyLog {
  id: string;
  userId: string;
  dateKey: string;
  minutes: number;
  category: StudyCategory;
  phaseId: string;
  topicTitle: string;
  summary: string;
  createdAtMs: number;
}

export interface DailyLead {
  id: string;
  title: string;
  tactic: string;
  labTask: string;
  rationale: string;
  estimatedMinutes: number;
  completed: boolean;
}

export interface DailyLeadSet {
  userId: string;
  dateKey: string;
  focusGap: string;
  leads: DailyLead[];
}

export interface QuizItem {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  selectedIndex?: number;
}

export interface StudyAnalysis {
  id: string;
  userId: string;
  title: string;
  sourceType: 'text' | 'url';
  sourceRef: string;
  attackChainSummary: string;
  mitreTechniques: string[];
  cliBreakdown: string;
  opsecNotes: string;
  quiz: QuizItem[];
  quizScore: number;
  quizCompleted: boolean;
  createdAtMs: number;
}

export interface SavedSnippet {
  id: string;
  userId: string;
  tool: string;
  phaseId: string;
  title: string;
  command: string;
  notes: string;
  createdAtMs: number;
}

export interface LabExercise {
  id: string;
  label: string;
  debianHint: string;
}

export interface RoadmapTopic {
  id: string;
  phaseId: string;
  title: string;
  mitreId: string;
  tactic: string;
  estimatedHours: number;
  summary: string;
  keyConcepts: string[];
  labs: LabExercise[];
}

export interface RoadmapPhase {
  id: string;
  order: number;
  title: string;
  tacticCode: string;
  description: string;
  topics: RoadmapTopic[];
}

export interface ToolCommand {
  id: string;
  tool: string;
  phaseId: string;
  phaseLabel: string;
  mitreId: string;
  title: string;
  command: string;
  debianInstall: string;
  notes: string;
  opsecLevel: 'Low Noise' | 'Moderate' | 'Loud';
}
