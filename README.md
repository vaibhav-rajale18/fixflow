# FixFlow

FixFlow connects customers with nearby service workers. Customers post a problem, verified workers find matching jobs, and admins manage worker access. Each job has a single assignee, a private chat and a start code the customer shares when work begins.

[Local setup](#run-locally) · [HTTP API](#http-api) · [Tests](#verification)

| Customer · `/customer` | Worker · `/worker` | Admin · `/admin` |
|---|---|---|
| Post an issue with a location and photo, chat, share a start code and review the work. | Search by radius, accept work after verification, update progress and track ratings. | Review worker accounts, verify or suspend workers, and monitor jobs by status. |

## Architecture

```mermaid
flowchart LR
  C[Customer] --> UI
  W[Worker] --> UI
  A[Admin] --> UI
  UI[React + Vite] -->|Axios / JSON or multipart| API
  UI <-->|JWT handshake / events| IO
  subgraph Node[Node.js HTTP server]
    API[Express routes] --> Guards[Rate limits + JWT + RBAC]
    Guards --> MVC[Controllers]
    MVC -->|After successful writes| IO[Socket.IO rooms]
    MVC --> Models[Mongoose models]
    IO -->|Membership checks and chat| Models
  end
  Models --> DB[(MongoDB)]
  MVC -->|Multer + photo adapter| Files[Local uploads]
```

| Layer | Technologies |
|---|---|
| Client | React, Vite, React Router DOM, Tailwind CSS, Axios, Socket.IO Client, Lucide |
| Server | Node.js, Express 5, Socket.IO, Multer, Helmet, CORS, express-rate-limit |
| Identity | bcryptjs, JSON Web Tokens, HTTP-only refresh cookies |
| Storage | MongoDB with Mongoose, local photo files under `server/uploads/` |
| Tests | Node test runner, HTTP requests, Socket.IO clients and isolated MongoDB databases |

## Engineering decisions

### Nearby search

Requests store a GeoJSON Point in **longitude, latitude** order with a `2dsphere` index. The first aggregation stage, `$geoNear`, filters open jobs by worker skills and search radius. The API converts kilometers to meters for the query and returns distance in kilometers. Results sort nearest first, with higher urgency breaking distance ties. The feed projection omits exact coordinates, street addresses and start codes.

### Preventing double bookings

[The acceptance controller](server/controllers/jobs.js) includes the open status, empty worker field and matching skill in one conditional write. MongoDB checks these conditions as part of the update.

```js
const job = await Job.findOneAndUpdate(
  { _id: req.params.id, status: 'OPEN', worker: null, category: { $in: skills(req.user) } },
  { $set: { status: 'ASSIGNED', worker: req.user._id, acceptedAt: new Date() } },
  { returnDocument: 'after' }
)
```

After the first assignment, competing writes no longer match. The [race test](server/test-race-condition.js) sends five concurrent HTTP requests from verified workers and asserts **one 200 and four 409 Conflict responses**, in any order.

### Job lifecycle and access control

```text
OPEN ── verified worker ──▶ ASSIGNED ──▶ ON_THE_WAY ── 4-digit OTP ──▶ IN_PROGRESS ──▶ COMPLETED
```

- **Three-role RBAC.** Public signup allows customers and workers. Protected requests load the current user from MongoDB. Pending workers can browse. Acceptance requires verification. Suspension clears the refresh session and disconnects live sockets.
- **Start verification.** Only the job owner sees the OTP during ASSIGNED and ON_THE_WAY. The start update matches the assigned worker, current status and code together. Later transitions also require the expected previous state.
- **Live state.** [Socket.IO](server/realtime.js) verifies access JWTs and restores active rooms after reconnect. The customer's private room receives acceptance. Workers remove claimed jobs. Participants receive status changes in their job room and reload authorized data. Disconnected feeds poll every 15 seconds.
- **Chat privacy.** Each join, send and typing action checks membership. Messages are saved before broadcast. Only the customer and assigned worker can read history. Chat closes for writing after completion.
- **Reviews.** The API derives both participants from a completed job. A unique index on `Review.job` enforces one review per job. MongoDB computes the average and count from stored reviews. A conditional profile update prevents a slower aggregation from overwriting a newer count.

## Run locally

Use Node.js 24, npm, and a running local MongoDB instance on port 27017 or a MongoDB Atlas connection string. Run the following Bash commands from the repository root. Both applications have lockfiles.

### 1. Install and configure

```bash
(cd server && npm ci)
(cd client && npm ci)
cp -n client/.env.example client/.env
node --input-type=module <<'JS'
import fs from 'node:fs'
import { randomBytes } from 'node:crypto'
if (!fs.existsSync('server/.env')) {
  const template = fs.readFileSync('server/.env.example', 'utf8')
  const secret = randomBytes(48).toString('hex')
  fs.writeFileSync('server/.env', template.replace('JWT_SECRET=', 'JWT_SECRET=' + secret), { mode: 0o600 })
}
JS
```

The commands preserve existing environment files. Check these values before starting.

| File | Variable | Local value |
|---|---|---|
| server/.env | PORT | 5000 |
| server/.env | MONGODB_URI | mongodb://127.0.0.1:27017/fixflow |
| server/.env | CLIENT_ORIGIN | http://localhost:5173 |
| server/.env | JWT_SECRET | Generated above. Use a private random value of at least 32 characters. |
| server/.env | NODE_ENV | development |
| client/.env | VITE_API_URL | http://localhost:5000/api |

For Atlas, replace MONGODB_URI with a URI that includes the database name. Keep secrets out of client variables.

### 2. Start both applications

Run each command in a separate terminal from the repository root.

```bash
cd server && npm run dev
```

```bash
cd client && npm run dev
```

Open [FixFlow registration](http://localhost:5173/register). Use localhost consistently for both origins so the SameSite cookie works. Location access requires localhost or HTTPS. Manual coordinate entry is available.

### 3. Provision the first admin

Register a dedicated **customer** account, sign out, and promote it through a trusted database connection. Replace the sample email with the address of the account you control. For local MongoDB, run the following with mongosh installed.

```bash
mongosh mongodb://127.0.0.1:27017/fixflow --eval 'db.users.updateOne({email:"admin@example.com",role:"customer"},{$set:{role:"admin"}})'
```

Check that one document changed. For Atlas, run the same update in the target database. Sign back in using the Customer tab. The stored role routes the account to [Admin](http://localhost:5173/admin).

### 4. Try a complete booking

1. Use separate browser profiles for the admin, a customer and a worker. Register the worker with Plumbing selected.
2. As the customer, post a plumbing job at longitude 72.88 and latitude 19.08. Use the same coordinates in the worker search.
3. Verify the worker in the admin table. The worker can now accept the job. Open chat in both dashboards.
4. Choose **On my way**, then **Start job**. Enter the customer's OTP when ready to start. Complete the job and submit a review from the customer dashboard.
5. Check the worker's updated rating and select Completed in the admin job filter.

## HTTP API

Paths include the `/api` prefix. Protected endpoints use `Authorization: Bearer <accessToken>`. Send credentials for cookie-based session requests. Errors follow one JSON shape, for example `{"status":403,"message":"Verification required before accepting jobs."}`.

| Method | Endpoint | Access | Input or result |
|---|---|---|---|
| POST | /api/auth/register | Public | name, email, phone, password, role, optional location and worker serviceCategory array |
| POST | /api/auth/login | Public | email, password and optional role. Returns user and accessToken, sets refresh cookie |
| POST | /api/auth/refresh | Refresh cookie | Rotates the HTTP-only cookie and returns user and accessToken |
| POST | /api/auth/logout | Session | Clears refresh cookie and returns 204 |
| GET | /api/auth/me | Signed in | Current profile, including worker verification and ratings |
| POST | /api/jobs | Customer | title, description, category, estimatedPrice, address, lng, lat, optional urgency and image |
| GET | /api/jobs/nearby | Worker | lng, lat, optional radiusKm (default 10, range 0.001–100) and category |
| PATCH | /api/jobs/:id/accept | Verified worker | Assigns matching open job. Returns 403 if unverified or 409 when no eligible job matches |
| GET | /api/jobs/my-jobs | Customer or worker | Own jobs. Customers also receive worker summaries and their submitted reviews |
| PATCH | /api/jobs/:id/status | Assigned worker | status, plus startOtp as a four-digit string for IN_PROGRESS |
| GET | /api/messages/:jobId | Job participants | Chronological message history |
| POST | /api/reviews | Job owner | jobId, integer rating from 1 to 5, optional comment up to 1,000 characters. Returns 201 or 409 for a duplicate or unfinished job |
| GET | /api/admin/stats | Admin | Total users, total workers, pending workers, open jobs and completed jobs |
| GET | /api/admin/workers | Admin | Worker summaries and verification state, optional page |
| PATCH | /api/admin/workers/:id/verification | Admin | verificationStatus set to verified or suspended |
| GET | /api/admin/jobs | Admin | Optional status and page. Both admin tables return 20 rows per page, starting at 1 |

Job categories are `plumber`, `electrician`, `ac_repair`, `gas_repair`, `car_repair`, `tv_repair`, `carpenter` and `other`. Workers need at least one skill. Legacy mechanic skills match car_repair, and painter and cleaner match other. Urgency accepts low, medium or high. For JSON job submissions, a GeoJSON location can replace lng and lat. For photos, use multipart/form-data with the image field (JPEG, PNG or WebP, maximum 5 MB).

### Socket.IO events

Connect to the API origin with the access token in `auth.token`. Room names are assigned by the server.

| Direction | Events | Purpose |
|---|---|---|
| Server → workers | job:posted, job:removed | Refresh nearby search or remove a job ID |
| Server → private user room | job:accepted, profile:changed | Notify the customer or reload the worker profile |
| Server → job room | job:statusUpdated, chat:message, chat:typing | Sync progress, saved messages and transient typing indicators |
| Client → server | chat:joinRoom, chat:sendMessage, chat:typing | Send jobId with optional text (1–2,000 characters for messages) or typing boolean |

## Verification

Run from the repository root with a local MongoDB instance. Tests create and drop uniquely named databases. Use a dedicated test connection with those permissions.

```bash
(cd client && npm run build)
(cd server && TEST_MONGODB_URI=mongodb://127.0.0.1:27017 npm test)
(cd server && TEST_MONGODB_URI=mongodb://127.0.0.1:27017 npm run test:race)
```

| Suite | What it checks |
|---|---|
| [Auth](server/test/auth.test.js) | Registration, role restrictions, credentialed CORS, refresh cookie rotation and logout |
| [Live jobs](server/test/realtime.test.js) | Room isolation, unauthorized chat rejection, message history and status transitions |
| [Marketplace](server/test/marketplace.test.js) | Admin authorization, verification, suspension, job filtering, concurrent reviews, ratings and HTTP 429 |
| [Acceptance race](server/test-race-condition.js) | Five simultaneous claims, photo upload, geographic filtering, worker ownership and OTP checks |

Without `TEST_MONGODB_URI`, `npm test` skips database integration tests. The standalone race script falls back to `MONGODB_URI`.

## Deployment notes

- Socket rooms and rate counters live in one Node process. The API allows 60 auth requests per IP and 10 job creation attempts per customer per 15 minutes. Restarting resets counters.
- Access tokens last 15 minutes. A new sign-in replaces the account’s previous refresh session. Each refresh replaces the HTTP-only cookie without extending the original seven-day deadline. Logout invalidates the refresh session. Existing access tokens expire on schedule.
- Use HTTPS and set `NODE_ENV=production`. Host the client and API on the same site for the Strict cookie. If you use a reverse proxy, forward `/socket.io/` and WebSocket upgrades.
- Admin verification records a manual decision. Identity document collection and automated KYC checks are outside this implementation.
- Uploaded photos are served to anyone with their generated URL. The [photo adapter](server/utils/photos.js) uses local storage.
- To support standalone MongoDB, the server saves the review before updating the worker’s rating. Retrying an interrupted submission recalculates the summary without duplicating the review.
