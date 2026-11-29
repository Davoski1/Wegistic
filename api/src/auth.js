import { createRemoteJWKSet, jwtVerify } from 'jose';
import { HttpError } from './domain.js';

export function createClerkTokenVerifier({ issuer, authorizedParties, jwks }) {
  if (!issuer || !authorizedParties?.length || !jwks) {
    throw new Error('Clerk issuer, authorized parties, and JWKS are required.');
  }

  const allowedParties = new Set(authorizedParties);
  return async function verifyClerkToken(header) {
    if (!header?.startsWith('Bearer ')) throw new HttpError(401, 'Bearer authentication is required.');
    const token = header.slice(7);
    if (!token || token.length > 16_384) throw new HttpError(401, 'Invalid bearer token.');

    let payload;
    try {
      ({ payload } = await jwtVerify(token, jwks, {
        issuer,
        algorithms: ['RS256'],
        clockTolerance: 5,
      }));
    } catch {
      throw new HttpError(401, 'Bearer token is invalid or expired.');
    }

    if (typeof payload.sub !== 'string' || payload.sub.length < 1 ||
        typeof payload.azp !== 'string' || !allowedParties.has(payload.azp)) {
      throw new HttpError(401, 'Bearer token has invalid identity or authorized-party claims.');
    }

    return { id: payload.sub };
  };
}

export function createClerkJwks({ issuer, jwksUrl, authorizedParties }) {
  if (!issuer || !jwksUrl || !authorizedParties?.length) {
    throw new Error('CLERK_ISSUER, CLERK_JWKS_URL, and CLERK_AUTHORIZED_PARTIES are required.');
  }

  const issuerUrl = new URL(issuer);
  const jwks = new URL(jwksUrl);
  if (issuerUrl.protocol !== 'https:' || jwks.protocol !== 'https:') {
    throw new Error('Clerk issuer and JWKS URLs must use HTTPS.');
  }
  return createClerkTokenVerifier({
    issuer: issuerUrl.toString().replace(/\/$/, ''),
    authorizedParties,
    jwks: createRemoteJWKSet(jwks),
  });
}

export function requireRole(user, ...roles) {
  if (!roles.includes(user.role)) throw new HttpError(403, 'This action is not permitted for your role.');
}

export function resolveClerkRole(userId, roleUsers) {
  const assigned = Object.entries(roleUsers)
    .filter(([, ids]) => (ids ?? '').split(',').map((id) => id.trim()).includes(userId))
    .map(([role]) => role);
  if (assigned.length > 1) throw new Error('Clerk user ID is assigned to multiple application roles.');
  return assigned[0] ?? null;
}
