CREATE OR REPLACE VIEW "oportunidades_ia" AS
WITH "publicacoes" AS (
	SELECT
		o."id", o."titulo", o."link", o."publicada_em", o."conteudo_texto", o."eh_resultado", o."principal_id",
		coalesce(o."principal_id", o."id") AS "grupo_id"
	FROM "oportunidades" o
	WHERE o."removida_em" IS NULL
),
"prazos_do_grupo" AS (
	SELECT DISTINCT ON (m."grupo_id") m."grupo_id", m."id", mf."abre_em", mf."prazo", mf."prazo_trecho"
	FROM "publicacoes" m
	JOIN "oportunidades_fichas" mf ON mf."oportunidade_id" = m."id"
	WHERE mf."prazo" IS NOT NULL
	ORDER BY m."grupo_id", (mf."tipo_publicacao" IS NOT DISTINCT FROM 'retificacao') DESC, m."publicada_em" DESC, m."id" DESC
),
"fontes_do_grupo" AS (
	SELECT
		x."grupo_id",
		jsonb_agg(
			jsonb_build_object('tipo', x."tipo", 'titulo', x."titulo", 'url', x."url", 'texto_disponivel', x."texto_disponivel")
			ORDER BY x."ordem", x."publicada_em", x."titulo", x."url"
		) AS "fontes"
	FROM (
		SELECT
			m."grupo_id",
			CASE WHEN mf."tipo_publicacao" = 'retificacao' THEN 'retificacao' ELSE 'publicacao' END AS "tipo",
			m."titulo",
			m."link" AS "url",
			m."conteudo_texto" <> '' AS "texto_disponivel",
			CASE WHEN m."id" = m."grupo_id" THEN 0 ELSE 1 END AS "ordem",
			m."publicada_em"
		FROM "publicacoes" m
		LEFT JOIN "oportunidades_fichas" mf ON mf."oportunidade_id" = m."id"
		UNION ALL
		(
			SELECT DISTINCT ON (m."grupo_id", d."id")
				m."grupo_id", 'edital', v."titulo", d."url", d."situacao" = 'disponivel', 2, NULL::timestamptz
			FROM "publicacoes" m
			JOIN "oportunidades_documentos_vinculos" v ON v."oportunidade_id" = m."id"
			JOIN "oportunidades_documentos" d ON d."id" = v."documento_id"
			ORDER BY m."grupo_id", d."id", m."id" <> m."grupo_id", m."publicada_em", m."id"
		)
	) x
	GROUP BY x."grupo_id"
)
SELECT
	p."id",
	p."titulo",
	CASE WHEN f."tipo_publicacao" IS NULL THEN 'nao_processadas' ELSE f."tipo"::text END AS "tipo",
	f."resumo",
	p."link",
	(p."publicada_em" AT TIME ZONE 'America/Sao_Paulo')::date AS "publicada_em",
	CASE
		WHEN g."id" IS NULL THEN f."abre_em"
		ELSE coalesce(g."abre_em", CASE WHEN f."abre_em" <= g."prazo" THEN f."abre_em" END)
	END AS "abre_em",
	g."prazo",
	g."prazo_trecho",
	CASE
		WHEN g."prazo" >= (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN 'aberta'
		WHEN g."prazo" IS NOT NULL THEN 'encerrada'
		WHEN f."oportunidade_id" IS NULL THEN 'sem_ficha'
		ELSE 'prazo_nao_informado'
	END AS "situacao",
	f."paises",
	f."bolsa"::text AS "bolsa",
	f."publico"::text[] AS "publico",
	f."programa"::text AS "programa",
	f."selecao_ufsc",
	f."idiomas"::text[] AS "idiomas",
	f."online",
	f."beneficios",
	f."quem_pode",
	f."cursos_aceitos",
	f."passos",
	f."vagas",
	f."contato",
	f."inscricao_url",
	coalesce(s."fontes", '[]'::jsonb) AS "fontes",
	p."conteudo_texto" AS "texto"
FROM "publicacoes" p
JOIN "oportunidades_bruto" b ON b."id" = p."id"
LEFT JOIN "oportunidades_fichas" f ON f."oportunidade_id" = p."id"
LEFT JOIN "prazos_do_grupo" g ON g."grupo_id" = p."id"
LEFT JOIN "fontes_do_grupo" s ON s."grupo_id" = p."id"
WHERE p."principal_id" IS NULL
	AND (f."tipo_publicacao" IN ('abertura', 'retificacao') OR (f."tipo_publicacao" IS NULL AND NOT p."eh_resultado"))
	AND NOT (
		b."origem" <> 'oportunidades'
		AND coalesce(cardinality(f."publico"), 0) > 0
		AND NOT coalesce('graduacao' = ANY (f."publico"::text[]), false)
	);
