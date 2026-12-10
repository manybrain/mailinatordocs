const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const cleanupScript = path.join(__dirname, 'clean-openapi-docs.js');

async function createSite(t) {
  const site = await fs.mkdtemp(path.join(os.tmpdir(), 'mailinator-cleanup-'));
  t.after(() => fs.rm(site, {recursive: true, force: true}));
  return site;
}

function runCleanup(site) {
  execFileSync(process.execPath, [cleanupScript], {cwd: site});
}

test('removes generated pages, externalized JSON, and both sidebar formats', async (t) => {
  const site = await createSite(t);
  const api = path.join(site, 'docs', 'api');
  await fs.mkdir(api, {recursive: true});
  const generated = [
    'old-endpoint.api.mdx',
    'mailinator-api.info.mdx',
    'messages.tag.mdx',
    'old-endpoint.ParamsDetails.json',
    'old-endpoint.ParamsDetails.2.json',
    'old-endpoint.RequestSchema.json',
    'old-endpoint.RequestSchema.2.json',
    'old-endpoint.StatusCodes.json',
    'old-endpoint.StatusCodes.2.json',
    'old-endpoint.Schema.json',
    'old-endpoint.SchemaItem.2.json',
    'sidebar.ts',
    'sidebar.cjs',
  ];
  await Promise.all(generated.map((name) => fs.writeFile(path.join(api, name), 'stale')));

  runCleanup(site);
  assert.deepEqual(await fs.readdir(api), []);
  runCleanup(site);
  assert.deepEqual(await fs.readdir(api), []);
});

test('preserves handwritten files, directories, and symlink targets', async (t) => {
  const site = await createSite(t);
  const api = path.join(site, 'docs', 'api');
  await fs.mkdir(path.join(api, 'schemas'), {recursive: true});
  const preserved = [
    'index.md',
    'tools.md',
    'custom.mdx',
    'examples.json',
    'versions.json',
    'example.StatusCodes.json.bak',
    'schemas/handwritten.md',
  ];
  await Promise.all(preserved.map((name) => fs.writeFile(path.join(api, name), name)));
  await fs.mkdir(path.join(api, 'directory.api.mdx'));
  const target = path.join(site, 'shared.json');
  await fs.writeFile(target, 'shared content');
  await fs.symlink(target, path.join(api, 'linked.StatusCodes.json'));

  runCleanup(site);
  for (const name of preserved) {
    assert.equal(await fs.readFile(path.join(api, name), 'utf8'), name);
  }
  assert.ok((await fs.stat(path.join(api, 'directory.api.mdx'))).isDirectory());
  assert.ok((await fs.lstat(path.join(api, 'linked.StatusCodes.json'))).isSymbolicLink());
  assert.equal(await fs.readFile(target, 'utf8'), 'shared content');
});

test('succeeds when the generated API directory does not exist', async (t) => {
  const site = await createSite(t);
  runCleanup(site);
});
