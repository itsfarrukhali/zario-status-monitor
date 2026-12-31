import { probe, updateIncident } from './monitor.mjs';
const repo = process.env.GITHUB_REPOSITORY;
if (repo !== 'itsfarrukhali/zario-status-monitor') throw new Error('Unexpected monitoring repository');
if (!process.env.GITHUB_TOKEN) throw new Error('Missing scoped workflow token');
const drill = process.env.DRILL || 'none';
if (!['none','failure','recovery'].includes(drill)) throw new Error('Invalid drill');
const api = async (path, { method = 'GET', body } = {}) => {
  const response = await fetch(`https://api.github.com${path}`, { method, signal: AbortSignal.timeout(20_000), headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' }, ...(body ? {body: JSON.stringify(body)} : {}) });
  if (!response.ok) throw new Error(`GitHub incident API HTTP ${response.status}`);
  return response.json();
};
try {
  const results = drill === 'none' ? await probe() : drill === 'failure' ? [{ name: 'synthetic monitor', healthy: false, reason: 'controlled_drill' }] : [];
  const state = await updateIncident({ api, repo, failed: results.filter(item => !item.healthy), drill: drill !== 'none' });
  console.log(JSON.stringify({ results, ...state }));
  if (drill === 'none' && results.some(item => !item.healthy)) process.exitCode = 1;
} catch { console.error('Monitoring or incident delivery failed; inspect the workflow without sharing secrets.'); process.exitCode = 1; }
