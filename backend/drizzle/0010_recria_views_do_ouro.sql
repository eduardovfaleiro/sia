DROP VIEW "oportunidades_ia";
--> statement-breakpoint
CREATE VIEW "oportunidades_ia" AS
WITH "publicacoes" AS (
	SELECT
		o."id", o."titulo", o."link", o."publicada_em", o."conteudo_texto", o."eh_resultado", o."principal_id",
		coalesce(o."principal_id", o."id") AS "grupo_id"
	FROM "oportunidades" o
	WHERE o."removida_em" IS NULL
)
SELECT
	p."id",
	p."titulo",
	CASE WHEN f."tipo_publicacao" IS NULL THEN 'nao_processadas' ELSE f."tipo"::text END AS "tipo",
	f."resumo",
	p."link",
	(p."publicada_em" AT TIME ZONE 'America/Sao_Paulo')::date AS "publicada_em",
	CASE WHEN g."id" IS NULL THEN f."abre_em" ELSE g."abre_em" END AS "abre_em",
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
	s."fontes",
	p."conteudo_texto" AS "texto"
FROM "publicacoes" p
JOIN "oportunidades_bruto" b ON b."id" = p."id"
LEFT JOIN "oportunidades_fichas" f ON f."oportunidade_id" = p."id"
LEFT JOIN LATERAL (
	SELECT m."id", mf."abre_em", mf."prazo", mf."prazo_trecho"
	FROM "publicacoes" m
	JOIN "oportunidades_fichas" mf ON mf."oportunidade_id" = m."id"
	WHERE m."grupo_id" = p."id" AND mf."prazo" IS NOT NULL
	ORDER BY (mf."tipo_publicacao" IS NOT DISTINCT FROM 'retificacao') DESC, m."publicada_em" DESC, m."id" DESC
	LIMIT 1
) g ON true
CROSS JOIN LATERAL (
	SELECT coalesce(
		jsonb_agg(
			jsonb_build_object('tipo', x."tipo", 'titulo', x."titulo", 'url', x."url", 'texto_disponivel', x."texto_disponivel")
			ORDER BY x."ordem", x."publicada_em", x."titulo", x."url"
		),
		'[]'::jsonb
	) AS "fontes"
	FROM (
		SELECT
			CASE WHEN mf."tipo_publicacao" = 'retificacao' THEN 'retificacao' ELSE 'publicacao' END AS "tipo",
			m."titulo",
			m."link" AS "url",
			m."conteudo_texto" <> '' AS "texto_disponivel",
			CASE WHEN m."id" = p."id" THEN 0 ELSE 1 END AS "ordem",
			m."publicada_em"
		FROM "publicacoes" m
		LEFT JOIN "oportunidades_fichas" mf ON mf."oportunidade_id" = m."id"
		WHERE m."grupo_id" = p."id"
		UNION ALL
		(
			SELECT DISTINCT ON (d."id")
				'edital', v."titulo", d."url", d."situacao" = 'disponivel', 2, NULL::timestamptz
			FROM "publicacoes" m
			JOIN "oportunidades_documentos_vinculos" v ON v."oportunidade_id" = m."id"
			JOIN "oportunidades_documentos" d ON d."id" = v."documento_id"
			WHERE m."grupo_id" = p."id"
			ORDER BY d."id", m."id" <> p."id", m."publicada_em", m."id"
		)
	) x
) s
WHERE p."principal_id" IS NULL
	AND (f."tipo_publicacao" IN ('abertura', 'retificacao') OR (f."tipo_publicacao" IS NULL AND NOT p."eh_resultado"))
	AND NOT (
		b."origem" = 'sinter'
		AND coalesce(cardinality(f."publico"), 0) > 0
		AND NOT coalesce('graduacao' = ANY (f."publico"::text[]), false)
	);
--> statement-breakpoint
CREATE VIEW "editais_ia" AS
SELECT DISTINCT ON (a."id", d."id")
	a."id" AS "oportunidade_id",
	d."id" AS "documento_id",
	v."titulo",
	d."url",
	d."texto"
FROM "oportunidades_ia" a
JOIN "oportunidades" o ON coalesce(o."principal_id", o."id") = a."id" AND o."removida_em" IS NULL
JOIN "oportunidades_documentos_vinculos" v ON v."oportunidade_id" = o."id"
JOIN "oportunidades_documentos" d ON d."id" = v."documento_id" AND d."situacao" = 'disponivel'
ORDER BY a."id", d."id", o."id" <> a."id", o."publicada_em", o."id";
--> statement-breakpoint
CREATE VIEW "universidades_ia" AS
SELECT
	"id", "instituicao", "pais"::text AS "pais", "continente"::text AS "continente", "area", "site", "inicio", "termino",
	"observacoes", "aceita_intercambio", "localizacao"
FROM "universidades_convenios";
--> statement-breakpoint
COMMENT ON VIEW "oportunidades_ia" IS 'Oportunidades internacionais para a graduação divulgadas pela SINTER (Secretaria de Relações Internacionais da UFSC) no site de oportunidades e no site principal, uma por linha: retificações e republicações já vêm juntas na publicação principal, e resultados, notícias e posts fora do ar não entram. Junta o post com a ficha extraída por IA, que pode errar: na dúvida, confira no texto, nos editais (view editais_ia) ou no link. Ordem sugerida: publicada_em desc.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."id" IS 'Identificador interno da oportunidade. Use para ligar com editais_ia.oportunidade_id. Não é o número do post no site: para o endereço, use a coluna link.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."titulo" IS 'Título da publicação principal.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."tipo" IS 'Aba da oportunidade: intercambio, cursos_descontos, eventos_premios ou nao_processadas (ainda sem a ficha completa: pode ser de qualquer tipo, e até uma notícia).';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."resumo" IS 'Resumo curto extraído por IA. Nulo quando ainda não foi processada.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."link" IS 'Endereço da publicação principal, a fonte oficial. Inclua na resposta para o usuário conferir.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."publicada_em" IS 'Data de publicação da principal (horário de Brasília).';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."abre_em" IS 'Data em que as inscrições abrem. Nulo quando não informada. Extraído por IA.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."prazo" IS 'Prazo para se inscrever, candidatar ou submeter trabalho (data, horário de Brasília); se houve retificação, vale o dela. Nulo quando o post não informa o prazo ou ainda não tem ficha: nulo NÃO quer dizer encerrado. Extraído por IA.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."prazo_trecho" IS 'Trecho do texto de onde o prazo foi tirado, para conferir.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."situacao" IS 'Calculada a cada consulta com a data de hoje em Brasília: aberta (prazo é hoje ou depois), encerrada (prazo já passou), prazo_nao_informado (o post não informa o prazo: pode estar aberta, verifique no texto) ou sem_ficha (o post ainda não tem ficha: prazo, paises, bolsa e publico ficam nulos). Prefira esta coluna a comparar datas. Um post com prazo_nao_informado publicado há mais de 6 meses quase sempre já passou: trate como provavelmente encerrado e diga isso ao usuário; nos mais recentes, leia o texto antes de afirmar que está aberto.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."paises" IS 'Países onde a atividade acontece (incluindo o Brasil), em códigos ISO 3166-1 alfa-2, como IT, DE e BR. Lista vazia quando o post não indica um país. Extraído por IA. Filtro: paises @> array[''IT''].';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."bolsa" IS 'Apoio financeiro para quem se inscreve: sim (bolsa, auxílio, isenção de taxas, passagens ou hospedagem), nao (o participante paga, mesmo com desconto) ou nao_informado. Prêmio de concurso não conta como bolsa. Extraído por IA.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."publico" IS 'Quem pode se inscrever: lista com graduacao, pos_graduacao, docentes_pesquisadores e/ou outros (servidores, profissionais, recém-formados). Lista vazia quando o post não diz. Extraído por IA. Filtro: publico @> array[''graduacao''].';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."programa" IS 'Programa de intercâmbio, quando é um dos conhecidos: elap, outgoing, escala_grado, uhk, rwu, offenburg ou phw. Nulo nos demais.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."selecao_ufsc" IS 'Verdadeiro quando a UFSC faz uma seleção própria antes da universidade ou instituição de destino.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."idiomas" IS 'Idiomas do curso (só em cursos_descontos): ingles, espanhol, frances, alemao, italiano, mandarim, portugues, outro.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."online" IS 'Verdadeiro quando a atividade é a distância.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."beneficios" IS 'Lista do que é oferecido: bolsa, hospedagem, passagem, desconto e afins.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."quem_pode" IS 'Requisitos de quem pode participar, em texto.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."cursos_aceitos" IS 'Cursos de graduação aceitos, quando o texto restringe. Lista vazia quando não restringe.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."passos" IS 'Passos para se inscrever, em ordem.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."vagas" IS 'Número de vagas, quando informado.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."contato" IS 'E-mail para dúvidas.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."inscricao_url" IS 'Endereço para se inscrever, quando o texto traz um.';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."fontes" IS 'Lista em JSON de onde vieram as informações: cada item tem tipo (publicacao, retificacao ou edital), titulo, url e texto_disponivel (se há texto para ler: em texto, aqui, ou em editais_ia).';
--> statement-breakpoint
COMMENT ON COLUMN "oportunidades_ia"."texto" IS 'Conteúdo completo da publicação principal em Markdown, com os links de formulários e editais. Use para requisitos, como se inscrever e buscas por assunto, por exemplo: to_tsvector(''portuguese'', texto) @@ websearch_to_tsquery(''portuguese'', ''engenharia'').';
--> statement-breakpoint
COMMENT ON VIEW "editais_ia" IS 'Texto dos editais e anexos em PDF das oportunidades que estão em oportunidades_ia, um por oportunidade e documento. Documentos que não puderam ser lidos não aparecem (veja oportunidades_ia.fontes).';
--> statement-breakpoint
COMMENT ON COLUMN "editais_ia"."oportunidade_id" IS 'Identificador da oportunidade em oportunidades_ia.id.';
--> statement-breakpoint
COMMENT ON COLUMN "editais_ia"."documento_id" IS 'Identificador do documento. O mesmo documento pode servir a mais de uma oportunidade.';
--> statement-breakpoint
COMMENT ON COLUMN "editais_ia"."titulo" IS 'Texto do link para o documento na publicação.';
--> statement-breakpoint
COMMENT ON COLUMN "editais_ia"."url" IS 'Endereço do documento, para o usuário conferir.';
--> statement-breakpoint
COMMENT ON COLUMN "editais_ia"."texto" IS 'Texto extraído do PDF. Pode ser longo, e tabelas e formatação se perdem.';
--> statement-breakpoint
COMMENT ON VIEW "universidades_ia" IS 'Universidades e instituições estrangeiras que têm convênio com a UFSC, segundo o site da SINTER: uma linha por convênio (a mesma instituição pode ter mais de um). Convênio não é uma inscrição aberta.';
--> statement-breakpoint
COMMENT ON COLUMN "universidades_ia"."id" IS 'Identificador do convênio; muda a cada atualização da lista.';
--> statement-breakpoint
COMMENT ON COLUMN "universidades_ia"."instituicao" IS 'Nome da instituição conveniada.';
--> statement-breakpoint
COMMENT ON COLUMN "universidades_ia"."pais" IS 'País da instituição, em código ISO 3166-1 alfa-2.';
--> statement-breakpoint
COMMENT ON COLUMN "universidades_ia"."continente" IS 'africa, america-central, america-do-norte, america-do-sul, asia, europa ou oceania.';
--> statement-breakpoint
COMMENT ON COLUMN "universidades_ia"."area" IS 'Área de conhecimento do convênio.';
--> statement-breakpoint
COMMENT ON COLUMN "universidades_ia"."site" IS 'Site da instituição.';
--> statement-breakpoint
COMMENT ON COLUMN "universidades_ia"."inicio" IS 'Data de início do convênio.';
--> statement-breakpoint
COMMENT ON COLUMN "universidades_ia"."termino" IS 'Data de término do convênio. Nulo quando não informada; uma data passada indica que ele pode ter vencido.';
--> statement-breakpoint
COMMENT ON COLUMN "universidades_ia"."observacoes" IS 'Observações do site, como portarias, vagas e restrições.';
--> statement-breakpoint
COMMENT ON COLUMN "universidades_ia"."aceita_intercambio" IS 'Verdadeiro quando o convênio está disponível para intercâmbio.';
--> statement-breakpoint
COMMENT ON COLUMN "universidades_ia"."localizacao" IS 'Link de mapa da instituição.';
--> statement-breakpoint
GRANT SELECT ON "oportunidades_ia", "editais_ia", "universidades_ia" TO "sia_leitura";
--> statement-breakpoint
DO $$
BEGIN
	IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
		REVOKE ALL ON "oportunidades_ia", "editais_ia", "universidades_ia", "universidades_convenios" FROM anon, authenticated, service_role;
		REVOKE ALL ON SEQUENCE "universidades_convenios_id_seq" FROM anon, authenticated, service_role;
	END IF;
END
$$;
