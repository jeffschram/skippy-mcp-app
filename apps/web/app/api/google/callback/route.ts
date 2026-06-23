import { NextRequest, NextResponse } from "next/server";
import { api } from "../../../../../../convex/_generated/api";
import {
  exchangeCodeForTokens,
  getConvexClient,
  getIntegrationSecret,
  googleScopes,
} from "../_lib";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const expectedState = request.cookies.get("skippy_google_oauth_state")?.value;

  if (!code || !state || state !== expectedState) {
    return NextResponse.json(
      { error: "Invalid Google OAuth callback state." },
      { status: 400 },
    );
  }

  const tokens = await exchangeCodeForTokens(code);

  if (!tokens.access_token) {
    return NextResponse.json(
      { error: "Google did not return an access token." },
      { status: 400 },
    );
  }

  await getConvexClient().mutation(api.googleConnections.upsert, {
    integrationSecret: getIntegrationSecret(),
    scopes: tokens.scope?.split(" ") ?? googleScopes,
    accessToken: tokens.access_token,
    accessTokenExpiresAt: Date.now() + (tokens.expires_in ?? 3600) * 1000,
    refreshToken: tokens.refresh_token,
  });

  const response = NextResponse.redirect(new URL("/#sources", request.url));
  response.cookies.delete("skippy_google_oauth_state");
  return response;
}
