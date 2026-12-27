# Portfolio v2 (archived)

A frozen copy of the v2 site, served at `/v2` from the static build in `public/v2`.

- Content lives in `data/snapshot.json`, taken from the live site on 27 Dec 2026. There is no database or admin here.
- Project images live in `public/project-images`.
- The chat still calls the main app's `/api/chat`.

To rebuild after a change:

```bash
npm ci
npm run archive
```
