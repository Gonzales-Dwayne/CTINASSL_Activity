# ClackLabs security and administrator recovery

## Production setup

Set these values in the deployment secret store, not in source control:

- `NODE_ENV=production`
- `JWT_SECRET`: at least 32 random bytes
- `CORS_ORIGINS`: comma-separated exact storefront origins; never use `*`
- `REQUIRE_EMAIL_VERIFICATION=true`
- `FRONTEND_URL`: public storefront URL used in verification links
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM`

The API refuses to start in production when the JWT secret, HTTPS CORS allowlist, HTTPS storefront URL, or SMTP credentials are missing. Production bearer tokens expire after one hour. Generate a secret in PowerShell:

```powershell
$secretBytes = New-Object byte[] 48
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($secretBytes)
[Convert]::ToBase64String($secretBytes)
$rng.Dispose()
```

Put the printed value in the deployment secret store as `JWT_SECRET`. Rotating it invalidates every existing sign-in token.

New public registrations require a one-time email link that expires after 24 hours. A resend link can be requested from the sign-in screen. Local development keeps verification off by default; set `REQUIRE_EMAIL_VERIFICATION=true` and configure SMTP to exercise delivery.

Sign-in attempts and registration/verification requests are rate-limited per IP. The in-memory limiter is intended for a single API process; multiple production API instances should use a shared rate-limit store.

Bearer tokens remain in browser local storage for this school project. Production tokens expire after one hour; account password changes, suspension, admin password resets, and “Sign out all devices” revoke existing sessions. Moving tokens to secure, httpOnly cookies requires a coordinated CSRF and deployment-origin change and is still a production hardening item.

Self-service forgotten-password recovery is not available in this school project. Users need to contact the administrator through a trusted channel; the administrator can reset the account with the recovery procedure below.

## Recover or reset the administrator

1. Stop the API or use a trusted local terminal connected to the intended MongoDB database.
2. From the project root, run the following in PowerShell. It prompts without showing the password and does not put the password in command arguments or shell history:

```powershell
$securePassword = Read-Host "New administrator password" -AsSecureString
$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
try {
  $env:CLACKLABS_ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
  npm.cmd --prefix server run admin:bootstrap -- admin@example.com "Store Administrator"
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
  Remove-Item Env:CLACKLABS_ADMIN_PASSWORD -ErrorAction SilentlyContinue
}
```

Replace the example email and name. The script creates or promotes that account, replaces its password hash, clears the email-verification hold, and invalidates its previous sessions. Keep the database URI pointed at the intended database and never share the password or the local `.env` file.

## Operational limits

- Email verification depends on a working SMTP service and credentials.
- There is no live payment provider, so paid orders cannot be cancelled through the status workflow; refunds need a payment provider and a dedicated refund process.
- Admin audit records are stored in the `admin_audit` MongoDB collection. Protect access to that database and include this collection in backups.
- Do not expose the development JWT fallback or local MongoDB directly to the public internet.
