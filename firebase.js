import { initializeApp } from "https://www.gstatic.com/firebasejs/12.1.0/firebase-app.js";

import {
  getAuth
} from "https://www.gstatic.com/firebasejs/12.1.0/firebase-auth.js";

import {
  getFirestore
} from "https://www.gstatic.com/firebasejs/12.1.0/firebase-firestore.js";


const firebaseConfig = {
  apiKey: "AIzaSyCuqHV1Lmn72WeTAvMA9X-MysD-0LDI6ZY",
  authDomain: "family-chat2-369b1.firebaseapp.com",
  projectId: "family-chat2-369b1",
  storageBucket: "family-chat2-369b1.firebasestorage.app",
  messagingSenderId: "231767991963",
  appId: "1:231767991963:web:775dcd42e14f0747e4c83e",
  measurementId: "G-GTEQK5VN0E"
};


const app = initializeApp(firebaseConfig);

const auth = getAuth(app);

const db = getFirestore(app);


export {
  app,
  auth,
  db
};
