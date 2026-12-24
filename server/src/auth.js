const { createHmac, randomBytes, timingSafeEqual } = require('node:crypto')

const COOKIE_NAME = 'corewatch_session'
const DEFAULT_SESSION_TTL_MS = 8 * 60 * 60 * 1000

function createAuth({ username, passwordHash, sessionSecret, secureCookies = false, sessionTtlMs = DEFAULT_SESSION_TTL_MS }) {
  if (!username || !/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(passwordHash || '') || !sessionSecret || sessionSecret.length < 32) {
    throw new Error('ADMIN_USERNAME, ADMIN_PASSWORD_HASH, and a SESSION_SECRET of at least 32 characters are required')
  }

  const sessions = new Map()

  function signature(id) {
    return createHmac('sha256', sessionSecret).update(id).digest('base64url')
  }

  function readCookie(req) {
    const value = req.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE_NAME}=`))
    if (!value) return ''
    try { return decodeURIComponent(value.slice(COOKIE_NAME.length + 1)) } catch { return '' }
  }

  function sessionFor(req) {
    const [id, suppliedSignature, extra] = readCookie(req).split('.')
    if (!id || !suppliedSignature || extra) return null
    const expected = Buffer.from(signature(id))
    const supplied = Buffer.from(suppliedSignature)
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null
    const session = sessions.get(id)
    if (!session || session.expiresAt <= Date.now()) {
      sessions.delete(id)
      return null
    }
    return { id, session }
  }

  function setCookie(res, value, maxAgeSeconds) {
    const secure = secureCookies ? '; Secure' : ''
    res.setHeader('Set-Cookie', `${COOKIE_NAME}=${encodeURIComponent(value)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAgeSeconds}${secure}`)
  }

  return {
    async login(candidateUsername, candidatePassword, res) {
      const bcrypt = require('bcryptjs')
      const validUsername = typeof candidateUsername === 'string' && candidateUsername === username
      const validPassword = typeof candidatePassword === 'string' && candidatePassword.length <= 1024
        && await bcrypt.compare(candidatePassword, passwordHash)
      if (!validUsername || !validPassword) return false

      const id = randomBytes(32).toString('base64url')
      const expiresAt = Date.now() + sessionTtlMs
      sessions.set(id, { username, expiresAt })
      setCookie(res, `${id}.${signature(id)}`, Math.floor(sessionTtlMs / 1000))
      return true
    },
    requireAuth(req, res, next) {
      const result = sessionFor(req)
      if (!result) return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Log in to access this resource' } })
      req.auth = { username: result.session.username }
      return next()
    },
    logout(req, res) {
      const result = sessionFor(req)
      if (result) sessions.delete(result.id)
      setCookie(res, '', 0)
    },
    cookieName: COOKIE_NAME,
  }
}

module.exports = { createAuth, COOKIE_NAME, DEFAULT_SESSION_TTL_MS }
