-- One device's app tokens, and no other device's. Run before the session is deleted, which sets their "sessionId" to null.
CREATE FUNCTION "public"."revoke_session_tokens"("p_user" uuid, "p_session" uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
	DELETE FROM neon_auth."oauthAccessToken"
	WHERE ("userId" = p_user AND "sessionId" = p_session)
		OR "refreshId" IN (SELECT id FROM neon_auth."oauthRefreshToken" WHERE "userId" = p_user AND "sessionId" = p_session);
	DELETE FROM neon_auth."oauthRefreshToken" WHERE "userId" = p_user AND "sessionId" = p_session;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION "public"."revoke_session_tokens"(uuid, uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "public"."revoke_session_tokens"(uuid, uuid) TO mistwood_worker;
