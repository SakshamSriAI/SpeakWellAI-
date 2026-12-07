import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PRACTICE_CATEGORIES } from "@/types/database";

const MIGRATIONS_DIR = path.resolve(process.cwd(), "supabase/migrations");

function readMigration(filename: string): string {
  return fs.readFileSync(path.join(MIGRATIONS_DIR, filename), "utf8");
}

describe("Phase 2 SQL migrations consistency and security", () => {
  it("contains ordered Phase 2 schema, RLS, and seed migration files", () => {
    const files = fs.readdirSync(MIGRATIONS_DIR).sort();
    expect(files).toEqual([
      "20261129000100_phase2_core_schema.sql",
      "20261129000200_phase2_rls_policies.sql",
      "20261129000300_phase2_seed_practice_questions.sql",
      "20261129000400_phase3_attempt_language.sql",
      "20261129000500_phase6_service_role_grants.sql",
      "20261129000600_phase7_session_difficulty.sql",
      "20261129000700_phase8_profile_preferences.sql",
      "20261129000800_phase9_attempt_live_insights.sql",
      "20261129000900_phase10_revoke_client_live_insights_update.sql",
      "20261205000100_phase11_profile_onboarding_fields.sql",
      "20261207000100_phase12_personalized_onboarding.sql",
      "20261207000200_phase13_security_hardening.sql",
    ]);
  });

  it("defines Phase 12 personalized onboarding columns and column-level update grants", () => {
    const phase12Sql = readMigration("20261207000100_phase12_personalized_onboarding.sql");
    expect(phase12Sql).toContain("profession text null");
    expect(phase12Sql).toContain("custom_profession text null");
    expect(phase12Sql).toContain("onboarding_followup_qa jsonb not null default '[]'::jsonb");
    expect(phase12Sql).toContain("communication_challenges text[] not null default '{}'");
    expect(phase12Sql).toContain("personalized_summary text null");
    expect(phase12Sql).toContain("tutorial_completed boolean not null default false");
    expect(phase12Sql).toContain("grant update (");
  });

  it("defines speaking_goals and onboarding_completed with max-10 check and column-level update grants", () => {
    const onboardingSql = readMigration("20261205000100_phase11_profile_onboarding_fields.sql");
    expect(onboardingSql).toContain("speaking_goals text[] not null default '{}'");
    expect(onboardingSql).toContain("onboarding_completed boolean not null default false");
    expect(onboardingSql).toContain("cardinality(speaking_goals) <= 10");
    expect(onboardingSql).toContain("grant update (speaking_goals, onboarding_completed)");
  });

  it("defines all 5 core tables, composite ownership FKs, score checks, and updated_at triggers", () => {
    const schemaSql = readMigration("20261129000100_phase2_core_schema.sql");

    for (const table of [
      "public.profiles",
      "public.practice_questions",
      "public.practice_sessions",
      "public.practice_attempts",
      "public.speaking_evaluations",
    ]) {
      expect(schemaSql).toContain(`create table if not exists ${table}`);
    }

    for (const category of PRACTICE_CATEGORIES) {
      expect(schemaSql).toContain(`'${category}'`);
    }

    expect(schemaSql).toContain("between 0 and 100");
    expect(schemaSql).toContain("duration_seconds >= 0 and duration_seconds <= 3600");
    expect(schemaSql).toContain("practice_attempts_session_user_fk");
    expect(schemaSql).toContain("speaking_evaluations_attempt_user_fk");
    expect(schemaSql).toContain("trg_profiles_set_updated_at");
    expect(schemaSql).toContain("trg_practice_sessions_set_updated_at");
    expect(schemaSql).toContain("on_auth_user_created");
    expect(schemaSql).not.toMatch(/audio_url|audio_blob|bytea/i);
  });

  it("enables RLS on every table, restricts update columns, and avoids broad USING (true) policies", () => {
    const rlsSql = readMigration("20261129000200_phase2_rls_policies.sql");

    for (const table of [
      "public.profiles",
      "public.practice_sessions",
      "public.practice_attempts",
      "public.speaking_evaluations",
      "public.practice_questions",
    ]) {
      expect(rlsSql).toContain(`alter table ${table} enable row level security`);
    }

    expect(rlsSql.toLowerCase()).not.toContain("using (true)");
    expect(rlsSql).toContain("using (auth.uid() = id)");
    expect(rlsSql).toContain("using (auth.uid() = user_id)");
    expect(rlsSql).toContain("using (is_active = true)");
    expect(rlsSql).toContain("grant update (display_name, preferred_language, english_proficiency_level)");
    expect(rlsSql).toContain("grant update (status, completed_at)");
    expect(rlsSql).toContain("grant update (transcript, duration_seconds)");
    expect(rlsSql).toContain("grant select on public.speaking_evaluations to authenticated");
    expect(rlsSql).not.toContain("for insert\n  on public.speaking_evaluations");
  });

  it("seeds all 6 practice categories idempotently", () => {
    const seedSql = readMigration("20261129000300_phase2_seed_practice_questions.sql");

    for (const category of PRACTICE_CATEGORIES) {
      expect(seedSql).toContain(`'${category}'`);
    }
    expect(seedSql.toLowerCase()).toContain("on conflict (id) do nothing");
  });
});
