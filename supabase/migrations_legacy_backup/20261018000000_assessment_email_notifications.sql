-- Demo notification outbox for Google Apps Script + Gmail.
-- No historical assessments are emailed by this migration.
CREATE TABLE IF NOT EXISTS public.assessment_notifications (
  assessment_id uuid NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('client_receipt', 'admin_submission', 'client_findings_ready')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'sent', 'failed')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  last_error text,
  sent_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (assessment_id, kind)
);
CREATE INDEX IF NOT EXISTS tsg_notification_status_idx ON public.assessment_notifications(status,updated_at);
ALTER TABLE public.assessment_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.assessment_notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.assessment_notifications TO authenticated;
GRANT SELECT, UPDATE ON public.assessment_notifications TO service_role;
DROP POLICY IF EXISTS "Admin views assessment notifications" ON public.assessment_notifications;
CREATE POLICY "Admin views assessment notifications" ON public.assessment_notifications
  FOR SELECT TO authenticated USING (
    (SELECT private.is_admin()) AND (SELECT private.account_active())
  );

-- Events are created atomically with the authoritative assessment transitions.
-- Updates to unrelated fields (PDF delivery, autosave) cannot create duplicates.
CREATE OR REPLACE FUNCTION private.enqueue_assessment_emails()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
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
$$;
REVOKE ALL ON FUNCTION private.enqueue_assessment_emails() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS tsg_assessment_email_events ON public.assessments;
CREATE TRIGGER tsg_assessment_email_events
AFTER INSERT OR UPDATE OF stage,review_status ON public.assessments
FOR EACH ROW EXECUTE FUNCTION private.enqueue_assessment_emails();

-- Atomic claim, used only by the Edge Function's service-role client.
-- A stale processing claim may be retried after five minutes. Apps Script
-- separately deduplicates mail acceptance by assessment ID and event kind.
CREATE OR REPLACE FUNCTION public.claim_assessment_notification(p_assessment_id uuid,p_kind text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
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
$$;
REVOKE ALL ON FUNCTION public.claim_assessment_notification(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_assessment_notification(uuid,text) TO service_role;
