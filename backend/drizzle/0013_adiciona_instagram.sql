CREATE TYPE "public"."situacao_instagram" AS ENUM('preparando', 'publicando', 'publicada', 'falha');--> statement-breakpoint
CREATE TABLE "oportunidades_instagram" (
	"oportunidade_id" integer PRIMARY KEY NOT NULL,
	"situacao" "situacao_instagram" NOT NULL,
	"iniciada_em" timestamp with time zone DEFAULT now() NOT NULL,
	"publicada_em" timestamp with time zone,
	"midia_id" text,
	"erro" text,
	CONSTRAINT "publicada_com_midia" CHECK (("oportunidades_instagram"."situacao" = 'publicada') = ("oportunidades_instagram"."midia_id" is not null)),
	CONSTRAINT "publicada_com_data" CHECK (("oportunidades_instagram"."situacao" = 'publicada') = ("oportunidades_instagram"."publicada_em" is not null)),
	CONSTRAINT "erro_somente_em_falha" CHECK (("oportunidades_instagram"."situacao" = 'falha') = ("oportunidades_instagram"."erro" is not null))
);
--> statement-breakpoint
ALTER TABLE "oportunidades_instagram" ADD CONSTRAINT "oportunidades_instagram_oportunidade_id_oportunidades_bruto_id_fk" FOREIGN KEY ("oportunidade_id") REFERENCES "public"."oportunidades_bruto"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
DO $$
BEGIN
	IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
		REVOKE ALL ON "oportunidades_instagram" FROM anon, authenticated, service_role;
	END IF;
END
$$;
