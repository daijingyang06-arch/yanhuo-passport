const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:8787';

async function get(path) {
  const response = await fetch(`${BASE}${path}`);
  const text = await response.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  if (!response.ok) throw new Error(`${path} -> ${response.status}: ${text.slice(0, 200)}`);
  return body;
}

const health = await get('/api/health');
const catalog = await get('/api/catalog');
const demos = await get('/api/passports');
const passport = await get('/api/public/passports/demo-iphone13');
const html = await fetch(`${BASE}/`).then((response) => response.text());

const assertions = [
  [health.ok === true, 'health endpoint'],
  [catalog.models.length >= 6, 'catalog models'],
  [catalog.captureSteps.length === 7, 'seven capture steps'],
  [catalog.challengeItems.length >= 5, 'challenge items'],
  [demos.items.some((item) => item.slug === 'demo-iphone13'), 'seeded demo passport'],
  [passport.captures.length === 7, 'demo capture coverage'],
  [passport.price && passport.price.sampleCount >= 20, 'price sample count'],
  [passport.findings.length > 0, 'demo findings'],
  [html.includes('验货护照'), 'web shell'],
];

for (const [condition, label] of assertions) {
  if (!condition) throw new Error(`smoke assertion failed: ${label}`);
}

console.log(`smoke ok · ${assertions.length} assertions · ${BASE}`);
