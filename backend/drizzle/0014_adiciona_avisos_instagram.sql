CREATE TABLE "oportunidades_instagram_avisos" (
	"prazo" date NOT NULL,
	"dias_antes" integer NOT NULL,
	"iniciado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"midia_id" text,
	CONSTRAINT "oportunidades_instagram_avisos_prazo_dias_antes_pk" PRIMARY KEY("prazo","dias_antes")
);

--> statement-breakpoint
DO $$
BEGIN
	IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
		REVOKE ALL ON "oportunidades_instagram_avisos" FROM anon, authenticated, service_role;
	END IF;
END
$$;
