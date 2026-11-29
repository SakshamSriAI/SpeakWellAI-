# SpeakWellAI Database Setup (Phase 2)

This document describes the Supabase PostgreSQL schema, Row Level Security (RLS) model, migration workflow, and guest-to-authenticated session continuity for SpeakWellAI.

## 1. Tables and Relationships

```mermaid
erDiagram
  AUTH_USERS ||--o| PROFILES : "1:1 (id)"
  AUTH_USERS ||--o{ PRACTICE_SESSIONS : "1:N (user_id)"
  PRACTICE_SESSIONS ||--o{ PRACTICE_ATTEMPTS : "1:N (session_id, user_id)"
  PRACTICE_QUESTIONS ||--o{ PRACTICE_ATTEMPTS : "0:N (question_id)"
  PRACTICE_ATTEMPTS ||--o| SPEAKING_EVALUATIONS : "1:1 (attempt_id, user_id)"

  PROFILES {
    uuid id PK
    text display_name
    text preferred_language
    text english_proficiency_level
    timestamptz created_at
    timestamptz updated_at
  }

  PRACTICE_SESSIONS {
    uuid id PK
    uuid user_id FK
    text category
    text status
    timestamptz started_at
    timestamptz completed_at
    timestamptz created_at
    timestamptz updated_at
  }

  PRACTICE_ATTEMPTS {
    uuid id PK
    uuid session_id FK
    uuid user_id FK
    uuid question_id FK
    text prompt_text
    text transcript
    int attempt_number
    int duration_seconds
    timestamptz created_at
  }

  SPEAKING_EVALUATIONS {
    uuid id PK
    uuid attempt_id FK
    uuid user_id FK
    smallint overall_score
    smallint confidence_score
    smallint clarity_score
    smallint grammar_score
    smallint fluency_score
    smallint vocabulary_score
    text feedback_summary
    text[] strengths
    text[] improvement_suggestions
    text improved_example_response
    timestamptz created_at
  }

  PRACTICE_QUESTIONS {
    uuid id PK
    text category
    text difficulty
    text question_text
    text language
    boolean is_active
    timestamptz created_at
  }
```

### Design Notes
- **No raw audio in PostgreSQL**: `practice_attempts` stores only text prompts, transcripts, attempt ordering, and duration in seconds.
- **Composite ownership integrity**: `practice_attempts` references `practice_sessions (id, user_id)` and `speaking_evaluations` references `practice_attempts (id, user_id)`. This prevents cross-user child records even at the relational constraint level.
- **Cascading deletions**: Deleting a user in `auth.users` cascades through `profiles`, `practice_sessions`, `practice_attempts`, and `speaking_evaluations`. Deleting a `practice_questions` row sets `practice_attempts.question_id` to `NULL` (`ON DELETE SET NULL`) so user history is preserved.
- **Partial AI evaluations**: All score columns (`0–100`) and narrative fields on `speaking_evaluations` are nullable so partial evaluations can be stored safely.

## 2. Migrations

Migrations live in `supabase/migrations/` and are ordered sequentially:

1. `20261129000100_phase2_core_schema.sql` — Tables, check constraints, indexes, `set_updated_at()` triggers, and `handle_new_auth_user()` trigger on `auth.users`.
2. `20261129000200_phase2_rls_policies.sql` — Enables RLS on all 5 tables, revokes broad privileges, grants column-restricted updates, and defines ownership/read policies.
3. `20261129000300_phase2_seed_practice_questions.sql` — Idempotent seed dataset across all 6 practice categories (`technical_interview`, `hr_interview`, `college_viva`, `presentation`, `workplace_communication`, `everyday_conversation`).

### Applying Migrations to a Supabase Project

Using the Supabase CLI:
```bash
# 1. Link your local workspace to your Supabase project
supabase link --project-ref <your-project-ref>

# 2. Push migrations in order
supabase db push
```

Alternatively, run the three `.sql` files in numerical order inside **Supabase Dashboard → SQL Editor**.

## 3. Row Level Security (RLS) Behavior

- **Strict user isolation**: `profiles`, `practice_sessions`, `practice_attempts`, and `speaking_evaluations` all enable RLS and enforce `auth.uid() = id` / `auth.uid() = user_id`. There are **no** `USING (true)` policies on any user-owned table.
- **Column-level `UPDATE` restrictions**:
  - `profiles`: `authenticated` users can update only `display_name`, `preferred_language`, and `english_proficiency_level`.
  - `practice_sessions`: `authenticated` users can update only `status` and `completed_at`.
  - `practice_attempts`: `authenticated` users can update only `transcript` and `duration_seconds`.
- **Server-only evaluation writes**: `speaking_evaluations` grants `SELECT` only to `authenticated` owners. `INSERT`/`UPDATE`/`DELETE` are performed exclusively by backend services using `SUPABASE_SERVICE_ROLE_KEY` (which never leaves the server).
- **Question bank visibility**: `practice_questions` allows `SELECT` for `anon` and `authenticated` roles only when `is_active = true`.

## 4. Anonymous Guest History & Account Upgrade Continuity

1. Guest sessions are initialized via Supabase Auth (`supabase.auth.signInAnonymously()`), which issues a real `auth.users.id` UUID and assigns the Postgres `authenticated` role with `is_anonymous = true`.
2. `on_auth_user_created` automatically creates a `public.profiles` row for that UUID, and all `practice_sessions`, `practice_attempts`, and `speaking_evaluations` are keyed by that same `user_id`.
3. When a guest later upgrades to a permanent account (`supabase.auth.updateUser(...)` or `supabase.auth.linkIdentity(...)`), Supabase Auth preserves the exact same `auth.users.id`, so all historical sessions, attempts, and evaluations remain accessible under RLS without migrating rows.

## 5. Remaining Manual Supabase Dashboard Setup

1. Ensure **Allow anonymous sign-ins** is enabled under **Authentication → Providers / Settings**.
2. Apply the migrations in `supabase/migrations/` (`supabase db push` or SQL Editor).
3. Populate `.env.local` from `.env.example` with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
