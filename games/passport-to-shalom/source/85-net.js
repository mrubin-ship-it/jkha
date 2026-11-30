/* =====================================================================
   NET — Google sign-in and the class database (Firebase).
   Only present in the online build, where firebase-config.js and the
   Firebase scripts are loaded. Everywhere else Net.available() is false
   and the game is the single-computer version.
   ===================================================================== */
const Net = {
  ok: false, auth: null, db: null, domain: '',
  available() {
    const c = window.FIREBASE_CONFIG;
    return !!(window.firebase && c && c.apiKey && c.databaseURL && !/PASTE|YOUR_/i.test(c.apiKey + c.databaseURL));
  },
  configured() { return !!window.FIREBASE_CONFIG; },
  init() {
    if (this.ok) return true;
    if (!this.available()) return false;
    try {
      firebase.initializeApp(window.FIREBASE_CONFIG);
      this.auth = firebase.auth(); this.db = firebase.database();
      this.domain = String(window.SCHOOL_DOMAIN || '').trim().toLowerCase().replace(/^@/, '');
      this.ok = true;
    } catch (e) { console.error('Firebase could not start', e); this.ok = false; }
    return this.ok;
  },
  ref(p) { return this.db.ref(p); },
  TS() { return firebase.database.ServerValue.TIMESTAMP; },
  emailOk(email) { const e = String(email || '').toLowerCase(), d = this.domain; return !d || e.endsWith('@' + d) || e.endsWith('.' + d); },
  signIn() {
    const p = new firebase.auth.GoogleAuthProvider(), params = { prompt: 'select_account' };
    if (this.domain) params.hd = this.domain;                // shows school accounts first; the database rules enforce it
    p.setCustomParameters(params);
    return this.auth.signInWithPopup(p).catch((e) => {
      if (e && /popup-blocked|operation-not-supported/.test(e.code || '')) return this.auth.signInWithRedirect(p);
      throw e;
    });
  },
  signOut() { return this.auth.signOut(); },
  denied(e) { return !!e && /permission|PERMISSION_DENIED/i.test((e.code || '') + ' ' + (e.message || '')); }
};
