// SOLO para capturas en local: acepta tokens "uid|email|1" en lugar de un ID token de Firebase.
export async function verifyFirebaseToken(token: string) {
  const [uid, email, verificado] = token.split("|");
  if (!uid || !email) throw new Error("token inválido");
  return { uid, email, emailVerified: verificado === "1" };
}
