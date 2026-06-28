# native/capacitor — Android + iOS shells

Placeholder. Capacitor wraps the built web app (`apps/web/dist`) for Android (LOOP 6) and iOS
(LOOP 7). Nothing is generated here yet.

When LOOP 6 begins:

```bash
# from repo root, after pnpm build
pnpm --filter @swara/web build
# initialise Capacitor against apps/web/dist (config lands as capacitor.config.ts)
```

Prerequisites (see ../../BLOCKERS.md): Android Studio + SDK (Android); macOS + Xcode + Apple
signing (iOS). The iOS ringtone flow is the GarageBand guide — Apple forbids programmatic
ringtones.
