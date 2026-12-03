import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response, NextFunction } from 'express';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export interface AuthenticatedRequest extends Request {
  user?: {
    uid: string;
    email?: string;
    emailVerified?: boolean;
  };
}

let firebaseProjectId: string | null = null;

function getFirebaseProjectId(): string {
  if (firebaseProjectId) return firebaseProjectId;
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    const raw = fs.readFileSync(configPath, 'utf-8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
      firebaseProjectId = parsed.projectId;
      return firebaseProjectId;
    }
  }
  throw new Error('Firebase configuration missing or not provisioned.');
}

function getAdminAuth() {
  const projectId = getFirebaseProjectId();
  const app = getApps().length ? getApp() : initializeApp({ projectId });
  return getAuth(app);
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Akses tidak dibenarkan. Sila log masuk terlebih dahulu.' });
      return;
    }

    const idToken = authHeader.slice(7).trim();
    if (!idToken || idToken.length > 8192) {
      res.status(401).json({ error: 'Token pengesahan tidak sah.' });
      return;
    }

    const decoded = await getAdminAuth().verifyIdToken(idToken);
    if (!decoded.uid) {
      res.status(401).json({ error: 'Identiti pengguna tidak sah.' });
      return;
    }

    req.user = {
      uid: decoded.uid,
      email: decoded.email,
      emailVerified: decoded.email_verified,
    };
    next();
  } catch (err) {
    console.error('Auth verification failed:', err instanceof Error ? err.message : 'Unknown error');
    res.status(401).json({ error: 'Sesi pengesahan tamat atau tidak sah. Sila log masuk semula.' });
  }
}

// Simple per-user sliding window rate limiter for AI endpoints
const aiRateBuckets = new Map<string, number[]>();
const AI_WINDOW_MS = 60_000;
const AI_MAX_REQUESTS_PER_WINDOW = 25;

export function aiRateLimit(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const key = req.user?.uid || req.ip || 'anonymous';
  const now = Date.now();
  const timestamps = (aiRateBuckets.get(key) || []).filter((t) => now - t < AI_WINDOW_MS);

  if (timestamps.length >= AI_MAX_REQUESTS_PER_WINDOW) {
    res.status(429).json({
      error: 'Had permintaan AI seminit telah dicapai. Sila tunggu sebentar sebelum mencuba lagi.',
    });
    return;
  }

  timestamps.push(now);
  aiRateBuckets.set(key, timestamps);
  next();
}
