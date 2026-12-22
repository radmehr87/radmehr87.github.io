// Address of the FastAPI service. Empty means the same server that serves this page.
// GitHub Pages cannot run Python, so there the site talks to a separate test server (address valid until 2027-01-21).
window.AZIRA_API = location.hostname === 'radmehr87.github.io'
  ? 'https://server-prod.mana.space/api/sandbox/ingress/eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJzYW5kYm94LWluZ3Jlc3MiLCJhdWQiOiJzYW5kYm94LWluZ3Jlc3MiLCJ1c2VyX2lkIjoiUmhxZmlBTHQwd2dnaWRQR1V1U1NtT3huSnNSMiIsInNlcnZpY2UiOiJhemlyYS1hcGkiLCJ2ZXJzaW9uIjoxLCJpYXQiOjE3OTc5NjI1NzAsImV4cCI6MTgwMDU1NDU3MH0.sidTqWUr3Y9Vg5ufP3iDjx4KvPgyx-gWXoyXYuTQfzo/azira-api'
  : '';
