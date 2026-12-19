import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function GET() {
  try {
    const supabase = createServerSupabaseClient();
    const { count, error } = await supabase
      .from('articles')
      .select('id', { count: 'exact', head: true });

    if (error) throw new Error(error.message);

    return NextResponse.json(
      {
        status: 'ok',
        service: 'nexis-news-web',
        articlesCount: count ?? 0,
        aiGatewayConfigured: Boolean(
          process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN
        ),
        cloudflareEdgeConfigured: Boolean(process.env.CLOUDFLARE_WORKER_URL),
        timestamp: new Date().toISOString(),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    return NextResponse.json(
      {
        status: 'degraded',
        message: error instanceof Error ? error.message : 'Health check failed.',
      },
      { status: 500 }
    );
  }
}
