# OmniRoute Status Handoff

Provider quota is external capacity reported by a provider or an explicitly configured source.
Ghostlight internal budgets are governance limits defined by the administrator. The fork removed
Quota share, so OmniRoute no longer allocates provider quota to API keys through pools.

The read-only status endpoint is `GET /api/omniroute/status`. It reports gateway health,
provider connections, quota monitoring and circuit state. The verification command is
`pnpm run omniroute:verify`; it checks the gateway, the model catalog and the status API, and
makes no live model request.
