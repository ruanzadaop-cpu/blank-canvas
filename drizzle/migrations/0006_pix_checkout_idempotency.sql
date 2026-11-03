CREATE TABLE public.pix_checkout_requests (
 request_id uuid PRIMARY KEY,
 payload_fingerprint text NOT NULL,
 charge_id uuid,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON TABLE public.pix_checkout_requests TO service_role;
ALTER TABLE public.pix_checkout_requests ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.pix_checkout_requests IS 'Server-only durable reservations preventing duplicate Pix creation; uncompleted requests are not automatically retried.';