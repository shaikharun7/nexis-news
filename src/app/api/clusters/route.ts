import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function GET() {
  try {
    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
      .from('story_clusters')
      .select('*')
      .order('last_updated_at', { ascending: false })
      .limit(12);

    if (error) throw new Error(error.message);

    return NextResponse.json(
      { clusters: data ?? [], fetchedAt: new Date().toISOString() },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300',
        },
      }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error: 'clusters_error',
        message: error instanceof Error ? error.message : 'Unable to load story clusters.',
      },
      { status: 500 }
    );
  }
}
