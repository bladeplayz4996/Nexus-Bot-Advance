/**
 * Nexus — discord_oauth.js
 *
 * Discord OAuth2 helper. The ONLY place that talks to Discord's OAuth endpoints.
 *
 * Scopes:
 *   identify             — user id, username, avatar
 *   guilds               — guild list + per-guild user permissions
 *   guilds.members.read  — current user's member data (roles) in each guild.
 *                          Requested now so STEP 14 can verify role-based
 *                          dashboard access without re-prompting users.
 */

import axios from 'axios';

const DISCORD_API = 'https://discord.com/api/v10';
const DISCORD_AUTHORIZE = 'https://discord.com/oauth2/authorize';
const DISCORD_TOKEN = 'https://discord.com/api/oauth2/token';

export const OAUTH_SCOPES = ['identify', 'guilds', 'guilds.members.read'];

const HTTP = axios.create({ timeout: 12_000 });

/**
 * Build the Discord authorize URL for redirecting the browser.
 */
export function buildAuthorizeUrl(state) {
  const params = new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID,
    redirect_uri: process.env.DISCORD_REDIRECT_URI,
    response_type: 'code',
    scope: OAUTH_SCOPES.join(' '),
    state,
    prompt: 'consent',
  });
  return `${DISCORD_AUTHORIZE}?${params.toString()}`;
}

/**
 * Exchange an authorization code for tokens.
 * @returns {Promise<{ access_token, refresh_token, expires_in, scope, token_type }>}
 */
export async function exchangeCode(code) {
  const body = new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID,
    client_secret: process.env.DISCORD_CLIENT_SECRET,
    grant_type: 'authorization_code',
    code,
    redirect_uri: process.env.DISCORD_REDIRECT_URI,
  });
  const res = await HTTP.post(DISCORD_TOKEN, body.toString(), {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  return res.data;
}

/**
 * Use a refresh token to get a fresh access token.
 */
export async function refreshToken(refreshTokenValue) {
  const body = new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID,
    client_secret: process.env.DISCORD_CLIENT_SECRET,
    grant_type: 'refresh_token',
    refresh_token: refreshTokenValue,
  });
  const res = await HTTP.post(DISCORD_TOKEN, body.toString(), {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });
  return res.data;
}

/** GET /users/@me — authenticated user profile. */
export async function fetchUser(accessToken) {
  const res = await HTTP.get(`${DISCORD_API}/users/@me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return res.data;
}

/**
 * GET /users/@me/guilds — every guild the user is in, with the user's
 * permissions (bitfield string), owner flag, icon, and features.
 */
export async function fetchUserGuilds(accessToken) {
  const res = await HTTP.get(`${DISCORD_API}/users/@me/guilds`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return res.data;
}

/**
 * GET /users/@me/guilds/:id/member — current user's member data in one guild
 * (roles, nickname, joined_at). Used by STEP 14 for role-based access checks.
 */
export async function fetchGuildMember(accessToken, guildId) {
  const res = await HTTP.get(`${DISCORD_API}/users/@me/guilds/${guildId}/member`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return res.data;
}