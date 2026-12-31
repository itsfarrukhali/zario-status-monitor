import { updateIncident } from './monitor.mjs';

try {
  const repo = process.env.GITHUB_REPOSITORY;
  const result = process.env.BACKUP_RESULT;
  const drill = process.env.DRILL || 'none';
  const runId = process.env.GITHUB_RUN_ID;
  if (repo !== 'itsfarrukhali/zario-status-monitor' || !process.env.GITHUB_TOKEN ||
      !['success', 'failure', 'cancelled'].includes(result) ||
      !['none', 'failure', 'recovery'].includes(drill) || !/^\d+$/.test(runId || '')) throw new Error();
  const api = async (path, { method = 'GET', body } = {}) => {
    const response = await fetch(`https://api.github.com${path}`, {
      method, signal: AbortSignal.timeout(20_000),
      headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!response.ok) throw new Error();
    return response.json();
  };
  const failed = result === 'success' ? [] : [{ name: 'Daily encrypted staging backup', reason: `${result}; https://github.com/${repo}/actions/runs/${runId}` }];
  const state = await updateIncident({ api, repo, failed, kind: 'backup', drill: drill !== 'none' });
  console.log(JSON.stringify({ backupResult: result, drill, ...state }));
} catch {
  console.error('Backup incident delivery failed; no credentials or dependency output are logged.');
  process.exitCode = 1;
}
