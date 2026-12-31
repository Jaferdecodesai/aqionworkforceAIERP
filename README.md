# AqionWorkforce ERP

Standalone UAE workforce ERP demo for AqionLabs. Profile 1 uses a deterministic synthetic dataset of 2,500 employees and browser persistence. The environment pill always reads **Demo Sandbox · Sample data**.

## Scripts

- `npm run dev`
- `npm run build`
- `npm test`
- `npm run test:uae-engines`
- `npm run lint`
- `npm run typecheck`

## Deploy artifact

Workers Static Assets: `dist/` plus `wrangler.jsonc`. Worker name: `aqionworkforce-erp`. No `main` and no `run_worker_first` for Profile 1.

## Demo access

The persona switcher is client-side and demo-only. It is not a production security boundary. Executive Viewer is read-only.
