// Loads the real Firebase (same project as Classic) unless a test double is already present.
(async () => {
  if (window.ccsFb) { window.dispatchEvent(new Event('ccsfb')); return; }
  try {
    const A = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js");
    const Au = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js");
    const Fs = await import("https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js");
    const app = A.initializeApp({
      apiKey: "AIzaSyBENIWG8YsIqnIbNP4AHmtFibB3zGMjf0Q", authDomain: "chordchartstudio-f2201.firebaseapp.com", projectId: "chordchartstudio-f2201",
      storageBucket: "chordchartstudio-f2201.firebasestorage.app", messagingSenderId: "392215082817", appId: "1:392215082817:web:f49ae8ce13bd10693d93c0"
    });
    let db;
    try { db = Fs.initializeFirestore(app, { localCache: Fs.persistentLocalCache({ tabManager: Fs.persistentMultipleTabManager() }) }); }
    catch (e) { db = Fs.initializeFirestore(app, {}); }
    window.ccsFb = { auth: Au.getAuth(app), db,
      setPersistence: Au.setPersistence, browserLocalPersistence: Au.browserLocalPersistence, browserSessionPersistence: Au.browserSessionPersistence,
      onAuthStateChanged: Au.onAuthStateChanged, createUserWithEmailAndPassword: Au.createUserWithEmailAndPassword, signInWithEmailAndPassword: Au.signInWithEmailAndPassword,
      GoogleAuthProvider: Au.GoogleAuthProvider, signInWithPopup: Au.signInWithPopup, sendPasswordResetEmail: Au.sendPasswordResetEmail, sendEmailVerification: Au.sendEmailVerification,
      updateProfile: Au.updateProfile, signOut: Au.signOut,
      doc: Fs.doc, collection: Fs.collection, query: Fs.query, where: Fs.where, onSnapshot: Fs.onSnapshot, getDoc: Fs.getDoc, setDoc: Fs.setDoc, updateDoc: Fs.updateDoc,
      deleteDoc: Fs.deleteDoc, getDocs: Fs.getDocs, writeBatch: Fs.writeBatch, runTransaction: Fs.runTransaction, serverTimestamp: Fs.serverTimestamp,
      arrayUnion: Fs.arrayUnion, arrayRemove: Fs.arrayRemove, deleteField: Fs.deleteField };
  } catch (e) { console.error('Firebase failed to start:', e); window.ccsFbFailed = true; }
  window.dispatchEvent(new Event('ccsfb'));
})();
