const assert = require('node:assert/strict');
const test = require('node:test');
const release = require('../package.json').version;
const previous = require('../docs/research-catalogue.json');
const additions = require('../docs/github-extensions-0.4.json');
const packaged = require('../media/extensions.json');

test('the release adds at least 123 distinct GitHub-backed extensions to the searchable catalogue', () => {
  assert.ok(additions.length >= 123);
  const ids = new Set(previous.flatMap(row => row.marketplaceId ? [row.marketplaceId.toLowerCase()] : []));
  const repositories = new Set(previous.map(row => row.repository.toLowerCase()));
  const included = new Map(packaged.flatMap(row => row.marketplaceId ? [[row.marketplaceId.toLowerCase(), row]] : []));

  for (const row of additions) {
    const id = row.marketplaceId.toLowerCase();
    const repository = row.repository.toLowerCase();
    assert.match(id, /^[a-z0-9_-]+\.[a-z0-9_-]+$/i);
    assert.match(repository, /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/i);
    assert.ok(!ids.has(id), 'Duplicate Marketplace ID: ' + id);
    assert.ok(!repositories.has(repository), 'Duplicate GitHub repository: ' + repository);
    assert.ok(row.publisherCredit?.trim(), 'Missing publisher credit for ' + id);
    assert.equal(included.get(id)?.repository, row.repository);
    assert.equal(included.get(id)?.addedIn, row.addedIn);
    assert.equal(included.get(id)?.publisherCredit, row.publisherCredit);
    ids.add(id);
    repositories.add(repository);
  }
  assert.ok(packaged.some(row => row.addedIn === release), 'New extensions must be discoverable in this release');
});
