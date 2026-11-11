-- TSG Business Improvement Studio: CLEAN, FRESH-INSTALL-ONLY FINAL SCHEMA
-- Generated from the complete 31-migration archive replayed on a clean PostgreSQL engine.
-- Contains only FINAL objects: no old function versions, no demo users or customer data.
-- WARNING: DO NOT apply this baseline to a Supabase project that already ran the old migrations.
-- On an existing project, create a replacement empty project or use a properly tested remote reset.
-- Supabase-managed schemas auth/storage are NOT recreated. Requires a genuine Supabase project.
BEGIN;
CREATE SCHEMA IF NOT EXISTS private;

CREATE TABLE "public"."assessment_blueprint_edit_history" (
  "id" bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  "assessment_id" uuid NOT NULL,
  "revision" integer NOT NULL,
  "recommendation_id" text NOT NULL,
  "previous_edit" jsonb,
  "new_edit" jsonb NOT NULL,
  "edited_by" uuid NOT NULL,
  "edited_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "public"."assessment_blueprint_edits" (
  "assessment_id" uuid NOT NULL,
  "edits" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "revision" integer DEFAULT 0 NOT NULL,
  "updated_by" uuid,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "public"."assessment_domains" (
  "id" text NOT NULL,
  "label" text NOT NULL,
  "description" text DEFAULT ''::text NOT NULL,
  "position" integer DEFAULT 0 NOT NULL,
  "active" boolean DEFAULT true NOT NULL
);

CREATE TABLE "public"."assessment_notifications" (
  "assessment_id" uuid NOT NULL,
  "kind" text NOT NULL,
  "status" text DEFAULT 'pending'::text NOT NULL,
  "attempts" integer DEFAULT 0 NOT NULL,
  "last_error" text,
  "sent_at" timestamp with time zone,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "public"."assessments" (
  "id" uuid NOT NULL,
  "owner_id" uuid DEFAULT auth.uid() NOT NULL,
  "stage" text DEFAULT 'draft'::text NOT NULL,
  "data" jsonb NOT NULL,
  "delivery_status" text DEFAULT 'not_sent'::text NOT NULL,
  "delivery_id" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "review_status" text DEFAULT 'pending'::text NOT NULL,
  "review_released_at" timestamp with time zone,
  "review_released_by" uuid
);

CREATE TABLE "public"."client_assessment_scopes" (
  "owner_id" uuid NOT NULL,
  "domain_ids" text[] NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_by" uuid,
  "question_limits" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "question_ids" jsonb DEFAULT '{}'::jsonb NOT NULL
);

CREATE TABLE "public"."client_organizations" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "industry" text DEFAULT ''::text NOT NULL,
  "created_by" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "public"."client_password_reset_events" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "client_id" uuid,
  "administrator_id" uuid,
  "status" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "completed_at" timestamp with time zone
);

CREATE TABLE "public"."global_benchmark_observations" (
  "id" bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  "provider" text NOT NULL,
  "metric_key" text NOT NULL,
  "metric_label" text NOT NULL,
  "geographic_code" text NOT NULL,
  "geographic_label" text NOT NULL,
  "domain_id" text NOT NULL,
  "mapping_note" text NOT NULL,
  "measurement_unit" text NOT NULL,
  "observation_period" text NOT NULL,
  "observation_value" numeric NOT NULL,
  "source_url" text NOT NULL,
  "source_period_date" date,
  "source_published_at" timestamp with time zone,
  "first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
  "last_verified_at" timestamp with time zone DEFAULT now() NOT NULL,
  "last_changed_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "public"."global_benchmark_refresh_runs" (
  "id" bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  "requested_by" text NOT NULL,
  "started_at" timestamp with time zone DEFAULT now() NOT NULL,
  "completed_at" timestamp with time zone,
  "status" text DEFAULT 'running'::text NOT NULL,
  "imported_count" integer DEFAULT 0 NOT NULL,
  "details" jsonb DEFAULT '{}'::jsonb NOT NULL
);

CREATE TABLE "public"."global_benchmark_settings" (
  "id" boolean DEFAULT true NOT NULL,
  "enabled" boolean DEFAULT false NOT NULL,
  "frequency" text DEFAULT 'weekly'::text NOT NULL,
  "world_bank_enabled" boolean DEFAULT true NOT NULL,
  "bls_enabled" boolean DEFAULT true NOT NULL,
  "oecd_enabled" boolean DEFAULT false NOT NULL,
  "last_attempt_at" timestamp with time zone,
  "last_success_at" timestamp with time zone,
  "last_error" text,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "public"."initial_consultation_audit" (
  "id" bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  "consultation_id" uuid NOT NULL,
  "item_id" uuid,
  "actor_id" uuid NOT NULL,
  "changed_at" timestamp with time zone DEFAULT now() NOT NULL,
  "action" text NOT NULL,
  "before_values" jsonb,
  "after_values" jsonb NOT NULL
);

CREATE TABLE "public"."initial_consultation_items" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "consultation_id" uuid NOT NULL,
  "position" integer NOT NULL,
  "source_row" integer NOT NULL,
  "question_ref" text DEFAULT ''::text NOT NULL,
  "question_text" text NOT NULL,
  "original_answer" text DEFAULT ''::text NOT NULL,
  "topic" text DEFAULT ''::text NOT NULL,
  "imported_notes" text DEFAULT ''::text NOT NULL,
  "consultant_remarks" text DEFAULT ''::text NOT NULL,
  "consultant_score" smallint,
  "review_status" text DEFAULT 'pending'::text NOT NULL,
  "reviewed_by" uuid,
  "reviewed_at" timestamp with time zone,
  "revision" integer DEFAULT 1 NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "public"."initial_consultations" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "client_user_id" uuid NOT NULL,
  "original_username" text NOT NULL,
  "original_client_name" text NOT NULL,
  "original_organization_name" text DEFAULT ''::text NOT NULL,
  "industry" text DEFAULT ''::text NOT NULL,
  "title" text NOT NULL,
  "consultation_date" date NOT NULL,
  "source_filename" text NOT NULL,
  "source_worksheet" text NOT NULL,
  "header_row" integer NOT NULL,
  "column_mapping" jsonb NOT NULL,
  "source_digest" text NOT NULL,
  "status" text DEFAULT 'imported'::text NOT NULL,
  "observations" text DEFAULT ''::text NOT NULL,
  "created_by" uuid NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "reviewed_by" uuid,
  "reviewed_at" timestamp with time zone,
  "revision" integer DEFAULT 1 NOT NULL,
  "item_count" integer NOT NULL,
  "answered_count" integer DEFAULT 0 NOT NULL,
  "reviewed_count" integer DEFAULT 0 NOT NULL,
  "scored_count" integer DEFAULT 0 NOT NULL,
  "average_score" numeric
);

CREATE TABLE "public"."master_data_objects" (
  "id" text NOT NULL,
  "domain_id" text NOT NULL,
  "category_id" text NOT NULL,
  "name" text NOT NULL,
  "description" text DEFAULT ''::text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "public"."organization_assessment_cycles" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL,
  "title" text NOT NULL,
  "status" text DEFAULT 'open'::text NOT NULL,
  "final_assessment_id" uuid,
  "submitted_at" timestamp with time zone,
  "submitted_by" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "public"."organization_assessment_sections" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "cycle_id" uuid NOT NULL,
  "owner_id" uuid NOT NULL,
  "domain_id" text NOT NULL,
  "question_snapshot" jsonb NOT NULL,
  "answers" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "status" text DEFAULT 'draft'::text NOT NULL,
  "submitted_at" timestamp with time zone,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "public"."organization_authorizations" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL,
  "authorized_by" uuid NOT NULL,
  "authorized_at" timestamp with time zone DEFAULT now() NOT NULL,
  "notice_version" text NOT NULL
);

CREATE TABLE "public"."organization_memberships" (
  "organization_id" uuid NOT NULL,
  "user_id" uuid NOT NULL,
  "member_role" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "public"."organization_profiles" (
  "owner_id" uuid NOT NULL,
  "data" jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "public"."process_catalog" (
  "id" text NOT NULL,
  "type_id" text NOT NULL,
  "parent_id" text,
  "name" text NOT NULL,
  "description" text DEFAULT ''::text NOT NULL,
  "example" text DEFAULT ''::text NOT NULL
);

CREATE TABLE "public"."process_types" (
  "id" text NOT NULL,
  "name" text NOT NULL,
  "description" text DEFAULT ''::text NOT NULL
);

CREATE TABLE "public"."profiles" (
  "id" uuid NOT NULL,
  "email" text NOT NULL,
  "display_name" text DEFAULT 'Client'::text NOT NULL,
  "role" text DEFAULT 'client'::text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "username" text,
  "first_name" text,
  "last_name" text
);

CREATE TABLE "public"."question_bank" (
  "id" text NOT NULL,
  "content" jsonb NOT NULL,
  "position" integer NOT NULL,
  "active" boolean DEFAULT true NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "public"."question_classification_options" (
  "kind" text NOT NULL,
  "id" text NOT NULL,
  "label" text NOT NULL,
  "description" text DEFAULT ''::text NOT NULL,
  "position" integer DEFAULT 0 NOT NULL
);

CREATE TABLE "public"."report_deliveries" (
  "assessment_id" uuid NOT NULL,
  "owner_id" uuid NOT NULL,
  "status" text NOT NULL,
  "provider_id" text,
  "error" text,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE "public"."reports" (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "assessment_id" uuid NOT NULL,
  "owner_id" uuid NOT NULL,
  "storage_path" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "blueprint_revision" integer DEFAULT '-1'::integer NOT NULL,
  "consultant_reviewed_pdf" boolean DEFAULT false NOT NULL
);

-- FINAL database functions (including trigger helpers and RPCs).

CREATE OR REPLACE FUNCTION private.account_active(p_user_id uuid DEFAULT auth.uid())
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS(
    SELECT 1 FROM public.profiles p JOIN auth.users u ON u.id=p.id
    WHERE p.id=p_user_id AND p.is_active
      AND coalesce(u.raw_app_meta_data->>'tsg_password_reset_required','false') <> 'true'
  );
$function$
;

CREATE OR REPLACE FUNCTION private.create_profile()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  insert into public.profiles(id,email,display_name,role)
  values(new.id,coalesce(new.email,''),coalesce(nullif(new.raw_user_meta_data->>'display_name',''),new.email,'Client'),'client')
  on conflict(id) do nothing;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.enforce_new_business_assessment()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF tg_op='INSERT' THEN
    IF new.data->>'type' IS DISTINCT FROM 'detailed' THEN RAISE EXCEPTION 'New assessments must use the full Business Assessment'; END IF;
    IF EXISTS(SELECT 1 FROM jsonb_array_elements(new.data->'questionSnapshot') q GROUP BY q->>'id' HAVING count(*)>1) THEN
      RAISE EXCEPTION 'Assessment snapshot cannot contain duplicate question IDs';
    END IF;
  ELSIF new.data->>'type' IS DISTINCT FROM old.data->>'type' THEN
    RAISE EXCEPTION 'Historical assessment type cannot be changed';
  END IF;
  RETURN new;
END;
$function$
;

CREATE OR REPLACE FUNCTION private.enqueue_assessment_emails()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.stage = 'submitted' THEN
      INSERT INTO public.assessment_notifications (assessment_id,kind)
      VALUES (NEW.id,'client_receipt'),(NEW.id,'admin_submission')
      ON CONFLICT DO NOTHING;
      IF NEW.review_status = 'ready' THEN
        INSERT INTO public.assessment_notifications (assessment_id,kind)
        VALUES (NEW.id,'client_findings_ready') ON CONFLICT DO NOTHING;
      END IF;
    END IF;
  ELSE
    IF OLD.stage IS DISTINCT FROM 'submitted' AND NEW.stage = 'submitted' THEN
      INSERT INTO public.assessment_notifications (assessment_id,kind)
      VALUES (NEW.id,'client_receipt'),(NEW.id,'admin_submission')
      ON CONFLICT DO NOTHING;
    END IF;
    IF OLD.review_status IS DISTINCT FROM 'ready' AND NEW.review_status = 'ready' AND NEW.stage = 'submitted' THEN
      INSERT INTO public.assessment_notifications (assessment_id,kind)
      VALUES (NEW.id,'client_findings_ready') ON CONFLICT DO NOTHING;
    END IF;
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION private.guard_assessment_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if new.owner_id is distinct from old.owner_id then
    raise exception 'Assessment ownership cannot be changed';
  end if;
  if old.stage = 'submitted' and not (private.is_admin() or current_setting('request.jwt.claim.role',true) = 'service_role') then
    raise exception 'Submitted assessments are immutable';
  end if;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.guard_company_assessment_delete()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
 IF EXISTS(SELECT 1 FROM public.organization_assessment_cycles c WHERE c.final_assessment_id=OLD.id)
   THEN RAISE EXCEPTION 'Company reports are retained; contact TSG for an authorized correction';END IF;
 RETURN OLD;
END;
$function$
;

CREATE OR REPLACE FUNCTION private.guard_new_assessment_scope()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE expected text[]; got text[]; actual_questions integer; configured_limits jsonb:='{}'::jsonb; configured_ids jsonb:='{}'::jsonb;
  expected_ids text[];submitted_ids text[];
BEGIN
  IF TG_OP='UPDATE' THEN
    -- Linking an existing client to a company must never allow an old draft
    -- to produce an independent department report. Historical submitted rows stay intact.
    IF OLD.stage='draft' AND NEW.stage='submitted' AND EXISTS(
        SELECT 1 FROM public.organization_memberships WHERE user_id=NEW.owner_id) THEN
      RAISE EXCEPTION 'Company members submit department sections through the company workspace';END IF;
    IF NEW.data->'questionSnapshot' IS DISTINCT FROM OLD.data->'questionSnapshot'
      OR NEW.data->'selectedDomains' IS DISTINCT FROM OLD.data->'selectedDomains' THEN
      IF NOT private.is_admin() AND current_setting('request.jwt.claim.role',true)<>'service_role' THEN
        RAISE EXCEPTION 'Assessment question scope cannot be modified after creation';END IF;
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.data ? 'organizationCycleId' THEN
    IF EXISTS(SELECT 1 FROM public.organization_assessment_cycles c
       JOIN public.organization_memberships m ON m.organization_id=c.organization_id AND m.member_role='company_admin'
       WHERE c.id::text=NEW.data->>'organizationCycleId' AND c.status='submitted'
       AND c.final_assessment_id=NEW.id AND m.user_id=NEW.owner_id
       AND c.organization_id::text=NEW.data->>'organizationId') THEN RETURN NEW; END IF;
    RAISE EXCEPTION 'Unauthorized organization assessment';
  END IF;
  IF EXISTS(SELECT 1 FROM public.organization_memberships WHERE user_id=NEW.owner_id) THEN
    RAISE EXCEPTION 'Company members must use assigned organization assessment sections';END IF;
  IF private.is_admin() OR current_setting('request.jwt.claim.role',true)='service_role' THEN RETURN NEW;END IF;
  SELECT s.domain_ids,s.question_limits,s.question_ids INTO expected,configured_limits,configured_ids FROM public.client_assessment_scopes s WHERE s.owner_id=NEW.owner_id;
  IF expected IS NULL THEN
    SELECT array_agg(id ORDER BY position,id) INTO expected FROM public.assessment_domains WHERE active;
    configured_limits:='{}'::jsonb;
    configured_ids:='{}'::jsonb;
  END IF;
  SELECT array_agg(value ORDER BY value) INTO got FROM jsonb_array_elements_text(coalesce(NEW.data->'selectedDomains','[]'::jsonb)) value;
  IF got IS NULL OR got<>ARRAY(SELECT unnest(expected) ORDER BY 1) THEN RAISE EXCEPTION 'Assessment areas do not match consultant configuration';END IF;
  IF jsonb_typeof(NEW.data->'questionSnapshot')<>'array' THEN RAISE EXCEPTION 'Question snapshot is required';END IF;
  SELECT count(*),array_agg(q->>'id' ORDER BY q->>'id') INTO actual_questions,submitted_ids FROM jsonb_array_elements(NEW.data->'questionSnapshot') q;
  IF actual_questions=0 THEN RAISE EXCEPTION 'At least one question is required';END IF;
  IF NEW.data->>'type'='detailed' THEN
    WITH published AS (
      SELECT b.id,b.content->>'domain' AS area,
        row_number() OVER (PARTITION BY b.content->>'domain' ORDER BY b.position,b.id) AS ordinal,
        count(*) OVER (PARTITION BY b.content->>'domain') AS available
      FROM public.question_bank b WHERE b.active AND b.content->>'domain'=ANY(expected) AND b.content->>'detailedAssessment'='true'
    ),budgets AS (
      SELECT area,available,LEAST(available,coalesce((configured_limits->>area)::integer,available)) AS target
      FROM published GROUP BY area,available
    ),sampled AS (
      SELECT p.id FROM budgets budget CROSS JOIN LATERAL generate_series(0,budget.target-1) pick(slot)
      JOIN published p ON p.area=budget.area AND p.ordinal=floor(((pick.slot::numeric+0.5)*budget.available)/budget.target)::bigint+1
      WHERE NOT (configured_ids ? budget.area)
    ), explicit AS (
      SELECT choice.id FROM jsonb_each(configured_ids) domain_ids
      CROSS JOIN LATERAL jsonb_array_elements_text(domain_ids.value) choice(id)
    ), all_expected AS (
      SELECT id FROM sampled UNION ALL SELECT id FROM explicit
    ) SELECT array_agg(id ORDER BY id) INTO expected_ids FROM all_expected;
  ELSE
    SELECT array_agg(b.id ORDER BY b.id) INTO expected_ids FROM public.question_bank b WHERE b.active
      AND b.content->>'domain'=ANY(expected) AND b.content->>'quickAssessment'='true';
  END IF;
  -- A question retired after the administrator configured a manual selection
  -- must not silently remain available for a newly created assessment.
  IF EXISTS(
    SELECT 1 FROM jsonb_each(configured_ids) settings
    CROSS JOIN LATERAL jsonb_array_elements_text(settings.value) choice(id)
    LEFT JOIN public.question_bank b ON b.id=choice.id
      AND b.active AND b.content->>'domain'=settings.key
      AND b.content->>'detailedAssessment'='true'
    WHERE b.id IS NULL
  ) THEN RAISE EXCEPTION 'Manual assessment choices include a retired or unavailable question. Ask TSG to update the configuration';END IF;
  IF submitted_ids IS DISTINCT FROM expected_ids THEN RAISE EXCEPTION 'Assessment snapshot does not match consultant-configured questions';END IF;
  IF EXISTS(
    SELECT 1 FROM jsonb_array_elements(NEW.data->'questionSnapshot') q
    CROSS JOIN LATERAL jsonb_array_elements(coalesce(q->'conditionalRules','[]'::jsonb)) rule
    WHERE configured_ids ? (q->>'domain')
      AND NOT ((rule->>'questionId')=ANY(submitted_ids))
  ) THEN RAISE EXCEPTION 'A manually chosen question is missing a conditional prerequisite';END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(NEW.data->'questionSnapshot') q JOIN public.question_bank b ON b.id=q->>'id'
    WHERE q IS DISTINCT FROM b.content) THEN RAISE EXCEPTION 'Assessment question definitions must match the published question bank';END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION private.guard_reviewed_report_index()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE a public.assessments%ROWTYPE;
BEGIN
  SELECT * INTO a FROM public.assessments WHERE id=NEW.assessment_id FOR UPDATE;
  IF NOT FOUND OR a.stage<>'submitted' OR a.owner_id<>NEW.owner_id THEN
    RAISE EXCEPTION 'Report must belong to a submitted assessment';END IF;
  IF a.review_status='ready' THEN
    RAISE EXCEPTION 'Withdraw release before replacing a published report';END IF;
  IF TG_OP='UPDATE' AND OLD.assessment_id<>NEW.assessment_id THEN
    RAISE EXCEPTION 'The report assessment identity cannot be changed';END IF;
  RETURN NEW;
END;$function$
;

CREATE OR REPLACE FUNCTION private.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS(SELECT 1 FROM public.profiles p
    WHERE p.id=(SELECT auth.uid()) AND p.role='admin' AND p.is_active);
$function$
;

CREATE OR REPLACE FUNCTION private.is_company_admin(p_organization uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS(SELECT 1 FROM public.organization_memberships m JOIN public.profiles p ON p.id=m.user_id
    WHERE m.organization_id=p_organization AND m.user_id=(SELECT auth.uid()) AND m.member_role='company_admin' AND p.is_active);
$function$
;

CREATE OR REPLACE FUNCTION private.is_company_member(p_organization uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS(SELECT 1 FROM public.organization_memberships m JOIN public.profiles p ON p.id=m.user_id
    WHERE m.organization_id=p_organization AND m.user_id=(SELECT auth.uid()) AND p.is_active);
$function$
;

CREATE OR REPLACE FUNCTION private.preserve_global_observation_audit()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  new.first_seen_at:=old.first_seen_at;
  if new.observation_value is not distinct from old.observation_value
     and new.measurement_unit is not distinct from old.measurement_unit
     and new.source_url is not distinct from old.source_url then
    new.last_changed_at:=old.last_changed_at;
  else
    new.last_changed_at:=now();
  end if;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.require_studio_admin()
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_admin() THEN
    RAISE EXCEPTION 'Active administrator access required' USING errcode='42501';
  END IF;
END;
$function$
;

CREATE OR REPLACE FUNCTION private.validate_assessment_scope()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  configured_domain text;
  requested jsonb;
  available integer;
  selected_count integer;
  valid_count integer;
  unique_count integer;
BEGIN
  IF EXISTS(SELECT 1 FROM unnest(NEW.domain_ids) d WHERE NOT EXISTS(
    SELECT 1 FROM public.assessment_domains a WHERE a.id=d AND a.active)) THEN
    RAISE EXCEPTION 'Scope contains an unknown or inactive assessment domain';
  END IF;
  IF cardinality(ARRAY(SELECT DISTINCT unnest(NEW.domain_ids))) <> cardinality(NEW.domain_ids) THEN
    RAISE EXCEPTION 'Assessment domains must not be duplicated';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=NEW.owner_id AND p.role='client') THEN
    RAISE EXCEPTION 'Assessment scope can only be assigned to a client account';
  END IF;
  -- Domain-archive routines remove assigned domains from existing client scopes.
  -- Automatically retire limits for domains that *were* assigned and are now
  -- removed; do not allow new arbitrary keys for never-assigned domains.
  IF TG_OP='UPDATE' THEN
    FOR configured_domain IN SELECT key FROM jsonb_object_keys(NEW.question_limits) key
      WHERE key=ANY(OLD.domain_ids) AND NOT (key=ANY(NEW.domain_ids)) LOOP
      NEW.question_limits := NEW.question_limits-configured_domain;
    END LOOP;
  END IF;
  FOR configured_domain,requested IN SELECT key,value FROM jsonb_each(NEW.question_limits) LOOP
    IF NOT (configured_domain=ANY(NEW.domain_ids)) THEN
      RAISE EXCEPTION 'Question count specified for an unassigned assessment domain';
    END IF;
    IF jsonb_typeof(requested)<>'number' OR requested::text !~ '^[1-9][0-9]*$'
       OR length(requested::text)>8 THEN
      RAISE EXCEPTION 'Question counts must be positive whole numbers';
    END IF;
    SELECT count(*) INTO available FROM public.question_bank q
      WHERE q.active AND q.content->>'domain'=configured_domain
      AND q.content->>'detailedAssessment'='true';
    IF (requested::text)::integer > available THEN
      RAISE EXCEPTION 'Question count exceeds published questions in %',configured_domain;
    END IF;
  END LOOP;
  -- Retiring an assigned domain also retires its explicit question choices.
  IF TG_OP='UPDATE' THEN
    FOR configured_domain IN SELECT key FROM jsonb_object_keys(NEW.question_ids) key
      WHERE key=ANY(OLD.domain_ids) AND NOT (key=ANY(NEW.domain_ids)) LOOP
      NEW.question_ids := NEW.question_ids-configured_domain;
    END LOOP;
  END IF;
  FOR configured_domain,requested IN SELECT key,value FROM jsonb_each(NEW.question_ids) LOOP
    IF NOT configured_domain=ANY(NEW.domain_ids) THEN
      RAISE EXCEPTION 'Manual questions belong to an unassigned assessment domain';
    END IF;
    IF jsonb_typeof(requested)<>'array' OR jsonb_array_length(requested)=0 OR
       EXISTS(SELECT 1 FROM jsonb_array_elements(requested) entry WHERE jsonb_typeof(entry.value)<>'string') THEN
      RAISE EXCEPTION 'Manual question choices must be a nonempty array of IDs';
    END IF;
    SELECT count(*),count(DISTINCT id) INTO selected_count,unique_count
      FROM jsonb_array_elements_text(requested) id;
    SELECT count(*) INTO valid_count FROM public.question_bank q
      WHERE q.id IN (SELECT jsonb_array_elements_text(requested))
        AND q.active AND q.content->>'domain'=configured_domain
        AND q.content->>'detailedAssessment'='true';
    IF selected_count<>unique_count OR selected_count<>valid_count THEN
      RAISE EXCEPTION 'Manual questions must be unique, active and published in their assigned domain';
    END IF;
    IF NEW.question_limits ? configured_domain AND
       selected_count<>(NEW.question_limits->>configured_domain)::integer THEN
      RAISE EXCEPTION 'Manual questions must match the configured question count';
    END IF;
  END LOOP;
  NEW.updated_at=now();NEW.updated_by=auth.uid();RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION private.validate_process_catalog()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare parent_row public.process_catalog%rowtype;
begin
 if new.parent_id is not null then
   select * into parent_row from public.process_catalog where id=new.parent_id;
   if parent_row.id is null or parent_row.type_id<>new.type_id or parent_row.parent_id is not null then
     raise exception 'Subprocess parent must be a root process in the same process type';
   end if;
 end if;
 return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.validate_question_classification()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare q jsonb; process_row public.process_catalog%rowtype; sub_row public.process_catalog%rowtype;
begin
 q:=new.content;
 if not exists(select 1 from public.assessment_domains where id=q->>'domain' and active) then
   raise exception 'Unknown or inactive assessment domain';
 end if;
 if q ? 'processCategoryId' then
   select * into process_row from public.process_catalog where id=q->>'processCategoryId';
   if process_row.id is null or process_row.parent_id is not null or process_row.type_id<>q->>'processTypeId' then
     raise exception 'Process category must belong to the specified process type';
   end if;
   if q ? 'subprocessId' then
     select * into sub_row from public.process_catalog where id=q->>'subprocessId';
     if sub_row.id is null or sub_row.parent_id<>process_row.id then
       raise exception 'Subprocess must belong to the selected process category';
     end if;
   end if;
 elsif tg_op='INSERT' then
   raise exception 'New questions require a process category';
 end if;
 return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.validate_tsg_master_data_catalog()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE category public.process_catalog%rowtype;
BEGIN
  SELECT * INTO category FROM public.process_catalog WHERE id=new.category_id;
  IF category.id IS NULL OR category.parent_id IS NOT NULL
     OR NOT EXISTS (SELECT 1 FROM public.assessment_domains WHERE id=new.domain_id AND active)
     OR (new.domain_id='finance' AND new.category_id NOT LIKE 'tsg-fin-md-area-%') THEN
    RAISE EXCEPTION 'Data Object requires an active domain and a valid root Master Data Area';
  END IF;
  RETURN new;
END;
$function$
;

CREATE OR REPLACE FUNCTION private.validate_tsg_master_data_object()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE obj public.master_data_objects%rowtype;
BEGIN
  IF NULLIF(new.content->>'dataObjectId','') IS NOT NULL THEN
    SELECT * INTO obj FROM public.master_data_objects WHERE id=new.content->>'dataObjectId';
    IF obj.id IS NULL OR obj.domain_id IS DISTINCT FROM new.content->>'domain'
       OR obj.category_id IS DISTINCT FROM new.content->>'processCategoryId'
       OR new.content->>'domainElementId' IS DISTINCT FROM 'master-data'
       OR obj.name IS DISTINCT FROM new.content->>'dataObjectName' THEN
      RAISE EXCEPTION 'Data Object must match the selected Master Data Area and frozen label';
    END IF;
  ELSIF tg_op='INSERT' AND new.content->>'domain' IN ('finance','sales-distribution','materials-management')
       AND new.content->>'domainElementId'='master-data' THEN
    RAISE EXCEPTION 'New Finance, Sales or Materials Master Data questions require a Data Object';
  END IF;
  RETURN new;
END;
$function$
;

CREATE OR REPLACE FUNCTION private.validate_tsg_question_elements()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE q jsonb;
BEGIN
  q:=new.content;
  IF tg_op='INSERT' AND NULLIF(q->>'domainElementId','') IS NULL THEN
    RAISE EXCEPTION 'New questions require a Domain Element';
  END IF;
  IF NULLIF(q->>'domainElementId','') IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.question_classification_options opt
    WHERE opt.kind='domain_element' AND opt.id=q->>'domainElementId'
  ) THEN
    RAISE EXCEPTION 'Unknown Domain Element';
  END IF;
  IF NULLIF(q->>'transformationElementId','') IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.question_classification_options opt
    WHERE opt.kind='change_element' AND opt.id=q->>'transformationElementId'
  ) THEN
    RAISE EXCEPTION 'Unknown Transformation / Change Element';
  END IF;
  RETURN new;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.add_organization_member(p_organization uuid, p_user uuid, p_role text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT private.is_admin() OR NOT private.account_active() THEN RAISE EXCEPTION 'TSG administrator required' USING ERRCODE='42501'; END IF;
  IF p_role NOT IN ('company_admin','contributor') THEN RAISE EXCEPTION 'Invalid company role';END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id=p_user AND role='client') THEN RAISE EXCEPTION 'An active client account is required';END IF;
  IF EXISTS (SELECT 1 FROM public.organization_memberships WHERE user_id=p_user AND organization_id<>p_organization) THEN
    RAISE EXCEPTION 'This account already belongs to another organization'; END IF;
  IF EXISTS(SELECT 1 FROM public.organization_memberships WHERE organization_id=p_organization AND user_id=p_user AND member_role<>p_role) THEN
    RAISE EXCEPTION 'Changing an existing company role requires a separate controlled transfer';END IF;
  IF EXISTS (SELECT 1 FROM public.organization_assessment_sections s JOIN public.organization_assessment_cycles c ON c.id=s.cycle_id
      WHERE c.organization_id=p_organization AND s.owner_id=p_user AND s.status='submitted') THEN
    RAISE EXCEPTION 'Cannot reassign a submitted contributor'; END IF;
  INSERT INTO public.organization_memberships(organization_id,user_id,member_role)
    VALUES(p_organization,p_user,p_role) ON CONFLICT(organization_id,user_id) DO UPDATE SET member_role=EXCLUDED.member_role;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.admin_maturity_assessments(p_after uuid DEFAULT NULL::uuid, p_limit integer DEFAULT 250)
 RETURNS TABLE(id uuid, owner_id uuid, account_active boolean, review_status text, data jsonb)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM private.require_studio_admin();
  IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Page size must be 1–500'; END IF;
  RETURN QUERY SELECT a.id,a.owner_id,p.is_active,a.review_status,
    jsonb_build_object('id',a.id,'type',a.data->'type','stage','submitted','createdAt',a.data->'createdAt',
      'updatedAt',a.data->'updatedAt','submittedAt',a.data->'submittedAt','selectedDomains',a.data->'selectedDomains',
      'domainNames',a.data->'domainNames','questionBankVersion',a.data->'questionBankVersion','questionSnapshot',a.data->'questionSnapshot',
      'company',jsonb_build_object('organizationName',a.data->'company'->'organizationName','industry',a.data->'company'->'industry'),
      'answers',coalesce((SELECT jsonb_object_agg(ans.key,jsonb_build_object('value',ans.value->'value'))
        FROM jsonb_each(coalesce(a.data->'answers','{}'::jsonb)) ans),'{}'::jsonb))
  FROM public.assessments a JOIN public.profiles p ON p.id=a.owner_id
  WHERE a.stage='submitted' AND p.role='client' AND coalesce(a.data->>'isDemo','false')<>'true'
    AND (p_after IS NULL OR a.id>p_after)
  ORDER BY a.id LIMIT p_limit;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.archive_custom_assessment_domain(p_domain_id text, p_restore boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  target public.assessment_domains%rowtype;
  draft_row record;
  remaining_questions jsonb;
  remaining_domains jsonb;
  remaining_answers jsonb;
  new_data jsonb;
  removed_ids text[];
begin
  if (select auth.uid()) is null or not private.is_admin() then
    raise exception 'Only a TSG administrator can manage assessment areas' using errcode='42501';
  end if;
  if p_domain_id is null or btrim(p_domain_id) = '' then
    raise exception 'Choose an assessment area to archive or restore' using errcode='22023';
  end if;

  select * into target from public.assessment_domains
    where id=p_domain_id for update;
  if not found then
    raise exception 'Unknown assessment area: %',p_domain_id using errcode='22023';
  end if;
  if p_restore then
    if not target.active then
      update public.assessment_domains set active=true where id=p_domain_id;
    end if;
    -- Restoring an area must not silently restore retired questions or client assignments.
    -- This also applies to legacy Operations; re-publish its questions deliberately.
    return;
  end if;
  if not target.active then return; end if;

  -- A client may not be left with an empty future assessment assignment.
  if exists(
    select 1 from public.client_assessment_scopes s
    where p_domain_id=any(s.domain_ids) and cardinality(s.domain_ids)=1
  ) then
    raise exception 'Some clients are assigned only this area. Assign an alternative area to them before archiving.' using errcode='23514';
  end if;

  -- Do not invalidate live question dependencies across areas.
  if exists (
    select 1 from public.question_bank dependent
    where dependent.active and dependent.content->>'domain' <> p_domain_id
      and exists (
        select 1
        from jsonb_array_elements(coalesce(dependent.content->'conditionalRules','[]'::jsonb)) as rule(item)
        join public.question_bank source on source.id=rule.item->>'questionId'
        where source.content->>'domain'=p_domain_id and source.active
      )
  ) then
    raise exception 'Another active question depends on a question in this area. Remove its conditional dependency first.' using errcode='23514';
  end if;

  -- Prevent archiving the final published Business Assessment questions.
  if not exists (
    select 1 from public.question_bank q where q.active
      and q.content->>'domain'<>p_domain_id and q.content->>'detailedAssessment'='true'
  ) then
    raise exception 'Archiving this area would leave the Business Assessment without questions.' using errcode='23514';
  end if;

  -- Existing drafts containing other questions can safely omit the archived area.
  -- Entire single-area drafts are intentionally preserved to avoid deleting all client work.
  for draft_row in
    select id,data from public.assessments
    where stage='draft' and coalesce(data->'selectedDomains','[]'::jsonb) ? p_domain_id
    for update
  loop
    select coalesce(jsonb_agg(q.item order by q.ordinality),'[]'::jsonb)
      into remaining_questions
    from jsonb_array_elements(coalesce(draft_row.data->'questionSnapshot','[]'::jsonb))
       with ordinality as q(item,ordinality)
    where q.item->>'domain'<>p_domain_id;

    select coalesce(jsonb_agg(d.item order by d.ordinality),'[]'::jsonb)
      into remaining_domains
    from jsonb_array_elements(coalesce(draft_row.data->'selectedDomains','[]'::jsonb))
       with ordinality as d(item,ordinality)
    where d.item #>> '{}' <> p_domain_id;

    if jsonb_array_length(remaining_questions)=0 or jsonb_array_length(remaining_domains)=0 then
      continue;
    end if;

    select coalesce(array_agg(q.item->>'id'),array[]::text[]) into removed_ids
    from jsonb_array_elements(coalesce(draft_row.data->'questionSnapshot','[]'::jsonb)) q(item)
    where q.item->>'domain'=p_domain_id;

    remaining_answers := coalesce(draft_row.data->'answers','{}'::jsonb) - removed_ids;
    new_data := draft_row.data || jsonb_build_object(
      'questionSnapshot',remaining_questions,
      'selectedDomains',remaining_domains,
      'answers',remaining_answers,
      'domainNames',coalesce(draft_row.data->'domainNames','{}'::jsonb) - p_domain_id,
      'updatedAt',now()
    );
    if draft_row.data->>'lastQuestionId'=any(removed_ids) then
      new_data:=new_data-'lastQuestionId';
    end if;
    update public.assessments set data=new_data,updated_at=now() where id=draft_row.id;
  end loop;

  update public.client_assessment_scopes
     set domain_ids=array_remove(domain_ids,p_domain_id)
   where p_domain_id=any(domain_ids);

  -- Retire questions BEFORE deactivating the domain: the existing question-bank
  -- validation trigger requires the domain to remain active during question updates.
  update public.question_bank set active=false
   where active and content->>'domain'=p_domain_id;

  update public.assessment_domains set active=false where id=p_domain_id;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.assign_organization_section(p_cycle uuid, p_user uuid, p_domain text, p_question_count integer DEFAULT NULL::integer)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE result uuid; org uuid; total integer; target integer; questions jsonb;
BEGIN
  IF NOT private.is_admin() OR NOT private.account_active() THEN RAISE EXCEPTION 'TSG administrator required' USING ERRCODE='42501'; END IF;
  SELECT organization_id INTO org FROM public.organization_assessment_cycles WHERE id=p_cycle AND status='open' FOR UPDATE;
  IF org IS NULL THEN RAISE EXCEPTION 'The cycle is not open';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.organization_memberships WHERE organization_id=org AND user_id=p_user) THEN RAISE EXCEPTION 'Member does not belong to this organization';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.assessment_domains WHERE id=p_domain AND active) THEN RAISE EXCEPTION 'Assessment area is inactive';END IF;
  IF EXISTS(SELECT 1 FROM public.organization_assessment_sections WHERE cycle_id=p_cycle AND domain_id=p_domain) THEN RAISE EXCEPTION 'This domain is already assigned in this cycle'; END IF;
  SELECT count(*) INTO total FROM public.question_bank WHERE active AND content->>'domain'=p_domain AND content->>'detailedAssessment'='true';
  IF total=0 OR (p_question_count IS NOT NULL AND (p_question_count<1 OR p_question_count>total)) THEN RAISE EXCEPTION 'Question count must be within the published inventory';END IF;
  target:=coalesce(p_question_count,total);
  WITH ranked AS (
    SELECT content,row_number() OVER (ORDER BY position,id) AS ordinal
    FROM public.question_bank WHERE active AND content->>'domain'=p_domain AND content->>'detailedAssessment'='true'
  ), picks AS (
    SELECT floor(((s.slot::numeric+0.5)*total)/target)::bigint+1 AS ordinal
    FROM generate_series(0,target-1) s(slot)
  ) SELECT jsonb_agg(r.content ORDER BY r.ordinal) INTO questions FROM picks JOIN ranked r USING(ordinal);
  IF jsonb_array_length(questions)<>target THEN RAISE EXCEPTION 'Could not freeze selected questions';END IF;
  INSERT INTO public.organization_assessment_sections(cycle_id,owner_id,domain_id,question_snapshot)
    VALUES(p_cycle,p_user,p_domain,questions) RETURNING id INTO result;
  RETURN result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.assign_organization_section_selected(p_cycle uuid, p_user uuid, p_domain text, p_question_ids text[], p_question_count integer DEFAULT NULL::integer)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE result uuid; org uuid; total integer; target integer; questions jsonb;
BEGIN
  IF NOT private.is_admin() OR NOT private.account_active() THEN
    RAISE EXCEPTION 'TSG administrator required' USING ERRCODE='42501'; END IF;
  SELECT organization_id INTO org FROM public.organization_assessment_cycles
    WHERE id=p_cycle AND status='open' FOR UPDATE;
  IF org IS NULL THEN RAISE EXCEPTION 'The cycle is not open';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.organization_memberships
    WHERE organization_id=org AND user_id=p_user) THEN
    RAISE EXCEPTION 'Member does not belong to this organization';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.assessment_domains WHERE id=p_domain AND active) THEN
    RAISE EXCEPTION 'Assessment area is inactive';END IF;
  IF EXISTS(SELECT 1 FROM public.organization_assessment_sections WHERE cycle_id=p_cycle AND domain_id=p_domain) THEN
    RAISE EXCEPTION 'This domain is already assigned in this cycle';END IF;
  SELECT count(*) INTO total FROM public.question_bank
    WHERE active AND content->>'domain'=p_domain AND content->>'detailedAssessment'='true';
  target:=cardinality(p_question_ids);
  IF p_question_ids IS NULL OR target IS NULL OR target<1 OR target>total OR
     (p_question_count IS NOT NULL AND target<>p_question_count) OR
     EXISTS(SELECT 1 FROM unnest(p_question_ids) id WHERE id IS NULL OR btrim(id)='') OR
     target<>(SELECT count(DISTINCT id) FROM unnest(p_question_ids) id) THEN
    RAISE EXCEPTION 'Choose the configured number of distinct published questions';
  END IF;
  WITH chosen AS (
    SELECT b.id,b.position,b.content FROM public.question_bank b
    WHERE b.id=ANY(p_question_ids) AND b.active AND b.content->>'domain'=p_domain
      AND b.content->>'detailedAssessment'='true'
  ) SELECT jsonb_agg(content ORDER BY position,id) INTO questions FROM chosen;
  IF questions IS NULL OR jsonb_array_length(questions)<>target THEN
    RAISE EXCEPTION 'Manual selection contains an unknown, inactive or unassigned question';END IF;
  IF EXISTS(
    SELECT 1 FROM jsonb_array_elements(questions) q
    CROSS JOIN LATERAL jsonb_array_elements(coalesce(q->'conditionalRules','[]'::jsonb)) rule
    WHERE NOT (rule->>'questionId'=ANY(p_question_ids))
  ) THEN RAISE EXCEPTION 'A chosen question requires its conditional prerequisite question';END IF;
  INSERT INTO public.organization_assessment_sections(cycle_id,owner_id,domain_id,question_snapshot)
    VALUES(p_cycle,p_user,p_domain,questions) RETURNING id INTO result;
  RETURN result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.claim_assessment_notification(p_assessment_id uuid, p_kind text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_claimed boolean := false;
BEGIN
  IF (SELECT auth.role()) IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Service role required' USING ERRCODE = '42501';
  END IF;
  UPDATE public.assessment_notifications
  SET status='processing', attempts=attempts+1, last_error=NULL, updated_at=now()
  WHERE assessment_id=p_assessment_id AND kind=p_kind
    AND (status IN ('pending','failed') OR
        (status='processing' AND updated_at < now()-interval '5 minutes'))
  RETURNING true INTO v_claimed;
  RETURN COALESCE(v_claimed,false);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.claim_global_benchmark_refresh(p_scheduled boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare claimed boolean;
begin
  if current_setting('request.jwt.claim.role',true) <> 'service_role' then
    raise exception 'Backend service role required' using errcode='42501';
  end if;
  update public.global_benchmark_settings set last_attempt_at=now(),updated_at=now()
    where id=true and enabled=true
    and (last_attempt_at is null or last_attempt_at < now()-interval '60 seconds')
    and (not p_scheduled or (frequency <> 'manual' and
      (last_attempt_at is null or last_attempt_at < now() -
      (case frequency when 'daily' then interval '24 hours' else interval '7 days' end))))
    returning true into claimed;
  return coalesce(claimed,false);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.company_team_directory(p_organization uuid)
 RETURNS TABLE(user_id uuid, display_name text, member_role text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT private.is_admin() AND NOT private.is_company_admin(p_organization) THEN
    RAISE EXCEPTION 'Only authorized administrators may view the team directory' USING ERRCODE='42501';
  END IF;
  RETURN QUERY SELECT m.user_id,p.display_name,m.member_role
    FROM public.organization_memberships m JOIN public.profiles p ON p.id=m.user_id
    WHERE m.organization_id=p_organization ORDER BY m.member_role,p.display_name;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.create_client_organization(p_name text, p_industry text DEFAULT ''::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE result uuid;
BEGIN
  IF NOT private.is_admin() OR NOT private.account_active() THEN RAISE EXCEPTION 'TSG administrator required' USING ERRCODE='42501'; END IF;
  IF length(btrim(coalesce(p_name,''))) NOT BETWEEN 2 AND 120 OR length(coalesce(p_industry,''))>100 THEN RAISE EXCEPTION 'Invalid organization details';END IF;
  INSERT INTO public.client_organizations(name,industry,created_by) VALUES(btrim(p_name),btrim(p_industry),auth.uid()) RETURNING id INTO result;
  RETURN result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.create_organization_cycle(p_organization uuid, p_title text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE result uuid;
BEGIN
  IF NOT private.is_admin() OR NOT private.account_active() THEN RAISE EXCEPTION 'TSG administrator required' USING ERRCODE='42501'; END IF;
  IF length(btrim(coalesce(p_title,''))) NOT BETWEEN 2 AND 120 THEN RAISE EXCEPTION 'Enter an assessment cycle title';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.organization_memberships WHERE organization_id=p_organization AND member_role='company_admin') THEN
    RAISE EXCEPTION 'Assign a company administrator before starting a cycle'; END IF;
  INSERT INTO public.organization_assessment_cycles(organization_id,title) VALUES(p_organization,btrim(p_title)) RETURNING id INTO result;
  RETURN result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.delete_archived_assessment_domain(p_domain_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  target public.assessment_domains%rowtype;
  question_count integer;
  object_count integer;
BEGIN
  IF auth.uid() IS NULL OR NOT private.is_admin() THEN
    RAISE EXCEPTION 'Only an active administrator can permanently delete assessment areas' USING ERRCODE='42501';
  END IF;

  IF p_domain_id IS NULL OR btrim(p_domain_id) = '' OR p_domain_id = ANY(ARRAY['legal','finance','hr','technology']) THEN
    RAISE EXCEPTION 'Built-in assessment areas cannot be deleted' USING ERRCODE='22023';
  END IF;

  SELECT * INTO target FROM public.assessment_domains WHERE id=p_domain_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Assessment area no longer exists. Refresh and try again.' USING ERRCODE='22023';
  END IF;
  IF target.active THEN
    RAISE EXCEPTION 'Archive this assessment area before permanently deleting it.' USING ERRCODE='23514';
  END IF;

  -- A deleted domain must not leave future assignments malformed. Ordinarily this was
  -- cleaned by archive_custom_assessment_domain, but verify even for legacy rows.
  IF EXISTS (
    SELECT 1 FROM public.client_assessment_scopes
    WHERE p_domain_id=ANY(domain_ids) AND cardinality(domain_ids)=1
  ) THEN
    RAISE EXCEPTION 'A client has only this area assigned. Assign another area first.' USING ERRCODE='23514';
  END IF;

  -- Do not silently break conditional logic in another domain, even for retired questions
  -- that could later be restored. The admin must first remove those references.
  IF EXISTS (
    SELECT 1 FROM public.question_bank dependent
    WHERE dependent.content->>'domain' IS DISTINCT FROM p_domain_id
      AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(
          CASE WHEN jsonb_typeof(dependent.content->'conditionalRules')='array'
            THEN dependent.content->'conditionalRules' ELSE '[]'::jsonb END
        ) AS rule(item)
        JOIN public.question_bank source ON source.id=rule.item->>'questionId'
        WHERE source.content->>'domain'=p_domain_id
      )
  ) THEN
    RAISE EXCEPTION 'Another question references a question in this area. Remove its conditional dependency before deleting.' USING ERRCODE='23514';
  END IF;

  IF EXISTS (SELECT 1 FROM public.question_bank WHERE active AND content->>'domain'=p_domain_id) THEN
    RAISE EXCEPTION 'Active questions remain in this area. Archive it again before deleting.' USING ERRCODE='23514';
  END IF;

  -- The Data Object catalog has a real foreign key to assessment_domains. Also guard
  -- against references from any questions outside this domain before removing objects.
  IF EXISTS (
    SELECT 1 FROM public.question_bank q
    JOIN public.master_data_objects obj ON obj.id=q.content->>'dataObjectId'
    WHERE obj.domain_id=p_domain_id AND q.content->>'domain' IS DISTINCT FROM p_domain_id
  ) THEN
    RAISE EXCEPTION 'Another area uses a Data Object belonging to this area. Remove the reference first.' USING ERRCODE='23514';
  END IF;

  SELECT count(*)::integer INTO question_count FROM public.question_bank
    WHERE content->>'domain'=p_domain_id;
  SELECT count(*)::integer INTO object_count FROM public.master_data_objects
    WHERE domain_id=p_domain_id;

  UPDATE public.client_assessment_scopes
    SET domain_ids=array_remove(domain_ids,p_domain_id)
    WHERE p_domain_id=ANY(domain_ids);

  DELETE FROM public.question_bank WHERE content->>'domain'=p_domain_id;
  DELETE FROM public.master_data_objects WHERE domain_id=p_domain_id;
  -- Process types and process categories are shared between domains; never cascade them.
  DELETE FROM public.assessment_domains WHERE id=p_domain_id;

  RETURN jsonb_build_object('deletedQuestions',question_count,'deletedDataObjects',object_count);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.delete_initial_consultation(p_consultation_id uuid, p_expected_revision integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE current_revision integer;
BEGIN
  PERFORM private.require_studio_admin();
  IF p_consultation_id IS NULL OR p_expected_revision IS NULL OR p_expected_revision < 1 THEN
    RAISE EXCEPTION 'Select a consultation and reload its current revision before deleting' USING errcode='22023';
  END IF;

  -- The same parent-row lock used by review RPCs serializes deletion with in-flight saves.
  SELECT revision INTO current_revision
  FROM public.initial_consultations
  WHERE id=p_consultation_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Consultation no longer exists. Refresh the list.' USING errcode='P0002';
  END IF;
  IF current_revision <> p_expected_revision THEN
    RAISE EXCEPTION 'This consultation was updated by another administrator. Reload before deleting.' USING errcode='40001';
  END IF;

  -- Delete in dependency order; all three operations commit or roll back together.
  DELETE FROM public.initial_consultation_audit WHERE consultation_id=p_consultation_id;
  DELETE FROM public.initial_consultation_items WHERE consultation_id=p_consultation_id;
  DELETE FROM public.initial_consultations WHERE id=p_consultation_id;

  -- Deleting the parent removes its (client_user_id, source_digest) unique key.
  -- Thus the exact same worksheet can be imported again for the same client.
  RETURN true;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.find_consultation_clients(p_username text)
 RETURNS TABLE(id uuid, username text, display_name text, organization_name text, industry text, is_active boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM private.require_studio_admin();
  IF length(btrim(p_username)) NOT BETWEEN 2 AND 32 OR p_username !~ '^[a-zA-Z0-9_-]+$' THEN
    RAISE EXCEPTION 'Search with 2–32 username characters';
  END IF;
  RETURN QUERY SELECT p.id,p.username,p.display_name,coalesce(o.data->>'organizationName',''),coalesce(o.data->>'industry',''),p.is_active
  FROM public.profiles p LEFT JOIN public.organization_profiles o ON o.owner_id=p.id
  WHERE p.role='client' AND p.username IS NOT NULL
    AND strpos(lower(p.username),lower(btrim(p_username)))>0
  ORDER BY (lower(p.username)=lower(btrim(p_username))) DESC,p.username LIMIT 25;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.get_company_profile_summary()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE p jsonb; org_name text; ind text;
BEGIN
  IF NOT private.account_active() THEN RETURN NULL;END IF;
  SELECT op.data,o.name,o.industry INTO p,org_name,ind
    FROM public.organization_memberships m JOIN public.client_organizations o ON o.id=m.organization_id
    JOIN public.organization_memberships a ON a.organization_id=o.id AND a.member_role='company_admin'
    LEFT JOIN public.organization_profiles op ON op.owner_id=a.user_id
    WHERE m.user_id=auth.uid() AND m.member_role='contributor';
  IF org_name IS NULL THEN RETURN NULL;END IF;
  RETURN (coalesce(p,'{}'::jsonb)-'ein'-'contactEmail'-'contactPhone'-'businessPhone'-'mobilePhone'-'firstName'-'lastName'-'contactPerson')
    || jsonb_build_object('organizationName',org_name,'industry',ind);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.import_initial_consultation(p_import_id uuid, p_client_id uuid, p_username text, p_title text, p_consultation_date date, p_filename text, p_worksheet text, p_header_row integer, p_column_mapping jsonb, p_items jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  target public.profiles%rowtype; org jsonb; entry jsonb; n integer; digest text; result_id uuid; cols integer[];
BEGIN
  PERFORM private.require_studio_admin();
  -- Re-resolve the selected username under an admin-authorized transaction, never trust a browser ownership string.
  SELECT * INTO target FROM public.profiles WHERE id=p_client_id AND role='client' FOR SHARE;
  IF target.id IS NULL OR target.username IS NULL OR lower(target.username) IS DISTINCT FROM lower(btrim(p_username)) THEN
    RAISE EXCEPTION 'Client username no longer matches this account. Search again.' USING errcode='22023';
  END IF;
  IF NOT target.is_active THEN RAISE EXCEPTION 'Reactivate this client before importing a consultation'; END IF;
  IF p_import_id IS NULL OR p_consultation_date IS NULL OR p_title IS NULL OR length(btrim(p_title)) NOT BETWEEN 1 AND 200
    OR p_filename IS NULL OR length(p_filename)>255 OR p_filename !~* '\.xlsx$'
    OR p_worksheet IS NULL OR length(btrim(p_worksheet)) NOT BETWEEN 1 AND 100
    OR p_header_row IS NULL OR p_header_row NOT BETWEEN 1 AND 50 THEN
    RAISE EXCEPTION 'Invalid consultation metadata' USING errcode='22023';
  END IF;
  IF jsonb_typeof(p_column_mapping) IS DISTINCT FROM 'object' OR NOT(p_column_mapping ? 'question_text') THEN
    RAISE EXCEPTION 'Map a question column' USING errcode='22023';
  END IF;
  FOR entry IN SELECT jsonb_build_object('key',key,'value',value) FROM jsonb_each(p_column_mapping) LOOP
    IF entry->>'key' NOT IN ('question_ref','question_text','original_answer','topic','imported_notes')
      OR jsonb_typeof(entry->'value') IS DISTINCT FROM 'number' OR (entry->>'value') !~ '^[0-9]+$'
      OR (entry->>'value')::integer NOT BETWEEN 0 AND 63 THEN
      RAISE EXCEPTION 'Invalid column mapping' USING errcode='22023';
    END IF;
  END LOOP;
  SELECT array_agg(value::text::integer) INTO cols FROM jsonb_each(p_column_mapping);
  IF cardinality(cols)<>(SELECT count(DISTINCT c) FROM unnest(cols) c) THEN RAISE EXCEPTION 'Map each column once'; END IF;
  IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Questions must be a list'; END IF;
  n:=jsonb_array_length(p_items);
  IF n NOT BETWEEN 1 AND 2000 OR octet_length(p_items::text)>8388608 THEN RAISE EXCEPTION 'Import limit: 2,000 questions and 8 MiB of text'; END IF;
  FOR entry IN SELECT value FROM jsonb_array_elements(p_items) LOOP
    IF jsonb_typeof(entry) IS DISTINCT FROM 'object'
      OR jsonb_typeof(entry->'source_row') IS DISTINCT FROM 'number'
      OR coalesce(entry->>'source_row','') !~ '^[0-9]+$'
      OR (entry->>'source_row')::integer NOT BETWEEN p_header_row+1 AND 2050
      OR jsonb_typeof(entry->'question_text') IS DISTINCT FROM 'string'
      OR length(btrim(entry->>'question_text'))=0 OR length(entry->>'question_text')>32767
      OR jsonb_typeof(entry->'question_ref') IS DISTINCT FROM 'string' OR length(entry->>'question_ref')>200
      OR jsonb_typeof(entry->'original_answer') IS DISTINCT FROM 'string' OR length(entry->>'original_answer')>32767
      OR jsonb_typeof(entry->'topic') IS DISTINCT FROM 'string' OR length(entry->>'topic')>1000
      OR jsonb_typeof(entry->'imported_notes') IS DISTINCT FROM 'string' OR length(entry->>'imported_notes')>32767 THEN
      RAISE EXCEPTION 'Invalid question data at worksheet row %',entry->>'source_row' USING errcode='22023';
    END IF;
  END LOOP;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_items) e WHERE btrim(e->>'question_ref')<>''
    GROUP BY lower(btrim(e->>'question_ref')) HAVING count(*)>1) THEN RAISE EXCEPTION 'Duplicate question references'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_items) e GROUP BY e->>'source_row' HAVING count(*)>1) THEN RAISE EXCEPTION 'Duplicate worksheet row'; END IF;
  SELECT data INTO org FROM public.organization_profiles WHERE owner_id=target.id;
  -- Content/date/worksheet deduplication is computed by the server. This digest is an idempotency key, not a security hash.
  digest:=md5(jsonb_build_object('items',p_items,'date',p_consultation_date,'worksheet',p_worksheet)::text);
  INSERT INTO public.initial_consultations(id,client_user_id,original_username,original_client_name,original_organization_name,
    industry,title,consultation_date,source_filename,source_worksheet,header_row,column_mapping,source_digest,created_by,item_count,answered_count)
  VALUES(p_import_id,target.id,target.username,target.display_name,coalesce(org->>'organizationName',''),coalesce(org->>'industry',''),
    btrim(p_title),p_consultation_date,p_filename,p_worksheet,p_header_row,p_column_mapping,digest,auth.uid(),n,
    (SELECT count(*) FROM jsonb_array_elements(p_items) e WHERE length(btrim(e->>'original_answer'))>0))
  ON CONFLICT DO NOTHING RETURNING id INTO result_id;
  IF result_id IS NULL THEN
    SELECT id INTO result_id FROM public.initial_consultations WHERE client_user_id=target.id AND source_digest=digest;
    IF result_id IS NULL THEN RAISE EXCEPTION 'Import request ID already used for another consultation'; END IF;
    RETURN result_id;
  END IF;
  INSERT INTO public.initial_consultation_items(consultation_id,position,source_row,question_ref,question_text,original_answer,topic,imported_notes)
    SELECT result_id,ordinality::integer,(e->>'source_row')::integer,e->>'question_ref',e->>'question_text',e->>'original_answer',e->>'topic',e->>'imported_notes'
    FROM jsonb_array_elements(p_items) WITH ORDINALITY AS row(e,ordinality);
  INSERT INTO public.initial_consultation_audit(consultation_id,actor_id,action,after_values)
    VALUES(result_id,auth.uid(),'import',jsonb_build_object('items',n,'username',target.username,'source_filename',p_filename));
  RETURN result_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.record_organization_authorization(p_notice_version text DEFAULT 'organization-consent-v1'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE org uuid;
BEGIN
  SELECT organization_id INTO org FROM public.organization_memberships
    WHERE user_id=auth.uid() AND member_role='company_admin';
  IF org IS NULL OR NOT private.is_company_admin(org) THEN RAISE EXCEPTION 'Company administrator required' USING ERRCODE='42501';END IF;
  IF p_notice_version<>'organization-consent-v1' THEN RAISE EXCEPTION 'Unknown authorization notice';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.organization_profiles WHERE owner_id=auth.uid()
      AND data->>'consent'='true') THEN RAISE EXCEPTION 'Save the consented organization profile first';END IF;
  INSERT INTO public.organization_authorizations(organization_id,authorized_by,notice_version)
    VALUES(org,auth.uid(),p_notice_version) ON CONFLICT DO NOTHING;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.save_assessment_blueprint_edit(p_assessment_id uuid, p_recommendation_id text, p_edit jsonb, p_expected_revision integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE a public.assessments%ROWTYPE; current_edits jsonb; current_revision integer;
  old_edit jsonb; next_edit jsonb; next_revision integer;
BEGIN
  IF NOT private.is_admin() THEN RAISE EXCEPTION 'Only TSG administrators can edit consultant recommendations' USING ERRCODE='42501';END IF;
  SELECT * INTO a FROM public.assessments WHERE id=p_assessment_id FOR UPDATE;
  IF NOT FOUND OR a.stage<>'submitted' THEN RAISE EXCEPTION 'A submitted assessment is required';END IF;
  IF a.review_status='ready' THEN RAISE EXCEPTION 'Withdraw the report release before editing the blueprint';END IF;
  IF p_expected_revision IS NULL OR p_expected_revision<0 THEN RAISE EXCEPTION 'Blueprint version is required';END IF;
  IF p_recommendation_id IS NULL OR length(p_recommendation_id)>140 OR
     p_recommendation_id !~ '^rec-[A-Za-z0-9._-]+$' OR NOT EXISTS (
       SELECT 1 FROM jsonb_array_elements(COALESCE(a.data->'questionSnapshot','[]'::jsonb)) q
       WHERE 'rec-'||(q->>'id')=p_recommendation_id
     ) THEN RAISE EXCEPTION 'Unknown recommendation for this assessment';END IF;
  IF p_edit IS NULL OR jsonb_typeof(p_edit)<>'object' OR
     (SELECT count(*) FROM jsonb_object_keys(p_edit))<>4 OR
     EXISTS(SELECT 1 FROM jsonb_object_keys(p_edit) k WHERE k NOT IN ('action','suggestedOwner','timeframe','status')) OR
     jsonb_typeof(p_edit->'action')<>'string' OR jsonb_typeof(p_edit->'suggestedOwner')<>'string' OR
     jsonb_typeof(p_edit->'timeframe')<>'string' OR jsonb_typeof(p_edit->'status')<>'string' OR
     length(trim(p_edit->>'action'))<1 OR length(p_edit->>'action')>1200 OR
     length(p_edit->>'suggestedOwner')>100 OR
     p_edit->>'timeframe' NOT IN ('0–30 days','31–60 days','61–90 days','Longer term') OR
     p_edit->>'status' NOT IN ('Proposed','In progress','Done') THEN
    RAISE EXCEPTION 'Only valid action, owner, timeframe and status edits are allowed';END IF;
  SELECT edits,revision INTO current_edits,current_revision FROM public.assessment_blueprint_edits
    WHERE assessment_id=p_assessment_id FOR UPDATE;
  current_edits:=COALESCE(current_edits,'{}'::jsonb);current_revision:=COALESCE(current_revision,0);
  IF current_revision<>p_expected_revision THEN RAISE EXCEPTION 'Blueprint was updated elsewhere; refresh before saving';END IF;
  old_edit:=current_edits->p_recommendation_id;
  next_edit:=jsonb_build_object('action',trim(p_edit->>'action'),'suggestedOwner',p_edit->>'suggestedOwner',
    'timeframe',p_edit->>'timeframe','status',p_edit->>'status');
  IF old_edit=next_edit THEN RETURN current_revision;END IF;
  next_revision:=current_revision+1;
  INSERT INTO public.assessment_blueprint_edits(assessment_id,edits,revision,updated_by,updated_at)
    VALUES(p_assessment_id,jsonb_set(current_edits,ARRAY[p_recommendation_id],next_edit,true),next_revision,auth.uid(),now())
    ON CONFLICT(assessment_id) DO UPDATE SET edits=EXCLUDED.edits,revision=EXCLUDED.revision,
      updated_by=EXCLUDED.updated_by,updated_at=EXCLUDED.updated_at;
  INSERT INTO public.assessment_blueprint_edit_history(assessment_id,revision,recommendation_id,previous_edit,new_edit,edited_by)
    VALUES(p_assessment_id,next_revision,p_recommendation_id,old_edit,next_edit,auth.uid());
  RETURN next_revision;
END;$function$
;

CREATE OR REPLACE FUNCTION public.save_consultation_item(p_item_id uuid, p_expected_revision integer, p_remarks text, p_score smallint, p_reviewed boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE before_item public.initial_consultation_items%rowtype; after_item public.initial_consultation_items%rowtype;
  parent public.initial_consultations%rowtype; parent_id uuid;
BEGIN
  PERFORM private.require_studio_admin();
  IF p_remarks IS NULL OR length(p_remarks)>20000 OR p_reviewed IS NULL OR (p_score IS NOT NULL AND p_score NOT BETWEEN 1 AND 5) THEN
    RAISE EXCEPTION 'Remarks must be at most 20,000 characters and score must be blank or 1–5';
  END IF;
  SELECT consultation_id INTO parent_id FROM public.initial_consultation_items WHERE id=p_item_id;
  IF parent_id IS NULL THEN RAISE EXCEPTION 'Consultation item not found'; END IF;
  -- Always lock the parent first to serialize concurrent item and summary updates.
  SELECT * INTO parent FROM public.initial_consultations WHERE id=parent_id FOR UPDATE;
  SELECT * INTO before_item FROM public.initial_consultation_items WHERE id=p_item_id FOR UPDATE;
  IF p_expected_revision IS DISTINCT FROM before_item.revision THEN
    RAISE EXCEPTION 'This question was changed by another administrator. Reload before saving.' USING errcode='40001';
  END IF;
  UPDATE public.initial_consultation_items SET consultant_remarks=p_remarks,consultant_score=p_score,
    review_status=CASE WHEN p_reviewed THEN 'reviewed' ELSE 'pending' END,
    reviewed_by=CASE WHEN p_reviewed THEN auth.uid() END,reviewed_at=CASE WHEN p_reviewed THEN now() END,
    revision=revision+1,updated_at=now() WHERE id=p_item_id RETURNING * INTO after_item;
  UPDATE public.initial_consultations c SET status='in_review',reviewed_by=NULL,reviewed_at=NULL,
    updated_at=now(),revision=c.revision+1,reviewed_count=s.reviewed,scored_count=s.scored,average_score=s.average
  FROM (SELECT count(*) FILTER(WHERE review_status='reviewed') AS reviewed,count(consultant_score) AS scored,
    round(avg(consultant_score),2) AS average FROM public.initial_consultation_items WHERE consultation_id=parent_id) s
  WHERE c.id=parent_id RETURNING c.* INTO parent;
  INSERT INTO public.initial_consultation_audit(consultation_id,item_id,actor_id,action,before_values,after_values)
    VALUES(parent_id,p_item_id,auth.uid(),'item_review',to_jsonb(before_item),to_jsonb(after_item));
  RETURN jsonb_build_object('item',to_jsonb(after_item),'consultation',to_jsonb(parent));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.save_consultation_review(p_consultation_id uuid, p_expected_revision integer, p_observations text, p_status text)
 RETURNS initial_consultations
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE before_review public.initial_consultations%rowtype; result public.initial_consultations%rowtype;
BEGIN
  PERFORM private.require_studio_admin();
  IF p_observations IS NULL OR length(p_observations)>20000 OR p_status IS NULL OR p_status NOT IN ('imported','in_review','reviewed') THEN
    RAISE EXCEPTION 'Invalid consultation review';
  END IF;
  SELECT * INTO before_review FROM public.initial_consultations WHERE id=p_consultation_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Consultation not found'; END IF;
  IF p_expected_revision IS DISTINCT FROM before_review.revision THEN
    RAISE EXCEPTION 'This consultation changed. Reload before saving the summary.' USING errcode='40001';
  END IF;
  IF p_status='reviewed' AND before_review.reviewed_count<>before_review.item_count THEN
    RAISE EXCEPTION 'Review every question before marking the consultation Reviewed';
  END IF;
  UPDATE public.initial_consultations SET observations=p_observations,status=p_status,updated_at=now(),revision=revision+1,
    reviewed_by=CASE WHEN p_status='reviewed' THEN auth.uid() END,reviewed_at=CASE WHEN p_status='reviewed' THEN now() END
  WHERE id=p_consultation_id RETURNING * INTO result;
  INSERT INTO public.initial_consultation_audit(consultation_id,actor_id,action,before_values,after_values)
    VALUES(p_consultation_id,auth.uid(),'summary_review',to_jsonb(before_review),to_jsonb(result));
  RETURN result;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.save_organization_section(p_section uuid, p_answers jsonb, p_submit boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE row_data public.organization_assessment_sections%ROWTYPE; cycle_state text; question jsonb; response jsonb; key text; answer_value jsonb;
  rule jsonb; referenced jsonb; visible boolean; op text; expected text;
BEGIN
  IF NOT private.account_active() OR (SELECT auth.uid()) IS NULL THEN RAISE EXCEPTION 'Active login required' USING ERRCODE='42501';END IF;
  SELECT * INTO row_data FROM public.organization_assessment_sections WHERE id=p_section FOR UPDATE;
  IF row_data.id IS NULL OR row_data.owner_id<>auth.uid() THEN RAISE EXCEPTION 'This section is not assigned to your account' USING ERRCODE='42501';END IF;
  SELECT status INTO cycle_state FROM public.organization_assessment_cycles WHERE id=row_data.cycle_id;
  IF row_data.status<>'draft' OR cycle_state<>'open' THEN RAISE EXCEPTION 'This section is already locked';END IF;
  IF p_answers IS NULL OR jsonb_typeof(p_answers)<>'object' OR octet_length(p_answers::text)>2000000 THEN RAISE EXCEPTION 'Invalid answer payload';END IF;
  FOR key,response IN SELECT a.key,a.value FROM jsonb_each(p_answers) a LOOP
    SELECT q INTO question FROM jsonb_array_elements(row_data.question_snapshot) q WHERE q->>'id'=key;
    IF question IS NULL THEN RAISE EXCEPTION 'Answer for unassigned question %',key;END IF;
    IF jsonb_typeof(response)<>'object' OR NOT(response?'value') THEN RAISE EXCEPTION 'Invalid answer structure';END IF;
    IF response ? 'comment' AND (jsonb_typeof(response->'comment')<>'string' OR length(response->>'comment')>4000) THEN
      RAISE EXCEPTION 'Invalid answer comment';END IF;
    IF response ? 'evidence' AND (jsonb_typeof(response->'evidence')<>'string' OR
      response->>'evidence' NOT IN ('none','described','documented','tested')) THEN
      RAISE EXCEPTION 'Invalid evidence level';END IF;
    IF response ? 'updatedAt' AND (jsonb_typeof(response->'updatedAt')<>'string' OR
      length(response->>'updatedAt')>40) THEN RAISE EXCEPTION 'Invalid answer timestamp';END IF;
    answer_value:=response->'value';
    IF answer_value IS NOT NULL AND jsonb_typeof(answer_value) NOT IN ('string','number','array','null') THEN RAISE EXCEPTION 'Invalid answer value';END IF;
    IF jsonb_typeof(answer_value)='array' AND (question->>'responseType'<>'multi' OR jsonb_array_length(answer_value)>50 OR
      EXISTS (SELECT 1 FROM jsonb_array_elements(answer_value) item WHERE jsonb_typeof(item)<>'string' OR
        length(item #>> '{}')>500)) THEN RAISE EXCEPTION 'Invalid multi-choice answer';END IF;
    IF jsonb_typeof(answer_value)='string' AND question->>'responseType'='single'
      AND answer_value #>> '{}' NOT IN ('unknown','not_applicable') AND
      NOT EXISTS(SELECT 1 FROM jsonb_array_elements_text(coalesce(question->'options','[]'::jsonb)) opt
        WHERE opt=answer_value #>> '{}') THEN RAISE EXCEPTION 'Answer is not a listed option';END IF;
    IF jsonb_typeof(answer_value)='string' AND length(answer_value #>> '{}')>2000 THEN RAISE EXCEPTION 'Answer value too long';END IF;
    IF jsonb_typeof(answer_value)='string' AND (question->>'responseType') IN ('maturity','agreement','likelihood','yes_no_partial') AND answer_value #>> '{}' NOT IN ('unknown','not_applicable') THEN
      IF (question->>'responseType')='maturity' AND answer_value #>> '{}' NOT IN ('Not Established','Informal','Partially Implemented','Established','Optimized') THEN RAISE EXCEPTION 'Invalid maturity answer';END IF;
      IF (question->>'responseType')='agreement' AND answer_value #>> '{}' NOT IN ('Strongly Disagree','Disagree','Neutral','Agree','Strongly Agree') THEN RAISE EXCEPTION 'Invalid agreement answer';END IF;
      IF (question->>'responseType')='likelihood' AND answer_value #>> '{}' NOT IN ('Very Unlikely','Unlikely','Neutral / Unsure','Likely','Very Likely') THEN RAISE EXCEPTION 'Invalid likelihood answer';END IF;
      IF (question->>'responseType')='yes_no_partial' AND answer_value #>> '{}' NOT IN ('No','Partially','Yes') THEN RAISE EXCEPTION 'Invalid answer';END IF;
    END IF;
  END LOOP;
  IF p_submit THEN
    FOR question IN SELECT q FROM jsonb_array_elements(row_data.question_snapshot) q LOOP
      visible:=true;
      IF jsonb_typeof(question->'conditionalRules')='array' THEN
        FOR rule IN SELECT r FROM jsonb_array_elements(question->'conditionalRules') r LOOP
          referenced:=p_answers->(rule->>'questionId')->'value';
          IF referenced IS NULL OR referenced='null'::jsonb OR referenced='"unknown"'::jsonb OR referenced='"not_applicable"'::jsonb THEN
            visible:=false;EXIT;
          END IF;
          op:=rule->>'operator';expected:=rule->>'value';
          IF op='equals' AND referenced<>to_jsonb(expected) THEN visible:=false;EXIT;END IF;
          IF op='notEquals' AND referenced=to_jsonb(expected) THEN visible:=false;EXIT;END IF;
          IF op='includes' AND (jsonb_typeof(referenced)<>'array' OR NOT referenced @> jsonb_build_array(expected)) THEN
            visible:=false;EXIT;END IF;
        END LOOP;
      END IF;
      IF visible AND coalesce((question->>'required')::boolean,false) AND
        (NOT(p_answers ? (question->>'id')) OR coalesce(p_answers->(question->>'id')->>'value','')='') THEN
        RAISE EXCEPTION 'Answer all required questions before submitting the section';
      END IF;
    END LOOP;
  END IF;
  UPDATE public.organization_assessment_sections SET answers=p_answers,
    status=CASE WHEN p_submit THEN 'submitted' ELSE 'draft' END,
    submitted_at=CASE WHEN p_submit THEN now() ELSE NULL END,updated_at=now() WHERE id=p_section;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.set_assessment_review_status(p_assessment_id uuid, p_ready boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE a public.assessments%ROWTYPE; current_revision integer;
BEGIN
  IF NOT private.is_admin() THEN RAISE EXCEPTION 'Only TSG administrators can release findings' USING ERRCODE='42501';END IF;
  SELECT * INTO a FROM public.assessments WHERE id=p_assessment_id FOR UPDATE;
  IF NOT FOUND OR a.stage<>'submitted' THEN RAISE EXCEPTION 'Only submitted assessments can be released';END IF;
  IF p_ready THEN
    SELECT COALESCE((SELECT revision FROM public.assessment_blueprint_edits WHERE assessment_id=p_assessment_id),0)
      INTO current_revision;
    IF NOT EXISTS(SELECT 1 FROM public.reports r WHERE r.assessment_id=p_assessment_id
        AND r.consultant_reviewed_pdf AND r.blueprint_revision=current_revision) THEN
      RAISE EXCEPTION 'A current consultant-reviewed PDF must be stored before release';END IF;
  END IF;
  UPDATE public.assessments SET review_status=CASE WHEN p_ready THEN 'ready' ELSE 'pending' END,
     review_released_at=CASE WHEN p_ready THEN now() ELSE null END,
     review_released_by=CASE WHEN p_ready THEN auth.uid() ELSE null END
    WHERE id=p_assessment_id;
END;$function$
;

CREATE OR REPLACE FUNCTION public.submit_organization_cycle(p_cycle uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE c public.organization_assessment_cycles%ROWTYPE; admin_user uuid; profile jsonb; questions jsonb; answers jsonb;
  domain_ids jsonb; names jsonb; final_id uuid; now_at text; canonical_name text; canonical_industry text;
BEGIN
  SELECT * INTO c FROM public.organization_assessment_cycles WHERE id=p_cycle FOR UPDATE;
  IF c.id IS NULL OR c.status<>'open' OR NOT private.is_company_admin(c.organization_id) THEN
    RAISE EXCEPTION 'Only the company administrator may submit an open company assessment' USING ERRCODE='42501'; END IF;
  SELECT user_id INTO admin_user FROM public.organization_memberships WHERE organization_id=c.organization_id AND member_role='company_admin';
  SELECT data INTO profile FROM public.organization_profiles WHERE owner_id=admin_user;
  SELECT name,industry INTO canonical_name,canonical_industry FROM public.client_organizations WHERE id=c.organization_id;
  IF profile IS NULL OR profile->>'consent'<>'true' OR NOT EXISTS(
      SELECT 1 FROM public.organization_authorizations WHERE organization_id=c.organization_id AND authorized_by=admin_user) THEN
    RAISE EXCEPTION 'The company administrator must complete the profile and record authorization first';END IF;
  IF NOT EXISTS(SELECT 1 FROM public.organization_assessment_sections WHERE cycle_id=c.id) OR EXISTS(
      SELECT 1 FROM public.organization_assessment_sections WHERE cycle_id=c.id AND status<>'submitted') THEN
    RAISE EXCEPTION 'All assigned teams must submit their sections first'; END IF;
  IF EXISTS(SELECT 1 FROM public.organization_assessment_sections s
      WHERE s.cycle_id=c.id AND EXISTS(SELECT 1 FROM jsonb_array_elements(s.question_snapshot) q
      WHERE q->>'id' IS NULL)) THEN RAISE EXCEPTION 'Invalid frozen questions';END IF;
  IF (SELECT count(*) FROM public.organization_assessment_sections s CROSS JOIN LATERAL jsonb_array_elements(s.question_snapshot) q WHERE s.cycle_id=c.id)
      <> (SELECT count(DISTINCT q->>'id') FROM public.organization_assessment_sections s CROSS JOIN LATERAL jsonb_array_elements(s.question_snapshot) q WHERE s.cycle_id=c.id) THEN
    RAISE EXCEPTION 'Duplicate question IDs across team sections';END IF;
  SELECT jsonb_agg(q ORDER BY s.domain_id,q->>'id') INTO questions
    FROM public.organization_assessment_sections s CROSS JOIN LATERAL jsonb_array_elements(s.question_snapshot) q WHERE s.cycle_id=c.id;
  SELECT coalesce(jsonb_object_agg(pair.key,pair.value),'{}'::jsonb) INTO answers
    FROM public.organization_assessment_sections s CROSS JOIN LATERAL jsonb_each(s.answers) pair WHERE s.cycle_id=c.id;
  SELECT jsonb_agg(s.domain_id ORDER BY s.domain_id),jsonb_object_agg(s.domain_id,d.label)
    INTO domain_ids,names FROM public.organization_assessment_sections s
    JOIN public.assessment_domains d ON d.id=s.domain_id WHERE s.cycle_id=c.id;
  final_id:=gen_random_uuid();now_at:=to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  -- This update is the server-only authorization marker consumed by guard_new_assessment_scope.
  UPDATE public.organization_assessment_cycles SET status='submitted',final_assessment_id=final_id,
    submitted_at=now(),submitted_by=auth.uid() WHERE id=c.id;
  INSERT INTO public.assessments(id,owner_id,stage,data,updated_at) VALUES(final_id,admin_user,'submitted',
    jsonb_build_object('id',final_id,'organizationId',c.organization_id,'organizationCycleId',c.id,
      'company', (profile-'ein') || jsonb_build_object('consent',true,'organizationName',canonical_name,'industry',canonical_industry),
      'type','detailed','answers',answers,'questionSnapshot',questions,'selectedDomains',domain_ids,
      'domainNames',names,'questionBankVersion','org-cycle-v1','createdAt',now_at,'updatedAt',now_at,
      'submittedAt',now_at,'stage','submitted','emailStatus','not_sent'),now());
  RETURN final_id;
END;
$function$
;

-- Final table constraints including checks and referential integrity.

ALTER TABLE "public"."assessment_blueprint_edit_history" ADD CONSTRAINT "assessment_blueprint_edit_history_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."assessment_blueprint_edits" ADD CONSTRAINT "assessment_blueprint_edits_edits_check" CHECK (jsonb_typeof(edits) = 'object'::text);

ALTER TABLE "public"."assessment_blueprint_edits" ADD CONSTRAINT "assessment_blueprint_edits_pkey" PRIMARY KEY (assessment_id);

ALTER TABLE "public"."assessment_blueprint_edits" ADD CONSTRAINT "assessment_blueprint_edits_revision_check" CHECK (revision >= 0);

ALTER TABLE "public"."assessment_domains" ADD CONSTRAINT "assessment_domains_id_check" CHECK (id ~ '^[a-z][a-z0-9_-]{1,49}$'::text);

ALTER TABLE "public"."assessment_domains" ADD CONSTRAINT "assessment_domains_label_check" CHECK (length(btrim(label)) >= 2 AND length(btrim(label)) <= 100);

ALTER TABLE "public"."assessment_domains" ADD CONSTRAINT "assessment_domains_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."assessment_notifications" ADD CONSTRAINT "assessment_notifications_attempts_check" CHECK (attempts >= 0);

ALTER TABLE "public"."assessment_notifications" ADD CONSTRAINT "assessment_notifications_kind_check" CHECK (kind = ANY (ARRAY['client_receipt'::text, 'admin_submission'::text, 'client_findings_ready'::text]));

ALTER TABLE "public"."assessment_notifications" ADD CONSTRAINT "assessment_notifications_pkey" PRIMARY KEY (assessment_id, kind);

ALTER TABLE "public"."assessment_notifications" ADD CONSTRAINT "assessment_notifications_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'processing'::text, 'sent'::text, 'failed'::text]));

ALTER TABLE "public"."assessments" ADD CONSTRAINT "assessments_delivery_status_check" CHECK (delivery_status = ANY (ARRAY['not_sent'::text, 'pending'::text, 'sent'::text, 'failed'::text]));

ALTER TABLE "public"."assessments" ADD CONSTRAINT "assessments_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."assessments" ADD CONSTRAINT "assessments_stage_check" CHECK (stage = ANY (ARRAY['draft'::text, 'submitted'::text]));

ALTER TABLE "public"."assessments" ADD CONSTRAINT "matching_assessment_id" CHECK ((data ->> 'id'::text) = id::text);

ALTER TABLE "public"."assessments" ADD CONSTRAINT "matching_assessment_stage" CHECK ((data ->> 'stage'::text) = stage);

ALTER TABLE "public"."assessments" ADD CONSTRAINT "tsg_assessment_review_status_valid" CHECK (review_status = ANY (ARRAY['pending'::text, 'ready'::text]));

ALTER TABLE "public"."client_assessment_scopes" ADD CONSTRAINT "client_assessment_scope_question_ids_object" CHECK (jsonb_typeof(question_ids) = 'object'::text);

ALTER TABLE "public"."client_assessment_scopes" ADD CONSTRAINT "client_assessment_scope_question_limits_object" CHECK (jsonb_typeof(question_limits) = 'object'::text);

ALTER TABLE "public"."client_assessment_scopes" ADD CONSTRAINT "client_assessment_scopes_domain_ids_check" CHECK (cardinality(domain_ids) > 0);

ALTER TABLE "public"."client_assessment_scopes" ADD CONSTRAINT "client_assessment_scopes_pkey" PRIMARY KEY (owner_id);

ALTER TABLE "public"."client_organizations" ADD CONSTRAINT "client_organizations_name_check" CHECK (length(btrim(name)) >= 2 AND length(btrim(name)) <= 120);

ALTER TABLE "public"."client_organizations" ADD CONSTRAINT "client_organizations_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."client_password_reset_events" ADD CONSTRAINT "client_password_reset_events_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."client_password_reset_events" ADD CONSTRAINT "client_password_reset_events_status_check" CHECK (status = ANY (ARRAY['started'::text, 'succeeded'::text, 'failed'::text]));

ALTER TABLE "public"."global_benchmark_observations" ADD CONSTRAINT "global_benchmark_observations_observation_value_check" CHECK (observation_value > '-1000000000000'::bigint::numeric AND observation_value < '1000000000000'::bigint::numeric);

ALTER TABLE "public"."global_benchmark_observations" ADD CONSTRAINT "global_benchmark_observations_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."global_benchmark_observations" ADD CONSTRAINT "global_benchmark_observations_provider_check" CHECK (provider = ANY (ARRAY['world_bank'::text, 'bls'::text, 'oecd'::text]));

ALTER TABLE "public"."global_benchmark_observations" ADD CONSTRAINT "global_benchmark_observations_provider_metric_key_geographi_key" UNIQUE (provider, metric_key, geographic_code, observation_period);

ALTER TABLE "public"."global_benchmark_observations" ADD CONSTRAINT "global_benchmark_observations_source_url_check" CHECK (source_url ~~ 'https://%'::text);

ALTER TABLE "public"."global_benchmark_refresh_runs" ADD CONSTRAINT "global_benchmark_refresh_runs_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."global_benchmark_refresh_runs" ADD CONSTRAINT "global_benchmark_refresh_runs_requested_by_check" CHECK (requested_by = ANY (ARRAY['manual'::text, 'scheduled'::text]));

ALTER TABLE "public"."global_benchmark_refresh_runs" ADD CONSTRAINT "global_benchmark_refresh_runs_status_check" CHECK (status = ANY (ARRAY['running'::text, 'success'::text, 'partial'::text, 'failed'::text, 'skipped'::text]));

ALTER TABLE "public"."global_benchmark_settings" ADD CONSTRAINT "global_benchmark_settings_frequency_check" CHECK (frequency = ANY (ARRAY['daily'::text, 'weekly'::text, 'manual'::text]));

ALTER TABLE "public"."global_benchmark_settings" ADD CONSTRAINT "global_benchmark_settings_id_check" CHECK (id);

ALTER TABLE "public"."global_benchmark_settings" ADD CONSTRAINT "global_benchmark_settings_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."initial_consultation_audit" ADD CONSTRAINT "initial_consultation_audit_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."initial_consultation_items" ADD CONSTRAINT "initial_consultation_items_consultant_remarks_check" CHECK (length(consultant_remarks) <= 20000);

ALTER TABLE "public"."initial_consultation_items" ADD CONSTRAINT "initial_consultation_items_consultant_score_check" CHECK (consultant_score >= 1 AND consultant_score <= 5);

ALTER TABLE "public"."initial_consultation_items" ADD CONSTRAINT "initial_consultation_items_consultation_id_position_key" UNIQUE (consultation_id, "position");

ALTER TABLE "public"."initial_consultation_items" ADD CONSTRAINT "initial_consultation_items_imported_notes_check" CHECK (length(imported_notes) <= 32767);

ALTER TABLE "public"."initial_consultation_items" ADD CONSTRAINT "initial_consultation_items_original_answer_check" CHECK (length(original_answer) <= 32767);

ALTER TABLE "public"."initial_consultation_items" ADD CONSTRAINT "initial_consultation_items_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."initial_consultation_items" ADD CONSTRAINT "initial_consultation_items_position_check" CHECK ("position" >= 1 AND "position" <= 2000);

ALTER TABLE "public"."initial_consultation_items" ADD CONSTRAINT "initial_consultation_items_question_ref_check" CHECK (length(question_ref) <= 200);

ALTER TABLE "public"."initial_consultation_items" ADD CONSTRAINT "initial_consultation_items_question_text_check" CHECK (length(btrim(question_text)) > 0 AND length(question_text) <= 32767);

ALTER TABLE "public"."initial_consultation_items" ADD CONSTRAINT "initial_consultation_items_review_status_check" CHECK (review_status = ANY (ARRAY['pending'::text, 'reviewed'::text]));

ALTER TABLE "public"."initial_consultation_items" ADD CONSTRAINT "initial_consultation_items_source_row_check" CHECK (source_row >= 2 AND source_row <= 2050);

ALTER TABLE "public"."initial_consultation_items" ADD CONSTRAINT "initial_consultation_items_topic_check" CHECK (length(topic) <= 1000);

ALTER TABLE "public"."initial_consultations" ADD CONSTRAINT "initial_consultations_client_user_id_source_digest_key" UNIQUE (client_user_id, source_digest);

ALTER TABLE "public"."initial_consultations" ADD CONSTRAINT "initial_consultations_column_mapping_check" CHECK (jsonb_typeof(column_mapping) = 'object'::text);

ALTER TABLE "public"."initial_consultations" ADD CONSTRAINT "initial_consultations_header_row_check" CHECK (header_row >= 1 AND header_row <= 50);

ALTER TABLE "public"."initial_consultations" ADD CONSTRAINT "initial_consultations_item_count_check" CHECK (item_count >= 1 AND item_count <= 2000);

ALTER TABLE "public"."initial_consultations" ADD CONSTRAINT "initial_consultations_observations_check" CHECK (length(observations) <= 20000);

ALTER TABLE "public"."initial_consultations" ADD CONSTRAINT "initial_consultations_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."initial_consultations" ADD CONSTRAINT "initial_consultations_source_filename_check" CHECK (length(source_filename) >= 1 AND length(source_filename) <= 255);

ALTER TABLE "public"."initial_consultations" ADD CONSTRAINT "initial_consultations_source_worksheet_check" CHECK (length(source_worksheet) >= 1 AND length(source_worksheet) <= 100);

ALTER TABLE "public"."initial_consultations" ADD CONSTRAINT "initial_consultations_status_check" CHECK (status = ANY (ARRAY['imported'::text, 'in_review'::text, 'reviewed'::text]));

ALTER TABLE "public"."initial_consultations" ADD CONSTRAINT "initial_consultations_title_check" CHECK (length(btrim(title)) >= 1 AND length(btrim(title)) <= 200);

ALTER TABLE "public"."master_data_objects" ADD CONSTRAINT "master_data_objects_description_check" CHECK (length(description) <= 1000);

ALTER TABLE "public"."master_data_objects" ADD CONSTRAINT "master_data_objects_id_check" CHECK (id ~ '^[a-z][a-z0-9-]{1,79}$'::text);

ALTER TABLE "public"."master_data_objects" ADD CONSTRAINT "master_data_objects_name_check" CHECK (length(btrim(name)) >= 2 AND length(btrim(name)) <= 120);

ALTER TABLE "public"."master_data_objects" ADD CONSTRAINT "master_data_objects_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."organization_assessment_cycles" ADD CONSTRAINT "organization_assessment_cycles_final_assessment_id_key" UNIQUE (final_assessment_id);

ALTER TABLE "public"."organization_assessment_cycles" ADD CONSTRAINT "organization_assessment_cycles_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."organization_assessment_cycles" ADD CONSTRAINT "organization_assessment_cycles_status_check" CHECK (status = ANY (ARRAY['open'::text, 'submitted'::text]));

ALTER TABLE "public"."organization_assessment_cycles" ADD CONSTRAINT "organization_assessment_cycles_title_check" CHECK (length(btrim(title)) >= 2 AND length(btrim(title)) <= 120);

ALTER TABLE "public"."organization_assessment_sections" ADD CONSTRAINT "organization_assessment_sections_answers_check" CHECK (jsonb_typeof(answers) = 'object'::text);

ALTER TABLE "public"."organization_assessment_sections" ADD CONSTRAINT "organization_assessment_sections_cycle_id_domain_id_key" UNIQUE (cycle_id, domain_id);

ALTER TABLE "public"."organization_assessment_sections" ADD CONSTRAINT "organization_assessment_sections_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."organization_assessment_sections" ADD CONSTRAINT "organization_assessment_sections_question_snapshot_check" CHECK (jsonb_typeof(question_snapshot) = 'array'::text AND jsonb_array_length(question_snapshot) > 0);

ALTER TABLE "public"."organization_assessment_sections" ADD CONSTRAINT "organization_assessment_sections_status_check" CHECK (status = ANY (ARRAY['draft'::text, 'submitted'::text]));

ALTER TABLE "public"."organization_authorizations" ADD CONSTRAINT "organization_authorizations_organization_id_notice_version__key" UNIQUE (organization_id, notice_version, authorized_by);

ALTER TABLE "public"."organization_authorizations" ADD CONSTRAINT "organization_authorizations_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."organization_memberships" ADD CONSTRAINT "organization_memberships_member_role_check" CHECK (member_role = ANY (ARRAY['company_admin'::text, 'contributor'::text]));

ALTER TABLE "public"."organization_memberships" ADD CONSTRAINT "organization_memberships_pkey" PRIMARY KEY (organization_id, user_id);

ALTER TABLE "public"."organization_memberships" ADD CONSTRAINT "organization_memberships_user_id_key" UNIQUE (user_id);

ALTER TABLE "public"."organization_profiles" ADD CONSTRAINT "organization_location_count" CHECK (data ? 'numberOfLocations'::text AND jsonb_typeof(data -> 'numberOfLocations'::text) = 'number'::text AND ((data ->> 'numberOfLocations'::text)::numeric) >= 1::numeric);

ALTER TABLE "public"."organization_profiles" ADD CONSTRAINT "organization_name_required" CHECK (length(btrim(COALESCE(data ->> 'organizationName'::text, ''::text))) >= 2);

ALTER TABLE "public"."organization_profiles" ADD CONSTRAINT "organization_profiles_pkey" PRIMARY KEY (owner_id);

ALTER TABLE "public"."process_catalog" ADD CONSTRAINT "different_parent" CHECK (parent_id IS NULL OR parent_id <> id);

ALTER TABLE "public"."process_catalog" ADD CONSTRAINT "process_catalog_id_check" CHECK (id ~ '^[a-z][a-z0-9_-]{1,69}$'::text);

ALTER TABLE "public"."process_catalog" ADD CONSTRAINT "process_catalog_name_check" CHECK (length(btrim(name)) >= 2 AND length(btrim(name)) <= 150);

ALTER TABLE "public"."process_catalog" ADD CONSTRAINT "process_catalog_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."process_types" ADD CONSTRAINT "process_types_id_check" CHECK (id ~ '^[a-z][a-z0-9_-]{1,49}$'::text);

ALTER TABLE "public"."process_types" ADD CONSTRAINT "process_types_name_check" CHECK (length(btrim(name)) >= 2 AND length(btrim(name)) <= 120);

ALTER TABLE "public"."process_types" ADD CONSTRAINT "process_types_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."profiles" ADD CONSTRAINT "profiles_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."profiles" ADD CONSTRAINT "profiles_role_check" CHECK (role = ANY (ARRAY['client'::text, 'admin'::text]));

ALTER TABLE "public"."profiles" ADD CONSTRAINT "tsg_profiles_username_format" CHECK (username IS NULL OR username ~ '^[A-Z][A-Z0-9_-]{2,31}$'::text);

ALTER TABLE "public"."question_bank" ADD CONSTRAINT "content_has_question" CHECK (length(COALESCE(content ->> 'question'::text, ''::text)) > 0);

ALTER TABLE "public"."question_bank" ADD CONSTRAINT "content_question_id_matches" CHECK ((content ->> 'id'::text) = id);

ALTER TABLE "public"."question_bank" ADD CONSTRAINT "question_bank_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."question_classification_options" ADD CONSTRAINT "question_classification_options_id_check" CHECK (id ~ '^[a-z][a-z0-9-]{1,49}$'::text);

ALTER TABLE "public"."question_classification_options" ADD CONSTRAINT "question_classification_options_kind_check" CHECK (kind = ANY (ARRAY['domain_element'::text, 'change_element'::text]));

ALTER TABLE "public"."question_classification_options" ADD CONSTRAINT "question_classification_options_label_check" CHECK (length(btrim(label)) >= 2 AND length(btrim(label)) <= 120);

ALTER TABLE "public"."question_classification_options" ADD CONSTRAINT "question_classification_options_pkey" PRIMARY KEY (kind, id);

ALTER TABLE "public"."report_deliveries" ADD CONSTRAINT "report_deliveries_pkey" PRIMARY KEY (assessment_id);

ALTER TABLE "public"."report_deliveries" ADD CONSTRAINT "report_deliveries_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'sent'::text, 'failed'::text]));

ALTER TABLE "public"."reports" ADD CONSTRAINT "reports_assessment_id_key" UNIQUE (assessment_id);

ALTER TABLE "public"."reports" ADD CONSTRAINT "reports_pkey" PRIMARY KEY (id);

ALTER TABLE "public"."assessment_blueprint_edit_history" ADD CONSTRAINT "assessment_blueprint_edit_history_assessment_id_fkey" FOREIGN KEY (assessment_id) REFERENCES assessments(id) ON DELETE CASCADE;

ALTER TABLE "public"."assessment_blueprint_edit_history" ADD CONSTRAINT "assessment_blueprint_edit_history_edited_by_fkey" FOREIGN KEY (edited_by) REFERENCES auth.users(id);

ALTER TABLE "public"."assessment_blueprint_edits" ADD CONSTRAINT "assessment_blueprint_edits_assessment_id_fkey" FOREIGN KEY (assessment_id) REFERENCES assessments(id) ON DELETE CASCADE;

ALTER TABLE "public"."assessment_blueprint_edits" ADD CONSTRAINT "assessment_blueprint_edits_updated_by_fkey" FOREIGN KEY (updated_by) REFERENCES auth.users(id);

ALTER TABLE "public"."assessment_notifications" ADD CONSTRAINT "assessment_notifications_assessment_id_fkey" FOREIGN KEY (assessment_id) REFERENCES assessments(id) ON DELETE CASCADE;

ALTER TABLE "public"."assessments" ADD CONSTRAINT "assessments_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES auth.users(id);

ALTER TABLE "public"."assessments" ADD CONSTRAINT "assessments_review_released_by_fkey" FOREIGN KEY (review_released_by) REFERENCES auth.users(id);

ALTER TABLE "public"."client_assessment_scopes" ADD CONSTRAINT "client_assessment_scopes_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."client_assessment_scopes" ADD CONSTRAINT "client_assessment_scopes_updated_by_fkey" FOREIGN KEY (updated_by) REFERENCES auth.users(id);

ALTER TABLE "public"."client_organizations" ADD CONSTRAINT "client_organizations_created_by_fkey" FOREIGN KEY (created_by) REFERENCES auth.users(id);

ALTER TABLE "public"."client_password_reset_events" ADD CONSTRAINT "client_password_reset_events_administrator_id_fkey" FOREIGN KEY (administrator_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE "public"."client_password_reset_events" ADD CONSTRAINT "client_password_reset_events_client_id_fkey" FOREIGN KEY (client_id) REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE "public"."initial_consultation_audit" ADD CONSTRAINT "initial_consultation_audit_actor_id_fkey" FOREIGN KEY (actor_id) REFERENCES profiles(id);

ALTER TABLE "public"."initial_consultation_audit" ADD CONSTRAINT "initial_consultation_audit_consultation_id_fkey" FOREIGN KEY (consultation_id) REFERENCES initial_consultations(id);

ALTER TABLE "public"."initial_consultation_audit" ADD CONSTRAINT "initial_consultation_audit_item_id_fkey" FOREIGN KEY (item_id) REFERENCES initial_consultation_items(id);

ALTER TABLE "public"."initial_consultation_items" ADD CONSTRAINT "initial_consultation_items_consultation_id_fkey" FOREIGN KEY (consultation_id) REFERENCES initial_consultations(id);

ALTER TABLE "public"."initial_consultation_items" ADD CONSTRAINT "initial_consultation_items_reviewed_by_fkey" FOREIGN KEY (reviewed_by) REFERENCES profiles(id);

ALTER TABLE "public"."initial_consultations" ADD CONSTRAINT "initial_consultations_client_user_id_fkey" FOREIGN KEY (client_user_id) REFERENCES profiles(id);

ALTER TABLE "public"."initial_consultations" ADD CONSTRAINT "initial_consultations_created_by_fkey" FOREIGN KEY (created_by) REFERENCES profiles(id);

ALTER TABLE "public"."initial_consultations" ADD CONSTRAINT "initial_consultations_reviewed_by_fkey" FOREIGN KEY (reviewed_by) REFERENCES profiles(id);

ALTER TABLE "public"."master_data_objects" ADD CONSTRAINT "master_data_objects_category_id_fkey" FOREIGN KEY (category_id) REFERENCES process_catalog(id);

ALTER TABLE "public"."master_data_objects" ADD CONSTRAINT "master_data_objects_domain_id_fkey" FOREIGN KEY (domain_id) REFERENCES assessment_domains(id);

ALTER TABLE "public"."organization_assessment_cycles" ADD CONSTRAINT "organization_assessment_cycles_final_assessment_id_fkey" FOREIGN KEY (final_assessment_id) REFERENCES assessments(id) DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE "public"."organization_assessment_cycles" ADD CONSTRAINT "organization_assessment_cycles_organization_id_fkey" FOREIGN KEY (organization_id) REFERENCES client_organizations(id);

ALTER TABLE "public"."organization_assessment_cycles" ADD CONSTRAINT "organization_assessment_cycles_submitted_by_fkey" FOREIGN KEY (submitted_by) REFERENCES auth.users(id);

ALTER TABLE "public"."organization_assessment_sections" ADD CONSTRAINT "organization_assessment_sections_cycle_id_fkey" FOREIGN KEY (cycle_id) REFERENCES organization_assessment_cycles(id);

ALTER TABLE "public"."organization_assessment_sections" ADD CONSTRAINT "organization_assessment_sections_domain_id_fkey" FOREIGN KEY (domain_id) REFERENCES assessment_domains(id);

ALTER TABLE "public"."organization_assessment_sections" ADD CONSTRAINT "organization_assessment_sections_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES auth.users(id);

ALTER TABLE "public"."organization_authorizations" ADD CONSTRAINT "organization_authorizations_authorized_by_fkey" FOREIGN KEY (authorized_by) REFERENCES auth.users(id);

ALTER TABLE "public"."organization_authorizations" ADD CONSTRAINT "organization_authorizations_organization_id_fkey" FOREIGN KEY (organization_id) REFERENCES client_organizations(id);

ALTER TABLE "public"."organization_memberships" ADD CONSTRAINT "organization_memberships_organization_id_fkey" FOREIGN KEY (organization_id) REFERENCES client_organizations(id) ON DELETE RESTRICT;

ALTER TABLE "public"."organization_memberships" ADD CONSTRAINT "organization_memberships_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE RESTRICT;

ALTER TABLE "public"."organization_profiles" ADD CONSTRAINT "organization_profiles_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."process_catalog" ADD CONSTRAINT "process_catalog_parent_id_fkey" FOREIGN KEY (parent_id) REFERENCES process_catalog(id);

ALTER TABLE "public"."process_catalog" ADD CONSTRAINT "process_catalog_type_id_fkey" FOREIGN KEY (type_id) REFERENCES process_types(id);

ALTER TABLE "public"."profiles" ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE "public"."report_deliveries" ADD CONSTRAINT "report_deliveries_assessment_id_fkey" FOREIGN KEY (assessment_id) REFERENCES assessments(id) ON DELETE CASCADE;

ALTER TABLE "public"."report_deliveries" ADD CONSTRAINT "report_deliveries_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES auth.users(id);

ALTER TABLE "public"."reports" ADD CONSTRAINT "reports_assessment_id_fkey" FOREIGN KEY (assessment_id) REFERENCES assessments(id) ON DELETE CASCADE;

ALTER TABLE "public"."reports" ADD CONSTRAINT "reports_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES auth.users(id);

-- Standalone indexes (PK/UNIQUE constraint indexes are created by constraints above).

CREATE INDEX blueprint_edit_history_assessment_idx ON public.assessment_blueprint_edit_history USING btree (assessment_id, revision);

CREATE INDEX tsg_notification_status_idx ON public.assessment_notifications USING btree (status, updated_at);

CREATE INDEX tsg_assessments_owner ON public.assessments USING btree (owner_id, updated_at DESC);

CREATE INDEX tsg_assessments_stage ON public.assessments USING btree (stage);

CREATE INDEX tsg_maturity_submissions ON public.assessments USING btree (id) WHERE (stage = 'submitted'::text);

CREATE INDEX tsg_scope_owner ON public.client_assessment_scopes USING btree (owner_id);

CREATE UNIQUE INDEX unique_client_organization_name ON public.client_organizations USING btree (lower(btrim(name)));

CREATE INDEX client_password_resets_by_client ON public.client_password_reset_events USING btree (client_id, created_at DESC);

CREATE INDEX global_observation_domain_idx ON public.global_benchmark_observations USING btree (domain_id, metric_key, observation_period);

CREATE INDEX tsg_consultation_audit_order ON public.initial_consultation_audit USING btree (consultation_id, id);

CREATE UNIQUE INDEX tsg_consultation_reference_unique ON public.initial_consultation_items USING btree (consultation_id, lower(btrim(question_ref))) WHERE (btrim(question_ref) <> ''::text);

CREATE INDEX tsg_consultations_client_date ON public.initial_consultations USING btree (client_user_id, consultation_date DESC);

CREATE INDEX tsg_consultations_status ON public.initial_consultations USING btree (status, created_at DESC);

CREATE INDEX tsg_master_data_object_lookup ON public.master_data_objects USING btree (domain_id, category_id);

CREATE UNIQUE INDEX tsg_master_data_object_unique_name ON public.master_data_objects USING btree (domain_id, category_id, lower(btrim(name)));

CREATE INDEX organization_cycles_org_idx ON public.organization_assessment_cycles USING btree (organization_id, created_at DESC);

CREATE INDEX organization_sections_owner_idx ON public.organization_assessment_sections USING btree (owner_id, status);

CREATE UNIQUE INDEX one_company_admin_per_organization ON public.organization_memberships USING btree (organization_id) WHERE (member_role = 'company_admin'::text);

CREATE INDEX tsg_profiles_active ON public.profiles USING btree (is_active) WHERE (role = 'client'::text);

CREATE UNIQUE INDEX tsg_profiles_username_unique_ci ON public.profiles USING btree (lower(username)) WHERE (username IS NOT NULL);

CREATE INDEX tsg_questions_order ON public.question_bank USING btree ("position");

CREATE UNIQUE INDEX tsg_unique_question_classification_label ON public.question_classification_options USING btree (kind, lower(btrim(label)));

-- Final triggers.

CREATE TRIGGER on_user_created_tsg AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION private.create_profile();

CREATE TRIGGER enforce_new_tsg_business_assessment BEFORE INSERT OR UPDATE OF data ON assessments FOR EACH ROW EXECUTE FUNCTION private.enforce_new_business_assessment();

CREATE TRIGGER guard_assessment_update BEFORE UPDATE ON assessments FOR EACH ROW EXECUTE FUNCTION private.guard_assessment_update();

CREATE TRIGGER guard_company_assessment_delete BEFORE DELETE ON assessments FOR EACH ROW EXECUTE FUNCTION private.guard_company_assessment_delete();

CREATE TRIGGER guard_new_tsg_assessment_scope BEFORE INSERT OR UPDATE ON assessments FOR EACH ROW EXECUTE FUNCTION private.guard_new_assessment_scope();

CREATE TRIGGER tsg_assessment_email_events AFTER INSERT OR UPDATE OF stage, review_status ON assessments FOR EACH ROW EXECUTE FUNCTION private.enqueue_assessment_emails();

CREATE TRIGGER validate_tsg_master_data_object BEFORE INSERT OR UPDATE OF content ON question_bank FOR EACH ROW EXECUTE FUNCTION private.validate_tsg_master_data_object();

CREATE TRIGGER validate_tsg_question_classification BEFORE INSERT OR UPDATE ON question_bank FOR EACH ROW EXECUTE FUNCTION private.validate_question_classification();

CREATE TRIGGER validate_tsg_question_elements BEFORE INSERT OR UPDATE OF content ON question_bank FOR EACH ROW EXECUTE FUNCTION private.validate_tsg_question_elements();

CREATE TRIGGER guard_reviewed_report_index BEFORE INSERT OR UPDATE ON reports FOR EACH ROW EXECUTE FUNCTION private.guard_reviewed_report_index();

CREATE TRIGGER validate_tsg_process_parent BEFORE INSERT OR UPDATE ON process_catalog FOR EACH ROW EXECUTE FUNCTION private.validate_process_catalog();

CREATE TRIGGER validate_tsg_scope BEFORE INSERT OR UPDATE ON client_assessment_scopes FOR EACH ROW EXECUTE FUNCTION private.validate_assessment_scope();

CREATE TRIGGER validate_tsg_master_data_catalog BEFORE INSERT OR UPDATE ON master_data_objects FOR EACH ROW EXECUTE FUNCTION private.validate_tsg_master_data_catalog();

CREATE TRIGGER preserve_external_observation_audit BEFORE UPDATE ON global_benchmark_observations FOR EACH ROW EXECUTE FUNCTION private.preserve_global_observation_audit();

-- Secure all application tables by default; service_role retains required server access.

REVOKE ALL ON TABLE "public"."assessment_blueprint_edit_history" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."assessment_blueprint_edit_history" TO service_role;

ALTER TABLE "public"."assessment_blueprint_edit_history" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."assessment_blueprint_edits" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."assessment_blueprint_edits" TO service_role;

ALTER TABLE "public"."assessment_blueprint_edits" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."assessment_domains" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."assessment_domains" TO service_role;

ALTER TABLE "public"."assessment_domains" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."assessment_notifications" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."assessment_notifications" TO service_role;

ALTER TABLE "public"."assessment_notifications" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."assessments" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."assessments" TO service_role;

ALTER TABLE "public"."assessments" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."client_assessment_scopes" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."client_assessment_scopes" TO service_role;

ALTER TABLE "public"."client_assessment_scopes" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."client_organizations" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."client_organizations" TO service_role;

ALTER TABLE "public"."client_organizations" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."client_password_reset_events" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."client_password_reset_events" TO service_role;

ALTER TABLE "public"."client_password_reset_events" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."global_benchmark_observations" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."global_benchmark_observations" TO service_role;

ALTER TABLE "public"."global_benchmark_observations" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."global_benchmark_refresh_runs" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."global_benchmark_refresh_runs" TO service_role;

ALTER TABLE "public"."global_benchmark_refresh_runs" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."global_benchmark_settings" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."global_benchmark_settings" TO service_role;

ALTER TABLE "public"."global_benchmark_settings" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."initial_consultation_audit" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."initial_consultation_audit" TO service_role;

ALTER TABLE "public"."initial_consultation_audit" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."initial_consultation_items" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."initial_consultation_items" TO service_role;

ALTER TABLE "public"."initial_consultation_items" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."initial_consultations" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."initial_consultations" TO service_role;

ALTER TABLE "public"."initial_consultations" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."master_data_objects" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."master_data_objects" TO service_role;

ALTER TABLE "public"."master_data_objects" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."organization_assessment_cycles" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."organization_assessment_cycles" TO service_role;

ALTER TABLE "public"."organization_assessment_cycles" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."organization_assessment_sections" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."organization_assessment_sections" TO service_role;

ALTER TABLE "public"."organization_assessment_sections" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."organization_authorizations" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."organization_authorizations" TO service_role;

ALTER TABLE "public"."organization_authorizations" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."organization_memberships" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."organization_memberships" TO service_role;

ALTER TABLE "public"."organization_memberships" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."organization_profiles" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."organization_profiles" TO service_role;

ALTER TABLE "public"."organization_profiles" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."process_catalog" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."process_catalog" TO service_role;

ALTER TABLE "public"."process_catalog" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."process_types" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."process_types" TO service_role;

ALTER TABLE "public"."process_types" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."profiles" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."profiles" TO service_role;

ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."question_bank" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."question_bank" TO service_role;

ALTER TABLE "public"."question_bank" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."question_classification_options" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."question_classification_options" TO service_role;

ALTER TABLE "public"."question_classification_options" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."report_deliveries" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."report_deliveries" TO service_role;

ALTER TABLE "public"."report_deliveries" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "public"."reports" FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE "public"."reports" TO service_role;

ALTER TABLE "public"."reports" ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA private TO authenticated,service_role;

GRANT SELECT ON TABLE "public"."question_bank" TO authenticated;

GRANT UPDATE ON TABLE "public"."question_bank" TO authenticated;

GRANT SELECT ON TABLE "public"."reports" TO authenticated;

GRANT SELECT ON TABLE "public"."report_deliveries" TO authenticated;

GRANT INSERT ON TABLE "public"."organization_profiles" TO authenticated;

GRANT SELECT ON TABLE "public"."organization_profiles" TO authenticated;

GRANT UPDATE ON TABLE "public"."organization_profiles" TO authenticated;

GRANT SELECT ON TABLE "public"."assessments" TO authenticated;

GRANT DELETE ON TABLE "public"."assessments" TO authenticated;

GRANT INSERT ON TABLE "public"."client_assessment_scopes" TO authenticated;

GRANT SELECT ON TABLE "public"."client_assessment_scopes" TO authenticated;

GRANT UPDATE ON TABLE "public"."client_assessment_scopes" TO authenticated;

GRANT INSERT ON TABLE "public"."assessment_domains" TO authenticated;

GRANT SELECT ON TABLE "public"."assessment_domains" TO authenticated;

GRANT UPDATE ON TABLE "public"."assessment_domains" TO authenticated;

GRANT INSERT ON TABLE "public"."process_types" TO authenticated;

GRANT SELECT ON TABLE "public"."process_types" TO authenticated;

GRANT UPDATE ON TABLE "public"."process_types" TO authenticated;

GRANT INSERT ON TABLE "public"."process_catalog" TO authenticated;

GRANT SELECT ON TABLE "public"."process_catalog" TO authenticated;

GRANT UPDATE ON TABLE "public"."process_catalog" TO authenticated;

GRANT SELECT ON TABLE "public"."profiles" TO authenticated;

GRANT SELECT ON TABLE "public"."assessment_notifications" TO authenticated;

GRANT INSERT ON TABLE "public"."question_classification_options" TO authenticated;

GRANT SELECT ON TABLE "public"."question_classification_options" TO authenticated;

GRANT SELECT ON TABLE "public"."initial_consultation_audit" TO authenticated;

GRANT SELECT ON TABLE "public"."initial_consultations" TO authenticated;

GRANT SELECT ON TABLE "public"."initial_consultation_items" TO authenticated;

GRANT INSERT ON TABLE "public"."master_data_objects" TO authenticated;

GRANT SELECT ON TABLE "public"."master_data_objects" TO authenticated;

GRANT SELECT ON TABLE "public"."organization_assessment_cycles" TO authenticated;

GRANT SELECT ON TABLE "public"."organization_assessment_sections" TO authenticated;

GRANT SELECT ON TABLE "public"."client_organizations" TO authenticated;

GRANT SELECT ON TABLE "public"."organization_memberships" TO authenticated;

GRANT SELECT ON TABLE "public"."organization_authorizations" TO authenticated;

GRANT SELECT ON TABLE "public"."global_benchmark_settings" TO authenticated;

GRANT SELECT ON TABLE "public"."global_benchmark_observations" TO authenticated;

GRANT SELECT ON TABLE "public"."global_benchmark_refresh_runs" TO authenticated;

GRANT SELECT ON TABLE "public"."assessment_blueprint_edits" TO authenticated;

GRANT SELECT ON TABLE "public"."assessment_blueprint_edit_history" TO authenticated;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- Revoke default PUBLIC function execution and restore only declared app access.

REVOKE ALL ON FUNCTION "private"."account_active"(p_user_id uuid) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "private"."create_profile"() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "private"."enforce_new_business_assessment"() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "private"."enqueue_assessment_emails"() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "private"."guard_assessment_update"() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "private"."guard_company_assessment_delete"() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "private"."guard_new_assessment_scope"() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "private"."guard_reviewed_report_index"() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "private"."is_admin"() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "private"."is_company_admin"(p_organization uuid) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "private"."is_company_member"(p_organization uuid) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "private"."preserve_global_observation_audit"() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "private"."require_studio_admin"() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "private"."validate_assessment_scope"() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "private"."validate_process_catalog"() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "private"."validate_question_classification"() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "private"."validate_tsg_master_data_catalog"() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "private"."validate_tsg_master_data_object"() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "private"."validate_tsg_question_elements"() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "public"."add_organization_member"(p_organization uuid, p_user uuid, p_role text) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "public"."admin_maturity_assessments"(p_after uuid, p_limit integer) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "public"."archive_custom_assessment_domain"(p_domain_id text, p_restore boolean) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "public"."assign_organization_section"(p_cycle uuid, p_user uuid, p_domain text, p_question_count integer) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "public"."assign_organization_section_selected"(p_cycle uuid, p_user uuid, p_domain text, p_question_ids text[], p_question_count integer) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "public"."claim_assessment_notification"(p_assessment_id uuid, p_kind text) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "public"."claim_global_benchmark_refresh"(p_scheduled boolean) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "public"."company_team_directory"(p_organization uuid) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "public"."create_client_organization"(p_name text, p_industry text) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "public"."create_organization_cycle"(p_organization uuid, p_title text) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "public"."delete_archived_assessment_domain"(p_domain_id text) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "public"."delete_initial_consultation"(p_consultation_id uuid, p_expected_revision integer) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "public"."find_consultation_clients"(p_username text) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "public"."get_company_profile_summary"() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "public"."import_initial_consultation"(p_import_id uuid, p_client_id uuid, p_username text, p_title text, p_consultation_date date, p_filename text, p_worksheet text, p_header_row integer, p_column_mapping jsonb, p_items jsonb) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "public"."record_organization_authorization"(p_notice_version text) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "public"."save_assessment_blueprint_edit"(p_assessment_id uuid, p_recommendation_id text, p_edit jsonb, p_expected_revision integer) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "public"."save_consultation_item"(p_item_id uuid, p_expected_revision integer, p_remarks text, p_score smallint, p_reviewed boolean) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "public"."save_consultation_review"(p_consultation_id uuid, p_expected_revision integer, p_observations text, p_status text) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "public"."save_organization_section"(p_section uuid, p_answers jsonb, p_submit boolean) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "public"."set_assessment_review_status"(p_assessment_id uuid, p_ready boolean) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION "public"."submit_organization_cycle"(p_cycle uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION "private"."is_company_member"(p_organization uuid) TO authenticated;

GRANT EXECUTE ON FUNCTION "private"."is_company_admin"(p_organization uuid) TO authenticated;

GRANT EXECUTE ON FUNCTION "private"."account_active"(p_user_id uuid) TO authenticated;

GRANT EXECUTE ON FUNCTION "private"."is_admin"() TO authenticated;

GRANT EXECUTE ON FUNCTION "public"."archive_custom_assessment_domain"(p_domain_id text, p_restore boolean) TO authenticated;

GRANT EXECUTE ON FUNCTION "public"."import_initial_consultation"(p_import_id uuid, p_client_id uuid, p_username text, p_title text, p_consultation_date date, p_filename text, p_worksheet text, p_header_row integer, p_column_mapping jsonb, p_items jsonb) TO authenticated;

GRANT EXECUTE ON FUNCTION "public"."get_company_profile_summary"() TO authenticated;

GRANT EXECUTE ON FUNCTION "public"."save_consultation_item"(p_item_id uuid, p_expected_revision integer, p_remarks text, p_score smallint, p_reviewed boolean) TO authenticated;

GRANT EXECUTE ON FUNCTION "public"."find_consultation_clients"(p_username text) TO authenticated;

GRANT EXECUTE ON FUNCTION "public"."save_consultation_review"(p_consultation_id uuid, p_expected_revision integer, p_observations text, p_status text) TO authenticated;

GRANT EXECUTE ON FUNCTION "public"."admin_maturity_assessments"(p_after uuid, p_limit integer) TO authenticated;

GRANT EXECUTE ON FUNCTION "public"."delete_initial_consultation"(p_consultation_id uuid, p_expected_revision integer) TO authenticated;

GRANT EXECUTE ON FUNCTION "public"."delete_archived_assessment_domain"(p_domain_id text) TO authenticated;

GRANT EXECUTE ON FUNCTION "public"."create_client_organization"(p_name text, p_industry text) TO authenticated;

GRANT EXECUTE ON FUNCTION "public"."add_organization_member"(p_organization uuid, p_user uuid, p_role text) TO authenticated;

GRANT EXECUTE ON FUNCTION "public"."create_organization_cycle"(p_organization uuid, p_title text) TO authenticated;

GRANT EXECUTE ON FUNCTION "public"."assign_organization_section"(p_cycle uuid, p_user uuid, p_domain text, p_question_count integer) TO authenticated;

GRANT EXECUTE ON FUNCTION "public"."save_organization_section"(p_section uuid, p_answers jsonb, p_submit boolean) TO authenticated;

GRANT EXECUTE ON FUNCTION "public"."record_organization_authorization"(p_notice_version text) TO authenticated;

GRANT EXECUTE ON FUNCTION "public"."company_team_directory"(p_organization uuid) TO authenticated;

GRANT EXECUTE ON FUNCTION "public"."submit_organization_cycle"(p_cycle uuid) TO authenticated;

GRANT EXECUTE ON FUNCTION "public"."assign_organization_section_selected"(p_cycle uuid, p_user uuid, p_domain text, p_question_ids text[], p_question_count integer) TO authenticated;

GRANT EXECUTE ON FUNCTION "public"."save_assessment_blueprint_edit"(p_assessment_id uuid, p_recommendation_id text, p_edit jsonb, p_expected_revision integer) TO authenticated;

GRANT EXECUTE ON FUNCTION "public"."set_assessment_review_status"(p_assessment_id uuid, p_ready boolean) TO authenticated;

-- Row-level policies exactly as the final migration chain, on public or managed storage.objects.

CREATE POLICY "blueprint audit admin only" ON "public"."assessment_blueprint_edit_history" AS PERMISSIVE FOR SELECT TO "authenticated" USING (( SELECT private.is_admin() AS is_admin));

CREATE POLICY "blueprint edits admin or released owner" ON "public"."assessment_blueprint_edits" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((( SELECT private.is_admin() AS is_admin) OR (( SELECT private.account_active() AS account_active) AND (EXISTS ( SELECT 1
   FROM assessments a
  WHERE ((a.id = assessment_blueprint_edits.assessment_id) AND (a.owner_id = ( SELECT auth.uid() AS uid)) AND (a.stage = 'submitted'::text) AND (a.review_status = 'ready'::text)))))));

CREATE POLICY "assessment domains read" ON "public"."assessment_domains" AS PERMISSIVE FOR SELECT TO "authenticated" USING (( SELECT private.account_active() AS account_active));

CREATE POLICY "assessment domains write admin" ON "public"."assessment_domains" AS PERMISSIVE FOR ALL TO "authenticated" USING (( SELECT private.is_admin() AS is_admin)) WITH CHECK (( SELECT private.is_admin() AS is_admin));

CREATE POLICY "Admin views assessment notifications" ON "public"."assessment_notifications" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((( SELECT private.is_admin() AS is_admin) AND ( SELECT private.account_active() AS account_active)));

CREATE POLICY "assessments delete draft or admin" ON "public"."assessments" AS PERMISSIVE FOR DELETE TO "authenticated" USING ((((owner_id = ( SELECT auth.uid() AS uid)) AND (stage = 'draft'::text) AND ( SELECT private.account_active() AS account_active)) OR ( SELECT private.is_admin() AS is_admin)));

CREATE POLICY "assessments insert owner" ON "public"."assessments" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((owner_id = ( SELECT auth.uid() AS uid)) AND ( SELECT private.account_active() AS account_active)));

CREATE POLICY "assessments select owner or admin" ON "public"."assessments" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((((owner_id = ( SELECT auth.uid() AS uid)) AND ( SELECT private.account_active() AS account_active)) OR ( SELECT private.is_admin() AS is_admin)));

CREATE POLICY "assessments update draft or admin" ON "public"."assessments" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((((owner_id = ( SELECT auth.uid() AS uid)) AND (stage = 'draft'::text) AND ( SELECT private.account_active() AS account_active)) OR ( SELECT private.is_admin() AS is_admin))) WITH CHECK ((((owner_id = ( SELECT auth.uid() AS uid)) AND ( SELECT private.account_active() AS account_active)) OR ( SELECT private.is_admin() AS is_admin)));

CREATE POLICY "client scope insert admin" ON "public"."client_assessment_scopes" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (( SELECT private.is_admin() AS is_admin));

CREATE POLICY "client scope read self or admin" ON "public"."client_assessment_scopes" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((((owner_id = ( SELECT auth.uid() AS uid)) AND ( SELECT private.account_active() AS account_active)) OR ( SELECT private.is_admin() AS is_admin)));

CREATE POLICY "client scope update admin" ON "public"."client_assessment_scopes" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (( SELECT private.is_admin() AS is_admin)) WITH CHECK (( SELECT private.is_admin() AS is_admin));

CREATE POLICY "members view own organization" ON "public"."client_organizations" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((( SELECT private.is_admin() AS is_admin) OR ( SELECT private.is_company_member(client_organizations.id) AS is_company_member)));

CREATE POLICY "TSG admins see sourced observations" ON "public"."global_benchmark_observations" AS PERMISSIVE FOR SELECT TO "authenticated" USING (( SELECT private.is_admin() AS is_admin));

CREATE POLICY "TSG admins see refresh audit" ON "public"."global_benchmark_refresh_runs" AS PERMISSIVE FOR SELECT TO "authenticated" USING (( SELECT private.is_admin() AS is_admin));

CREATE POLICY "TSG admins configure global module" ON "public"."global_benchmark_settings" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (( SELECT private.is_admin() AS is_admin)) WITH CHECK (( SELECT private.is_admin() AS is_admin));

CREATE POLICY "TSG admins see global settings" ON "public"."global_benchmark_settings" AS PERMISSIVE FOR SELECT TO "authenticated" USING (( SELECT private.is_admin() AS is_admin));

CREATE POLICY "consultation audit admin read" ON "public"."initial_consultation_audit" AS PERMISSIVE FOR SELECT TO "authenticated" USING (( SELECT private.is_admin() AS is_admin));

CREATE POLICY "consultation items admin read" ON "public"."initial_consultation_items" AS PERMISSIVE FOR SELECT TO "authenticated" USING (( SELECT private.is_admin() AS is_admin));

CREATE POLICY "consultations admin read" ON "public"."initial_consultations" AS PERMISSIVE FOR SELECT TO "authenticated" USING (( SELECT private.is_admin() AS is_admin));

CREATE POLICY "tsg master data objects admin insert" ON "public"."master_data_objects" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (( SELECT private.is_admin() AS is_admin));

CREATE POLICY "tsg master data objects admin read" ON "public"."master_data_objects" AS PERMISSIVE FOR SELECT TO "authenticated" USING (( SELECT private.is_admin() AS is_admin));

CREATE POLICY "members view assessment cycles" ON "public"."organization_assessment_cycles" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((( SELECT private.is_admin() AS is_admin) OR ( SELECT private.is_company_member(organization_assessment_cycles.organization_id) AS is_company_member)));

CREATE POLICY "team sections restricted" ON "public"."organization_assessment_sections" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((( SELECT private.is_admin() AS is_admin) OR ((owner_id = ( SELECT auth.uid() AS uid)) AND ( SELECT private.account_active() AS account_active)) OR (EXISTS ( SELECT 1
   FROM organization_assessment_cycles c
  WHERE ((c.id = organization_assessment_sections.cycle_id) AND ( SELECT private.is_company_admin(c.organization_id) AS is_company_admin))))));

CREATE POLICY "organization authorization visibility" ON "public"."organization_authorizations" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((( SELECT private.is_admin() AS is_admin) OR ( SELECT private.is_company_admin(organization_authorizations.organization_id) AS is_company_admin)));

CREATE POLICY "members view organization team" ON "public"."organization_memberships" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((( SELECT private.is_admin() AS is_admin) OR (user_id = ( SELECT auth.uid() AS uid)) OR ( SELECT private.is_company_admin(organization_memberships.organization_id) AS is_company_admin)));

CREATE POLICY "Organization owner can create" ON "public"."organization_profiles" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (((owner_id = ( SELECT auth.uid() AS uid)) AND ( SELECT private.account_active() AS account_active)));

CREATE POLICY "Organization owner can edit" ON "public"."organization_profiles" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (((owner_id = ( SELECT auth.uid() AS uid)) AND ( SELECT private.account_active() AS account_active))) WITH CHECK (((owner_id = ( SELECT auth.uid() AS uid)) AND ( SELECT private.account_active() AS account_active)));

CREATE POLICY "Organization owner can read" ON "public"."organization_profiles" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((((owner_id = ( SELECT auth.uid() AS uid)) AND ( SELECT private.account_active() AS account_active)) OR ( SELECT private.is_admin() AS is_admin)));

CREATE POLICY "process catalog read" ON "public"."process_catalog" AS PERMISSIVE FOR SELECT TO "authenticated" USING (( SELECT private.account_active() AS account_active));

CREATE POLICY "process catalog write admin" ON "public"."process_catalog" AS PERMISSIVE FOR ALL TO "authenticated" USING (( SELECT private.is_admin() AS is_admin)) WITH CHECK (( SELECT private.is_admin() AS is_admin));

CREATE POLICY "process types read" ON "public"."process_types" AS PERMISSIVE FOR SELECT TO "authenticated" USING (( SELECT private.account_active() AS account_active));

CREATE POLICY "process types write admin" ON "public"."process_types" AS PERMISSIVE FOR ALL TO "authenticated" USING (( SELECT private.is_admin() AS is_admin)) WITH CHECK (( SELECT private.is_admin() AS is_admin));

CREATE POLICY "view profile when self or admin" ON "public"."profiles" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((id = ( SELECT auth.uid() AS uid)) OR ( SELECT private.is_admin() AS is_admin)));

CREATE POLICY "questions edit admin" ON "public"."question_bank" AS PERMISSIVE FOR UPDATE TO "authenticated" USING (( SELECT private.is_admin() AS is_admin)) WITH CHECK (( SELECT private.is_admin() AS is_admin));

CREATE POLICY "questions insert admin" ON "public"."question_bank" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (( SELECT private.is_admin() AS is_admin));

CREATE POLICY "questions read assigned domains" ON "public"."question_bank" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((( SELECT private.is_admin() AS is_admin) OR (( SELECT private.account_active() AS account_active) AND active AND (EXISTS ( SELECT 1
   FROM assessment_domains d
  WHERE ((d.id = (question_bank.content ->> 'domain'::text)) AND d.active AND (((NOT (EXISTS ( SELECT 1
           FROM organization_memberships m
          WHERE (m.user_id = ( SELECT auth.uid() AS uid))))) AND ((NOT (EXISTS ( SELECT 1
           FROM client_assessment_scopes s
          WHERE (s.owner_id = ( SELECT auth.uid() AS uid))))) OR (EXISTS ( SELECT 1
           FROM client_assessment_scopes s
          WHERE ((s.owner_id = ( SELECT auth.uid() AS uid)) AND (d.id = ANY (s.domain_ids))))))) OR (EXISTS ( SELECT 1
           FROM ((organization_assessment_sections s
             JOIN organization_assessment_cycles c ON ((c.id = s.cycle_id)))
             JOIN organization_memberships m ON (((m.organization_id = c.organization_id) AND (m.user_id = ( SELECT auth.uid() AS uid)))))
          WHERE ((s.domain_id = d.id) AND (s.owner_id = ( SELECT auth.uid() AS uid))))))))))));

CREATE POLICY "question classifications insert admin" ON "public"."question_classification_options" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK (( SELECT private.is_admin() AS is_admin));

CREATE POLICY "question classifications read admin" ON "public"."question_classification_options" AS PERMISSIVE FOR SELECT TO "authenticated" USING (( SELECT private.is_admin() AS is_admin));

CREATE POLICY "deliveries read owner or admin" ON "public"."report_deliveries" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((((owner_id = ( SELECT auth.uid() AS uid)) AND ( SELECT private.account_active() AS account_active)) OR ( SELECT private.is_admin() AS is_admin)));

CREATE POLICY "reports read released owner or admin" ON "public"."reports" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((( SELECT private.is_admin() AS is_admin) OR ((owner_id = ( SELECT auth.uid() AS uid)) AND ( SELECT private.account_active() AS account_active) AND (EXISTS ( SELECT 1
   FROM assessments a
  WHERE ((a.id = reports.assessment_id) AND (a.owner_id = ( SELECT auth.uid() AS uid)) AND (a.stage = 'submitted'::text) AND (a.review_status = 'ready'::text)))))));

CREATE POLICY "storage view released owner or admin" ON "storage"."objects" AS PERMISSIVE FOR SELECT TO "authenticated" USING (((bucket_id = 'assessment-reports'::text) AND (EXISTS ( SELECT 1
   FROM (reports r
     JOIN assessments a ON ((a.id = r.assessment_id)))
  WHERE ((r.storage_path = objects.name) AND (( SELECT private.is_admin() AS is_admin) OR ((r.owner_id = ( SELECT auth.uid() AS uid)) AND ( SELECT private.account_active() AS account_active) AND (a.owner_id = ( SELECT auth.uid() AS uid)) AND (a.stage = 'submitted'::text) AND (a.review_status = 'ready'::text))))))));

INSERT INTO public.profiles(id,email,display_name,role)
 SELECT id,COALESCE(email,''),COALESCE(NULLIF(raw_user_meta_data->>'display_name',''),email,'Client'),'client'
 FROM auth.users ON CONFLICT(id) DO NOTHING;

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 VALUES ('assessment-reports','assessment-reports',false,10485760,ARRAY['application/pdf'])
 ON CONFLICT(id) DO NOTHING;

COMMIT;
