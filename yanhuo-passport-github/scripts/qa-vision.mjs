const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:8790';

const createdResponse = await fetch(`${BASE}/api/passports`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    modelId: 'iphone-13',
    storage: '128GB',
    color: '星光色',
    sellerName: '视觉测试',
  }),
});
const created = await createdResponse.json();
if (!createdResponse.ok) throw new Error(JSON.stringify(created));

const form = new FormData();
form.append('stepKey', 'front');
form.append('nonce', created.captureNonce);
form.append('durationMs', '3500');
form.append('quality', JSON.stringify({ brightness: 120, overexposed: 0.02, dark: 0.02, sharpness: 12 }));
form.append('clip', new Blob([new Uint8Array([26, 69, 223, 163])], { type: 'video/webm' }), 'front.webm');
form.append('poster', new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }), 'front.png');
form.append(
  'contact',
  new Blob([new Uint8Array([137, 80, 78, 71, 1, 2, 3, 4])], { type: 'image/png' }),
  'front-contact.png',
);
const uploadResponse = await fetch(`${BASE}/api/passports/${created.id}/captures`, {
  method: 'POST',
  body: form,
});
const uploaded = await uploadResponse.json();
if (!uploadResponse.ok) throw new Error(JSON.stringify(uploaded));

const analyzeResponse = await fetch(`${BASE}/api/passports/${created.id}/analyze`, {
  method: 'POST',
});
const analyzed = await analyzeResponse.json();
if (!analyzeResponse.ok) throw new Error(JSON.stringify(analyzed));

console.log(
  JSON.stringify(
    {
      analysisMode: analyzed.analysisMode,
      summary: analyzed.analysisSummary,
      findings: analyzed.findings.map((finding) => ({
        source: finding.source,
        severity: finding.severity,
        description: finding.description,
        confidence: finding.confidence,
      })),
      appearance: analyzed.scores?.appearance,
      overall: analyzed.scores?.overall,
    },
    null,
    2,
  ),
);

if (analyzed.analysisMode !== 'vision') process.exitCode = 1;
if (!analyzed.findings.some((finding) => finding.source === 'ai')) process.exitCode = 1;
