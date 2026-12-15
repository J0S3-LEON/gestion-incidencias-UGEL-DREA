import { createRemoteJWKSet, jwtVerify } from "jose";

// Claves públicas de Firebase Auth. jose las cachea en memoria del isolate.
const JWKS = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);

export interface FirebaseClaims {
  uid: string;
  email: string;
  emailVerified: boolean;
}

/** Verifica un ID token de Firebase sin Admin SDK (compatible con Workers). */
export async function verifyFirebaseToken(
  token: string,
  projectId: string,
): Promise<FirebaseClaims> {
  const { payload } = await jwtVerify(token, JWKS, {
    issuer: `https://securetoken.google.com/${projectId}`,
    audience: projectId,
  });
  if (!payload.sub) throw new Error("Token sin sub");
  return {
    uid: payload.sub,
    email: String(payload.email ?? ""),
    emailVerified: payload.email_verified === true,
  };
}
