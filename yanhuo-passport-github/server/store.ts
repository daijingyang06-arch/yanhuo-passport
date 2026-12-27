import crypto from 'node:crypto';
import type {
  AnalysisMode,
  AuditEvent,
  Capture,
  CaptureSource,
  CaptureStepKey,
  ChallengeDetail,
  ChallengeStatus,
  ChallengeSummary,
  Checks,
  Finding,
  FindingSource,
  MatchResult,
  NewFindingInput,
  PassportDetail,
  PassportSummary,
  PriceBreakdown,
  QualityMetrics,
  Scores,
  SealInfo,
  Severity,
  UnboxingInfo,
} from '../shared/types';
import {
  CAPTURE_STEPS,
  CHALLENGE_ITEMS,
  FUNCTION_TESTS,
  getCaptureStep,
  getChallengeItem,
  getModel,
  getStoragePrice,
} from './catalog';
import { db } from './db';
import { HttpError } from './httpError';
import { computePrice } from './price';
import {
  buildLimits,
  computeScores,
  defaultChecks,
  normalizeChecks,
  TOTAL_CAPTURE_STEPS,
} from './scoring';

type Row = Record<string, unknown>;

interface PassportRow extends Row {
  id: string;
  slug: string | null;
  status: 'draft' | 'published';
  is_demo: number;
  seller_name: string;
  model_id: string;
  storage: string;
  color: string | null;
  seller_note: string;
  capture_nonce: string;
  analysis_mode: AnalysisMode;
  analysis_summary: string | null;
  analyzed_at: string | null;
  condition_score: number | null;
  condition_grade: string | null;
  scores_json: string | null;
  checks_json: string;
  price_json: string | null;
  limits_json: string;
  created_at: string;
  updated_at: string;
  published_at: string | null;
  seal_id: string | null;
  sealed_at: string | null;
  seal_video_path: string | null;
  seal_video_hash: string | null;
  seal_video_at: string | null;
  seal_poster_path: string | null;
  unboxing_json: string | null;
  unboxed_at: string | null;
}

interface CaptureRow extends Row {
  id: number;
  passport_id: string;
  step_key: CaptureStepKey;
  clip_path: string | null;
  poster_path: string | null;
  contact_sheet_path: string | null;
  evidence_kind: 'video' | 'image';
  duration_ms: number | null;
  quality_json: string | null;
  hash: string | null;
  source: CaptureSource;
  nonce: string | null;
  created_at: string;
  updated_at: string;
}

interface FindingRow extends Row {
  id: number;
  passport_id: string;
  step_key: CaptureStepKey | null;
  kind: string | null;
  severity: Severity;
  location: string;
  description: string;
  confidence: number | null;
  source: FindingSource;
  evidence_path: string | null;
  evidence_kind: 'video' | 'image' | null;
  evidence_time_ms: number | null;
  created_at: string;
}

interface ChallengeRow extends Row {
  id: string;
  passport_id: string;
  items_json: string;
  nonce: string;
  status: ChallengeStatus;
  clip_path: string | null;
  poster_path: string | null;
  evidence_kind: string | null;
  duration_ms: number | null;
  quality_json: string | null;
  hash: string | null;
  result_json: string | null;
  created_at: string;
  submitted_at: string | null;
  reviewed_at: string | null;
}

interface EventRow extends Row {
  id: number;
  passport_id: string;
  type: string;
  label: string;
  detail_json: string | null;
  created_at: string;
}

export interface CreatePassportInput {
  initial?: Partial<Checks>;
  modelId: string;
  storage: string;
  color?: string;
  sellerName: string;
  sellerNote?: string;
}

export interface CreatePassportOptions {
  isDemo?: boolean;
  id?: string;
  slug?: string;
  createdAt?: string;
}

export interface CaptureInput {
  stepKey: CaptureStepKey;
  clipPath: string | null;
  posterPath: string | null;
  contactSheetPath?: string | null;
  evidenceKind: 'video' | 'image';
  durationMs: number | null;
  quality: QualityMetrics | null;
  hash: string | null;
  source: CaptureSource;
  nonce: string | null;
}

export interface UnboxingInput {
  serialMatch: MatchResult;
  appearanceMatch: MatchResult;
  note: string;
  videoPath: string;
  videoHash: string;
  posterPath: string | null;
}

export const nowIso = (): string => new Date().toISOString();

function randomId(prefix: string, bytes = 5): string {
  return `${prefix}_${crypto.randomBytes(bytes).toString('hex')}`;
}

export function randomCode(length = 6): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(length);
  let result = '';
  for (let index = 0; index < length; index += 1) {
    result += alphabet[bytes[index] % alphabet.length];
  }
  return result;
}

function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function toBool(value: unknown): boolean {
  return value === 1 || value === true || value === '1';
}

function addEvent(
  passportId: string,
  type: string,
  label: string,
  detail: Record<string, unknown> | null = null,
  createdAt = nowIso(),
): void {
  db.prepare(
    'INSERT INTO events (passport_id, type, label, detail_json, created_at) VALUES (?, ?, ?, ?, ?)',
  ).run(passportId, type, label, detail ? JSON.stringify(detail) : null, createdAt);
}

function getPassportRow(id: string): PassportRow | undefined {
  return db.prepare('SELECT * FROM passports WHERE id = ?').get(id) as
    | PassportRow
    | undefined;
}

function getPassportRowBySlug(slug: string): PassportRow | undefined {
  return db.prepare('SELECT * FROM passports WHERE slug = ?').get(slug) as
    | PassportRow
    | undefined;
}

function getCaptureRows(passportId: string): CaptureRow[] {
  return db
    .prepare('SELECT * FROM captures WHERE passport_id = ?')
    .all(passportId) as unknown as CaptureRow[];
}

function getFindingRows(passportId: string): FindingRow[] {
  return db
    .prepare(
      `SELECT * FROM findings WHERE passport_id = ?
       ORDER BY CASE severity WHEN 'major' THEN 0 WHEN 'minor' THEN 1 ELSE 2 END, id`,
    )
    .all(passportId) as unknown as FindingRow[];
}

function getChallengeRow(id: string): ChallengeRow | undefined {
  return db.prepare('SELECT * FROM challenges WHERE id = ?').get(id) as
    | ChallengeRow
    | undefined;
}

function getLatestChallengeRow(passportId: string): ChallengeRow | undefined {
  return db
    .prepare('SELECT * FROM challenges WHERE passport_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1')
    .get(passportId) as ChallengeRow | undefined;
}

function captureToModel(row: CaptureRow): Capture {
  return {
    id: row.id,
    stepKey: row.step_key,
    clipPath: row.clip_path,
    posterPath: row.poster_path,
    contactSheetPath: row.contact_sheet_path,
    evidenceKind: row.evidence_kind,
    durationMs: row.duration_ms,
    quality: parseJson<QualityMetrics | null>(row.quality_json, null),
    hash: row.hash,
    source: row.source,
    nonce: row.nonce,
    createdAt: row.created_at,
  };
}

function findingToModel(row: FindingRow): Finding {
  return {
    id: row.id,
    stepKey: row.step_key,
    kind: row.kind ?? '',
    severity: row.severity,
    location: row.location,
    description: row.description,
    confidence: row.confidence,
    source: row.source,
    evidencePath: row.evidence_path,
    evidenceKind: row.evidence_kind,
    evidenceTimeMs: row.evidence_time_ms,
    createdAt: row.created_at,
  };
}

function challengeSummary(row: ChallengeRow | undefined): ChallengeSummary | null {
  if (!row) return null;
  return {
    id: row.id,
    status: row.status,
    items: parseJson<string[]>(row.items_json, []),
    createdAt: row.created_at,
    submittedAt: row.submitted_at,
    reviewedAt: row.reviewed_at,
    result: parseJson<{ result: MatchResult; note: string } | null>(row.result_json, null),
  };
}

function orderCaptures(rows: CaptureRow[]): CaptureRow[] {
  const order = new Map(CAPTURE_STEPS.map((step) => [step.key, step.order]));
  return [...rows].sort(
    (a, b) => (order.get(a.step_key) ?? 99) - (order.get(b.step_key) ?? 99),
  );
}

function getCoverImage(passportId: string): string | null {
  const row = db
    .prepare(
      `SELECT COALESCE(poster_path, contact_sheet_path, clip_path) AS cover
       FROM captures WHERE passport_id = ?
       ORDER BY CASE step_key WHEN 'front' THEN 0 WHEN 'back' THEN 1 ELSE 2 END, id
       LIMIT 1`,
    )
    .get(passportId) as { cover: string | null } | undefined;
  return row?.cover ?? null;
}

function summaryFromRow(row: PassportRow): PassportSummary {
  const captures = getCaptureRows(row.id);
  const findings = getFindingRows(row.id);
  const scores = parseJson<Scores | null>(row.scores_json, null);
  return {
    id: row.id,
    slug: row.slug,
    status: row.status,
    isDemo: toBool(row.is_demo),
    analysisMode: row.analysis_mode,
    sellerName: row.seller_name,
    modelId: row.model_id,
    modelName: getModel(row.model_id)?.name ?? row.model_id,
    storage: row.storage,
    color: row.color,
    conditionScore: row.condition_score,
    conditionGrade: (row.condition_grade as PassportSummary['conditionGrade']) ?? null,
    overallGradeLabel: scores?.gradeLabel ?? null,
    price: parseJson<PriceBreakdown | null>(row.price_json, null),
    coverCount: captures.length,
    totalSteps: TOTAL_CAPTURE_STEPS,
    majorFindings: findings.filter((finding) => finding.severity === 'major').length,
    minorFindings: findings.filter((finding) => finding.severity === 'minor').length,
    createdAt: row.created_at,
    publishedAt: row.published_at,
    latestChallenge: challengeSummary(getLatestChallengeRow(row.id)),
    coverImage: getCoverImage(row.id),
  };
}

function buildQuestions(
  row: PassportRow,
  findings: Finding[],
  captures: Capture[],
  checks: Checks,
): string[] {
  const questions: string[] = [];
  const major = findings.find((finding) => finding.severity === 'major');
  const minor = findings.find((finding) => finding.severity === 'minor');
  if (major) {
    questions.push(
      `请补拍「${major.location || major.description}」在侧光下的近景，并说明是否影响使用。`,
    );
  } else if (minor) {
    questions.push(
      `请补拍「${minor.location || minor.description}」的近景，确认划痕或磕碰的范围。`,
    );
  }

  const serialCapture = captures.find((capture) => capture.stepKey === 'serial');
  if (!serialCapture) {
    questions.push('请补拍序列号 / IMEI 画面，并确认与设置页一致。');
  } else {
    questions.push('请展示序列号 / IMEI，并与护照里的记录并排停留 2 秒。');
  }

  const untested = FUNCTION_TESTS.filter((test) => checks.tests[test.key] === 'untested');
  if (untested.length > 0) {
    questions.push(`请演示未测试的功能：${untested.map((test) => test.label).join('、')}。`);
  }

  if (!checks.accessories.box) {
    questions.push('请确认包装盒是否确实不随附，并展示实际配件。');
  }

  if (questions.length < 4) {
    questions.push('收货时请连续录制开箱，并核对封条编号与序列号。');
  }
  return Array.from(new Set(questions)).slice(0, 4);
}

export function getPassportDetail(
  idOrSlug: string,
  publicView = false,
  bySlug = false,
): PassportDetail | null {
  const row = bySlug ? getPassportRowBySlug(idOrSlug) : getPassportRow(idOrSlug);
  if (!row) return null;
  if (publicView && row.status !== 'published') return null;

  const captureRows = orderCaptures(getCaptureRows(row.id));
  const captures = captureRows.map(captureToModel);
  const findings = getFindingRows(row.id).map(findingToModel);
  const checks = normalizeChecks(parseJson<unknown>(row.checks_json, defaultChecks()));
  const scores = parseJson<Scores | null>(row.scores_json, null);
  const events = db
    .prepare('SELECT * FROM events WHERE passport_id = ? ORDER BY id ASC')
    .all(row.id) as unknown as EventRow[];

  const seal: SealInfo = {
    sealId: row.seal_id,
    sealedAt: row.sealed_at,
    videoPath: row.seal_video_path,
    videoHash: row.seal_video_hash,
    videoAt: row.seal_video_at,
    posterPath: row.seal_poster_path,
  };
  const unboxing = parseJson<UnboxingInfo | null>(row.unboxing_json, null);

  const summary = summaryFromRow(row);
  return {
    ...summary,
    ...(publicView ? {} : { captureNonce: row.capture_nonce }),
    sellerNote: row.seller_note,
    analysisMode: row.analysis_mode,
    analysisSummary: row.analysis_summary,
    analyzedAt: row.analyzed_at,
    checks,
    scores,
    findings,
    captures,
    limits: parseJson<string[]>(row.limits_json, []),
    questions: buildQuestions(row, findings, captures, checks),
    audit: events.map((event) => ({
      id: event.id,
      type: event.type,
      label: event.label,
      detail: parseJson<Record<string, unknown> | null>(event.detail_json, null),
      createdAt: event.created_at,
    })) satisfies AuditEvent[],
    seal,
    unboxing,
    evidenceReady: captures.length >= TOTAL_CAPTURE_STEPS,
  };
}

export function listPassports(limit = 30): PassportSummary[] {
  const rows = db
    .prepare('SELECT * FROM passports ORDER BY created_at DESC, rowid DESC LIMIT ?')
    .all(Math.max(1, Math.min(100, Math.round(limit)))) as unknown as PassportRow[];
  return rows.map(summaryFromRow);
}

export function createPassport(
  input: CreatePassportInput,
  options: CreatePassportOptions = {},
): PassportDetail {
  const model = getModel(input.modelId);
  if (!model) throw new HttpError(400, '不支持的机型');
  if (!model.storages.some((item) => item.label === input.storage)) {
    throw new HttpError(400, '不支持的容量');
  }
  const sellerName = input.sellerName.trim();
  if (!sellerName) throw new HttpError(400, '请填写卖家昵称');
  if (sellerName.length > 24) throw new HttpError(400, '卖家昵称不能超过 24 个字');

  const id = options.id ?? randomId('p');
  const idExists = db.prepare('SELECT 1 FROM passports WHERE id = ?').get(id);
  if (idExists) throw new HttpError(409, '护照编号冲突，请重试');

  let slug = options.slug ?? null;
  if (slug) {
    if (db.prepare('SELECT 1 FROM passports WHERE slug = ?').get(slug)) {
      throw new HttpError(409, '护照短链冲突，请重试');
    }
  }

  const checks = normalizeChecks(input.initial);
  const createdAt = options.createdAt ?? nowIso();
  db.prepare(
    `INSERT INTO passports
      (id, slug, status, is_demo, seller_name, model_id, storage, color, seller_note,
       capture_nonce, analysis_mode, checks_json, limits_json, created_at, updated_at)
     VALUES (?, ?, 'draft', ?, ?, ?, ?, ?, ?, ?, 'pending', ?, '[]', ?, ?)`,
  ).run(
    id,
    slug,
    options.isDemo ? 1 : 0,
    sellerName,
    model.id,
    input.storage,
    input.color?.trim() || null,
    input.sellerNote?.trim() || '',
    randomCode(6),
    JSON.stringify(checks),
    createdAt,
    createdAt,
  );

  addEvent(id, 'created', '创建验货档案', {
    model: model.name,
    storage: input.storage,
  });
  refreshDerived(id);
  return getPassportDetail(id, false)!;
}

export function updateChecks(
  id: string,
  input: { checks?: unknown; sellerNote?: string },
): PassportDetail {
  const row = getPassportRow(id);
  if (!row) throw new HttpError(404, '护照不存在');
  if (row.status === 'published') throw new HttpError(409, '护照已发布，内容不可修改');

  const checks = input.checks === undefined ? normalizeChecks(parseJson(row.checks_json, defaultChecks())) : normalizeChecks(input.checks);
  const sellerNote = input.sellerNote === undefined ? row.seller_note : input.sellerNote.trim().slice(0, 1000);
  db.prepare(
    'UPDATE passports SET checks_json = ?, seller_note = ?, updated_at = ? WHERE id = ?',
  ).run(JSON.stringify(checks), sellerNote, nowIso(), id);
  addEvent(id, 'checks', '更新功能与配件清单');
  refreshDerived(id);
  return getPassportDetail(id, false)!;
}

export function saveCapture(id: string, input: CaptureInput): PassportDetail {
  const row = getPassportRow(id);
  if (!row) throw new HttpError(404, '护照不存在');
  if (row.status === 'published') throw new HttpError(409, '护照已发布，证据不可修改');
  if (input.nonce !== row.capture_nonce) {
    throw new HttpError(400, '拍摄口令不匹配，请刷新页面后重试');
  }
  if (!getCaptureStep(input.stepKey)) throw new HttpError(400, '未知的拍摄步骤');
  if (input.durationMs !== null && input.durationMs < 3000) {
    throw new HttpError(400, '单段素材至少需要 3 秒');
  }

  const now = nowIso();
  db.prepare(
    `INSERT INTO captures
      (passport_id, step_key, clip_path, poster_path, contact_sheet_path, evidence_kind, duration_ms,
       quality_json, hash, source, nonce, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(passport_id, step_key) DO UPDATE SET
       clip_path = excluded.clip_path,
       poster_path = excluded.poster_path,
       contact_sheet_path = excluded.contact_sheet_path,
       evidence_kind = excluded.evidence_kind,
       duration_ms = excluded.duration_ms,
       quality_json = excluded.quality_json,
       hash = excluded.hash,
       source = excluded.source,
       nonce = excluded.nonce,
       updated_at = excluded.updated_at`,
  ).run(
    id,
    input.stepKey,
    input.clipPath,
    input.posterPath,
    input.contactSheetPath ?? null,
    input.evidenceKind,
    input.durationMs,
    input.quality ? JSON.stringify(input.quality) : null,
    input.hash,
    input.source,
    input.nonce,
    now,
    now,
  );

  if (row.analysis_mode !== 'pending') {
    db.prepare("DELETE FROM findings WHERE passport_id=? AND source IN ('ai','human')").run(id);
    db.prepare("UPDATE passports SET analysis_mode='pending',analysis_summary=NULL,analyzed_at=NULL WHERE id=?").run(id);
  }
  addEvent(id, 'capture', `拍摄证据 · ${getCaptureStep(input.stepKey)?.label ?? input.stepKey}`, {
    stepKey: input.stepKey,
    hash: input.hash,
    source: input.source,
    quality: input.quality,
  });
  refreshDerived(id);
  return getPassportDetail(id, false)!;
}

function insertFinding(
  passportId: string,
  finding: NewFindingInput,
  source: FindingSource,
): void {
  const capture = finding.stepKey
    ? (db
        .prepare('SELECT * FROM captures WHERE passport_id = ? AND step_key = ?')
        .get(passportId, finding.stepKey) as CaptureRow | undefined)
    : undefined;
  const evidencePath =
    finding.evidencePath ?? capture?.poster_path ?? capture?.clip_path ?? null;
  const evidenceKind =
    finding.evidenceKind ??
    (capture ? (capture.poster_path ? 'image' : capture.clip_path ? 'video' : null) : null);
  db.prepare(
    `INSERT INTO findings
      (passport_id, step_key, kind, severity, location, description, confidence,
       source, evidence_path, evidence_kind, evidence_time_ms, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    passportId,
    finding.stepKey ?? null,
    finding.kind ?? null,
    finding.severity,
    finding.location ?? '',
    finding.description.trim(),
    finding.confidence ?? null,
    source,
    evidencePath,
    evidenceKind,
    finding.evidenceTimeMs ?? null,
    nowIso(),
  );
}

export function addSellerFinding(id: string, input: NewFindingInput): PassportDetail {
  const row = getPassportRow(id);
  if (!row) throw new HttpError(404, '护照不存在');
  if (row.status === 'published') throw new HttpError(409, '护照已发布，内容不可修改');
  if (!input.description.trim()) throw new HttpError(400, '请填写瑕疵描述');
  if (input.description.length > 300) throw new HttpError(400, '瑕疵描述不能超过 300 字');
  if (input.severity !== 'minor' && input.severity !== 'major') {
    throw new HttpError(400, '请选择轻微或重要');
  }
  if (input.stepKey && !getCaptureStep(input.stepKey)) {
    throw new HttpError(400, '未知的拍摄步骤');
  }
  insertFinding(
    id,
    {
      ...input,
      location: input.location?.trim() ?? '',
      severity: input.severity,
    },
    'seller',
  );
  addEvent(id, 'seller_finding', '补充卖家自述瑕疵', {
    severity: input.severity,
    location: input.location ?? '',
  });
  refreshDerived(id);
  return getPassportDetail(id, false)!;
}

export function deleteSellerFinding(id: string, findingId: number): PassportDetail {
  const row = getPassportRow(id);
  if (!row) throw new HttpError(404, '护照不存在');
  if (row.status === 'published') throw new HttpError(409, '护照已发布，内容不可修改');
  const result = db
    .prepare("DELETE FROM findings WHERE id = ? AND passport_id = ? AND source = 'seller'")
    .run(findingId, id);
  if (!result.changes) throw new HttpError(404, '没有找到可删除的卖家自述');
  addEvent(id, 'seller_finding_deleted', '删除卖家自述瑕疵', { findingId });
  refreshDerived(id);
  return getPassportDetail(id, false)!;
}

export function applyAnalysis(
  id: string,
  mode: Exclude<AnalysisMode, 'pending'>,
  summary: string,
  findings: NewFindingInput[],
): PassportDetail {
  const row = getPassportRow(id);
  if (!row) throw new HttpError(404, '护照不存在');
  if (row.status === 'published') throw new HttpError(409, '护照已发布，不能重新分析');
  if (!Array.isArray(findings)) throw new HttpError(400, '分析结果格式错误');

  db.prepare("DELETE FROM findings WHERE passport_id = ? AND source IN ('ai','human')").run(id);
  for (const finding of findings.slice(0, 40)) {
    if (!finding.description?.trim()) continue;
    if (finding.stepKey && !getCaptureStep(finding.stepKey)) continue;
    if (finding.severity !== 'minor' && finding.severity !== 'major' && finding.severity !== 'info') {
      continue;
    }
    insertFinding(
      id,
      {
        ...finding,
        location: finding.location?.trim() ?? '',
        description: finding.description.trim().slice(0, 320),
      },
      'ai',
    );
  }
  db.prepare(
    `UPDATE passports SET analysis_mode = ?, analysis_summary = ?, analyzed_at = ?, updated_at = ? WHERE id = ?`,
  ).run(mode, summary, nowIso(), nowIso(), id);
  addEvent(
    id,
    'analysis',
    mode === 'vision'
      ? '完成 AI 视觉分析'
      : mode === 'demo'
        ? '载入示例分析'
        : '完成证据整理（未启用视觉识别）',
    { mode, findingCount: findings.length },
  );
  refreshDerived(id);
  return getPassportDetail(id, false)!;
}

export function refreshDraftScores() {
  const rows=db.prepare("SELECT id FROM passports WHERE status='draft' AND is_demo=0").all();
  for(const row of rows) refreshDerived(String(row.id),true);
}

export function refreshDerived(id: string,preserveTime=false): void {
  const row = getPassportRow(id);
  if (!row) return;
  const captures = getCaptureRows(id);
  const findings = getFindingRows(id).map(findingToModel);
  const checks = normalizeChecks(parseJson<unknown>(row.checks_json, defaultChecks()));
  const scores = computeScores({
    findings,
    checks,
    capturedCount: captures.length,
    mode: row.analysis_mode,
  });
  const limits = buildLimits({
    mode: row.analysis_mode,
    isDemo: toBool(row.is_demo),
    findings,
    checks,
    captures: captures.map(captureToModel),
  });
  const price = computePrice(row.model_id, row.storage, scores, checks);
  if (price && scores.overall!==null && row.analysis_mode === 'vision') {
    const baseline = computeScores({
      findings: findings.filter(f=>f.source==='seller'), checks,
      capturedCount: captures.length, mode:'vision'
    });
    const ref = computePrice(row.model_id,row.storage,baseline,checks);
    if (ref) price.basis += ' 保持其他条件不变，AI 外观观察（含卖家复核）对演示中位价的影响约为 '+(price.mid-ref.mid)+' 元。';
  }

  db.prepare(
    `UPDATE passports
     SET condition_score = ?, condition_grade = ?, scores_json = ?, price_json = ?,
         limits_json = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    scores.overall,
    scores.grade,
    JSON.stringify(scores),
    price ? JSON.stringify(price) : null,
    JSON.stringify(limits),
    preserveTime?row.updated_at:nowIso(),
    id,
  );
}

function uniqueSlug(): string {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const slug = crypto.randomBytes(5).toString('base64url').replace(/[^a-zA-Z0-9]/g, '').slice(0, 8);
    if (slug.length >= 6 && !db.prepare('SELECT 1 FROM passports WHERE slug = ?').get(slug)) {
      return slug;
    }
  }
  return randomId('p').replace('_', '').slice(0, 10);
}

export function reviewAI(id:string, findingId:number, severity:Severity, note:string) {
  const row = getPassportRow(id);
  const f = getFindingRows(id).find(x=>x.id===findingId && x.source==='ai');
  if (!row || row.status !== 'draft' || !f) throw new HttpError(409,'仅能复核草稿中的 AI 观察');
  if ((severity !== f.severity || f.kind==='mismatch'||f.kind==='unclear') && !note) throw new HttpError(400,'请填写更正理由');
  const description = (note ? '卖家更正：'+note : '卖家确认')+'（AI 原判 '+f.severity+'：'+f.description+'）';
  db.prepare("UPDATE findings SET source='human', severity=?,description=?,confidence=NULL WHERE id=?").run(severity,description,findingId);
  db.prepare("UPDATE passports SET analysis_summary=? WHERE id=?").run('已由卖家复核部分或全部 AI 观察，评级与估价按当前记录计算。',id);
  addEvent(id,'review','卖家复核 AI 观察',{findingId, severity, note});
  refreshDerived(id);
  return getPassportDetail(id,false)!;
}

export function publishPassport(id: string): PassportDetail {
  const row = getPassportRow(id);
  if (!row) throw new HttpError(404, '护照不存在');
  if (row.status === 'published') return getPassportDetail(id, false)!;
  const captures = getCaptureRows(id);
  if (captures.length < TOTAL_CAPTURE_STEPS) {
    throw new HttpError(409, `还有 ${TOTAL_CAPTURE_STEPS - captures.length} 个检查步骤未拍摄，补齐后才能发布`);
  }
  if (row.analysis_mode === 'pending') {
    throw new HttpError(409, '请先生成检验报告');
  }
  const slug = row.slug ?? uniqueSlug();
  const now = nowIso();
  db.prepare(
    `UPDATE passports SET status = 'published', slug = ?, published_at = ?, updated_at = ? WHERE id = ?`,
  ).run(slug, now, now, id);
  addEvent(id, 'published', '发布商品护照', { slug });
  refreshDerived(id);
  return getPassportDetail(id, false)!;
}

export function createChallenge(slug: string, itemKeys: string[]): ChallengeDetail {
  const passport = getPassportDetail(slug, true, true);
  if (!passport) throw new HttpError(404, '护照不存在或尚未发布');
  const validKeys = itemKeys.filter((key) => getChallengeItem(key));
  const uniqueKeys = Array.from(new Set(validKeys));
  if (uniqueKeys.length === 0) throw new HttpError(400, '请至少选择一个挑战项目');

  const id = randomId('c', 6);
  const now = nowIso();
  db.prepare(
    `INSERT INTO challenges (id, passport_id, items_json, nonce, status, created_at)
     VALUES (?, ?, ?, ?, 'pending', ?)`,
  ).run(id, passport.id, JSON.stringify(uniqueKeys), randomCode(6), now);
  addEvent(passport.id, 'challenge_created', '发起实时挑战', {
    challengeId: id,
    items: uniqueKeys,
  });
  return getChallengeDetail(id)!;
}

export function getChallengeDetail(id: string): ChallengeDetail | null {
  const row = getChallengeRow(id);
  if (!row) return null;
  const passport = getPassportDetail(row.passport_id, true, false);
  if (!passport) return null;
  const itemKeys = parseJson<string[]>(row.items_json, []);
  const items = itemKeys
    .map((key) => getChallengeItem(key))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
  const result = parseJson<{ result: MatchResult; note: string } | null>(row.result_json, null);
  return {
    id: row.id,
    passportId: row.passport_id,
    passportSlug: passport.slug ?? '',
    items,
    nonce: row.nonce,
    status: row.status,
    clipPath: row.clip_path,
    posterPath: row.poster_path,
    evidenceKind: row.clip_path ? 'video' : null,
    durationMs: row.duration_ms,
    hash: row.hash,
    quality: parseJson<QualityMetrics | null>(row.quality_json, null),
    result,
    createdAt: row.created_at,
    submittedAt: row.submitted_at,
    reviewedAt: row.reviewed_at,
    passport: passport as PassportDetail,
  };
}

export function submitChallenge(
  id: string,
  input: {
    nonce: string;
    clipPath: string;
    posterPath: string | null;
    durationMs: number;
    quality: QualityMetrics | null;
    hash: string;
  },
): ChallengeDetail {
  const row = getChallengeRow(id);
  if (!row) throw new HttpError(404, '挑战不存在');
  if (row.status !== 'pending') throw new HttpError(409, '这段挑战已经提交');
  if (input.nonce !== row.nonce) throw new HttpError(400, '挑战口令不匹配');
  if (input.durationMs < 3000) throw new HttpError(400, '挑战视频至少需要 3 秒');
  const now = nowIso();
  db.prepare(
    `UPDATE challenges SET status = 'submitted', clip_path = ?, poster_path = ?, evidence_kind = 'video',
       duration_ms = ?, quality_json = ?, hash = ?, submitted_at = ? WHERE id = ?`,
  ).run(
    input.clipPath,
    input.posterPath,
    input.durationMs,
    input.quality ? JSON.stringify(input.quality) : null,
    input.hash,
    now,
    id,
  );
  addEvent(row.passport_id, 'challenge_submitted', '卖家提交实时挑战', {
    challengeId: id,
    hash: input.hash,
  });
  return getChallengeDetail(id)!;
}

export function reviewChallenge(
  id: string,
  result: MatchResult,
  note: string,
): ChallengeDetail {
  const row = getChallengeRow(id);
  if (!row) throw new HttpError(404, '挑战不存在');
  if (row.status === 'pending') throw new HttpError(409, '卖家还没有提交挑战视频');
  if (!['match', 'mismatch', 'unclear'].includes(result)) {
    throw new HttpError(400, '无效的核验结果');
  }
  const now = nowIso();
  db.prepare(
    `UPDATE challenges SET status = 'reviewed', result_json = ?, reviewed_at = ? WHERE id = ?`,
  ).run(JSON.stringify({ result, note: note.trim().slice(0, 500) }), now, id);
  addEvent(row.passport_id, 'challenge_reviewed', '买家完成挑战核验', {
    challengeId: id,
    result,
  });
  return getChallengeDetail(id)!;
}

export function sealPassport(
  slug: string,
  sealId: string,
  video?: { path: string; hash: string; posterPath?: string | null } | null,
): PassportDetail {
  const row = getPassportRowBySlug(slug);
  if (!row) throw new HttpError(404, '护照不存在');
  if (row.status !== 'published') throw new HttpError(409, '护照尚未发布');
  if (row.unboxing_json) throw new HttpError(409, '已经进入开箱核验，不能修改封条');
  const normalized = sealId.trim().toUpperCase();
  if (normalized.length < 4 || normalized.length > 24) {
    throw new HttpError(400, '封条编号长度需要在 4–24 个字符之间');
  }
  const now = nowIso();
  db.prepare(
    `UPDATE passports SET seal_id = ?, sealed_at = ?, seal_video_path = COALESCE(?, seal_video_path),
       seal_video_hash = COALESCE(?, seal_video_hash), seal_video_at = COALESCE(?, seal_video_at),
       seal_poster_path = COALESCE(?, seal_poster_path),
       updated_at = ? WHERE id = ?`,
  ).run(
    normalized,
    now,
    video?.path ?? null,
    video?.hash ?? null,
    video ? now : null,
    video?.posterPath ?? null,
    now,
    row.id,
  );
  addEvent(row.id, 'seal', `登记封条 ${normalized}`, {
    sealId: normalized,
    hasVideo: Boolean(video),
    hash: video?.hash ?? null,
  });
  return getPassportDetail(row.id, false)!;
}

export function submitUnboxing(
  slug: string,
  input: UnboxingInput,
): PassportDetail {
  const row = getPassportRowBySlug(slug);
  if (!row) throw new HttpError(404, '护照不存在');
  if (row.status !== 'published') throw new HttpError(409, '护照尚未发布');
  if (!row.seal_id) throw new HttpError(409, '请先由卖家登记封条编号');
  if (row.unboxing_json) throw new HttpError(409, '开箱核验已经提交');
  if (!['match', 'mismatch', 'unclear'].includes(input.serialMatch)) {
    throw new HttpError(400, '无效的序列号核验结果');
  }
  if (!['match', 'mismatch', 'unclear'].includes(input.appearanceMatch)) {
    throw new HttpError(400, '无效的外观核验结果');
  }
  const now = nowIso();
  const unboxing: UnboxingInfo = {
    submittedAt: now,
    sealId: row.seal_id,
    serialMatch: input.serialMatch,
    appearanceMatch: input.appearanceMatch,
    note: input.note.trim().slice(0, 600),
    videoPath: input.videoPath,
    videoHash: input.videoHash,
    posterPath: input.posterPath,
  };
  db.prepare(
    'UPDATE passports SET unboxing_json = ?, unboxed_at = ?, updated_at = ? WHERE id = ?',
  ).run(JSON.stringify(unboxing), now, now, row.id);
  addEvent(row.id, 'unboxing', '提交开箱核验', {
    serialMatch: input.serialMatch,
    appearanceMatch: input.appearanceMatch,
    hash: input.videoHash,
  });
  return getPassportDetail(row.id, false)!;
}

export function listChallengesForPassport(passportId: string): ChallengeSummary[] {
  const rows = db
    .prepare('SELECT * FROM challenges WHERE passport_id = ? ORDER BY created_at DESC')
    .all(passportId) as unknown as ChallengeRow[];
  return rows
    .map(challengeSummary)
    .filter((item): item is ChallengeSummary => Boolean(item));
}

export function countPassports(): number {
  const row = db.prepare('SELECT COUNT(*) AS count FROM passports').get() as { count: number };
  return row.count;
}

export function getPassportBySlugPublic(slug: string): PassportDetail | null {
  return getPassportDetail(slug, true, true);
}

export function getAllChallengeItemKeys(): string[] {
  return CHALLENGE_ITEMS.map((item) => item.key);
}

export function getPassportModelPriceInfo(passportId: string): {
  modelId: string;
  storage: string;
} | null {
  const row = getPassportRow(passportId);
  if (!row) return null;
  return { modelId: row.model_id, storage: row.storage };
}
