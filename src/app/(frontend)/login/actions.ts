'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { appAuth } from '@/lib/app-auth'

export async function authenticate(mode: 'login' | 'signup', _state: string, form: FormData) {
  const email = String(form.get('email') ?? '').trim().toLowerCase()
  const password = String(form.get('password') ?? '')
  const name = String(form.get('name') ?? '').trim()

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 180 || !password || password.length > 128) {
    return 'Enter a valid email and password.'
  }
  if (mode === 'signup' && (!name || name.length > 100 || password.length < 8)) {
    return 'Enter your name and a password of at least 8 characters.'
  }

  let destination = '/account'
  try {
    if (mode === 'signup') {
      await appAuth.register(name, email, password)
      revalidatePath('/admin')
    } else {
      const user = await appAuth.login(email, password)
      if (user.role === 'admin') {
        destination = '/admin'
      }
    }
  } catch (err) {
    return err instanceof Error
      ? err.message
      : mode === 'signup'
        ? 'We could not create the account. If you already registered, try logging in.'
        : 'Unable to log in. Check your details or try again.'
  }

  redirect(destination)
}

export async function logout() {
  await appAuth.logout()
  redirect('/login')
}
