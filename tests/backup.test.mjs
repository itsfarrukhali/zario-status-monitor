import test from 'node:test';
import assert from 'node:assert/strict';
import { backupSummary } from '../backup-job.mjs';
import { updateIncident } from '../monitor.mjs';

test('public backup summary omits archive identifiers, checksums and unexpected private fields', () => {
  const result = backupSummary(JSON.stringify({ success: true, key: 'zario/staging/backup-1735689600000-aabbccddeeff0011.zab', sha256: 'a'.repeat(64), retentionDays: 14, expiredOwnedBackupsDeleted: 0, password: 'must-not-be-logged' }));
  assert.deepEqual(result, { success: true, encryptedUploadDownloadVerified: true, retentionDays: 14, prunedExpiredBackups: 0 });
});

test('incomplete or invalid backup output cannot be reported as verified', () => {
  for (const value of ['private error text', '{}', JSON.stringify({ success: true, key: 'other/object' })]) assert.throws(() => backupSummary(value));
});

test('backup failure cannot reuse or close an availability incident', async () => {
  let created;
  const api = async (path, options) => {
    if (!options) return [{ number: 1, title: '[Zario] Staging availability incident', body: '<!-- zario-availability -->', user: { login: 'github-actions[bot]' } }];
    assert.equal(options.method, 'POST'); created = options.body; return { number: 2 };
  };
  const result = await updateIncident({ api, repo: 'owner/repo', kind: 'backup', failed: [{ name: 'Backup', reason: 'failed' }] });
  assert.equal(result.issue, 2); assert.equal(created.title, '[Zario] Daily backup failed');
});

test('backup success closes only its backup incident with accurate recovery text', async () => {
  let update;
  const api = async (path, options) => {
    if (!options) return [{ number: 3, title: '[Zario] Daily backup failed', body: '<!-- zario-backup -->', user: { login: 'github-actions[bot]' } }];
    update = options.body; return {};
  };
  assert.equal((await updateIncident({ api, repo: 'owner/repo', kind: 'backup', failed: [] })).action, 'incident_closed');
  assert.match(update.body, /successful encrypted backup job/); assert.equal(update.state, 'closed');
});

test('backup drill recovery does not close a real failed-backup incident', async () => {
  const api = async (path, options) => { assert.equal(options, undefined); return [{ number: 3, title: '[Zario] Daily backup failed', body: '<!-- zario-backup -->', user: { login: 'github-actions[bot]' } }]; };
  assert.equal((await updateIncident({ api, repo: 'owner/repo', kind: 'backup', failed: [], drill: true })).action, 'healthy');
});
