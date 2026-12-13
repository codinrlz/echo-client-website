const repo = 'codinrlz/echo-client-website';
const api = 'https://api.github.com/repos/' + repo;
const labels = {
  'python.zip': 'Python ZIP',
  'macos-setup.zip': 'macOS setup ZIP',
  'macos.dmg': 'macOS DMG',
};
const versionPattern = '(0|[1-9][0-9]{0,5})\\.(0|[1-9][0-9]{0,5})\\.(0|[1-9][0-9]{0,5})';
const baseline = [0, 8, 1];

function parts(version) {
  return version.split('.').map(Number);
}
function compare(a, b) {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}
function artifact(name, allowUpdater = false) {
  if (typeof name !== 'string') return null;
  const match = name.match(new RegExp('^EchoClient-v(' + versionPattern + ')-(python\\.zip|macos-setup\\.zip|macos\\.dmg)$'));
  if (!match || match[0] !== name) {
    const updater = allowUpdater && name.match(new RegExp('^EchoClient-v(' + versionPattern + ')[.]zip$'));
    return updater && updater[0] === name ? { name, version: updater[1], type: 'python.zip' } : null;
  }
  return { name, version: match[1], type: match[5] };
}

export function publicRelease(release) {
  const tag = typeof release?.tag_name === 'string' ? release.tag_name : '';
  if (release?.draft !== false || !release?.published_at || !new RegExp('^v' + versionPattern + '$').test(tag) || !Array.isArray(release.assets)) return [];
  const notes = 'https://github.com/' + repo + '/releases/tag/' + tag;
  return release.assets.flatMap(asset => {
    const entry = artifact(asset?.name, true);
    const url = 'https://github.com/' + repo + '/releases/download/' + tag + '/' + asset?.name;
    return entry && tag === 'v' + entry.version && asset.state === 'uploaded' &&
      asset.size > 0 && asset.browser_download_url === url ? [{ ...entry, url, notes }] : [];
  });
}

export function repoDownloads(entries) {
  if (!Array.isArray(entries)) return [];
  return entries.flatMap(file => {
    const entry = artifact(file?.name);
    const url = 'downloads/' + file?.name;
    return entry && file.type === 'file' && file.path === url && file.size > 0
      ? [{ ...entry, url }] : [];
  });
}

export function latest(entries) {
  const selected = entries.filter(x => compare(parts(x.version), baseline) >= 0)
    .sort((a, b) => compare(parts(b.version), parts(a.version)) || Number(Boolean(b.notes)) - Number(Boolean(a.notes)));
  if (!selected.length) return [];
  return [...new Map(selected.filter(x => x.version === selected[0].version)
    .reverse().map(x => [x.type, x])).values()].sort((a, b) => a.type.localeCompare(b.type));
}

async function getJson(fetcher, url) {
  try {
    const response = await fetcher(url, { signal: AbortSignal.timeout(4500), credentials: 'omit' });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

export async function loadDownloads(fetcher) {
  const [releases, files] = await Promise.all([
    getJson(fetcher, api + '/releases?per_page=30'),
    getJson(fetcher, api + '/contents/downloads?ref=main'),
  ]);
  const assets = Array.isArray(releases) ? releases.flatMap(publicRelease) : [];
  // The repository can update before Pages finishes deploying. Don't offer a ZIP
  // from the new commit until the copy on the same Pages site is reachable.
  const repoEntries = repoDownloads(files);
  const candidates = latest([...assets, ...repoEntries]);
  await Promise.all(repoEntries.filter(entry => candidates.some(x => x.url === entry.url)).map(async entry => {
    try {
      const response = await fetcher(entry.url, { method: 'HEAD', signal: AbortSignal.timeout(4500) });
      if (response.ok) assets.push(entry);
    } catch {
      // The GitHub release or the verified static fallback will still be usable.
    }
  }));
  return latest(assets);
}

export async function updateHomepage(doc, fetcher) {
  const box = doc.getElementById('current-build');
  if (!box) return;
  const builds = await loadDownloads(fetcher);
  if (!builds.length || (builds.every(x => !x.notes) && builds[0].version === '0.8.1' && builds.length === 1)) return;
  const text = doc.createElement('p');
  text.className = 'eyebrow';
  text.textContent = 'LATEST PUBLIC BUILD · v' + builds[0].version;
  const links = doc.createElement('div');
  links.className = 'actions';
  for (const build of builds) {
    const link = doc.createElement('a');
    link.className = 'button';
    link.href = build.url;
    if (!build.notes) link.download = build.name;
    link.textContent = 'Download v' + build.version + ' (' + labels[build.type] + ')';
    links.append(link);
  }
  const notes = builds.find(x => x.notes)?.notes;
  if (notes) {
    const link = doc.createElement('a');
    link.href = notes;
    link.textContent = 'Release notes';
    links.append(link);
  }
  box.replaceChildren(text, links);
}

if (typeof document !== 'undefined') updateHomepage(document, globalThis.fetch.bind(globalThis));
