CREATE VIEW "oportunidades_ia" AS
SELECT
	o."id",
	o."titulo",
	o."link",
	(o."publicada_em" AT TIME ZONE 'America/Sao_Paulo')::date AS "publicada_em",
	f."prazo",
	CASE
		WHEN f."wp_id" IS NULL THEN 'sem_ficha'
		WHEN f."prazo" IS NULL THEN 'prazo_nao_informado'
		WHEN f."prazo" >= (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN 'aberta'
		ELSE 'encerrada'
	END AS "situacao",
	f."paises",
	f."bolsa"::text AS "bolsa",
	f."publico"::text[] AS "publico",
	o."conteudo_texto" AS "texto"
FROM "oportunidades" o
LEFT JOIN "oportunidades_fichas" f ON f."wp_id" = o."id"
WHERE o."removida_em" IS NULL;
--> statement-breakpoint
COMMENT ON VIEW "oportunidades_ia" IS 'Oportunidades internacionais divulgadas pela SINTER (Secretaria de Relações Internacionais da UFSC) na tag graduação, uma por linha: só as que continuam no site. Junta o post com a ficha extraída por IA (prazo, situacao, paises, bolsa, publico), que pode errar: na dúvida, confira no texto ou no link. Ordem sugerida: publicada_em desc.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."id" IS 'Id do post no WordPress da UFSC.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."titulo" IS 'Título do post.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."link" IS 'Endereço do post original no site da UFSC, a fonte oficial. Inclua na resposta para o usuário conferir.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."publicada_em" IS 'Data de publicação do post (horário de Brasília).';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."prazo" IS 'Último prazo para se inscrever, candidatar ou submeter trabalho (data, horário de Brasília). Nulo quando o post não informa o prazo ou ainda não tem ficha: nulo NÃO quer dizer encerrado. Extraído por IA.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."situacao" IS 'Calculada a cada consulta com a data de hoje em Brasília: aberta (prazo é hoje ou depois), encerrada (prazo já passou), prazo_nao_informado (o post não informa o prazo: pode estar aberta, verifique no texto) ou sem_ficha (o post ainda não tem ficha: prazo, paises, bolsa e publico ficam nulos). Prefira esta coluna a comparar datas.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."paises" IS 'Países onde a atividade acontece (incluindo o Brasil), em códigos ISO 3166-1 alfa-2, como IT, DE e BR. Lista vazia quando o post não indica um país. Extraído por IA. Filtro: paises @> array[''IT''].';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."bolsa" IS 'Apoio financeiro para quem se inscreve: sim (bolsa, auxílio, isenção de taxas, passagens ou hospedagem), nao (o participante paga, mesmo com desconto) ou nao_informado. Prêmio de concurso não conta como bolsa. Extraído por IA.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."publico" IS 'Quem pode se inscrever: lista com graduacao, pos_graduacao, docentes_pesquisadores e/ou outros (servidores, profissionais, recém-formados). Lista vazia quando o post não diz. Extraído por IA. Filtro: publico @> array[''graduacao''].';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."texto" IS 'Conteúdo completo do post em Markdown, com os links de formulários e editais. Use para requisitos, como se inscrever e buscas por assunto, por exemplo: to_tsvector(''portuguese'', texto) @@ websearch_to_tsquery(''portuguese'', ''engenharia'').';
--> statement-breakpoint
DO $$
BEGIN
	IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'sia_leitura') THEN
		CREATE ROLE "sia_leitura" NOLOGIN;
	END IF;
END
$$;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO "sia_leitura";
--> statement-breakpoint
GRANT SELECT ON "oportunidades_ia" TO "sia_leitura";
