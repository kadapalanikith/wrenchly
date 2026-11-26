# Wrenchly mobile (Expo / React Native)

See the root [README](../README.md) for setup. Quick commands:

```bash
npm install
cp .env.example .env.local   # EXPO_PUBLIC_API_URL
npx expo start               # press a for Android
npm run typecheck && npx expo lint && npm test
```

Screens live in `src/app` (Expo Router), design tokens in `src/theme`, API client and session in `src/lib`.
