import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getMessaging, getToken, onMessage } from "firebase/messaging";

const firebaseConfig = {
  apiKey: "AIzaSyCAALhyzdXrwvmj-W_6NWNemjxrXerpL8M",
  authDomain: "bot-yeiya.firebaseapp.com",
  projectId: "bot-yeiya",
  storageBucket: "bot-yeiya.firebasestorage.app",
  messagingSenderId: "96981785436",
  appId: "1:96981785436:web:162872706cd8ee76ccbf99",
  measurementId: "G-CRYL4ELEGZ"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const messaging = getMessaging(app);

// Tu VAPID Key pública de Firebase (la obtienes en Cloud Messaging → Web Push certificates)
// IMPORTANTE: Debes reemplazar esta clave con la tuya desde Firebase Console
export const VAPID_KEY = "BE3yjM9wWyPmixt_wCt1_V4y-vLBC8axyOyF7E38Zf1hqAVwFck0RxS7MYUO6CprqqoB5PdqsQ9S-t0-AWOTlCU";

export { getToken, onMessage };
