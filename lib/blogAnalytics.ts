/**
 * Polaris Integrated & GeoSolutions (PIGL)
 * Blog Analytics & Reading Engagement Tracker + Admin Summary Client
 */

import { useEffect, useRef } from 'react';
import { CMSBlogPost } from '../types';

const PROD_ORIGIN = 'https://polarisigl.com';
const VISITOR_STORAGE_KEY = 'pigl_blog_visitor_id';

export interface ArticleAnalyticsRow {
  post_slug: string;
  post_id: string | null;
  post_title: string;
  category: string;
  views: number;
  unique_readers: number;
  avg_read_seconds: number;
  avg_scroll_pct: number;
  completion_rate: number;
  last_viewed_at: string;
}

export interface CategoryAnalyticsRow {
  category: string;
  views: number;
  unique_readers: number;
  article_count: number;
  avg_read_seconds: number;
  avg_scroll_pct: number;
  completion_rate: number;
}

export interface DailyTrendRow {
  date: string;
  total_visits: number;
  article_views: number;
  unique_visitors: number;
}

export interface BlogAnalyticsSummary {
  overview: {
    total_visits: number;
    blog_hub_visits: number;
    article_views: number;
    unique_visitors: number;
    unique_readers: number;
    avg_read_seconds: number;
    avg_scroll_pct: number;
    completion_rate: number;
  };
  perArticle: ArticleAnalyticsRow[];
  byCategory: CategoryAnalyticsRow[];
  dailyTrend: DailyTrendRow[];
  byReferrer: Array<{ source: string; visits: number; unique_visitors: number }>;
  byDevice: Array<{ device: string; visits: number }>;
}

function getAnalyticsApiUrl(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'polarisigl.com' || host === 'www.polarisigl.com') {
      return '/api/blog-analytics.php';
    }
  }
  return `${PROD_ORIGIN}/api/blog-analytics.php`;
}

function randomId(prefix: string): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
    }
  } catch {}
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function getVisitorId(): string {
  if (typeof window === 'undefined') return 'ssr';
  try {
    let vid = localStorage.getItem(VISITOR_STORAGE_KEY);
    if (!vid) {
      vid = randomId('v');
      localStorage.setItem(VISITOR_STORAGE_KEY, vid);
    }
    return vid;
  } catch {
    return randomId('v');
  }
}

function detectDeviceType(): 'desktop' | 'mobile' | 'tablet' {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent.toLowerCase();
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(ua)) return 'tablet';
  if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) return 'mobile';
  return 'desktop';
}

function detectReferrerSource(): string {
  if (typeof document === 'undefined' || !document.referrer) return 'Direct';
  try {
    const refUrl = new URL(document.referrer);
    const host = refUrl.hostname.replace(/^www\./, '').toLowerCase();
    if (!host || host === 'polarisigl.com') return 'Internal (PIGL Site)';
    if (host.includes('google.')) return 'Google Search';
    if (host.includes('linkedin.') || host === 'lnkd.in') return 'LinkedIn';
    if (host.includes('facebook.') || host.includes('fb.')) return 'Facebook';
    if (host.includes('twitter.') || host === 't.co' || host === 'x.com') return 'X / Twitter';
    if (host.includes('whatsapp.') || host.includes('wa.me')) return 'WhatsApp';
    if (host.includes('bing.')) return 'Bing Search';
    return host;
  } catch {
    return 'Direct';
  }
}

function sendAnalyticsPayload(payload: Record<string, any>, useBeacon = false) {
  const url = getAnalyticsApiUrl();
  const body = JSON.stringify({ action: 'track', ...payload });

  if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      const blob = new Blob([body], { type: 'application/json' });
      navigator.sendBeacon(url, blob);
      return;
    } catch {}
  }

  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => {});
}

/**
 * Tracks a visit to the main /blog hub page (once per mount).
 */
export function useBlogHubTracker() {
  const trackedRef = useRef(false);
  useEffect(() => {
    if (trackedRef.current || typeof window === 'undefined') return;
    trackedRef.current = true;
    sendAnalyticsPayload({
      session_id: randomId('hub'),
      visitor_id: getVisitorId(),
      event_type: 'blog_index',
      referrer_host: detectReferrerSource(),
      device_type: detectDeviceType(),
    });
  }, []);
}

/**
 * Tracks an article view, active reading time (pauses when tab is hidden),
 * and maximum scroll depth % for a published article. Skips admin previews.
 */
export function useArticleReadingTracker(post: CMSBlogPost | undefined, isAdminPreview = false) {
  const sessionIdRef = useRef<string>('');
  const activeSecondsRef = useRef<number>(0);
  const maxScrollRef = useRef<number>(0);

  useEffect(() => {
    if (!post || isAdminPreview || post.status !== 'published' || typeof window === 'undefined') {
      return;
    }

    const sessionId = randomId('art');
    sessionIdRef.current = sessionId;
    activeSecondsRef.current = 0;
    maxScrollRef.current = 0;

    const visitorId = getVisitorId();
    const referrerHost = detectReferrerSource();
    const deviceType = detectDeviceType();

    const buildPayload = () => ({
      session_id: sessionId,
      visitor_id: visitorId,
      post_id: post.id,
      post_slug: post.slug,
      post_title: post.title,
      category: post.category || 'Technical Updates',
      event_type: 'article_view',
      read_seconds: activeSecondsRef.current,
      max_scroll_pct: maxScrollRef.current,
      referrer_host: referrerHost,
      device_type: deviceType,
    });

    // Record initial page view immediately
    sendAnalyticsPayload(buildPayload(), false);

    // Measure scroll depth
    const updateScroll = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      if (total > 0) {
        const pct = Math.min(100, Math.max(0, Math.round((window.scrollY / total) * 100)));
        if (pct > maxScrollRef.current) {
          maxScrollRef.current = pct;
        }
      }
    };
    window.addEventListener('scroll', updateScroll, { passive: true });

    // Count active reading seconds only while tab is visible
    const tickInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        activeSecondsRef.current += 1;
      }
    }, 1000);

    // Send periodic engagement heartbeat every 15s
    const flushInterval = window.setInterval(() => {
      if (activeSecondsRef.current > 0 || maxScrollRef.current > 0) {
        sendAnalyticsPayload(buildPayload(), false);
      }
    }, 15000);

    const handleLeave = () => {
      updateScroll();
      sendAnalyticsPayload(buildPayload(), true);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        handleLeave();
      }
    };

    window.addEventListener('pagehide', handleLeave);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(tickInterval);
      window.clearInterval(flushInterval);
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('pagehide', handleLeave);
      document.removeEventListener('visibilitychange', handleVisibility);
      handleLeave();
    };
  }, [post?.id, post?.slug, post?.status, isAdminPreview]);
}

export async function fetchBlogAnalyticsSummary(days: '7' | '30' | '90' | 'all' = '30'): Promise<BlogAnalyticsSummary> {
  const res = await fetch(`${getAnalyticsApiUrl()}?action=summary&days=${encodeURIComponent(days)}&_t=${Date.now()}`, {
    headers: { Accept: 'application/json' },
  });
  const data = await res.json();
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed to load blog analytics.');
  }
  return {
    overview: data.overview,
    perArticle: Array.isArray(data.perArticle) ? data.perArticle : [],
    byCategory: Array.isArray(data.byCategory) ? data.byCategory : [],
    dailyTrend: Array.isArray(data.dailyTrend) ? data.dailyTrend : [],
    byReferrer: Array.isArray(data.byReferrer) ? data.byReferrer : [],
    byDevice: Array.isArray(data.byDevice) ? data.byDevice : [],
  };
}

export function formatReadDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds || 0));
  if (s === 0) return '—';
  if (s < 60) return `${s}s`;
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
}
