'use client'

import { useActionState, useState } from 'react'
import { authenticate } from './actions'

const focus =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#288061]'
const input = `mt-1 block min-h-11 w-full rounded-lg border border-[#ccd7d0] px-3 ${focus}`

function Credentials({ mode }: { mode: 'login' | 'signup' }) {
  const [error, action, pending] = useActionState(authenticate.bind(null, mode), '')
  return (
    <form action={action} className="space-y-4">
      {mode === 'signup' && (
        <label className="block text-sm font-semibold">
          Full name
          <input className={input} name="name" autoComplete="name" maxLength={100} required />
        </label>
      )}
      <label className="block text-sm font-semibold">
        Email address
        <input
          className={input}
          name="email"
          type="email"
          autoComplete="email"
          maxLength={180}
          required
        />
      </label>
      <label className="block text-sm font-semibold">
        Password
        <input
          className={input}
          name="password"
          type="password"
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          minLength={mode === 'signup' ? 8 : undefined}
          maxLength={128}
          required
        />
        {mode === 'signup' && (
          <span className="mt-1 block font-normal text-[#475c50]">Use at least 8 characters.</span>
        )}
      </label>
      {error && (
        <p role="alert" className="rounded-lg bg-[#fff0ec] p-3 text-sm text-[#812f20]">
          {error}
        </p>
      )}
      <button
        disabled={pending}
        className={`min-h-11 w-full rounded-lg bg-[#155240] px-4 py-3 text-sm font-bold text-white hover:bg-[#0b382b] disabled:opacity-70 ${focus}`}
      >
        {pending ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Log in'}
      </button>
    </form>
  )
}

export default function LoginForm() {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  return (
    <>
      <div
        className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-[#edf4ee] p-1"
        aria-label="Account options"
      >
        {(['login', 'signup'] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={mode === value}
            onClick={() => setMode(value)}
            className={`min-h-11 rounded-lg text-sm font-semibold ${focus} ${
              mode === value ? 'bg-white shadow-sm' : 'text-[#475c50]'
            }`}
          >
            {value === 'login' ? 'Log in' : 'Sign up'}
          </button>
        ))}
      </div>
      <Credentials key={mode} mode={mode} />
    </>
  )
}
