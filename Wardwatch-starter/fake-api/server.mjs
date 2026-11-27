// The WardWatch fake API. A real HTTP server, so your Next.js server calls it
// exactly as Matric Compass's server calls its API. No dependencies.
//
//   npm run api        then open http://localhost:4100 for the control page
//
// Everything lives in memory: restarting it resets the data and signs
// everyone out. You don't need to read this file: openapi.json is the
// contract. (The instructor's notes describe the rest.)
import crypto from 'node:crypto'
import http from 'node:http'
import { faultTypes, PASSWORD, seedFaults, users, wards } from './data.mjs'

const PORT = Number(process.env.FAKE_API_PORT ?? 4100)
const ACCESS_TOKEN_SECONDS = Number(process.env.ACCESS_TOKEN_SECONDS ?? 120)
const REFRESH_TOKEN_SECONDS = 8 * 60 * 60
const UPDATES_DELAY_MS = Number(process.env.UPDATES_DELAY_MS ?? 1500)
const DEFAULT_PAGE_SIZE = 5
const STATUSES = ['open', 'in_progress', 'fixed']
const SORTS = ['newest', 'oldest']

// A new signing key on every start, so a restart signs everyone out.
const signingKey = crypto.randomBytes(32)

let faults = seedFaults()
let nextFaultNumber = 1024
const refreshTokens = new Map() // token -> { userId, family, used, expiresAt }
const revokedFamilies = new Set()
const control = { failNextFaults: false, minTokenSerial: 0 }
let tokenSerial = 0
const log = []

// ---- helpers ---------------------------------------------------------------

const b64url = (value) => Buffer.from(value).toString('base64url')

function signAccessToken(user) {
  const now = Math.floor(Date.now() / 1000)
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payload = b64url(JSON.stringify({ sub: user.id, role: user.role, ward: user.wardId, iat: now, exp: now + ACCESS_TOKEN_SECONDS, n: ++tokenSerial }))
  const signature = crypto.createHmac('sha256', signingKey).update(`${header}.${payload}`).digest('base64url')
  return `${header}.${payload}.${signature}`
}

function verifyAccessToken(token) {
  const [header, payload, signature] = token.split('.')
  if (!header || !payload || !signature) return null
  const expected = crypto.createHmac('sha256', signingKey).update(`${header}.${payload}`).digest('base64url')
  if (signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null
  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString())
  const now = Date.now() / 1000
  if (claims.exp <= now || claims.n < control.minTokenSerial) return null
  return users.find((u) => u.id === claims.sub) ?? null
}

function issueTokens(user, family = crypto.randomUUID()) {
  const refreshToken = crypto.randomBytes(32).toString('base64url')
  refreshTokens.set(refreshToken, { userId: user.id, family, used: false, expiresAt: Date.now() + REFRESH_TOKEN_SECONDS * 1000 })
  return { access_token: signAccessToken(user), refresh_token: refreshToken, token_type: 'Bearer', expires_in: ACCESS_TOKEN_SECONDS }
}

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers })
  res.end(body === undefined ? '' : JSON.stringify(body))
}

function problem(res, status, title, extra = {}) {
  const correlationId = crypto.randomBytes(16).toString('hex')
  res.writeHead(status, { 'Content-Type': 'application/problem+json; charset=utf-8' })
  res.end(JSON.stringify({ type: 'about:blank', title, status, ...extra, correlationId }))
}

function validation(res, errors) {
  problem(res, 400, 'One or more fields are invalid.', { errors })
}

async function readJson(req) {
  let raw = ''
  for await (const chunk of req) raw += chunk
  if (raw === '') return {}
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function publicFault(fault) {
  const type = faultTypes.find((t) => t.id === fault.typeId)
  return {
    id: fault.id,
    typeId: fault.typeId,
    typeName: type?.name ?? fault.typeId,
    wardId: fault.wardId,
    location: fault.location,
    description: fault.description,
    status: fault.status,
    reportedAt: fault.reportedAt,
    updatedAt: fault.updatedAt,
    reportedBy: fault.reporterName,
  }
}

// Officers see every fault in their ward; residents see only their own.
function visibleTo(user) {
  return faults.filter((f) => (user.role === 'officer' ? f.wardId === user.wardId : f.reporterId === user.id))
}

// ---- routes ----------------------------------------------------------------

async function handle(req, res, url, who) {
  const path = url.pathname
  const method = req.method

  if (method === 'GET' && path === '/') return controlPage(res)
  if (method === 'POST' && path.startsWith('/_control/')) return controlAction(res, path)

  if (method === 'GET' && path === '/api/v1/health') return send(res, 200, { status: 'ok' })

  // Public: no token needed.
  if (method === 'GET' && path === '/api/v1/fault-types') return send(res, 200, faultTypes)

  if (method === 'POST' && path === '/api/v1/auth/login') {
    const body = await readJson(req)
    const user = users.find((u) => u.email === String(body?.email ?? '').trim().toLowerCase())
    if (!user || body?.password !== PASSWORD) return problem(res, 401, 'Incorrect email or password.')
    who.name = user.email
    return send(res, 200, issueTokens(user))
  }

  if (method === 'POST' && path === '/api/v1/auth/refresh') {
    const body = await readJson(req)
    const token = String(body?.refresh_token ?? '')
    const entry = refreshTokens.get(token)
    if (!entry || entry.expiresAt < Date.now() || revokedFamilies.has(entry.family)) {
      return problem(res, 401, 'This refresh token is not valid. Sign in again.')
    }
    if (entry.used) {
      // Someone presented a spent token: a thief, or a race. Revoke them all.
      revokedFamilies.add(entry.family)
      console.log(`  !! Refresh token reuse detected: every token in that family is now revoked`)
      return problem(res, 401, 'This refresh token was already used. Sign in again.')
    }
    entry.used = true
    const user = users.find((u) => u.id === entry.userId)
    who.name = user.email
    return send(res, 200, issueTokens(user, entry.family))
  }

  if (method === 'POST' && path === '/api/v1/auth/logout') {
    const body = await readJson(req)
    const entry = refreshTokens.get(String(body?.refresh_token ?? ''))
    if (entry) revokedFamilies.add(entry.family)
    res.writeHead(204)
    return res.end()
  }

  // Everything below needs a valid access token.
  if (!path.startsWith('/api/v1/')) return problem(res, 404, 'Not found.')
  const bearer = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1]
  const user = bearer ? verifyAccessToken(bearer) : null
  if (!user) {
    return problem(res, 401, bearer ? 'The access token has expired or is not valid.' : 'Sign in first: send an access token.')
  }
  who.name = user.email

  if (method === 'GET' && path === '/api/v1/me') {
    return send(res, 200, { id: user.id, name: user.name, email: user.email, role: user.role, ward: wards[user.wardId] })
  }

  if (method === 'GET' && path === '/api/v1/faults') return listFaults(res, url, user)

  if (method === 'POST' && path === '/api/v1/faults') return createFault(req, res, user)

  const one = /^\/api\/v1\/faults\/([^/]+)(\/updates|\/status)?$/.exec(path)
  if (one) {
    const fault = visibleTo(user).find((f) => f.id === decodeURIComponent(one[1]))
    // Not there, or not yours: the same answer, so nobody can probe for ids.
    if (!fault) return problem(res, 404, 'Fault not found.')
    if (method === 'GET' && one[2] === undefined) return send(res, 200, publicFault(fault))
    if (method === 'GET' && one[2] === '/updates') {
      await sleep(UPDATES_DELAY_MS)
      return send(res, 200, fault.updates)
    }
    if (method === 'POST' && one[2] === '/status') return changeStatus(req, res, user, fault)
  }

  return problem(res, 404, 'Not found.')
}

function listFaults(res, url, user) {
  if (control.failNextFaults) {
    control.failNextFaults = false
    return problem(res, 500, 'Something went wrong on our side.')
  }
  const q = url.searchParams
  const status = q.get('status')
  const type = q.get('type')
  const sort = q.get('sort') ?? 'newest'
  const pageSizeText = q.get('pageSize')
  const pageSize = pageSizeText === null ? DEFAULT_PAGE_SIZE : Number(pageSizeText)

  const errors = {}
  if (status !== null && !STATUSES.includes(status)) errors.status = [`'${status}' is not a status. Use open, in_progress or fixed.`]
  if (type !== null && !faultTypes.some((t) => t.id === type)) errors.type = [`'${type}' is not a fault type. See GET /api/v1/fault-types.`]
  if (!SORTS.includes(sort)) errors.sort = [`'${sort}' is not a sort. Use newest or oldest.`]
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 20) errors.pageSize = ['pageSize must be a whole number from 1 to 20.']
  if (Object.keys(errors).length > 0) return validation(res, errors)

  // A page token belongs to one person, one set of filters and one sort.
  const filterKey = `${user.id}|${status ?? ''}|${type ?? ''}|${sort}`
  let offset = 0
  const pageToken = q.get('pageToken')
  if (pageToken) {
    let decoded = null
    try {
      decoded = JSON.parse(Buffer.from(pageToken, 'base64url').toString())
    } catch {}
    if (!decoded || typeof decoded.o !== 'number') return validation(res, { pageToken: ['This page token is not valid.'] })
    if (decoded.f !== filterKey) {
      return validation(res, { pageToken: ['This page token was issued for different filters or a different sort. Start again without one.'] })
    }
    offset = decoded.o
  }

  const matching = visibleTo(user)
    .filter((f) => (status === null || f.status === status) && (type === null || f.typeId === type))
    .sort((a, b) => (sort === 'newest' ? b.reportedAt.localeCompare(a.reportedAt) : a.reportedAt.localeCompare(b.reportedAt)))

  const items = matching.slice(offset, offset + pageSize).map(publicFault)
  const nextOffset = offset + pageSize
  // null, not "": there are no more pages.
  const nextPageToken = nextOffset < matching.length ? b64url(JSON.stringify({ f: filterKey, o: nextOffset })) : null
  return send(res, 200, { items, nextPageToken })
}

async function createFault(req, res, user) {
  const body = await readJson(req)
  if (body === null) return problem(res, 400, 'The request body is not valid JSON.')
  const typeId = body.typeId
  const location = typeof body.location === 'string' ? body.location.trim() : ''
  const description = typeof body.description === 'string' ? body.description.trim() : ''

  const errors = {}
  if (!faultTypes.some((t) => t.id === typeId)) errors.typeId = ['Choose a fault type.']
  if (location.length < 3 || location.length > 120) errors.location = ['Say where it is, in 3 to 120 characters.']
  if (description.length < 10 || description.length > 500) errors.description = ['Describe it in 10 to 500 characters.']
  if (Object.keys(errors).length > 0) return validation(res, errors)

  const duplicate = faults.find(
    (f) => f.wardId === user.wardId && f.typeId === typeId && f.status !== 'fixed' && f.location.toLowerCase() === location.toLowerCase(),
  )
  if (duplicate) {
    return problem(res, 409, 'Already reported.', { detail: `This is already reported as ${duplicate.id}, and it's still being worked on.` })
  }

  const now = new Date().toISOString()
  const fault = {
    id: `F-${nextFaultNumber++}`,
    typeId,
    wardId: user.wardId,
    location,
    description,
    status: 'open',
    reportedAt: now,
    updatedAt: now,
    reporterId: user.id,
    reporterName: user.name,
    updates: [{ at: now, status: 'open', note: 'Reported.', by: user.name }],
  }
  faults = [fault, ...faults]
  return send(res, 201, publicFault(fault), { Location: `/api/v1/faults/${fault.id}` })
}

async function changeStatus(req, res, user, fault) {
  if (user.role !== 'officer') return problem(res, 403, "Only a ward officer can change a fault's status.")
  const body = await readJson(req)
  const status = body?.status
  if (!STATUSES.includes(status)) return validation(res, { status: ['Use open, in_progress or fixed.'] })
  if (fault.status === status) {
    return problem(res, 409, 'Nothing to change.', { detail: `${fault.id} is already ${status.replace('_', ' ')}.` })
  }
  const now = new Date().toISOString()
  const note = typeof body.note === 'string' && body.note.trim() !== '' ? body.note.trim() : null
  fault.status = status
  fault.updatedAt = now
  fault.updates.push({ at: now, status, note, by: user.name })
  return send(res, 200, publicFault(fault))
}

// ---- the control page --------------------------------------------------------

function controlAction(res, path) {
  if (path === '/_control/fail-next-faults') control.failNextFaults = true
  if (path === '/_control/revoke-all') {
    for (const entry of refreshTokens.values()) revokedFamilies.add(entry.family)
    control.minTokenSerial = tokenSerial + 1
  }
  if (path === '/_control/reset') {
    faults = seedFaults()
    nextFaultNumber = 1024
  }
  res.writeHead(303, { Location: '/' })
  res.end()
}

const escape = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

function controlPage(res) {
  const rows = log
    .slice(-40)
    .reverse()
    .map((e) => `<tr${e.browser ? ' class="bad"' : ''}><td>${e.time}</td><td>${e.method}</td><td>${escape(e.path)}</td><td>${e.status}</td><td>${escape(e.who)}</td><td>${e.browser ? 'A BROWSER' : 'server'}</td></tr>`)
    .join('')
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
  res.end(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>WardWatch fake API</title>
<style>body{font:15px system-ui,sans-serif;max-width:900px;margin:24px auto;padding:0 16px;color:#1d2433}
button{font:inherit;padding:6px 12px;margin:4px 0;cursor:pointer}form{display:inline}
table{border-collapse:collapse;width:100%;font-size:13px}td,th{border-bottom:1px solid #ddd;padding:4px 6px;text-align:left}
.bad{background:#fdecea;color:#b42318;font-weight:600}code{background:#eef1f5;padding:0 4px}</style>
<h1>WardWatch fake API</h1>
<p>Running on <code>http://localhost:${PORT}</code>. Access tokens last <b>${ACCESS_TOKEN_SECONDS} seconds</b>. Contract: <code>openapi.json</code>.</p>
<h2>Break something</h2>
<p><form method="post" action="/_control/fail-next-faults"><button>Next GET /faults answers 500</button></form>
${control.failNextFaults ? ' <b>armed</b>' : ''}</p>
<p><form method="post" action="/_control/revoke-all"><button>Revoke every session</button></form>
(every access and refresh token stops working now: everyone must sign in again)</p>
<p><form method="post" action="/_control/reset"><button>Reset the faults</button></form></p>
<h2>Requests (newest first, reload to update)</h2>
<p>A red row means a <b>browser</b> called the API directly. In WardWatch only your Next.js server should.</p>
<table><tr><th>Time</th><th>Method</th><th>Path</th><th>Status</th><th>Who</th><th>From</th></tr>${rows}</table>`)
}

// ---- the server --------------------------------------------------------------

http
  .createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', `http://localhost:${PORT}`)
    const who = { name: '-' }
    // Node's fetch (your Next.js server) says "node"; browsers say "Mozilla/…".
    const browser = /Mozilla/.test(req.headers['user-agent'] ?? '') && url.pathname.startsWith('/api/')
    res.on('finish', () => {
      if (url.pathname === '/' || url.pathname.startsWith('/_control/') || url.pathname === '/favicon.ico') return
      const time = new Date().toLocaleTimeString('en-ZA', { hour12: false })
      log.push({ time, method: req.method, path: url.pathname + url.search, status: res.statusCode, who: who.name, browser })
      if (log.length > 200) log.shift()
      console.log(`${time}  ${req.method} ${url.pathname}${url.search}  ${res.statusCode}  ${who.name}${browser ? '  << FROM A BROWSER' : ''}`)
    })
    try {
      await handle(req, res, url, who)
    } catch (error) {
      console.error(error)
      if (!res.headersSent) problem(res, 500, 'Something went wrong on our side.')
    }
  })
  .listen(PORT, () => {
    console.log(`WardWatch fake API on http://localhost:${PORT}  (access tokens last ${ACCESS_TOKEN_SECONDS}s)`)
    console.log(`Open http://localhost:${PORT} for the control page and the request log.`)
  })
