-- Restrict match_articles RPC strictly to server-side service_role calls
revoke execute on function public.match_articles(extensions.vector(1536), float, int, text, text) from public, anon, authenticated;
grant execute on function public.match_articles(extensions.vector(1536), float, int, text, text) to service_role;
