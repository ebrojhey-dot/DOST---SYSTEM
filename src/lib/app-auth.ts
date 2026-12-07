import crypto from 'node:crypto'
import { cookies } from 'next/headers'
import {
  createCustomerUser,
  deleteSession,
  findSessionUser,
  findUserWithPasswordByEmail,
  hashPassword,
  insertSession,
  verifyPassword,
  type UserRecord,
} from './db'

const SESSION_COOKIE = 'onestore-session'
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7 // 7 days

export const appAuth = {
  async currentUser(): Promise<UserRecord | null> {
    const token = (await cookies()).get(SESSION_COOKIE)?.value
    if (!token) return null
    return findSessionUser(token)
  },

  async createSession(userId: number) {
    const token = crypto.randomBytes(32).toString('hex')
    const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString()

    await insertSession(token, userId, expiresAt)

    ;(await cookies()).set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_TTL_SECONDS,
    })
  },

  async register(name: string, email: string, password: string): Promise<UserRecord> {
    const passwordHash = hashPassword(password)
    const user = await createCustomerUser(name, email, passwordHash)
    await this.createSession(user.id)
    return user
  },

  async login(email: string, password: string): Promise<UserRecord> {
    const row = await findUserWithPasswordByEmail(email)
    if (!row || !verifyPassword(password, row.passwordHash)) {
      throw new Error('Invalid email or password.')
    }

    await this.createSession(row.id)

    return {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      createdAt: row.createdAt,
    }
  },

  async logout() {
    const cookieStore = await cookies()
    const token = cookieStore.get(SESSION_COOKIE)?.value
    if (token) {
      await deleteSession(token)
    }
    cookieStore.delete(SESSION_COOKIE)
  },
}
