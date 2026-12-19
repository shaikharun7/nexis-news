import { NextResponse } from 'next/server';
import { queryFeedArticles } from '@/lib/nexis/queries';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const scope = searchParams.get('scope');
    const category = searchParams.get('category');
    const limitParam = Number.parseInt(searchParams.get('limit') ?? '24', 10);

    const articles = await queryFeedArticles({
      scope,
      category,
      limit: Number.isNaN(limitParam) ? 24 : limitParam,
    });

    return NextResponse.json(
      { articles, count: articles.length, fetchedAt: new Date().toISOString() },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
        },
      }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error: 'feed_error',
        message: error instanceof Error ? error.message : 'Unable to load feed.',
      },
      { status: 500 }
    );
  }
}
