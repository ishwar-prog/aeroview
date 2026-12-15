# Deploying AEROVIEW

One Docker image runs the website and the API together. These steps use Render; Railway and Fly.io work with the same `Dockerfile` (set `TRUST_PROXY=1` and let the platform provide `PORT`).

## 1. Deploy
1. Push `main` to GitHub.
2. Render dashboard → **New → Blueprint** → pick the repo. It reads `render.yaml` (Starter plan, always on).
3. Fill in the secret variables when asked:
   - `OPENSKY_CLIENT_ID` and `OPENSKY_CLIENT_SECRET` (opensky-network.org → Account → API client)
   - `AVIATIONSTACK_KEY` (aviationstack.com dashboard)
   - `PUBLIC_URL`: leave blank for the first deploy, then set it to the address Render gives you (for example `https://aeroview-xxxx.onrender.com`) and redeploy.

## 2. Check it works
- `https://YOUR-SITE/healthz` shows `ok`
- `https://YOUR-SITE/api/health` shows an aircraft `count` above 0 after about a minute
- The landing page loads, then the dashboard shows live aircraft

## 3. Turn the Content-Security-Policy on
It starts in `report-only` so a problem can't break the site.
1. Open the site in Chrome, open DevTools → Console.
2. Use everything: scroll the landing page, open the dashboard, switch all three globe styles, search a route, select a flight, open the sheets on a phone-sized window, save a favourite.
3. If the console shows no "Content Security Policy" messages, set `CSP_MODE=enforce` in Render and redeploy. If it does, send me the messages.

## 4. Custom domain
Render → Settings → Custom Domains → add it, create the DNS record Render shows, then update `PUBLIC_URL` to the new address and redeploy (link previews and the sitemap use it).

## 5. Before telling people about it
- [ ] `/api/health` shows live aircraft and the schedule budget
- [ ] Link preview looks right (paste the URL into a chat app or the Facebook/Twitter card validator)
- [ ] Phone check: landing, dashboard, search, details sheet
- [ ] Textures load from `/textures/…` (Network tab shows no request to `cdn.21st.dev`)
- [ ] aviationstack: upgrade the plan (HTTPS and a real quota) and set `AVIATIONSTACK_BASE=https://…` and a matching `AVIATIONSTACK_MONTHLY_BUDGET`
- [ ] OpenSky terms: non-commercial use only. Ask them for permission before adding ads or paid features
- [ ] GitHub: turn on secret scanning and branch protection for `main` (require the CI checks)

## 6. Operating it
- Logs: Render → Logs (the server never logs keys or provider URLs)
- Roll back: Render → Events → redeploy a previous version
- Rotate a key: change it in Render's environment, redeploy, then revoke the old one at the provider
- Uptime alerts: point a free monitor (UptimeRobot, Better Stack) at `/healthz`