# Claudi — Living 3D AI Employee

Claudi is being integrated as a permanent, lazy-loaded experience across the Cloudisoft website.

## Current implementation in this branch

- A site-wide floating assistant dock mounted in `Layout.tsx`.
- The 3D bundle is lazy-loaded only after the visitor has been on the site for five seconds.
- A procedural Three.js / React Three Fiber character and open-front office scene provide the first visual prototype.
- A weekday/weekend local-browser-time routine selects an activity and room label.
- The dock expands only after a visitor clicks Claudi.
- The expanded panel currently contains navigational service, pricing, contact and WhatsApp actions.
- The renderer pauses when the browser tab is hidden and uses a capped device-pixel ratio.
- Mobile layout and reduced-motion styles are included.

## Important current limitations

This is the first integration milestone, not the completed A-to-Z product:

- The current scene is procedural prototype geometry. The supplied `cloudi-headphones.glb` has not yet been added to `public/models/`.
- Inspection of the supplied GLB shows 52 mesh nodes, 12 materials, no skeletons, no animation clips, and no morph targets. It therefore needs rigging, facial blendshapes and animation authoring before the requested full emotion system is possible.
- The room schedule currently drives the activity label; the first visual environment is an office prototype. The remaining six room environments and transitions are still to be built.
- The panel is not yet connected to an LLM, a controlled pricing database, lead storage, consent capture, email or WhatsApp escalation workflow.
- The admin emotion controller, analytics and seasonal toggle are not yet implemented.

## Next delivery stages

1. Import and optimize the production Claudi GLB; add a skeleton, facial blendshapes, animation clips and an animation state machine.
2. Build the seven open-front room scenes and activity-specific props, with baked lighting and LODs.
3. Complete the seven-day routine engine, local-time transitions and visitor-awareness / greeting / goodbye choreography.
4. Connect a secure server-side AI endpoint with Cloudisoft product knowledge, pricing sourced from an admin-controlled data store, consent-aware lead capture and human escalation.
5. Add admin mood controls, seasonal effects, telemetry, accessibility and mobile performance validation.

## Performance and privacy rules

- Do not block the initial website render on Three.js, the GLB, room assets or AI requests.
- Keep API secrets server-side; never ship provider keys in the browser bundle.
- Ask for consent before storing or forwarding visitor contact details.
- Pause rendering while the tab is hidden and respect reduced-motion preferences.
- Keep a non-WebGL fallback and do not make core website navigation depend on the 3D experience.
