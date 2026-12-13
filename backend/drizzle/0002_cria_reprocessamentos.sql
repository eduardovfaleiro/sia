CREATE TABLE "oportunidades_reprocessamentos" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "oportunidades_reprocessamentos_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"iniciado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"finalizado_em" timestamp with time zone,
	"status" "status_ingestao" DEFAULT 'em_andamento' NOT NULL,
	"lidas" integer DEFAULT 0 NOT NULL,
	"recriadas" integer DEFAULT 0 NOT NULL,
	"alteradas" integer DEFAULT 0 NOT NULL,
	"inalteradas" integer DEFAULT 0 NOT NULL,
	"erro" text,
	CONSTRAINT "finalizado_em_conforme_status" CHECK (("oportunidades_reprocessamentos"."status" = 'em_andamento') = ("oportunidades_reprocessamentos"."finalizado_em" is null)),
	CONSTRAINT "finalizado_apos_inicio" CHECK ("oportunidades_reprocessamentos"."finalizado_em" >= "oportunidades_reprocessamentos"."iniciado_em"),
	CONSTRAINT "erro_somente_em_falha" CHECK (("oportunidades_reprocessamentos"."status" = 'falha') = ("oportunidades_reprocessamentos"."erro" is not null))
);
