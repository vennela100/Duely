# FinanceLedger — Setup

Stack: Expo SDK 56, expo-router, Firebase, TypeScript.

## Firebase setup (one-time, in Firebase Console)

Project: `duely-d2e9d` (wired in `services/firebase.ts`; owner account duely440@gmail.com).
The old `finance-6efdb` project is no longer used.

1. Open https://console.firebase.google.com/project/duely-d2e9d
2. **Authentication** → Sign-in method → enable **Email/Password**
3. **Firestore Database** → region `asia-south1` (Mumbai), Production mode

## Deploy security rules + statement page

`firebase.json` publishes `firestore.rules` and the customer statement site in
`hosting/` (served at https://duely-d2e9d.web.app/s/<token>).

```bash
npx firebase-tools@latest login      # as a member of duely-d2e9d
npx firebase-tools@latest deploy --only firestore:rules,hosting
```

## Run

```bash
npm start
```

Scan QR with **Expo Go** app on phone (iOS / Android).

## SMS notes

- Android direct SMS runs in a development or production build, not Expo Go. Grant SMS permission when asked.
- On dual-SIM Android phones, choose the sending line in the collection sheet. Duely asks for Phone state permission to list active SIM labels; if denied, Android's configured default SMS SIM is used.
- iOS and Expo Go do not include the direct-SMS module. The receipt SMS toggle is unavailable there unless an SMS gateway is configured.

## Production build

When ready for real device install / Play Store:

```bash
npx expo install expo-dev-client
eas build --profile development --platform android
```
