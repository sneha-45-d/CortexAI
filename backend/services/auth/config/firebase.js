import { readFileSync } from "node:fs";
import { cert, initializeApp } from "firebase-admin";

const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
const serviceAccount = serviceAccountJson
  ? JSON.parse(serviceAccountJson)
  : JSON.parse(
      readFileSync(
        new URL("../serviceAccountKey.json", import.meta.url),
        "utf8"
      )
    );

export const app = initializeApp({
  credential: cert(serviceAccount)
});
