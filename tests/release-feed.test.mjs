import test from 'node:test';
import assert from 'node:assert/strict';
import { latest, loadDownloads, publicRelease, repoDownloads, updateHomepage } from '../release-feed.js';

const slug = 'codinrlz/echo-client-website';
const tag = version => 'v' + version;
const file = (version, type='python.zip') => {
  const name = 'EchoClient-' + tag(version) + '-' + type;
  return { name, path: 'downloads/' + name, type: 'file', size: 128 };
};
function release(version, type='python.zip', overrides = {}) {
  const { name, size } = file(version, type);
  return { tag_name: tag(version), draft: false, published_at: '2026-12-13T00:00:00Z', assets: [{
    name, size, state: 'uploaded', browser_download_url: 'https://github.com/' + slug + '/releases/download/' + tag(version) + '/' + name,
  }], ...overrides };
}
function server({ files = [], releases = [], deployed = true } = {}) {
  return async (url, options) => options?.method === 'HEAD' ? { ok: deployed } : {
    ok: true,
    async json() { return url.includes('/contents/') ? files : releases; },
  };
}
test('one committed ZIP becomes the next download after Pages deployment', async () => {
  const builds = await loadDownloads(server({ files: [file('0.8.1'), file('0.8.10'), file('0.8.9')] }));
  assert.deepEqual(builds.map(x => x.url), ['downloads/EchoClient-v0.8.10-python.zip']);
});
test('repo upload does not appear before Pages serves it', async () => {
  assert.deepEqual(await loadDownloads(server({ files: [file('0.9.0')], deployed: false })), []);
});
test('a public release provides release notes and a versioned installer', async () => {
  const [build] = await loadDownloads(server({ releases: [release('0.9.0', 'macos-setup.zip')] }));
  assert.equal(build.type, 'macos-setup.zip');
  assert.equal(build.notes, 'https://github.com/' + slug + '/releases/tag/v0.9.0');
});
test('drafts, unpublished, unrecognized, and unrelated files are ignored', () => {
  assert.deepEqual(publicRelease(release('0.9.0', 'python.zip', {draft:true})), []);
  assert.deepEqual(publicRelease(release('0.9.0', 'python.zip', {published_at:null})), []);
  assert.deepEqual(repoDownloads([file('0.9.0','pdf.zip'), {...file('0.9.0'), path:'other/' + file('0.9.0').name}]), []);
  assert.deepEqual(latest(repoDownloads([file('0.8.0')])), []);
});
test('external asset URLs and a mismatched tag are ignored', () => {
  const r = release('0.9.0');
  const [asset] = r.assets;
  assert.deepEqual(publicRelease({ ...r, assets: [{...asset, browser_download_url:'https://example.org/fake.zip'}] }), []);
  assert.deepEqual(publicRelease({...r, tag_name:'v0.9.1'}), []);
});
test('matching formats appear once and prefer release assets', () => {
  const builds = latest([...repoDownloads([file('0.9.0'), file('0.9.0','macos.dmg')]), ...publicRelease(release('0.9.0'))]);
  assert.equal(builds.length, 2);
  assert.match(builds.find(x => x.type === 'python.zip').url, /github.com/);
});
test('homepage keeps the fallback after API errors and replaces it on success', async () => {
  let shown = 'verified fallback';
  const doc = {
    getElementById: () => ({ replaceChildren: (_title, links) => { shown = links.children.map(x => x.textContent).join('; '); } }),
    createElement: () => ({children: [], append(x) { this.children.push(x); }}),
  };
  await updateHomepage(doc, async () => { throw new Error('offline'); });
  assert.equal(shown, 'verified fallback');
  await updateHomepage(doc, server({ files:[file('0.9.0')] }));
  assert.equal(shown, 'Download v0.9.0 (Python ZIP)');
});

test('the launcher updater ZIP is also the website download', async () => {
  const r = release('0.9.0');
  const [asset] = r.assets;
  const name = 'EchoClient-v0.9.0.zip';
  r.assets = [{ ...asset, name, browser_download_url: asset.browser_download_url.replace(asset.name, name) }];
  const [build] = await loadDownloads(server({ releases: [r] }));
  assert.equal(build.type, 'python.zip');
  assert.equal(build.name, name);
});


import { readFileSync } from 'node:fs';
test('static homepage links to latest stable release, not the preview archive', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const box = html.match(/<div id="current-build"[\s\S]*?<\/div>\s*<\/div>/)?.[0];
  assert.ok(box);
  assert.match(box, /href="https:\/\/github\.com\/codinrlz\/echo-client-website\/releases\/latest"/);
  assert.doesNotMatch(box, /v0\.8\.1/);
  assert.match(html, /v0\.8\.1 preview archive<\/a>/);
});
