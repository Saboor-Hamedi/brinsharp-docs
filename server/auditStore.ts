import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type AuditCategory = 'auth' | 'content';

export type AuditAction =
  | 'register'
  | 'login_success'
  | 'login_failed'
  | 'logout'
  | 'password_changed'
  | 'role_changed'
  | 'user_deleted'
  | 'admin_claimed'
  | 'session_revoked'
  | 'post_created'
  | 'post_updated'
  | 'post_published'
  | 'post_status_changed'
  | 'post_duplicated'
  | 'post_deleted'
  | 'revision_restored'
  | 'categories_updated'
  | 'config_updated'
  | 'docs_imported'
  | 'docs_reset';

export interface AuditEventRecord {
  id: string;
  timestamp: string;
  category: AuditCategory;
  action: AuditAction;
  actorId: string | null;
  actorName: string;
  target: string;
  summary: string;
  ip: string;
}

interface AuditStoreFile {
  version: number;
  events: AuditEventRecord[];
}

const MAX_EVENTS = 250;

function sanitize(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, maxLen);
}

/**
 * Persistent server-side audit log storing security and documentation events
 * in `.data/audit-log.json` with atomic writes and owner-only permissions.
 * Never stores passwords, session tokens, setup codes, or sensitive secrets.
 */
export class AuditLogStore {
  private readonly storePath: string;
  private events: AuditEventRecord[] = [];

  constructor(baseDir: string = process.cwd()) {
    const dataDir = path.resolve(baseDir, '.data');
    this.storePath = path.join(dataDir, 'audit-log.json');
    this.load(dataDir);
  }

  private load(dataDir: string): void {
    try {
      fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
      if (!fs.existsSync(this.storePath)) {
        this.events = [];
        return;
      }
      const raw = fs.readFileSync(this.storePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<AuditStoreFile>;
      if (Array.isArray(parsed.events)) {
        this.events = parsed.events
          .filter(
            (e): e is AuditEventRecord =>
              Boolean(e && typeof e.id === 'string' && typeof e.action === 'string')
          )
          .slice(0, MAX_EVENTS);
      }
    } catch {
      this.events = [];
    }
  }

  private save(): void {
    try {
      const dir = path.dirname(this.storePath);
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      const tmpPath = `${this.storePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
      const payload: AuditStoreFile = { version: 1, events: this.events };
      fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(tmpPath, this.storePath);
    } catch {
      // keep in-memory events if disk write fails transiently
    }
  }

  public record(input: {
    category: AuditCategory;
    action: AuditAction;
    actorId?: string | null;
    actorName: string;
    target?: string;
    summary: string;
    ip?: string;
  }): AuditEventRecord {
    const entry: AuditEventRecord = {
      id: `aud-${crypto.randomUUID()}`,
      timestamp: new Date().toISOString(),
      category: input.category,
      action: input.action,
      actorId: input.actorId ?? null,
      actorName: sanitize(input.actorName, 80) || 'System',
      target: sanitize(input.target ?? '', 120),
      summary: sanitize(input.summary, 220),
      ip: sanitize(input.ip ?? 'local', 64) || 'local',
    };

    this.events.unshift(entry);
    if (this.events.length > MAX_EVENTS) {
      this.events.length = MAX_EVENTS;
    }
    this.save();
    return entry;
  }

  public list(filter?: { category?: AuditCategory; limit?: number }): AuditEventRecord[] {
    const limit = Math.min(Math.max(filter?.limit ?? 120, 1), MAX_EVENTS);
    const items =
      filter?.category === 'auth' || filter?.category === 'content'
        ? this.events.filter((e) => e.category === filter.category)
        : this.events;
    return items.slice(0, limit);
  }
}
