// Web servida por la API (SERVE_FRONTEND): cabeceras, SPA y qué ve Google. No requiere base de datos.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const express = require('express');
const request = require('supertest');
const { mountFrontend } = require('../src/frontendHost');

function fakeDist() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'origen-dist-'));
  fs.mkdirSync(path.join(dir, 'assets'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><html lang="es"><title>ORIGEN</title></html>');
  fs.writeFileSync(path.join(dir, 'assets', 'app-abc123.js'), 'console.log(1)');
  fs.writeFileSync(path.join(dir, 'robots.txt'), 'User-agent: *\nAllow: /\nDisallow: /admin\n');
  fs.writeFileSync(path.join(dir, 'sitemap.xml'), '<urlset></urlset>');
  fs.writeFileSync(path.join(dir, '_headers'), "/*\n  Content-Security-Policy: default-src 'self'; img-src 'self' data:\n");
  return dir;
}

function build(demo, theme) {
  const app = express();
  app.get('/api/v1/ping', (req, res) => res.json({ ok: true }));
  mountFrontend(app, fakeDist(), { demo, theme });
  return app;
}

test('web normal: Google puede indexarla y recibe robots.txt y sitemap del build', async () => {
  const app = build(false);
  const home = await request(app).get('/carta');
  assert.equal(home.status, 200);
  assert.match(home.text, /ORIGEN/);
  assert.equal(home.headers['x-robots-tag'], undefined);
  assert.equal(home.headers['content-security-policy'], "default-src 'self'; img-src 'self' data:");
  const robots = await request(app).get('/robots.txt');
  assert.match(robots.text, /Allow: \//);
  assert.equal((await request(app).get('/sitemap.xml')).status, 200);
  assert.equal((await request(app).get('/assets/no-existe.js')).status, 404);
  assert.match((await request(app).get('/assets/app-abc123.js')).headers['cache-control'], /immutable/);
});

test('vista previa (DEMO_MODE): Google no la indexa', async () => {
  const app = build(true);
  const home = await request(app).get('/');
  assert.equal(home.status, 200);
  assert.equal(home.headers['x-robots-tag'], 'noindex, nofollow');
  const robots = await request(app).get('/robots.txt');
  assert.equal(robots.text, 'User-agent: *\nDisallow: /\n');
  assert.equal((await request(app).get('/sitemap.xml')).status, 404);
  assert.equal((await request(app).get('/assets/app-abc123.js')).headers['x-robots-tag'], 'noindex, nofollow');
});

test('la página sale con el estilo en uso ya escrito, y sin él si no se sabe', async () => {
  const html = async (theme) => (await request(build(false, theme)).get('/carta')).text;
  assert.match(await html(async () => 'ochenta'), /<html data-theme="ochenta" lang="es">/);
  for (const theme of [undefined, async () => null, async () => { throw new Error('sin base'); }]) {
    const text = await html(theme);
    assert.match(text, /<html lang="es">/);
    assert.match(text, /ORIGEN/);
  }
});
