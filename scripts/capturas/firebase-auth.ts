// SOLO para tomar capturas en local (vite.capturas.config.ts): reemplaza "firebase/auth" por una sesión
// simulada. El correo se elige con localStorage["capturas:email"]; vacío = sin sesión (pantalla de ingreso).
/* eslint-disable @typescript-eslint/no-explicit-any */
const email = localStorage.getItem("capturas:email") ?? "";
const usuario = email
  ? {
      uid: `cap-${email}`,
      email,
      emailVerified: true,
      displayName: null,
      photoURL: null,
      getIdToken: async () => `cap-${email}|${email}|1`,
      reload: async () => {},
    }
  : null;

export type User = NonNullable<typeof usuario>;
export const getAuth = () => ({ currentUser: usuario });
export class GoogleAuthProvider {}
export const onAuthStateChanged = (_a: unknown, cb: (u: any) => void) => {
  setTimeout(() => cb(usuario), 0);
  return () => {};
};
const nada = async (..._a: unknown[]): Promise<any> => ({ user: usuario });
export const signOut = nada;
export const sendEmailVerification = nada;
export const sendPasswordResetEmail = nada;
export const signInWithEmailAndPassword = nada;
export const createUserWithEmailAndPassword = nada;
export const signInWithPopup = nada;
