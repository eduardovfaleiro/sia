CREATE TYPE "public"."idioma" AS ENUM('ingles', 'espanhol', 'frances', 'alemao', 'italiano', 'mandarim', 'portugues', 'outro');--> statement-breakpoint
CREATE TYPE "public"."programa" AS ENUM('elap', 'outgoing', 'escala_grado', 'uhk', 'rwu', 'offenburg', 'phw');--> statement-breakpoint
CREATE TYPE "public"."tipo_oportunidade" AS ENUM('intercambio', 'cursos_descontos', 'eventos_premios');--> statement-breakpoint
CREATE TYPE "public"."tipo_publicacao" AS ENUM('abertura', 'retificacao', 'resultado', 'noticia');--> statement-breakpoint
CREATE TYPE "public"."continente" AS ENUM('africa', 'america-central', 'america-do-norte', 'america-do-sul', 'asia', 'europa', 'oceania');--> statement-breakpoint
CREATE TABLE "universidades_convenios" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "universidades_convenios_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"instituicao" text NOT NULL,
	"pais" char(2) NOT NULL,
	"continente" "continente" NOT NULL,
	"area" text,
	"site" text,
	"inicio" date,
	"termino" date,
	"observacoes" text,
	"aceita_intercambio" boolean NOT NULL,
	"localizacao" text,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "oportunidades" ADD COLUMN "eh_resultado" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "oportunidades" ADD COLUMN "principal_id" integer;--> statement-breakpoint
ALTER TABLE "oportunidades_fichas" ADD COLUMN "tipo_publicacao" "tipo_publicacao";--> statement-breakpoint
ALTER TABLE "oportunidades_fichas" ADD COLUMN "tipo" "tipo_oportunidade";--> statement-breakpoint
ALTER TABLE "oportunidades_fichas" ADD COLUMN "programa" "programa";--> statement-breakpoint
ALTER TABLE "oportunidades_fichas" ADD COLUMN "selecao_ufsc" boolean;--> statement-breakpoint
ALTER TABLE "oportunidades_fichas" ADD COLUMN "abre_em" date;--> statement-breakpoint
ALTER TABLE "oportunidades_fichas" ADD COLUMN "prazo_trecho" text;--> statement-breakpoint
ALTER TABLE "oportunidades_fichas" ADD COLUMN "idiomas" "idioma"[];--> statement-breakpoint
ALTER TABLE "oportunidades_fichas" ADD COLUMN "online" boolean;--> statement-breakpoint
ALTER TABLE "oportunidades_fichas" ADD COLUMN "resumo" text;--> statement-breakpoint
ALTER TABLE "oportunidades_fichas" ADD COLUMN "beneficios" text[];--> statement-breakpoint
ALTER TABLE "oportunidades_fichas" ADD COLUMN "quem_pode" text;--> statement-breakpoint
ALTER TABLE "oportunidades_fichas" ADD COLUMN "cursos_aceitos" text[];--> statement-breakpoint
ALTER TABLE "oportunidades_fichas" ADD COLUMN "passos" text[];--> statement-breakpoint
ALTER TABLE "oportunidades_fichas" ADD COLUMN "vagas" integer;--> statement-breakpoint
ALTER TABLE "oportunidades_fichas" ADD COLUMN "contato" text;--> statement-breakpoint
ALTER TABLE "oportunidades_fichas" ADD COLUMN "inscricao_url" text;--> statement-breakpoint
ALTER TABLE "oportunidades_fichas" ADD COLUMN "hash_fontes" text;--> statement-breakpoint
ALTER TABLE "oportunidades" ADD CONSTRAINT "oportunidades_principal_id_oportunidades_bruto_id_fk" FOREIGN KEY ("principal_id") REFERENCES "public"."oportunidades_bruto"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "oportunidades" ADD CONSTRAINT "principal_e_outra_publicacao" CHECK ("oportunidades"."principal_id" <> "oportunidades"."id");--> statement-breakpoint
ALTER TABLE "oportunidades_fichas" ADD CONSTRAINT "ficha_v2_completa" CHECK ("oportunidades_fichas"."versao_ficha" <> 'v2' or ("oportunidades_fichas"."tipo_publicacao" is not null and "oportunidades_fichas"."resumo" is not null));