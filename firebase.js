// firebase.js
// Connects the app to Firebase Firestore and has two functions:
//   saveResult(result)  - stores the result of one finished hand
//   loadHistory()       - reads the saved results (newest first)
//
// Both functions catch their own errors, so the game never crashes
// if there is no internet or the Firebase setup is wrong.

import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  limit,
} from 'firebase/firestore';

// PASTE YOUR OWN VALUES HERE (Firebase console -> Project settings -> Your apps)
const firebaseConfig = {
  apiKey: "--------------",
  authDomain: "----------",
  projectId: "---------",
  storageBucket: "----------",
  messagingSenderId: "----------",
  appId: "------------"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Saves one finished hand in the "games" collection. Returns true or false.
export async function saveResult(result) {
  try {
    result.playedAt = Date.now(); // time in milliseconds, used for sorting
    await addDoc(collection(db, 'games'), result);
    return true;
  } catch (error) {
    console.log('Could not save the result:', error);
    return false;
  }
}

// Returns a list of the latest 30 results, or null if loading failed.
export async function loadHistory() {
  try {
    const q = query(collection(db, 'games'), orderBy('playedAt', 'desc'), limit(30));
    const snapshot = await getDocs(q);
    const list = [];
    snapshot.forEach(function (doc) {
      list.push(doc.data());
    });
    return list;
  } catch (error) {
    console.log('Could not load the history:', error);
    return null;
  }
}
