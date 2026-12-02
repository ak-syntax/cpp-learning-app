import { OAuth2Client } from "google-auth-library";

const googleClient = new OAuth2Client();

export interface VerifiedGoogleIdentity {
    providerUserId: string;
    email: string;
    name: string | null;
    picture: string | null;
}

export async function verifyGoogleIdToken(
    idToken: string
): Promise<VerifiedGoogleIdentity> {
    const audience = process.env.GOOGLE_CLIENT_ID;

    if (!audience) {
        throw new Error("GOOGLE_CLIENT_ID is not configured.");
    }

    if (typeof idToken !== "string" || !idToken.trim()) {
        throw new Error("A Google ID token is required.");
    }

    const ticket = await googleClient.verifyIdToken({
        idToken,
        audience
    });

    const payload = ticket.getPayload();

    if (!payload?.sub) {
        throw new Error("Google token has no valid account identifier.");
    }

    if (!payload.email || payload.email_verified !== true) {
        throw new Error("A verified Google email address is required.");
    }

    return {
        providerUserId: payload.sub,
        email: payload.email,
        name: payload.name ?? null,
        picture: payload.picture ?? null
    };
}
