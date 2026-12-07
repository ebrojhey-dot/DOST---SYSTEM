import crypto from 'node:crypto'
import { cookies } from 'next/headers'
import { getDb, hashPassword, verifyPassword, type UserRecord } from './db'

const SESSION_COOKIE = 'onestore-session'
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7 // 7 days

export const appAuth = {
  async currentUser(): Promise<UserRecord | null> {
    const token = (await cookies()).get(SESSION_COOKIE)?.value
    if (!token) return null

    const db = getDb()
    const row = db
      .prepare(`
        SELECT u.id, u.name, u.email, u.role, u.created_at as createdAt, s.expires_at as expiresAt
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token = ?
      `)
      .get(token) as
      | {
          id: number
          name: string
          email: string
          role: 'customer' | 'admin'
          createdAt: string
          expiresAt: string
        }
      | undefined

    if (!row) return null
    if (new Date(row.expiresAt).getTime() <= Date.now()) {
      db.prepare('DELETE FROM sessions WHERE token = ?').run(token)
      return null
    }

    return {
      id: Number(row.id),
      name: String(row.name),
      email: String(row.email),
      role: row.role,
      createdAt: String(row.createdAt),
    }
  },

  async createSession(userId: number) {
    const db = getDb()
    const token = crypto.randomBytes(32).toString('hex')
    const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString()

    db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(
      token,
      userId,
      expiresAt,
    )

    ;(await cookies()).set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_TTL_SECONDS,
    })
  },

  async register(name: string, email: string, password: string): Promise<UserRecord> {
    const db = getDb()
    const normalizedEmail = email.trim().toLowerCase()
    const existing = db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(normalizedEmail) as { id: number } | undefined

    if (existing) {
      throw new Error('An account with this email already exists.')
    }

    const passwordHash = hashPassword(password)
    const now = new Date().toISOString()
    const res = db
      .prepare(
        "INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, 'customer', ?)",
      )
      .run(name.trim(), normalizedEmail, passwordHash, now)

    const userId = Number(res.lastInsertRowid)
    await this.createSession(userId)

    return {
      id: userId,
      name: name.trim(),
      email: normalizedEmail,
      role: 'customer',
      createdAt: now,
    }
  },

  async login(email: string, password: string): Promise<UserRecord> {
    const db = getDb()
    const normalizedEmail = email.trim().toLowerCase()
    const row = db
      .prepare(
        'SELECT id, name, email, password_hash as passwordHash, role, created_at as createdAt FROM users WHERE email = ?',
      )
      .get(normalizedEmail) as
      | {
          id: number
          name: string
          email: string
          passwordHash: string
          role: 'customer' | 'admin'
          createdAt: string
        }
      | undefined

    if (!row || !verifyPassword(password, row.passwordHash)) {
      throw new Error('Invalid email or password.')
    }

    await this.createSession(Number(row.id))

    return {
      id: Number(row.id),
      name: String(row.name),
      email: String(row.email),
      role: row.role,
      createdAt: String(row.createdAt),
    }
  },

  async logout() {
    const cookieStore = await cookies()
    const token = cookieStore.get(SESSION_COOKIE)?.value
    if (token) {
      const db = getDb()
      db.prepare('DELETE FROM sessions WHERE token = ?').run(token)
    }
    cookieStore.delete(SESSION_COOKIE)
  },
}
