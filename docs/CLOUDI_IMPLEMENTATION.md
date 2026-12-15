# Cloudi — Living 3D AI Employee

Cloudi is integrated as a site-wide, progressively loaded experience on the Cloudisoft website.

## Implemented in this branch

- A floating assistant dock mounted in the shared site layout.
- The 3D bundle is lazy-loaded after the website shell has rendered; the scene appears on arrival and the greeting/visitor-awareness animation starts after five seconds.
- The approved `public/cloudi-headphones-final.glb` model is included on this branch and loaded through `useGLTF`; eye blinking, visitor-aware rise/turn, idle float and basic mouth/tongue response are driven by the scene controller.
- Seven distinct procedural room variants: bedroom, fitness corner, office desk, dining lounge, coffee corner, garden lounge and living room.
- Weekday and weekend activity schedules based on the visitor's local browser time, refreshed every 30 seconds.
- Visitor-aware rise animation, click-to-expand assistant UI, close/goodbye state, a body-sway farewell gesture approximation and quick links to existing site routes.
- Activity is passed from the weekday/weekend routine into the scene controller; room changes trigger a short scale transition. These are procedural code animations, not authored character/room animation clips.
- A consent-gated callback/project enquiry form posts to POST /api/cloudi/lead. The server validates fields, consent, JSON content type and request size, rate-limits submissions, and sends a notification through Resend without persisting the lead.
- Chat privacy controls: visitors can clear the in-session transcript; the UI warns against sharing passwords, payment details or sensitive personal information.
- Chat API hardening: JSON content-type validation, bounded in-memory rate-limit storage and rate limiting using the right-most valid proxy-forwarded client IP (or socket peer fallback), rather than trusting the left-most client-supplied forwarded-IP value.
- WhatsApp handoff uses the official shared contact constant from `src/lib/site.ts`, not a hard-coded phone number.
- Rendering pauses when the browser tab is hidden; device pixel ratio is capped and responsive/reduced-motion styles are included.
- npm lockfile synchronization in CI; TypeScript check and production build must pass on the current branch before merge or deployment.

## Important remaining work before production completion

- The approved GLB is a static mesh asset: 54 meshes, 14 materials, no embedded images/textures, no skeleton/skins, no animation clips and no facial morph targets. The current React controller animates selected separate eye and mouth meshes; this is a lightweight procedural approximation, not a substitute for professional rigging and authored clips.
- The approved character still needs a production skeleton, facial blendshapes, authored animation clips and a complete animation state machine. The current file has no rig or morph targets.
- Room scenes are currently stylized procedural placeholders. They need production-quality props, authored materials, baked lighting, room-specific activity animations and transitions.
- The expanded panel includes a server-side Claude chat endpoint at POST /api/cloudi/chat. The Anthropic key remains server-side and the assistant has a constrained Cloudisoft service/product and starting-price prompt. Lead notifications are implemented as a Resend email handoff, but persistent lead storage, auditable WhatsApp handoff, an admin-controlled pricing source and authenticated admin mood controls remain outstanding. Email delivery requires RESEND_API_KEY and a verified CLOUDI_LEAD_FROM sender in Railway; CLOUDI_LEAD_TO defaults to connect@cloudisoft.com.
- No Cloudisoft-owned Supabase project was identifiable from the connected Supabase account at implementation time; the visible projects had unrelated names. Do not connect or modify either project without confirming the correct project. Persistent storage and authenticated admin functions therefore remain blocked on the correct database/auth project and its deployment credentials.
- Admin emotion/mood controls, seasonal festive toggle, analytics and full accessibility/performance QA are not yet implemented.

## Next delivery stages

1. Rig the approved GLB in Blender, create facial blendshapes and animation clips, then export an optimized animated GLB. The current static asset is loaded from `/cloudi-headphones-final.glb`.
2. Replace procedural placeholder rooms with detailed open-front environments, authored lighting and activity props.
3. Complete authored room/activity choreography and transition state machine for the full weekly routine; the current transition/gesture effects are lightweight procedural approximations.
4. Connect a confirmed Cloudisoft-owned database/auth project. Add least-privilege tables and policies for consented leads, conversation summaries, admin users and pricing configuration; never store full transcripts by default.
5. Add an authenticated, auditable lead endpoint, email notification provider and explicit WhatsApp handoff. Keep provider credentials in Railway variables.
6. Build an authenticated admin console for pricing, mood/activity controls, seasonal themes and analytics. Add mobile, browser, accessibility and production smoke tests.
7. Complete the Blender rig, authored animation and room-art work in stage 1–3 before describing the mascot as fully animated or production-finished.

## Performance and privacy rules

- Do not block the initial website render on Three.js, the GLB, room assets or AI requests.
- Keep provider API secrets server-side; never ship keys in the browser bundle.
- Ask for explicit consent before storing or forwarding visitor contact details. The current chat transcript is client-side session state and is not persisted by the site.
- Do not add lead capture or admin controls backed only by client-side state; these require authenticated server-side persistence and access policies.
- Pause rendering while the tab is hidden and respect reduced-motion preferences.
- Keep a non-WebGL fallback and do not make core website navigation depend on the 3D experience.
