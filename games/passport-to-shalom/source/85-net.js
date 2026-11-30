/* =====================================================================
   NET — Google sign-in and the class database (Firebase).
   Only present in the online build, where firebase-config.js and the
   Firebase scripts are loaded. Everywhere else Net.available() is false
   and the game is the single-computer version.
   ===================================================================== */
const Net = {
  ok: false, auth: null, db: null, domain: '', domains: [],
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
      /* one domain, or several separated by commas (the school's Google organisation has more than one) */
      this.domains = String(window.SCHOOL_DOMAIN || '').toLowerCase().split(/[\s,]+/).map((d) => d.replace(/^@/, '')).filter(Boolean);
      this.domain = this.domains.map((d) => '@' + d).join(' or ').replace(/^@/, '');
      this.ok = true;
    } catch (e) { console.error('Firebase could not start', e); this.ok = false; }
    return this.ok;
  },
  ref(p) { return this.db.ref(p); },
  TS() { return firebase.database.ServerValue.TIMESTAMP; },
  emailOk(email) { const e = String(email || '').toLowerCase(); return !this.domains.length || this.domains.some((d) => e.endsWith('@' + d) || e.endsWith('.' + d)); },
  signIn() {
    const p = new firebase.auth.GoogleAuthProvider(), params = { prompt: 'select_account' };
    if (this.domains.length === 1) params.hd = this.domains[0]; // shows school accounts first; the database rules enforce it
    p.setCustomParameters(params);
    return this.auth.signInWithPopup(p).catch((e) => {
      if (e && /popup-blocked|operation-not-supported/.test(e.code || '')) return this.auth.signInWithRedirect(p);
      throw e;
    });
  },
  signOut() { return this.auth.signOut(); },
  denied(e) { return !!e && /permission|PERMISSION_DENIED/i.test((e.code || '') + ' ' + (e.message || '')); }
};
