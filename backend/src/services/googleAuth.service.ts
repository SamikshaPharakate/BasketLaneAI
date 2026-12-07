import { OAuth2Client } from 'google-auth-library';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

export interface GoogleIdentity {
  sub: string;
  email: string;
  name: string;
  picture?: string;
}

let client: OAuth2Client | null = null;

export function isGoogleAuthConfigured(): boolean {
  return Boolean(env.GOOGLE_CLIENT_ID);
}

export async function verifyGoogleIdToken(idToken: string): Promise<GoogleIdentity> {
  if (!env.GOOGLE_CLIENT_ID) {
    throw new ApiError(503, 'Google sign-in is not configured. Set GOOGLE_CLIENT_ID on the API.');
  }

  client ??= new OAuth2Client(env.GOOGLE_CLIENT_ID);

  try {
    const ticket = await client.verifyIdToken({
      idToken,
      audience: env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload?.sub || !payload.email) {
      throw ApiError.unauthorized('Google did not return an email for this account');
    }
    if (!payload.email_verified) {
      throw ApiError.forbidden('That Google account email is not verified');
    }
    return {
      sub: payload.sub,
      email: payload.email.toLowerCase(),
      name: payload.name?.trim() || payload.email.split('@')[0],
      picture: payload.picture,
    };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw ApiError.unauthorized('Google sign-in could not be verified');
  }
}
