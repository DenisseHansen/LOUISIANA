/**
 * Conexión a Firebase (Firestore + Auth). Requiere que las 3 etiquetas
 * <script> del CDN de Firebase (app / auth / firestore, build "compat")
 * se hayan cargado antes que este archivo.
 */
const firebaseConfig = {
  apiKey: "AIzaSyBJIgk5NqHj1fBPVS8BW2lhUmuiFUuGikU",
  authDomain: "altaltium-renova.firebaseapp.com",
  projectId: "altaltium-renova",
  storageBucket: "altaltium-renova.firebasestorage.app",
  messagingSenderId: "302781804634",
  appId: "1:302781804634:web:c8d45fac822ba36079a863",
};

firebase.initializeApp(firebaseConfig);

// Se vuelve a bloquear al cerrar la pestaña, igual que el candado de antes.
firebase.auth().setPersistence(firebase.auth.Auth.Persistence.SESSION).catch(() => {});

// NOTA: se probó con enablePersistence() (caché offline vía IndexedDB) pero
// causaba cuelgues intermitentes al navegar de una pantalla a otra con
// window.location.href — la conexión a IndexedDB de la página anterior no
// siempre se libera antes de que la nueva intente abrirla, y Firestore se
// queda esperando indefinidamente. Como esta app normalmente se usa con
// internet, se prefiere la confiabilidad sobre el soporte offline.

window.AltaltiumFirebase = {
  auth: firebase.auth(),
  db: firebase.firestore(),
};
