# Zario availability monitor

Secret-free hourly checks for the public staging API readiness and frontend login endpoints. This repository deliberately contains no database backups, customer information or application credentials. It is separate from the application repos so enabling the schedule never changes production code or triggers an application deployment.

Standard Linux runners in public repositories are covered by GitHub's free Actions usage. No paid resources, third-party account, personal token or custom runner are configured. Each run uses the automatically issued, repository-scoped GITHUB_TOKEN for incident issues only.

The external alert channel is GitHub Issues in this repository: one incident opens after failed/retried checks and closes on recovery. Synthetic failure/recovery dispatches test delivery without touching the application. No email/SMS notification receipt is claimed; configure your GitHub notification preferences if desired.

Set repository variable MONITOR_ENABLED=true to enable hourly scheduled checks. Schedules are best effort and may be delayed by GitHub; this is a startup availability monitor, not a continuous uptime SLA. Cold starts are allowed a 90-second first request. Hourly checks intentionally leave room for Free hosting idle behavior.

Only coarse service names/statuses are written to issues/logs. No response bodies, customer records or auth headers are logged. Backups must never be added here.
