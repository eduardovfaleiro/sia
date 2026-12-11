CREATE TYPE "public"."status_ingestao" AS ENUM('em_andamento', 'sucesso', 'falha');--> statement-breakpoint
CREATE TABLE "oportunidades" (
	"id" integer PRIMARY KEY NOT NULL,
	"titulo" text NOT NULL,
	"link" text NOT NULL,
	"publicada_em" timestamp with time zone NOT NULL,
	"modificada_em" timestamp with time zone NOT NULL,
	"conteudo_html" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"removida_em" timestamp with time zone,
	CONSTRAINT "atualizado_apos_criado" CHECK ("oportunidades"."atualizado_em" >= "oportunidades"."criado_em")
);
--> statement-breakpoint
CREATE TABLE "oportunidades_bruto" (
	"wp_id" integer PRIMARY KEY NOT NULL,
	"payload" jsonb NOT NULL,
	"hash" text NOT NULL,
	"coletado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"ingestao_id" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "oportunidades_ingestoes" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "oportunidades_ingestoes_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"iniciada_em" timestamp with time zone DEFAULT now() NOT NULL,
	"finalizada_em" timestamp with time zone,
	"status" "status_ingestao" DEFAULT 'em_andamento' NOT NULL,
	"recebidas" integer DEFAULT 0 NOT NULL,
	"novas" integer DEFAULT 0 NOT NULL,
	"atualizadas" integer DEFAULT 0 NOT NULL,
	"inalteradas" integer DEFAULT 0 NOT NULL,
	"removidas" integer DEFAULT 0 NOT NULL,
	"erro" text,
	CONSTRAINT "finalizada_em_conforme_status" CHECK (("oportunidades_ingestoes"."status" = 'em_andamento') = ("oportunidades_ingestoes"."finalizada_em" is null)),
	CONSTRAINT "finalizada_apos_inicio" CHECK ("oportunidades_ingestoes"."finalizada_em" >= "oportunidades_ingestoes"."iniciada_em"),
	CONSTRAINT "erro_somente_em_falha" CHECK (("oportunidades_ingestoes"."status" = 'falha') = ("oportunidades_ingestoes"."erro" is not null))
);
--> statement-breakpoint
ALTER TABLE "oportunidades" ADD CONSTRAINT "oportunidades_id_oportunidades_bruto_wp_id_fk" FOREIGN KEY ("id") REFERENCES "public"."oportunidades_bruto"("wp_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oportunidades_bruto" ADD CONSTRAINT "oportunidades_bruto_ingestao_id_oportunidades_ingestoes_id_fk" FOREIGN KEY ("ingestao_id") REFERENCES "public"."oportunidades_ingestoes"("id") ON DELETE restrict ON UPDATE no action;