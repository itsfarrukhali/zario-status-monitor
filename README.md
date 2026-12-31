# Zario availability monitor

Secret-free hourly checks for the public staging API readiness and frontend login endpoints. The public source contains no database archives, customer records or credential values; backup-only secrets are stored in the restricted GitHub environment described below. This repo is separate from the application repos so enabling the schedule never changes production code or triggers an application deployment.

Standard Linux runners in public repositories are covered by GitHub's free Actions usage. No paid resources, personal token or custom runner are configured. Availability and alert jobs use the automatically issued, repository-scoped GITHUB_TOKEN for incident issues only.

The external alert channel is GitHub Issues in this repository: one incident opens after failed/retried checks and closes on recovery. Synthetic failure/recovery dispatches test delivery without touching the application. No email/SMS notification receipt is claimed; configure your GitHub notification preferences if desired.

Set repository variable MONITOR_ENABLED=true to enable hourly scheduled checks. Schedules are best effort and may be delayed by GitHub; this is a startup availability monitor, not a continuous uptime SLA. Cold starts are allowed a 90-second first request. Hourly checks intentionally leave room for Free hosting idle behavior.

Only coarse service names/statuses are written to issues/logs. No response bodies, customer records or auth headers are logged. Backups must never be added here.

## Daily private staging backup

`backup.yml` runs daily at 03:23 UTC when `BACKUP_ENABLED=true`, independently of Render idle state. It downloads the checksum-pinned archive of the accepted maintenance commit and extracts only the required maintenance files, encrypts the staging archive before private B2 upload, downloads/verifies it and applies 14-day retention. Database archives are never GitHub artifacts. Public output omits object identifiers and checksums.

Only the `staging-backup` GitHub environment contains four encrypted secrets: the read-only staging source URI, restricted B2 access/secret keys and the existing archive encryption key. The environment is restricted to main. No recovery database credential, app login, WhatsApp token or production credential belongs here. The alert job has no access to that environment.

Backup failures open one separate GitHub incident and a later successful backup closes it. Manual `failure`/`recovery` drills exercise the same job-result/alert path without database or bucket operations. Alert delivery is GitHub Issues; email/SMS receipt is not claimed. GitHub schedules are best effort. An enabled timer plus an observed real run is acceptance of the configured recurring job, not a claim of uninterrupted future execution.
