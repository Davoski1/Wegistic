import { createHash, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import pg from 'pg';
import { createClerkJwks, requireRole, resolveClerkRole } from './auth.js';
import { createAttemptId, HttpError, validateOrder } from './domain.js';
import { createWalletChallenge, verifyWalletChallenge, getUserWalletBinding } from './wallet.js';
import { startReconciliationWorker } from './reconciler.js';

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const MAX_BODY_BYTES = 64 * 1024;
const allowedOrigins = new Set((process.env.CLERK_AUTHORIZED_PARTIES ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean));
const verifyClerkToken = process.env.CLERK_ISSUER && process.env.CLERK_JWKS_URL && process.env.CLERK_AUTHORIZED_PARTIES
  ? createClerkJwks({
    issuer: process.env.CLERK_ISSUER,
    jwksUrl: process.env.CLERK_JWKS_URL,
    authorizedParties: process.env.CLERK_AUTHORIZED_PARTIES.split(',').map((party) => party.trim()).filter(Boolean),
  })
  : null;
const WINDOW_MS = 60_000;
const REQUESTS_PER_WINDOW = 100;
const requests = new Map();

function throttle(ip) {
  const now = Date.now();
  if (requests.size > 10_000) {
    for (const [address, bucket] of requests) {
      if (now - bucket.start >= WINDOW_MS) requests.delete(address);
    }
  }
  const bucket = requests.get(ip);
  if (!bucket || now - bucket.start >= WINDOW_MS) {
    requests.set(ip, { start: now, count: 1 });
    return;
  }
  bucket.count += 1;
  if (bucket.count > REQUESTS_PER_WINDOW) throw new HttpError(429, 'Request limit exceeded.');
}

async function body(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, 'Request body is too large.');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'Request body must be valid JSON.');
  }
}

function send(res, status, value) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(value));
}

async function runIdempotent(client, user, key, payload, operation) {
  if (typeof key !== 'string' || key.length < 8 || key.length > 128) {
    throw new HttpError(400, 'A valid Idempotency-Key header is required.');
  }
  const hash = createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  await client.query('BEGIN');
  try {
    await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`${user.id}:${key}`]);
    const prior = await client.query(
      'SELECT request_hash, response_status, response_body FROM idempotency_records WHERE actor_user_id = $1 AND idempotency_key = $2 FOR UPDATE',
      [user.id, key],
    );
    if (prior.rowCount) {
      if (prior.rows[0].request_hash !== hash) throw new HttpError(409, 'Idempotency key was already used with different input.');
      await client.query('COMMIT');
      return { status: prior.rows[0].response_status, body: prior.rows[0].response_body };
    }
    const result = await operation(client);
    await client.query(
      'INSERT INTO idempotency_records(actor_user_id, idempotency_key, request_hash, response_status, response_body) VALUES($1, $2, $3, $4, $5)',
      [user.id, key, hash, result.status, result.body],
    );
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') throw new HttpError(409, 'A record with these terms already exists.');
    throw error;
  }
}

async function ensureUser(client, user) {
  await client.query(
    'INSERT INTO users(id, role) VALUES($1, $2) ON CONFLICT(id) DO NOTHING',
    [user.id, user.role],
  );
  const row = await client.query('SELECT role FROM users WHERE id = $1', [user.id]);
  if (row.rows[0]?.role !== user.role) throw new HttpError(403, 'Token role does not match the registered role.');
}

async function withTransaction(handler) {
  const client = await pool.connect();
  try {
    return await handler(client);
  } finally {
    client.release();
  }
}

async function route(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'GET' && url.pathname === '/health') {
    await pool.query('SELECT 1');
    return send(res, 200, { status: 'ok' });
  }
  if (!verifyClerkToken) throw new Error('Clerk authentication is not configured.');
  const identity = await verifyClerkToken(req.headers.authorization);
  const userRole = resolveClerkRole(identity.id, {
    merchant: process.env.CLERK_MERCHANT_USER_IDS,
    buyer: process.env.CLERK_BUYER_USER_IDS,
    operations: process.env.CLERK_OPERATIONS_USER_IDS,
  });
  if (req.method === 'GET' && url.pathname === '/v1/me') {
    return send(res, 200, { userId: identity.id, role: userRole, roleAssigned: userRole !== null });
  }
  if (!userRole) throw new HttpError(403, 'Your Clerk account has not been assigned an application role.');
  const user = { ...identity, role: userRole };
  return withTransaction(async (client) => {
    await ensureUser(client, user);
    if (req.method === 'POST' && url.pathname === '/v1/orders') {
      requireRole(user, 'merchant');
      const order = validateOrder(await body(req));
      if (user.walletAddress !== order.merchantWallet) throw new HttpError(403, 'Token wallet does not match merchant wallet.');
      const result = await runIdempotent(client, user, req.headers['idempotency-key'], order, async (tx) => {
        if (new Date(order.expiresAt).getTime() <= Date.now()) throw new HttpError(409, 'Order expired before it could be saved.');
        const inserted = await tx.query(
          `INSERT INTO orders(id, merchant_user_id, buyer_wallet, merchant_wallet, item_description, asset_mint,
            amount_base_units, fee_base_units, expires_at, proof_commitment, state)
           VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'awaiting_funding') RETURNING *`,
          [order.id, user.id, order.buyerWallet, order.merchantWallet, order.itemDescription,
            order.assetMint, order.amountBaseUnits, order.feeBaseUnits, order.expiresAt, order.proofCommitment],
        );
        await tx.query('INSERT INTO order_events(order_id, actor_user_id, event_type) VALUES($1,$2,$3)', [order.id, user.id, 'order.created']);
        await tx.query('INSERT INTO outbox(event_type, aggregate_id, payload) VALUES($1,$2,$3)', ['order.created', order.id, { orderId: order.id }]);
        return { status: 201, body: inserted.rows[0] };
      });
      return send(res, result.status, result.body);
    }

    const accept = url.pathname.match(/^\/v1\/orders\/([^/]+)\/accept$/);
    if (req.method === 'POST' && accept) {
      requireRole(user, 'buyer');
      const orderId = decodeURIComponent(accept[1]);
      if (user.walletAddress == null) throw new HttpError(403, 'A verified wallet identity is required.');
      const result = await runIdempotent(client, user, req.headers['idempotency-key'], { orderId }, async (tx) => {
        const locked = await tx.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [orderId]);
        const order = locked.rows[0];
        if (!order) throw new HttpError(404, 'Order not found.');
        if (order.buyer_wallet !== user.walletAddress) throw new HttpError(403, 'Only the named buyer may accept this order.');
        if (new Date(order.expires_at) <= new Date()) throw new HttpError(409, 'Order has expired.');
        if (order.state !== 'awaiting_funding') throw new HttpError(409, 'Order is not awaiting acceptance.');
        await tx.query('INSERT INTO order_events(order_id, actor_user_id, event_type) VALUES($1,$2,$3)', [orderId, user.id, 'order.accepted']);
        return { status: 202, body: { orderId, state: 'awaiting_funding', message: 'Order accepted; no transaction has been submitted.' } };
      });
      return send(res, result.status, result.body);
    }
    const orderMatch = url.pathname.match(/^\/v1\/orders\/([^/]+)$/);
    if (req.method === 'GET' && orderMatch) {
      const orderId = decodeURIComponent(orderMatch[1]);
      const found = await client.query(
        'SELECT o.* FROM orders o LEFT JOIN wallet_bindings w ON w.user_id=$1 AND w.address=o.buyer_wallet AND w.network=$2 WHERE o.id=$3 AND (o.merchant_user_id=$1 OR o.buyer_wallet=$5 OR w.user_id=$1 OR $4)',
        [user.id, 'solana-devnet', orderId, user.role === 'operations', user.walletAddress ?? ''],
      );
      if (!found.rowCount) throw new HttpError(404, 'Order not found.');
      return send(res, 200, found.rows[0]);
    }
    const attemptMatch = url.pathname.match(/^\/v1\/orders\/([^/]+)\/attempts$/);
    if (req.method === 'POST' && attemptMatch) {
      const orderId = decodeURIComponent(attemptMatch[1]);
      const input = await body(req);
      if (!['fund', 'release', 'refund', 'resolve'].includes(input.operation)) throw new HttpError(400, 'Invalid transaction operation.');
      if (input.operation === 'resolve') requireRole(user, 'operations');
      else if (input.operation === 'refund') requireRole(user, 'merchant', 'operations');
      else requireRole(user, 'buyer');
      const attemptId = createAttemptId();
      const result = await runIdempotent(client, user, req.headers['idempotency-key'], { orderId, operation: input.operation }, async (tx) => {
        const order = await tx.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [orderId]);
        if (!order.rowCount) throw new HttpError(404, 'Order not found.');
        if (input.operation !== 'resolve' && input.operation !== 'refund' && order.rows[0].buyer_wallet !== user.walletAddress) {
          throw new HttpError(404, 'Order not found.');
        }
        if (input.operation === 'refund' && user.role === 'merchant' && order.rows[0].merchant_user_id !== user.id) {
          throw new HttpError(403, 'Only the order merchant may request this refund.');
        }
        const expectedState = { fund: 'awaiting_funding', release: 'proof_pending', refund: 'disputed', resolve: 'disputed' }[input.operation];
        if (order.rows[0].state !== expectedState) throw new HttpError(409, `Order is not eligible for ${input.operation}.`);
        await tx.query(
          "INSERT INTO transaction_attempts(id, order_id, actor_user_id, operation, status) VALUES($1,$2,$3,$4,'awaiting_signature')",
          [attemptId, orderId, user.id, input.operation],
        );
        await tx.query('INSERT INTO order_events(order_id, actor_user_id, event_type, details) VALUES($1,$2,$3,$4)', [orderId, user.id, 'transaction.prepared', { attemptId, operation: input.operation }]);
        return { status: 201, body: { attemptId, status: 'awaiting_signature' } };
      });
      return send(res, result.status, result.body);
    }
    const submitted = url.pathname.match(/^\/v1\/attempts\/([^/]+)\/submitted$/);
    if (req.method === 'POST' && submitted) {
      requireRole(user, 'buyer');
      const input = await body(req);
      if (typeof input.signature !== 'string' || !/^[1-9A-HJ-NP-Za-km-z]{64,100}$/.test(input.signature)) {
        throw new HttpError(400, 'A valid Solana transaction signature is required.');
      }
      const result = await runIdempotent(client, user, req.headers['idempotency-key'], { attemptId: submitted[1], signature: input.signature }, async (tx) => {
        const updated = await tx.query(
          `UPDATE transaction_attempts SET status='pending_confirmation', transaction_signature=$1, updated_at=now()
           WHERE id=$2 AND actor_user_id=$3 AND status='awaiting_signature' RETURNING id, order_id, operation, status`,
          [input.signature, submitted[1], user.id],
        );
        if (!updated.rowCount) throw new HttpError(409, 'Attempt is missing, already submitted, or not owned by this user.');
        if (updated.rows[0].operation === 'fund') {
          const moved = await tx.query(
            "UPDATE orders SET state='funding_pending', updated_at=now() WHERE id=$1 AND state='awaiting_funding'",
            [updated.rows[0].order_id],
          );
          if (!moved.rowCount) throw new HttpError(409, 'Order is no longer awaiting funding.');
        }
        await tx.query('INSERT INTO order_events(order_id, actor_user_id, event_type, details) VALUES($1,$2,$3,$4)',
          [updated.rows[0].order_id, user.id, 'transaction.submitted', { attemptId: updated.rows[0].id }]);
        return { status: 202, body: { attemptId: updated.rows[0].id, status: 'pending_confirmation' } };
      });
      return send(res, result.status, result.body);
    }
    const proofMatch = url.pathname.match(/^\/v1\/orders\/([^/]+)\/proof$/);
    if (req.method === 'POST' && proofMatch) {
      requireRole(user, 'buyer');
      const orderId = decodeURIComponent(proofMatch[1]);
      const input = await body(req);
      if (typeof input.receiptSignature !== 'string' || !/^[A-Za-z0-9+/=_-]{80,160}$/.test(input.receiptSignature)) {
        throw new HttpError(400, 'A signed receipt is required.');
      }
      const result = await runIdempotent(client, user, req.headers['idempotency-key'], { orderId, receiptSignature: input.receiptSignature }, async (tx) => {
        const order = await tx.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [orderId]);
        if (!order.rowCount || order.rows[0].buyer_wallet !== user.walletAddress) throw new HttpError(404, 'Order not found.');
        if (!['funded', 'in_transit', 'proof_pending'].includes(order.rows[0].state)) throw new HttpError(409, 'Order is not eligible for delivery proof.');
        await tx.query('INSERT INTO order_events(order_id, actor_user_id, event_type, details) VALUES($1,$2,$3,$4)',
          [orderId, user.id, 'proof.submitted', { signatureRecorded: true }]);
        await tx.query('INSERT INTO outbox(event_type, aggregate_id, payload) VALUES($1,$2,$3)',
          ['proof.submitted', orderId, { orderId, receiptSignature: input.receiptSignature }]);
        return { status: 202, body: { orderId, state: order.rows[0].state, proof: 'recorded_unverified', settlement: 'not_confirmed' } };
      });
      return send(res, result.status, result.body);
    }
    const disputeMatch = url.pathname.match(/^\/v1\/orders\/([^/]+)\/disputes$/);
    if (req.method === 'POST' && disputeMatch) {
      requireRole(user, 'buyer', 'merchant');
      const orderId = decodeURIComponent(disputeMatch[1]);
      const input = await body(req);
      if (typeof input.reason !== 'string' || input.reason.trim().length < 10 || input.reason.length > 2000) {
        throw new HttpError(400, 'Dispute reason must contain 10 to 2,000 characters.');
      }
      const id = randomUUID();
      const result = await runIdempotent(client, user, req.headers['idempotency-key'], { orderId, reason: input.reason.trim() }, async (tx) => {
        const locked = await tx.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [orderId]);
        if (!locked.rowCount) throw new HttpError(404, 'Order not found.');
        const order = locked.rows[0];
        const participant = user.role === 'merchant' ? order.merchant_user_id === user.id : order.buyer_wallet === user.walletAddress;
        if (!participant) throw new HttpError(403, 'Only an order participant may dispute it.');
        if (!['funded', 'in_transit', 'proof_pending'].includes(order.state)) throw new HttpError(409, 'Order is not eligible for dispute.');
        await tx.query("INSERT INTO disputes(id, order_id, opened_by, reason, status) VALUES($1,$2,$3,$4,'open')",
          [id, orderId, user.id, input.reason.trim()]);
        await tx.query("UPDATE orders SET state='disputed', updated_at=now() WHERE id=$1", [orderId]);
        await tx.query('INSERT INTO order_events(order_id, actor_user_id, event_type) VALUES($1,$2,$3)', [orderId, user.id, 'dispute.opened']);
        return { status: 201, body: { id, orderId, status: 'open' } };
      });
      return send(res, result.status, result.body);
    }

    // Wallet challenge routes
    if (req.method === 'POST' && url.pathname === '/v1/wallet/challenge') {
      const input = await body(req);
      if (typeof input.walletAddress !== 'string') {
        throw new HttpError(400, 'Wallet address is required.');
      }
      
      const challenge = await createWalletChallenge(client, user, input.walletAddress);
      return send(res, 201, challenge);
    }

    if (req.method === 'POST' && url.pathname === '/v1/wallet/verify') {
      const input = await body(req);
      if (typeof input.challenge !== 'string' || typeof input.signature !== 'string') {
        throw new HttpError(400, 'Challenge and signature are required.');
      }
      
      const result = await verifyWalletChallenge(client, user, input.challenge, input.signature);
      return send(res, 200, result);
    }

    if (req.method === 'GET' && url.pathname === '/v1/wallet') {
      const binding = await getUserWalletBinding(client, user);
      if (!binding) {
        return send(res, 404, { error: 'No wallet binding found.' });
      }
      return send(res, 200, binding);
    }
    const resolution = url.pathname.match(/^\/v1\/orders\/([^/]+)\/dispute-resolution$/);
    if (req.method === 'POST' && resolution) {
      requireRole(user, 'operations');
      const orderId = decodeURIComponent(resolution[1]);
      const input = await body(req);
      if (!['release', 'refund'].includes(input.outcome) || typeof input.note !== 'string' || input.note.trim().length < 10) {
        throw new HttpError(400, 'A release/refund outcome and resolution note are required.');
      }
      const outcome = input.outcome === 'release' ? 'settled' : 'refunded';
      const result = await runIdempotent(client, user, req.headers['idempotency-key'], { orderId, outcome, note: input.note.trim() }, async (tx) => {
        const locked = await tx.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [orderId]);
        if (!locked.rowCount || locked.rows[0].state !== 'disputed') throw new HttpError(409, 'No open dispute exists for this order.');
        await tx.query("UPDATE disputes SET status=$1, resolution_note=$2, resolved_by=$3, resolved_at=now() WHERE order_id=$4 AND status IN ('open','under_review')",
          [input.outcome, input.note.trim(), user.id, orderId]);
        await tx.query('INSERT INTO order_events(order_id, actor_user_id, event_type, details) VALUES($1,$2,$3,$4)',
          [orderId, user.id, 'dispute.resolution_recorded', { outcome: input.outcome }]);
        await tx.query('INSERT INTO outbox(event_type, aggregate_id, payload) VALUES($1,$2,$3)',
          ['dispute.resolution.requested', orderId, { orderId, outcome: input.outcome }]);
        return { status: 202, body: { orderId, state: 'disputed', resolution: input.outcome, chainSettlement: 'pending_not_confirmed' } };
      });
      return send(res, result.status, result.body);
    }
    throw new HttpError(404, 'Route not found.');
  });
}

const server = createServer(async (req, res) => {
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('referrer-policy', 'no-referrer');
  res.setHeader('x-frame-options', 'DENY');
  try {
    const origin = req.headers.origin;
    if (origin && !allowedOrigins.has(origin)) throw new HttpError(403, 'Origin is not allowed.');
    if (origin) {
      res.setHeader('access-control-allow-origin', origin);
      res.setHeader('vary', 'Origin');
    }
    if (req.method === 'OPTIONS') {
      res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
      res.setHeader('access-control-allow-headers', 'Authorization, Content-Type, Idempotency-Key');
      res.writeHead(204);
      return res.end();
    }
    throttle(req.socket.remoteAddress ?? 'unknown');
    const result = await route(req, res);
    return result;
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500;
    if (status === 500) console.error(JSON.stringify({ event: 'request_failed', method: req.method, path: req.url, error: error.message }));
    if (!res.headersSent) send(res, status, { error: status === 500 ? 'Internal server error.' : error.message });
  }
});

if (process.env.NODE_ENV !== 'test') {
  if (!process.env.DATABASE_URL || !verifyClerkToken) {
    throw new Error('DATABASE_URL and valid Clerk JWT configuration are required.');
  }
  const port = Number(process.env.PORT ?? process.env.API_PORT ?? 3000);
  server.listen(port, () => console.log(JSON.stringify({ event: 'api_listening', port })));
  
  // Start reconciliation worker
  startReconciliationWorker(pool);
}

export { server, pool };
