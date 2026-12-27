# Server deployment

The site on healthvibes.app has no server yet. These steps publish it. Steps 1 to 3 need the project owner.

## 1. Billing

Cloud Functions needs the Blaze (pay as you go) plan on the Firebase project `health-vibes-a4b3b`. Set a budget alert. The API is limited to one instance, which also limits cost.

## 2. A real reCAPTCHA key

The API refuses any request without a Firebase App Check token. `app/config.js` still has a made-up key (`6LcHealthVibesProductionSiteKeyConfigured`), so browsers cannot get a token and every API call would return 401.

1. Create a reCAPTCHA v3 key for `healthvibes.app`, `www.healthvibes.app` and `health-vibes-a4b3b.web.app`.
2. In Firebase, open App Check, register the web app, and enter the **secret** key there. Do not put it in the code.
3. Put the **site** key in `app/config.js` (production and demo) and publish the site again.

Do not turn on App Check enforcement for Firestore, Storage or Auth before the site works with the new key.

## 3. Server keys and mail

```powershell
node scripts/setup_server_secrets.js
```

It generates the server keys, asks for the SMTP login, and stores both in Firebase. Nothing is printed or saved to disk. It never replaces existing server keys, because that would break signed reports and encrypted data. Without the keys the API answers 503.

## 4. Publish

```powershell
node scripts/deploy.js --env=production --force --only=functions
```

## 5. Check

- `https://healthvibes.app/api/health` returns `"environment":"production"`.
- Signed in as a test patient: submit an assessment. As a test doctor: open it and approve it.
- Upload a test doctor document. It should pass the file check within 20 seconds.

To stop the server: `firebase functions:delete api --project health-vibes-a4b3b`. The site keeps working as it does now.

## Known limits

- **One instance.** One-time codes, rate limits, sessions and video rooms are kept in memory. A restart clears them. Move them to Firestore before raising `maxInstances`.
- **Backups.** The daily backup writes to local disk, which Cloud Functions does not keep. Turn on Firestore scheduled backups instead.
- **Model governance.** Rollbacks and objections made in Admin are written to a local file, so a restart clears them.
- **WhatsApp and video** need their own provider keys and are not configured.
