CREATE TYPE "public"."publico_alvo" AS ENUM('graduacao', 'pos_graduacao', 'docentes_pesquisadores', 'outros');--> statement-breakpoint
CREATE TYPE "public"."situacao_bolsa" AS ENUM('sim', 'nao', 'nao_informado');--> statement-breakpoint
CREATE TABLE "oportunidades_fichas" (
	"wp_id" integer PRIMARY KEY NOT NULL,
	"paises" text[] DEFAULT '{}'::text[] NOT NULL,
	"prazo" date,
	"bolsa" "situacao_bolsa" NOT NULL,
	"publico" "publico_alvo"[] DEFAULT '{}'::publico_alvo[] NOT NULL,
	"versao_ficha" text NOT NULL,
	"modelo" text NOT NULL,
	"hash_bruto" text NOT NULL,
	"extraida_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "paises_em_codigo_iso" CHECK (array_to_string("oportunidades_fichas"."paises", ',') ~ '^([A-Z]{2}(,[A-Z]{2})*)?$')
);
--> statement-breakpoint
ALTER TABLE "oportunidades_fichas" ADD CONSTRAINT "oportunidades_fichas_wp_id_oportunidades_bruto_wp_id_fk" FOREIGN KEY ("wp_id") REFERENCES "public"."oportunidades_bruto"("wp_id") ON DELETE cascade ON UPDATE no action;