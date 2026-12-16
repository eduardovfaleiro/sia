DO $$
BEGIN
	IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
		REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated, service_role;
		REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated, service_role;
		REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated, service_role;

		ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
			REVOKE ALL ON TABLES FROM anon, authenticated, service_role;
		ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
			REVOKE ALL ON SEQUENCES FROM anon, authenticated, service_role;
		ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
			REVOKE ALL ON FUNCTIONS FROM anon, authenticated, service_role;
	END IF;
END
$$;
