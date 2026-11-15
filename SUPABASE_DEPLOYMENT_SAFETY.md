# Safe Supabase deploys — staging vs. client production

The public project references are configured **once** in `scripts/supabase-targets.sh`:

| Environment | Branch | Supabase project ref |
|---|---|---|
| Staging (developer's project) | `staging` | `jymknfqjaipjjyzvgztn` |
| Client production | `main` | `ewwbjfuqptwzqqakbimk` |

These references are not credentials. **Never commit** access tokens, `.env` files, database passwords, service-role keys, Google Apps Script secrets, or admin passwords.

## Commands

From the repository root:

```bash
chmod +x scripts/deploy-supabase.sh scripts/db-supabase.sh

# While on the staging branch:
./scripts/db-supabase.sh staging preview
./scripts/db-supabase.sh staging apply
./scripts/deploy-supabase.sh staging

# After reviewing/merging and switching to a clean main branch:
./scripts/db-supabase.sh production preview
./scripts/db-supabase.sh production apply
./scripts/deploy-supabase.sh production
```

- Both scripts explicitly select the hosted project by its reference, **not** by `supabase link`. An existing linked project is not used as the target.
- Both scripts refuse to run from the wrong Git branch. Production also requires a clean Git working tree and a typed project-reference confirmation before changes.
- `db-supabase.sh` performs a dry run first. `preview` makes **no** database changes. `apply` repeats the preview and requires confirmation before pushing.
- The migration script requires the two clean baseline SQL files and rejects older migrations in the active folder. Historical migrations must stay in test fixtures or a separate backup folder.
- The Edge Function script deploys four explicitly named functions; it **never** prunes existing functions.
- `--no-verify-jwt` matches this application's functions, which must continue to authenticate and authorize requests inside the handlers. Do not use that flag on an unprotected function.
- The CLI may show the word `production` for the primary database of a *staging* Supabase project. Always verify **the project name and reference ID** in its `Target:` output.

## Production setup (first deploy)

1. Make sure staging functionality and tests pass; merge the tested code from `staging` into `main`.
2. Make sure `main` includes only the two clean baseline migrations in `supabase/migrations/` (plus any intentional newer migrations); back up your new production Supabase project.
3. From `main`, run `./scripts/db-supabase.sh production preview`. For a **fresh project**, expect the two clean migrations. If anything unexpected appears, stop. Then run `./scripts/db-supabase.sh production apply` and confirm the exact production project ref.
4. Run `./scripts/deploy-supabase.sh production` to deploy the four Edge Functions. Configure production-only Edge secrets, Auth URL settings, private Storage, email delivery, Vercel variables, and admin accounts separately; these scripts do **not** configure those.
5. Test authentication, company/team assessments, private report upload/download, client isolation, notification delivery and submission workflow on production before handover.

## Migration history caution

Staging's first clean schema migration was applied through SQL Editor and then marked applied using migration repair. **Do not mark any migration applied on the new production project unless the actual SQL has already been executed there.** These scripts never run migration repair or reset the database.

## Git safety

```bash
git branch --show-current
git status --short
```

The scripts are designed for manual interactive releases, not unattended CI. For fully automated releases, use protected GitHub environments with explicit environment approvals and credentials scoped to each project.
