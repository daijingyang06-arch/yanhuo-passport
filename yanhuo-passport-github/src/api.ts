import type {
  CatalogResponse,
  ChallengeDetail,
  Checks,
  CreateChallengeRequest,
  CreatePassportRequest,
  Finding,
  MatchResult,
  NewFindingInput,
  PassportDetail,
  PassportListResponse,
} from '../shared/types';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const method = (init.method ?? 'GET').toUpperCase();
  const canRetry = method === 'GET' || url.endsWith('/analyze');
  let response: Response | null = null;
  let text = '';
  let lastError: unknown = null;
  for (let attempt = 0; attempt < (canRetry ? 2 : 1); attempt += 1) {
    try {
      response = await fetch(url, { ...init, headers });
      text = await response.text();
      break;
    } catch (error) {
      response = null;
      text = '';
      lastError = error;
      if (attempt === 0 && canRetry) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        continue;
      }
    }
  }
  if (!response) {
    if (lastError instanceof TypeError) {
      throw new Error('网络连接失败，请确认手机和电脑连接同一个 Wi-Fi，然后刷新重试。');
    }
    throw lastError instanceof Error ? lastError : new Error('网络连接失败，请刷新重试');
  }
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!response.ok) {
    const message =
      data && typeof data === 'object' && 'error' in data
        ? String((data as { error: unknown }).error)
        : `请求失败（${response.status}）`;
    throw new ApiError(message, response.status);
  }
  return data as T;
}

const jsonBody = (value: unknown): string => JSON.stringify(value);

export function getCatalog(): Promise<CatalogResponse> {
  return request<CatalogResponse>('/api/catalog');
}

export function listPassports(): Promise<PassportListResponse> {
  return request<PassportListResponse>('/api/passports?limit=24');
}

export function createPassport(input: CreatePassportRequest): Promise<PassportDetail> {
  return request<PassportDetail>('/api/passports', {
    method: 'POST',
    body: jsonBody(input),
  });
}

export function getPassport(id: string): Promise<PassportDetail> {
  return request<PassportDetail>(`/api/passports/${encodeURIComponent(id)}`);
}

export function getPublicPassport(slug: string): Promise<PassportDetail> {
  return request<PassportDetail>(`/api/public/passports/${encodeURIComponent(slug)}`);
}

export function analyzePassport(id: string): Promise<PassportDetail> {
  return request<PassportDetail>(`/api/passports/${encodeURIComponent(id)}/analyze`, {
    method: 'POST',
  });
}

export function updateChecks(
  id: string,
  checks: Checks,
  sellerNote: string,
): Promise<PassportDetail> {
  return request<PassportDetail>(`/api/passports/${encodeURIComponent(id)}/checks`, {
    method: 'PATCH',
    body: jsonBody({ checks, sellerNote }),
  });
}

export function addSellerFinding(
  id: string,
  finding: Omit<NewFindingInput, 'confidence' | 'evidencePath' | 'evidenceKind' | 'evidenceTimeMs'>,
): Promise<PassportDetail> {
  return request<PassportDetail>(`/api/passports/${encodeURIComponent(id)}/findings`, {
    method: 'POST',
    body: jsonBody(finding),
  });
}

export function deleteSellerFinding(id: string, findingId: number): Promise<PassportDetail> {
  return request<PassportDetail>(
    `/api/passports/${encodeURIComponent(id)}/findings/${findingId}`,
    { method: 'DELETE' },
  );
}

export function publishPassport(id: string): Promise<PassportDetail> {
  return request<PassportDetail>(`/api/passports/${encodeURIComponent(id)}/publish`, {
    method: 'POST',
  });
}

function videoFilename(blob: Blob, fallback = 'clip.webm'): string {
  return blob.type.includes('mp4') ? 'clip.mp4' : fallback;
}

export interface CaptureUpload {
  stepKey: string;
  nonce: string;
  clip: Blob;
  poster: Blob;
  contactSheet?: Blob;
  durationMs: number;
  quality: unknown;
}

export function uploadCapture(id: string, input: CaptureUpload): Promise<PassportDetail> {
  const form = new FormData();
  form.append('stepKey', input.stepKey);
  form.append('nonce', input.nonce);
  form.append('durationMs', String(Math.round(input.durationMs)));
  form.append('quality', JSON.stringify(input.quality));
  form.append('clip', input.clip, videoFilename(input.clip, `capture-${input.stepKey}.webm`));
  form.append('poster', input.poster, `poster-${input.stepKey}.jpg`);
  if (input.contactSheet) {
    form.append('contact', input.contactSheet, `contact-${input.stepKey}.jpg`);
  }
  return request<PassportDetail>(`/api/passports/${encodeURIComponent(id)}/captures`, {
    method: 'POST',
    body: form,
  });
}

export function createChallenge(
  slug: string,
  items: string[],
): Promise<ChallengeDetail> {
  const body: CreateChallengeRequest = { items };
  return request<ChallengeDetail>(
    `/api/public/passports/${encodeURIComponent(slug)}/challenges`,
    { method: 'POST', body: jsonBody(body) },
  );
}

export function getChallenge(id: string): Promise<ChallengeDetail> {
  return request<ChallengeDetail>(`/api/challenges/${encodeURIComponent(id)}`);
}

export interface ChallengeUpload {
  nonce: string;
  clip: Blob;
  poster: Blob;
  durationMs: number;
  quality: unknown;
}

export function uploadChallengeClip(
  id: string,
  input: ChallengeUpload,
): Promise<ChallengeDetail> {
  const form = new FormData();
  form.append('nonce', input.nonce);
  form.append('durationMs', String(Math.round(input.durationMs)));
  form.append('quality', JSON.stringify(input.quality));
  form.append('clip', input.clip, videoFilename(input.clip, 'challenge.webm'));
  form.append('poster', input.poster, 'challenge-poster.jpg');
  return request<ChallengeDetail>(`/api/challenges/${encodeURIComponent(id)}/clip`, {
    method: 'POST',
    body: form,
  });
}

export function reviewChallenge(
  id: string,
  result: MatchResult,
  note: string,
): Promise<ChallengeDetail> {
  return request<ChallengeDetail>(`/api/challenges/${encodeURIComponent(id)}/review`, {
    method: 'PATCH',
    body: jsonBody({ result, note }),
  });
}

export function sealPassport(
  slug: string,
  sealId: string,
  media?: { video: Blob; poster?: Blob } | null,
): Promise<PassportDetail> {
  const form = new FormData();
  form.append('sealId', sealId);
  if (media?.video) form.append('video', media.video, videoFilename(media.video, 'seal-video.webm'));
  if (media?.poster) form.append('poster', media.poster, 'seal-poster.jpg');
  return request<PassportDetail>(`/api/public/passports/${encodeURIComponent(slug)}/seal`, {
    method: 'POST',
    body: form,
  });
}

export function submitUnboxing(
  slug: string,
  input: {
    serialMatch: MatchResult;
    appearanceMatch: MatchResult;
    note: string;
    video: Blob;
    poster?: Blob;
  },
): Promise<PassportDetail> {
  const form = new FormData();
  form.append('serialMatch', input.serialMatch);
  form.append('appearanceMatch', input.appearanceMatch);
  form.append('note', input.note);
  form.append('video', input.video, videoFilename(input.video, 'unboxing.webm'));
  if (input.poster) form.append('poster', input.poster, 'unboxing-poster.jpg');
  return request<PassportDetail>(`/api/public/passports/${encodeURIComponent(slug)}/unbox`, {
    method: 'POST',
    body: form,
  });
}

export function findingLabelSource(source: Finding['source']): string {
  if (source === 'ai') return 'AI 观察';
  if (source === 'seller') return '卖家自述';
  return '人工复核';
}
