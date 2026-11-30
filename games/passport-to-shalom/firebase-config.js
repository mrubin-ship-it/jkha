/* Passport to Shalom: class game settings.
   Paste your Firebase web app settings below. Find them in the Firebase console:
   Project settings (gear icon) > General > Your apps > Web app > "SDK setup and configuration" > Config.
   These values are not secret; Firebase expects them to be in the web page. */
window.FIREBASE_CONFIG = {
  apiKey: "PASTE_API_KEY_HERE",
  authDomain: "passport-to-shalom.firebaseapp.com",
  databaseURL: "https://passport-to-shalom-default-rtdb.firebaseio.com",
  projectId: "passport-to-shalom",
  appId: "PASTE_APP_ID_HERE"
};

/* Only Google accounts from these school domains can play (separate several with commas).
   Accounts on a subdomain (for example students.jkha.org) are included.
   The school's Google organisation is kushneracademy.org and staff use @jkha.org, so both are allowed.
   If you change it here, change it in database.rules.json too. */
window.SCHOOL_DOMAIN = "jkha.org, kushneracademy.org";
