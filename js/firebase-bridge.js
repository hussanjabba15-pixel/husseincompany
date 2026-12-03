// جسر Firebase: يحمّل مكتبات Firebase ويعرّض window.FB للتطبيق.
// إذا لم تُضبط الإعدادات يرجع null ويشتغل الموقع بوضع محلي.
const cfg = window.FIREBASE_CONFIG || {};
const V = '10.14.1';
const base = 'https://www.gstatic.com/firebasejs/' + V + '/';

(async () => {
  if (!cfg.apiKey || !cfg.projectId) { window.__fbReady(null); return; }
  try {
    const [appM, authM, fs] = await Promise.all([
      import(base + 'firebase-app.js'),
      import(base + 'firebase-auth.js'),
      import(base + 'firebase-firestore.js')
    ]);
    const app = appM.initializeApp(cfg);
    const auth = authM.getAuth(app);
    let db;
    try {
      db = fs.initializeFirestore(app, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) });
    } catch (e) { db = fs.getFirestore(app); }
    let sm = null, storage = null;
    if (cfg.useStorage && cfg.storageBucket) {
      try { sm = await import(base + 'firebase-storage.js'); storage = sm.getStorage(app); } catch (e) { console.warn('Storage unavailable', e); }
    }
    const FB = {
      hasStorage: !!storage,
      onAuth: cb => authM.onAuthStateChanged(auth, cb),
      login: (email, pass) => authM.signInWithEmailAndPassword(auth, email, pass),
      logout: () => authM.signOut(auth),
      idToken: () => auth.currentUser ? auth.currentUser.getIdToken() : Promise.reject({ code: 'unauthorized' }),
      subscribe: (cb, err) => fs.onSnapshot(fs.collection(db, 'co'), snap => {
        const map = {};
        snap.docs.forEach(d => { map[d.id] = d.data(); });
        cb(map, snap.metadata.fromCache);
      }, err),
      write: (id, data) => fs.setDoc(fs.doc(db, 'co', id), data),
      remove: id => fs.deleteDoc(fs.doc(db, 'co', id)),
      putFile: (id, obj) => fs.setDoc(fs.doc(db, 'files', id), obj),
      getFile: async id => { const s = await fs.getDoc(fs.doc(db, 'files', id)); return s.exists() ? s.data() : null; },
      delFile: id => fs.deleteDoc(fs.doc(db, 'files', id)),
      upload: async (path, blob) => { await sm.uploadBytes(sm.ref(storage, path), blob); },
      url: path => sm.getDownloadURL(sm.ref(storage, path)),
      removeObj: path => sm.deleteObject(sm.ref(storage, path))
    };
    window.__fbReady(FB);
  } catch (e) {
    console.error('Firebase init failed', e);
    window.__fbReady(null, e);
  }
})();
