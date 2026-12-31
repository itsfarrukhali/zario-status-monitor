import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function backupSummary(stdout) {
  const result = JSON.parse(stdout.trim().split('\n').at(-1));
  if (result.success !== true || !/^zario\/staging\/backup-\d{13}-[a-f0-9]{16}\.zab$/.test(result.key || '') ||
      !/^[a-f0-9]{64}$/.test(result.sha256 || '') || result.retentionDays !== 14 ||
      !Number.isSafeInteger(result.expiredOwnedBackupsDeleted) || result.expiredOwnedBackupsDeleted < 0) throw new Error();
  return { success: true, encryptedUploadDownloadVerified: true, retentionDays: 14, prunedExpiredBackups: result.expiredOwnedBackupsDeleted };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    const { stdout } = await promisify(execFile)(process.execPath, ['scripts/hosted-backup.js', 'backup'], {
      cwd: resolve('maintenance'), timeout: 20 * 60_000, maxBuffer: 1024 * 1024, windowsHide: true,
    });
    console.log(JSON.stringify(backupSummary(stdout)));
  } catch {
    console.error('Encrypted staging backup failed; raw errors, object identifiers and credentials are suppressed.');
    process.exitCode = 1;
  }
}
