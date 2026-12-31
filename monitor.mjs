export const targets = [
  { name: 'staging API readiness', url: 'https://zario-staging-api-el8p.onrender.com/api/ready', ready: true },
  { name: 'staging frontend', url: 'https://zario-staging-web-el8p.onrender.com/login' },
];

export async function probe(fetcher = fetch) {
  const results = [];
  for (const target of targets) {
    let healthy = false;
    let reason = 'request_failed';
    for (let attempt = 0; attempt < 2 && !healthy; attempt++) {
      try {
        const response = await fetcher(target.url, { redirect: 'manual', signal: AbortSignal.timeout(90_000), headers: { 'user-agent': 'zario-availability-monitor/1.0' } });
        healthy = response.status === 200;
        reason = `HTTP ${response.status}`;
        if (healthy && target.ready) {
          const body = await response.json();
          healthy = body.success === true && body.data?.status === 'ready' && body.data?.checks?.mongo === 'connected' && body.data?.checks?.redis === 'connected';
          reason = healthy ? 'ready' : 'dependency_not_ready';
        } else await response.body?.cancel();
      } catch { reason = 'timeout_or_network_error'; }
    }
    results.push({ name: target.name, healthy, reason });
  }
  return results;
}

export async function updateIncident({ api, repo, failed, drill = false, kind = 'availability', now = new Date().toISOString() }) {
  if (!['availability', 'backup'].includes(kind)) throw new Error('Invalid incident kind');
  const title = kind === 'backup'
    ? drill ? '[Zario drill] Backup alert delivery check' : '[Zario] Daily backup failed'
    : drill ? '[Zario drill] Alert delivery check' : '[Zario] Staging availability incident';
  const marker = kind === 'backup'
    ? drill ? '<!-- zario-backup-drill -->' : '<!-- zario-backup -->'
    : drill ? '<!-- zario-drill -->' : '<!-- zario-availability -->';
  const issues = await api(`/repos/${repo}/issues?state=open&per_page=100`);
  const existing = issues.find(item => !item.pull_request && item.user?.login === 'github-actions[bot]' && item.title === title && item.body?.includes(marker));
  if (failed.length) {
    if (existing) return { action: 'incident_already_open', issue: existing.number };
    const issue = await api(`/repos/${repo}/issues`, { method: 'POST', body: { title, body: `${marker}\n${drill ? 'Synthetic delivery drill; no real outage is asserted.' : 'Availability check failed after retry.'}\n\nObserved: ${now}\n\n${failed.map(item => `- ${item.name}: ${item.reason}`).join('\n')}\n\nNo customer data, credentials or response bodies are included.` } });
    return { action: 'incident_opened', issue: issue.number };
  }
  if (existing) {
    await api(`/repos/${repo}/issues/${existing.number}`, { method: 'PATCH', body: { state: 'closed', state_reason: 'completed', body: `${existing.body}\n\n${drill ? 'Synthetic recovery drill delivered.' : kind === 'backup' ? 'Recovery verified by a successful encrypted backup job.' : 'Recovery verified by a successful availability check.'}\nRecovered: ${now}` } });
    return { action: 'incident_closed', issue: existing.number };
  }
  return { action: 'healthy' };
}

