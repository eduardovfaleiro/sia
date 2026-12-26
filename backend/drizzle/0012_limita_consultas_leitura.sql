ALTER ROLE "sia_leitura" SET statement_timeout = '5s';--> statement-breakpoint
ALTER ROLE "sia_leitura" SET idle_in_transaction_session_timeout = '10s';--> statement-breakpoint
ALTER ROLE "sia_leitura" SET default_transaction_read_only = on;
