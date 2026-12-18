# Uangku

Aplikasi pencatatan keuangan harian berbasis React, Firebase Authentication, dan Cloud Firestore.

## Deploy ke GitHub Pages

1. Buat project Firebase.
2. Aktifkan Email/Password pada Firebase Authentication.
3. Buat Cloud Firestore.
4. Publikasikan `firestore.rules`.
5. Tambahkan konfigurasi Firebase sebagai GitHub Actions secrets:
   - `FIREBASE_API_KEY`
   - `FIREBASE_AUTH_DOMAIN`
   - `FIREBASE_PROJECT_ID`
   - `FIREBASE_STORAGE_BUCKET`
   - `FIREBASE_MESSAGING_SENDER_ID`
   - `FIREBASE_APP_ID`
6. Aktifkan GitHub Pages dengan Source: GitHub Actions.
7. Push branch `main`.
