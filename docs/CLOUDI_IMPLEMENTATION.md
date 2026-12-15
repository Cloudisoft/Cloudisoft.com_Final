# Cloudi — Living 3D AI Employee

Cloudi is integrated as a site-wide, progressively loaded experience on the Cloudisoft website.

## Implemented in this branch

- A floating assistant dock mounted in the shared site layout.
- The 3D bundle is lazy-loaded after the website shell has rendered; the scene appears on arrival and the greeting/visitor-awareness animation starts after five seconds.
- A procedural Three.js / React Three Fiber Cloudi-inspired character with cloud puffs, gold circuit-tree detail, black-and-gold headphone elements, eye blinking and idle float.
- Seven distinct procedural room variants: bedroom, fitness corner, office desk, dining lounge, coffee corner, garden lounge and living room.
- Weekday and weekend activity schedules based on the visitor's local browser time, refreshed every 30 seconds.
- Visitor-aware rise animation, click-to-expand assistant UI, close/goodbye state and quick links to existing site routes.
- WhatsApp handoff uses the official shared contact constant from `src/lib/site.ts`, not a hard-coded phone number.
- Rendering pauses when the browser tab is hidden; device pixel ratio is capped and responsive/reduced-motion styles are included.
- npm lockfile synchronization in CI; TypeScript check and production build must pass on the current branch before merge or deployment.

## Important remaining work before production completion

- The procedural character is a visual prototype, not the exact approved master GLB. The GLB asset itself is not present in this repository branch. The exact source model must be supplied and imported to preserve Cloudi's approved face, proportions, circuit-tree emblem and branded headphones.
- The approved character asset needs a production skeleton, facial blendshapes, animation clips and an animation state machine. The earlier inspected model was reported to have 52 meshes but no skeleton, animation clips or morph targets; re-check the actual source file before rigging.
- Room scenes are currently stylized procedural placeholders. They need production-quality props, authored materials, baked lighting, room-specific activity animations and transitions.
- The expanded panel now includes a server-side Claude chat endpoint at POST /api/cloudi/chat. The Anthropic key remains server-side and the assistant has a constrained Cloudisoft service/product and starting-price prompt. The endpoint is not yet a complete lead workflow: consent-aware lead persistence, email/WhatsApp escalation, an admin-controlled pricing source and authenticated admin mood controls remain outstanding.
- Admin emotion/mood controls, seasonal festive toggle, analytics and full accessibility/performance QA are not yet implemented.

## Next delivery stages

1. Add the exact approved Cloudi GLB to `public/models/`; optimize geometry/textures and create the rig, facial blendshapes and animation clips.
2. Replace procedural placeholder rooms with detailed open-front environments, authored lighting and activity props.
3. Complete the room/activity choreography and transition state machine for the full weekly routine.
4. Add a secure server-side AI endpoint and Cloudisoft product/service knowledge. Store API credentials only in the hosting environment.
5. Connect the admin-controlled pricing source, consent-aware lead capture and secure email/WhatsApp human handoff.
6. Build the authenticated admin emotion controller, festive toggle, analytics and mobile/accessibility QA.

## Performance and privacy rules

- Do not block the initial website render on Three.js, the GLB, room assets or AI requests.
- Keep provider API secrets server-side; never ship keys in the browser bundle.
- Ask for consent before storing or forwarding visitor contact details.
- Pause rendering while the tab is hidden and respect reduced-motion preferences.
- Keep a non-WebGL fallback and do not make core website navigation depend on the 3D experience.
