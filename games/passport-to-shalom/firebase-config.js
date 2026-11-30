/* Passport to Shalom: class game settings.
   Paste your Firebase web app settings below. Find them in the Firebase console:
   Project settings (gear icon) > General > Your apps > Web app > "SDK setup and configuration" > Config.
   These values are not secret; Firebase expects them to be in the web page. */
window.FIREBASE_CONFIG = {
  apiKey: "PASTE_API_KEY_HERE",
  authDomain: "PASTE_PROJECT_ID.firebaseapp.com",
  databaseURL: "https://PASTE_PROJECT_ID-default-rtdb.firebaseio.com",
  projectId: "PASTE_PROJECT_ID",
  appId: "PASTE_APP_ID_HERE"
};

/* Only Google accounts from this school domain can play.
   Accounts on a subdomain (for example students.jkha.org) are included.
   If you change it here, change it in database.rules.json too. */
window.SCHOOL_DOMAIN = "jkha.org";
