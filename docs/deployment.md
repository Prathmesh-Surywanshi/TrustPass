# Deploy the TrustPass classroom demo

Use one Render Node web service with a persistent disk. All participants open the same HTTPS address. The React app selects a dashboard after sign-in and Express enforces the account role and ownership on API requests. Students and verifiers can use their own devices.

| Component | Where it runs | What it handles |
| --- | --- | --- |
| Built React app | Express on the public web service | Sign-in, issuer, holder and verifier dashboards, directory, activity and verifier test lab |
| Express API | Same service under `/api` | Accounts and sessions, issuing, key rotation, revocation, verification and audit events |
| GunDB | One peer bound to loopback inside the service | Issuer and holder profiles, encrypted credential claims, indexes, verification transactions and audit records |
| Persistent disk | `/opt/render/project/src/backend/data` | GunDB files, account records with password hashes, and the encrypted signing keystore with key history |
| Render environment | Available to the backend at runtime | Encryption secrets and privileged-role invitation codes |

One peer suffices for this deployment. Verification checks an issuer signature using its public key and key status. It requires no vote from other machines. Adding peers alone would leave the file-based accounts, signing-key registry and in-memory sessions local to one process. Keep this deployment to one service instance. Its availability depends on that instance and its disk.

## Launch from GitHub

1. In Render, choose **New → Blueprint**, connect the TrustPass GitHub repository and select `main`. Render reads the root `render.yaml`. Review the quoted price for the web service and 1 GB persistent disk before confirming. [Render Blueprints](https://render.com/docs/infrastructure-as-code) · [Persistent disk requirements](https://render.com/docs/disks)
2. Supply separate values for `TRUSTPASS_KEYSTORE_KEY` and `TRUSTPASS_DATA_KEY`. Run the following command **twice** on your own computer. Save each output privately in a password manager and paste one into each corresponding secret field. The first protects the signing keystore. The second protects credential claims. Keep both values across deploys and restores.

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

3. Apply the Blueprint. The build installs both projects and compiles the React app. Render starts `node backend/server.js`, terminates HTTPS and routes traffic to Express. Keep the default public address for initial setup. The app accepts that origin using Render’s `RENDER_EXTERNAL_URL`. If you add a custom domain, set `TRUSTPASS_ALLOWED_ORIGINS` to the exact HTTPS origin, or a comma-separated list of the origins you serve. [Render environment variables](https://render.com/docs/environment-variables)
4. Open the service’s HTTPS address plus `/api/health` and check for `"status":"ok"`. Open `/login`. Use the generated issuer and verifier invite codes from the service’s Environment settings to create disposable demo accounts for those roles. Holders can register directly. A new disk starts with an empty database.
5. Have a holder register an identity, then have an issuer register an organization and issue a sample marksheet to that holder. Verify the credential from a verifier account. Refresh a dashboard at its direct URL. Restart the service and sign in again. Confirm the holder still sees the marksheet and the verifier gets the same decision. Sessions are kept in memory and users sign in again after a restart.

GitHub Pages can host a static frontend. Vercel can host the frontend or run API functions, but this backend needs a long-running GunDB process and durable writable files across requests and deploys. Splitting the frontend would also require configuring the API origin and session cookies. [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) · [Vercel runtimes](https://vercel.com/docs/functions/runtimes)

## Rotate a signing key

In the issuer portal, open **Manage signing keys**, select the active version, enter the account password and confirm. TrustPass generates a new Ed25519 keypair and DID for new signatures. The issuer ID and group ID stay stable. The encrypted keystore retains the current private key and the public history for every signing version. Verification uses the version signed into each new credential or revocation. Older records without a version resolve to the original v1 public key.

If a private key was exposed, choose **Mark vN compromised** for the affected version. TrustPass rejects that version’s signatures in individual and group verification. Marking the active version compromised also creates its replacement. Use the signing-key column in **Issued credentials** to find affected records and reissue credentials that are still valid. If only a revocation used a compromised key, the verifier rejects the revocation proof and declines eligibility. The issuer can sign the revocation again through the revocation form. Key changes are recorded in the issuer’s activity. The issuer directory API publishes public key history and status.

Rotation limits future use of an old signing key. A verifier who sees the same credential ID or hash twice can still link those presentations. The institution’s public key history also deliberately links its signing versions. Use synthetic data for the classroom demo.

## Backup and recovery

Preserve a consistent copy of the full data directory with writes paused, plus the two encryption secrets in separate protected storage. Test restoration on a separate instance with a copy of the disk and the same secrets. Check that a test account signs in, an older credential verifies and compromised versions are still rejected. Restoring a snapshot taken before a compromise report also restores the older trust decision. Reapply subsequent compromise reports before reopening verification. Older backups can contain retired private keys.

A deployment for real student records would also need an account-recovery process, a privacy and access review, tested backups and an availability plan appropriate to the institution. This configuration is for a single-instance classroom demonstration.
