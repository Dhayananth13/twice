import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../server/src/app.js';

describe('Express API routes', () => {
  const originalKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    delete process.env.GEMINI_API_KEY;
  });

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }
  });

  it('GET /api/health returns ok, geminiConfigured=false, and strict security headers', async () => {
    const app = createApp();
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, geminiConfigured: false });
    expect(res.headers['content-security-policy']).toContain(
      "script-src 'self'",
    );
    expect(res.headers['content-security-policy']).toContain(
      "connect-src 'self'",
    );
    expect(res.headers['content-security-policy']).toContain(
      "img-src 'self' data: blob:",
    );
    expect(res.headers['permissions-policy']).toBe(
      'microphone=(self), camera=()',
    );
    expect(res.headers['strict-transport-security']).toBe(
      'max-age=31536000; includeSubDomains',
    );
    expect(res.headers['cross-origin-opener-policy']).toBe('same-origin');
  });

  it('POST /api/analyze with valid text returns valid fallback schema', async () => {
    const app = createApp();
    const res = await request(app).post('/api/analyze').send({
      transcript:
        "This is CBI officer. Your Aadhaar parcel has drugs. Don't tell anyone and transfer UPI verification amount.",
    });

    expect(res.status).toBe(200);
    expect(res.body.source).toBe('fallback');
    expect(res.body.pressureScore).toBeGreaterThanOrEqual(70);
    expect(res.body.pressureScore).toBeLessThanOrEqual(100);
    expect(res.body.stage).toBe('payment');
    expect(res.body.verdict).toBe('scam');
    expect(Array.isArray(res.body.tacticsDetected)).toBe(true);
    expect(typeof res.body.nextMove).toBe('string');
    expect(typeof res.body.counterLine).toBe('string');
    expect(typeof res.body.calmMessage).toBe('string');
  });

  it('POST /api/analyze returns 400 on invalid or empty body', async () => {
    const app = createApp();

    const emptyRes = await request(app).post('/api/analyze').send({});
    expect(emptyRes.status).toBe(400);

    const blankRes = await request(app)
      .post('/api/analyze')
      .send({ transcript: '   ' });
    expect(blankRes.status).toBe(400);

    const wrongTypeRes = await request(app)
      .post('/api/analyze')
      .send({ transcript: 12345 });
    expect(wrongTypeRes.status).toBe(400);
  });

  it('POST /api/analyze returns 413 for oversized payload (> 6 MB)', async () => {
    const app = createApp();
    const oversizedPayload = JSON.stringify({
      transcript: 'hello',
      image: `data:image/png;base64,${'A'.repeat(6_400_000)}`,
    });

    const res = await request(app)
      .post('/api/analyze')
      .set('Content-Type', 'application/json')
      .send(oversizedPayload);

    expect(res.status).toBe(413);
  });

  it('POST /api/analyze returns 400 for unsupported language codes', async () => {
    const app = createApp();

    const badCaller = await request(app).post('/api/analyze').send({
      transcript: 'Hello officer',
      callerLanguage: 'xx-YY',
    });
    expect(badCaller.status).toBe(400);

    const badReply = await request(app).post('/api/analyze').send({
      transcript: 'Hello officer',
      replyLanguage: 'fr-FR',
    });
    expect(badReply.status).toBe(400);
  });

  it('POST /api/analyze returns 429 after exceeding the per-IP rate limit', async () => {
    const app = createApp({
      rateLimitMaxRequests: 3,
      rateLimitWindowMs: 60_000,
    });

    for (let i = 0; i < 3; i += 1) {
      const okRes = await request(app)
        .post('/api/analyze')
        .send({ transcript: 'Hello from police' });
      expect(okRes.status).toBe(200);
    }

    const blockedRes = await request(app)
      .post('/api/analyze')
      .send({ transcript: 'Hello from police' });
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.headers['retry-after']).toBeDefined();
  });

  it('serves hashed assets with immutable cache and index.html with no-cache', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'twice-dist-'));
    try {
      fs.mkdirSync(path.join(tmpDir, 'assets'), { recursive: true });
      fs.writeFileSync(
        path.join(tmpDir, 'index.html'),
        '<!doctype html><html><body>Twice</body></html>',
      );
      fs.writeFileSync(
        path.join(tmpDir, 'assets', 'app-abc123.js'),
        'console.log("ok");',
      );

      const app = createApp({ clientDistDir: tmpDir });

      const htmlRes = await request(app).get('/');
      expect(htmlRes.status).toBe(200);
      expect(htmlRes.headers['cache-control']).toBe('no-cache');

      const assetRes = await request(app).get('/assets/app-abc123.js');
      expect(assetRes.status).toBe(200);
      expect(assetRes.headers['cache-control']).toBe(
        'public, max-age=31536000, immutable',
      );
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
