-- neon_auth tables can't be granted to the worker, so it gets this one narrow door instead: end one user's app tokens at the issuer.
CREATE FUNCTION "public"."revoke_oauth_tokens"("p_user" uuid, "p_clients" text[]) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
	DELETE FROM neon_auth."oauthAccessToken"
	WHERE ("userId" = p_user AND "clientId" = ANY(p_clients))
		OR "refreshId" IN (SELECT id FROM neon_auth."oauthRefreshToken" WHERE "userId" = p_user AND "clientId" = ANY(p_clients));
	DELETE FROM neon_auth."oauthRefreshToken" WHERE "userId" = p_user AND "clientId" = ANY(p_clients);
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION "public"."revoke_oauth_tokens"(uuid, text[]) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "public"."revoke_oauth_tokens"(uuid, text[]) TO mistwood_worker;
