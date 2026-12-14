# Connecting Raah-E-Youth Portal to Aiven for MySQL

Module 3B · `mysql2/promise` · TLS with certificate verification · Express health check

This guide covers the production connection to Aiven MySQL: configuration,
the pool module, the health endpoint, local verification, deployment and
troubleshooting.

Related: [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) · [API_DOCUMENTATION.md](API_DOCUMENTATION.md)

---

## 1. Connection configuration

Aiven exposes the values in **Console → your MySQL service → Overview** and the
CA certificate under **CA certificate**.

| Aiven field | Environment variable | Example |
| --- | --- | --- |
| Host | `DB_HOST` | `mysql-1a2b3c4d5e6f7g8h.aivencloud.com` |
| Port | `DB_PORT` | `25060` |
| User | `DB_USER` | `avnadmin` or an app user |
| Password | `DB_PASSWORD` | from the console, stored only in `.env` |
| Database | `DB_NAME` | `raahnumah` (`defaultdb` until created) |
| CA certificate | `DB_SSL_CA_PATH` | `./certs/aiven-ca.pem` |
| — | `DB_SSL` | `true` (Aiven refuses plaintext) |
| — | `DB_SSL_REJECT_UNAUTHORIZED` | `true` (never `false` in production) |
| — | `DB_CONNECT_TIMEOUT_MS` | `10000` |
| — | `DB_CONNECTION_LIMIT` | `10` (stay below the plan cap) |

`backend/.env`:

```env
NODE_ENV=production
PORT=5000

DB_HOST=mysql-1a2b3c4d5e6f7g8h.aivencloud.com
DB_PORT=25060
DB_USER=raahnumah_app
DB_PASSWORD=<strong password from the Aiven console>
DB_NAME=raahnumah
DB_SSL=true
DB_SSL_CA_PATH=/etc/ssl/certs/aiven-ca.pem
DB_SSL_REJECT_UNAUTHORIZED=true
DB_CONNECT_TIMEOUT_MS=10000
DB_CONNECTION_LIMIT=10
```

Notes:

- Aiven's CA is not in Node's trust store, so the PEM path is required.
- Paths may be relative to `backend/` (`./certs/aiven-ca.pem`) or absolute.
  On Windows use forward slashes: `C:/certs/aiven-ca.pem`.
- `DB_SSL_CA` is still accepted as a deprecated alias for older `.env` files.
- The API **refuses to start** when `NODE_ENV=production` and
  `DB_SSL_REJECT_UNAUTHORIZED=false`. Certificate verification cannot be
  disabled in production.

---

## 2. Connection module

| File | Responsibility |
| --- | --- |
| `src/config/env.js` | Validates every variable with Zod; applies the production TLS guard; exposes typed values |
| `src/config/mysqlSsl.js` | Builds the `ssl` option: CA PEM, `rejectUnauthorized`, TLS ≥ 1.2; fails fast on a missing CA file |
| `src/config/db.js` | Reusable pool, `testConnection()`, `pingDatabase()`, `withTransaction()` |
| `src/server.js` | Startup connection check, graceful shutdown, pool cleanup |
| `scripts/init-db.js` | Schema + seed over the same TLS connection |

Pool configuration (`src/config/db.js`):

```js
const mysql = require('mysql2/promise');
const env = require('./env');
const { sslOptions } = require('./mysqlSsl');

const pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  ssl: sslOptions(),                    // undefined when DB_SSL=false
  waitForConnections: true,
  connectionLimit: env.DB_CONNECTION_LIMIT,
  connectTimeout: env.DB_CONNECT_TIMEOUT_MS,
  queueLimit: 0,
  charset: 'utf8mb4',
  dateStrings: true,
  decimalNumbers: true,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
});
```

`src/config/mysqlSsl.js`:

```js
function sslOptions() {
  if (!env.DB_SSL) return undefined;

  const options = {
    rejectUnauthorized: env.DB_SSL_REJECT_UNAUTHORIZED,
    minVersion: 'TLSv1.2',
  };

  if (env.DB_SSL_CA_PATH) {
    if (!fs.existsSync(env.DB_SSL_CA_PATH)) {
      throw new Error(`DB_SSL_CA_PATH does not point to a readable file: ${env.DB_SSL_CA_PATH}`);
    }
    options.ca = fs.readFileSync(env.DB_SSL_CA_PATH, 'utf8');
  }

  return options;
}
```

All application code imports the single pool — never creates ad-hoc
connections. Multi-statement writes go through `withTransaction()`.

---

## 3. Health-check endpoint

```
GET /api/health
```

Public, no auth. Issues `SELECT 1` through the pool and reports round-trip
latency. Database errors are logged server-side and returned as a generic 503.

Healthy — `200 OK`:

```json
{
  "success": true,
  "message": "Operation successful.",
  "data": {
    "status": "ok",
    "service": "raahnumah-api",
    "timestamp": "2026-11-28T02:15:10.412Z",
    "database": { "status": "up", "latencyMs": 4 }
  }
}
```

Database unreachable — `503 Service Unavailable`:

```json
{
  "success": false,
  "message": "Database is unavailable.",
  "error": {
    "code": "DATABASE_UNAVAILABLE",
    "message": "The database health check failed. Try again shortly."
  }
}
```

Use it for load-balancer health probes and uptime monitors. It intentionally
does **not** expose host names, users or driver messages.

---

## 4. Example `.env.example`

`backend/.env.example` ships with the full set (no real credentials):

```env
NODE_ENV=development
PORT=5000
CORS_ORIGIN=http://localhost:5101

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=raahnumah_app
DB_PASSWORD=change-me
DB_NAME=raahnumah
DB_CONNECTION_LIMIT=10
DB_CONNECT_TIMEOUT_MS=10000

DB_SSL=false
DB_SSL_CA_PATH=
DB_SSL_REJECT_UNAUTHORIZED=true
```

Copy it, fill in real values, and never commit the result:

```bash
cd backend
cp .env.example .env
```

`.gitignore` excludes `.env`, `.env.*` (except the example), `certs/`, `*.pem`,
`*.key` and `*.p12`. Keep the Aiven CA outside the repository (or in an ignored
`certs/` directory) and inject it through your platform's secret/config store.

---

## 5. Local testing

### 5.1 Plain local MySQL

```bash
mysql -h 127.0.0.1 -P 3306 -u root -p \
  -e "CREATE DATABASE IF NOT EXISTS raahnumah CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

`.env`: `DB_SSL=false`, local `DB_*` values.

```bash
cd backend
npm install
npm run db:init      # schema + demo data
npm run db:verify    # TLS/registration/opportunity smoke check
npm run dev
curl -s http://localhost:5000/api/health
```

### 5.2 Local MySQL with TLS (optional)

To exercise the TLS code path without Aiven, generate a CA and a server
certificate for `127.0.0.1`, then start MySQL with them:

```bash
mkdir -p /tmp/raahnumah-certs && cd /tmp/raahnumah-certs
openssl req -x509 -newkey rsa:2048 -nodes -days 365 \
  -keyout ca-key.pem -out ca.pem -subj "/CN=Raah-E-Youth Portal Local Test CA"
openssl req -newkey rsa:2048 -nodes -keyout server-key.pem -out server.csr \
  -subj "/CN=127.0.0.1"
printf "subjectAltName=IP:127.0.0.1\n" > server.ext
openssl x509 -req -in server.csr -CA ca.pem -CAkey ca-key.pem -CAcreateserial \
  -days 365 -extfile server.ext -out server-cert.pem
```

Start `mysqld` with `--ssl-ca=.../ca.pem --ssl-cert=.../server-cert.pem
--ssl-key=.../server-key.pem`, then set:

```env
DB_SSL=true
DB_SSL_CA_PATH=/tmp/raahnumah-certs/ca.pem
DB_SSL_REJECT_UNAUTHORIZED=true
```

`npm run db:verify` prints the negotiated cipher; for example:

```
[verify] TLS cipher: TLS_AES_256_GCM_SHA384
```

### 5.3 Verify persistence

`npm run db:verify` performs the full write path against whatever database
`.env` points to:

1. connects with the configured TLS settings and prints the session cipher;
2. registers a temporary student (`users` + `student_profiles` + welcome
   `notifications`) via `authService.register`;
3. creates a draft opportunity via `opportunityService.create`;
4. re-reads both records to prove persistence;
5. deletes the temporary records (pass `--keep` to retain them).

Run it against Aiven once the deployment `.env` is in place:

```bash
npm run db:verify
```

Expected tail:

```
[verify] PASS student registration persisted (user 42, email cloudcheck...@example.com)
[verify] PASS opportunity creation persisted (id 26, status draft, is_demo 1)
[verify] temporary records removed; connection and writes are healthy.
```

### 5.4 Health failure check

Stop MySQL while the API is running, then:

```bash
curl -i http://localhost:5000/api/health
```

Expect `503` with `DATABASE_UNAVAILABLE`. Restart MySQL; the pool reconnects and
the endpoint returns `200` again (mysql2 opens fresh connections on demand).

---

## 6. Aiven deployment

1. **Create the service** — Aiven Console → *Create service* → *MySQL* → choose
   plan/region → wait until *Running*.
2. **Download the CA** — service → *Overview* → *CA certificate* → save
   `ca.pem`. Store it at a path readable by the app, e.g.
   `/etc/ssl/certs/aiven-ca.pem` or `backend/certs/aiven-ca.pem` (git-ignored).
3. **Create the database and users** — open the Aiven web shell (or connect with
   `mysql --ssl-mode=REQUIRED`) as `avnadmin`:

   ```sql
   CREATE DATABASE raahnumah CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

   CREATE USER 'raahnumah_app'@'%' IDENTIFIED BY '<strong-password>';
   GRANT SELECT, INSERT, UPDATE, DELETE ON raahnumah.* TO 'raahnumah_app'@'%';

   -- DDL user for the one-time schema/seed run:
   CREATE USER 'raahnumah_admin'@'%' IDENTIFIED BY '<another-password>';
   GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES
     ON raahnumah.* TO 'raahnumah_admin'@'%';
   ```

4. **Configure the app** — set the `DB_*` variables from §1 in the platform's
   environment/secret manager (`DB_SSL=true`, `DB_SSL_CA_PATH`, mount the CA).
   Set `NODE_ENV=production`.
5. **Create the schema once** — locally with production values, or from the
   deployment shell:

   ```bash
   DB_USER=raahnumah_admin DB_PASSWORD=... npm run db:init
   ```

   For a database created before Module 3A, apply the migration instead:

   ```bash
   mysql --host <host> --port <port> --user raahnumah_admin --password \
     --ssl-mode=VERIFY_CA --ssl-ca=certs/aiven-ca.pem raahnumah \
     < database/migrations/001_module3a.sql
   ```

6. **Verify** — `npm run db:verify` (writes and cleans up its own rows).
7. **Deploy the API** with `npm start`. The startup check must log:

   ```
   [db] connected to mysql-....aivencloud.com:25060/raahnumah — TLS on (verify=true, custom CA)
   ```

8. **Health probe** — point the platform / uptime monitor at `/api/health`.
9. **Operate** — switch the running app to `raahnumah_app`; keep
   `raahnumah_admin` only for migrations. Rotate passwords in the console and
   redeploy. Pool sizing: `instances × DB_CONNECTION_LIMIT` must stay below the
   plan's connection cap.

Graceful shutdown (`SIGINT`/`SIGTERM`) stops the HTTP server, closes the pool
and exits; platforms can therefore drain requests safely.

### Vercel frontend and optional intelligence service

- Deploy `frontend/` as the frontend project's root directory. Set
  `VITE_USE_MOCK=false` and `VITE_API_URL` to the backend deployment URL ending
  in `/api` (for example, `https://<backend-project>.vercel.app/api`), then
  redeploy after changing either build variable.
- `frontend/vercel.json` rewrites direct browser routes to `/index.html`, so
  refreshing routes such as `/opportunities` continues to load the React app.
- The Python intelligence service is separate from the Vercel API. Set the
  backend's `INTELLIGENCE_URL` to its reachable HTTPS URL; the default
  `http://127.0.0.1:8001` is only suitable when both services share a machine.
  Opportunity listings remain available during an intelligence outage, but
  eligibility labels and other intelligence features require that service.

---

## 7. Troubleshooting

| Symptom / error | Likely cause | Fix |
| --- | --- | --- |
| `ETIMEDOUT` / `connect ETIMEDOUT` | Wrong host/port, service stopped, firewall or Aiven IP allow-list blocking the client | Confirm host/port in the console, power the service on, allow the egress IP, raise `DB_CONNECT_TIMEOUT_MS` |
| `ECONNREFUSED` | Port not open or service restarting | Check the service status and the exact port (Aiven often uses a non-3306 port) |
| `ENOTFOUND` / `getaddrinfo` | Hostname typo or DNS blocked | Copy the host again; test with `nslookup <host>` |
| `unable to verify the first certificate` / `self-signed certificate in certificate chain` | CA not supplied or wrong file | Download `ca.pem` from Aiven, set `DB_SSL_CA_PATH`, restart |
| `Hostname/IP does not match certificate's altnames` | Connecting by IP instead of the Aiven hostname | Use the exact hostname from the console |
| `DB_SSL_CA_PATH does not point to a readable file` | Wrong path, Windows backslashes, missing mount | Use absolute path or forward slashes; mount the CA into the container |
| `2026-11-28T… ` startup refusal about `DB_SSL_REJECT_UNAUTHORIZED` | Verification disabled with `NODE_ENV=production` | Remove the override; keep verification on and fix the CA instead |
| `ER_ACCESS_DENIED_ERROR` (1045) | Wrong user/password, or user limited to another host | Re-copy credentials; grant for `'user'@'%'`; reset the password in Aiven |
| `ER_DBACCESS_DENIED_ERROR` (1044) | User lacks rights on `raahnumah` | `GRANT … ON raahnumah.* TO …` |
| `ER_BAD_DB_ERROR` (1049) | Database not created or `DB_NAME` mismatch | Create `raahnumah` (Aiven default is `defaultdb`) |
| `Too many connections` | Pool limit × instances exceeds the plan cap | Lower `DB_CONNECTION_LIMIT`, share the pool, upgrade the plan |
| Requests hang, then `PROTOCOL_SEQUENCE_TIMEOUT` | Idle connection killed by a proxy/firewall | Keep-alive is enabled; lower pool size or raise timeouts |
| `ER_NO_SUCH_TABLE` | Schema not applied to this database | Run `npm run db:init` (or migration 001) against the correct `DB_NAME` |
| Health returns 503 but logs show `ER_…` | Database-level failure | Fix the logged cause; never expose it to clients |
| Password contains `#`, spaces or `$` and auth fails | dotenv parsing / shell interpolation | Wrap the value in quotes in `.env`; avoid shell interpolation in CI |

Certificate verification is on by default and mandatory in production. If TLS
fails, fix the CA path or hostname — never switch verification off.

---

## 8. Verification status

- Local plain MySQL: schema, seed, 48-check API suite, health endpoint, and
  `db:verify` pass.
- Local TLS MySQL (CA-signed certificate for `127.0.0.1`): `db:verify` connects
  with verification enabled and reports a negotiated TLS 1.3 cipher.
- Aiven: run `npm run db:verify` with the production `.env`; it is the
  acceptance test for registration and opportunity persistence against the
  cloud database. Credentials are intentionally not stored in the repository.