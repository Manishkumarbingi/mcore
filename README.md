# MCore — Manish's Personal Hub

All-in-one mobile-first Progressive Web App for bills, notifications, finance, and daily management—built with React, TypeScript, and Vite.

## Run & Test in VS Code

1. Open this folder in VS Code.
2. Start the development server:
   ```bash
   npm run dev
   ```
3. Open `http://localhost:5173` in your browser (or VS Code Simple Browser). On desktop screens, MCore automatically frames itself in a mobile viewport preview.

## Preview & Install on Mobile

- To test live on your phone over the same Wi-Fi:
  ```bash
  npm run dev -- --host
  ```
  Open the `Network:` URL shown in the terminal on your phone's browser.
- When deployed over HTTPS (or via `npm run build && npm run preview`), tap **Add to Home Screen** on Android (Chrome) or iOS (Safari) to install **MCore** with its custom gold coin emblem as a standalone full-screen mobile app.
