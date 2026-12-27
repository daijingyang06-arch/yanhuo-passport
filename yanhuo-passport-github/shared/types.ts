export type CaptureStepKey =
  | 'front'
  | 'back'
  | 'left'
  | 'right'
  | 'bottom'
  | 'serial'
  | 'accessories';

export type FunctionTestKey =
  | 'screen'
  | 'cameras'
  | 'speakers'
  | 'mic'
  | 'charging'
  | 'wireless'
  | 'biometrics';

export type AccessoryKey = 'box' | 'cable' | 'charger' | 'pin' | 'case' | 'receipt';

export type TestResult = 'pass' | 'fail' | 'untested';
export type Severity = 'info' | 'minor' | 'major';
export type FindingSource = 'ai' | 'seller' | 'human';
export type AnalysisMode = 'pending' | 'demo' | 'vision' | 'basic';
export type ConditionGrade = 'S' | 'A' | 'B' | 'C' | 'D';
export type ChallengeStatus = 'pending' | 'submitted' | 'reviewed';
export type MatchResult = 'match' | 'mismatch' | 'unclear';
export type CaptureSource = 'camera' | 'demo';

export interface StorageOption {
  label: string;
  basePrice: number;
}

export interface ModelSpec {
  id: string;
  name: string;
  generation: string;
  year: number;
  storages: StorageOption[];
  colors: string[];
}

export interface CaptureStep {
  key: CaptureStepKey;
  order: number;
  label: string;
  shortLabel: string;
  instruction: string;
  tip: string;
  durationSec: number;
}

export interface FunctionTestSpec {
  key: FunctionTestKey;
  label: string;
  hint: string;
}

export interface AccessorySpec {
  key: AccessoryKey;
  label: string;
  weight: number;
}

export interface ChallengeItemSpec {
  key: string;
  label: string;
  description: string;
  stepKeys: CaptureStepKey[];
}

export interface CatalogResponse {
  videoProvider?: '通义千问'|'OpenAI';
  models: ModelSpec[];
  captureSteps: CaptureStep[];
  functionTests: FunctionTestSpec[];
  accessories: AccessorySpec[];
  challengeItems: ChallengeItemSpec[];
  priceDisclaimer: string;
}

export interface Scan {
  hardware?: {
    ram:string|null;total:string|null;free:string|null;
    learned:number|null;reference:number|null;ratio:number|null;
    level:number|null;temperature:number|null;voltage:number|null;
    product:string;region:string;patch:string;boot:string;verified:string;rates:number[];
    range:number[]|null;charging:string;
    soc:string;screen?:string;build:string;
  };
  model: string | null;
  storage: string | null;
  os: string | null;
  batteryHealth: number | null;
  cycles: number | null;
  estimated?: boolean;
}
export interface Checks {
  cycleFromLog?:boolean;
  repairSource?:string;
  repairNote?:string;
  cycles?: number | null;
  batterySource?: string;
  batteryHealth: number | null;
  tests: Record<FunctionTestKey, TestResult>;
  accessories: Record<AccessoryKey, boolean>;
}

export interface Scores {
  overall: number | null;
  appearance: number | null;
  function: number | null;
  accessories: number;
  coverage: number;
  grade: ConditionGrade | null;
  gradeLabel: string;
  basis: 'demo' | 'vision' | 'seller' | 'none';
}

export interface QualityMetrics {
  brightness: number;
  overexposed: number;
  dark: number;
  sharpness: number;
}

export interface Capture {
  id: number;
  stepKey: CaptureStepKey;
  clipPath: string | null;
  posterPath: string | null;
  contactSheetPath: string | null;
  evidenceKind: 'video' | 'image';
  durationMs: number | null;
  quality: QualityMetrics | null;
  hash: string | null;
  source: CaptureSource;
  nonce: string | null;
  createdAt: string;
}

export interface Finding {
  id: number;
  stepKey: CaptureStepKey | null;
  kind: string;
  severity: Severity;
  location: string;
  description: string;
  confidence: number | null;
  source: FindingSource;
  evidencePath: string | null;
  evidenceKind: 'video' | 'image' | null;
  evidenceTimeMs: number | null;
  createdAt: string;
}

export interface NewFindingInput {
  stepKey?: CaptureStepKey | null;
  kind?: string;
  severity: Severity;
  location?: string;
  description: string;
  confidence?: number | null;
  evidencePath?: string | null;
  evidenceKind?: 'video' | 'image' | null;
  evidenceTimeMs?: number | null;
}

export interface PriceBreakdown {
  low: number;
  mid: number;
  high: number;
  fast: number;
  wait: number;
  sampleCount: number;
  dateRange: { from: string; to: string };
  source: string;
  basis: string;
  disclaimer: string;
  distribution: number[];
  assumedCondition: boolean;
}

export interface SealInfo {
  sealId: string | null;
  sealedAt: string | null;
  videoPath: string | null;
  videoHash: string | null;
  videoAt: string | null;
  posterPath: string | null;
}

export interface UnboxingInfo {
  submittedAt: string;
  sealId: string | null;
  serialMatch: MatchResult;
  appearanceMatch: MatchResult;
  note: string;
  videoPath: string | null;
  videoHash: string | null;
  posterPath: string | null;
}

export interface AuditEvent {
  id: number;
  type: string;
  label: string;
  detail: Record<string, unknown> | null;
  createdAt: string;
}

export interface ChallengeSummary {
  id: string;
  status: ChallengeStatus;
  items: string[];
  createdAt: string;
  submittedAt: string | null;
  reviewedAt: string | null;
  result: { result: MatchResult; note: string } | null;
}

export interface ChallengeDetail {
  id: string;
  passportId: string;
  passportSlug: string;
  items: ChallengeItemSpec[];
  nonce: string;
  status: ChallengeStatus;
  clipPath: string | null;
  posterPath: string | null;
  evidenceKind: 'video' | null;
  durationMs: number | null;
  hash: string | null;
  quality: QualityMetrics | null;
  result: { result: MatchResult; note: string } | null;
  createdAt: string;
  submittedAt: string | null;
  reviewedAt: string | null;
  passport: PassportDetail;
}

export interface PassportSummary {
  id: string;
  slug: string | null;
  status: 'draft' | 'published';
  isDemo: boolean;
  analysisMode: AnalysisMode;
  sellerName: string;
  modelId: string;
  modelName: string;
  storage: string;
  color: string | null;
  conditionScore: number | null;
  conditionGrade: ConditionGrade | null;
  overallGradeLabel: string | null;
  price: PriceBreakdown | null;
  coverCount: number;
  totalSteps: number;
  majorFindings: number;
  minorFindings: number;
  createdAt: string;
  publishedAt: string | null;
  latestChallenge: ChallengeSummary | null;
  coverImage: string | null;
}

export interface PassportDetail extends PassportSummary {
  captureNonce?: string;
  sellerNote: string;
  analysisSummary: string | null;
  analyzedAt: string | null;
  checks: Checks;
  scores: Scores | null;
  findings: Finding[];
  captures: Capture[];
  limits: string[];
  questions: string[];
  audit: AuditEvent[];
  seal: SealInfo;
  unboxing: UnboxingInfo | null;
  evidenceReady: boolean;
}

export interface PassportListResponse {
  items: PassportSummary[];
}

export interface CreatePassportRequest {
  initial?: Partial<Checks>;
  modelId: string;
  storage: string;
  color?: string;
  sellerName: string;
}

export interface CreateChallengeRequest {
  items: string[];
}

export interface ReviewChallengeRequest {
  result: MatchResult;
  note?: string;
}

export interface UnboxRequest {
  serialMatch: MatchResult;
  appearanceMatch: MatchResult;
  note?: string;
}
