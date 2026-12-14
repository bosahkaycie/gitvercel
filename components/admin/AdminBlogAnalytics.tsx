import React from 'react';
import {
  BlogAnalyticsSummary,
  formatReadDuration,
} from '../../lib/blogAnalytics';

interface AdminBlogAnalyticsProps {
  summary: BlogAnalyticsSummary | null;
  loading: boolean;
  days: '7' | '30' | '90' | 'all';
  onChangeDays: (days: '7' | '30' | '90' | 'all') => void;
  onRefresh: () => void;
  theme?: 'light' | 'dark';
}

export const AdminBlogAnalytics: React.FC<AdminBlogAnalyticsProps> = ({
  summary,
  loading,
  days,
  onChangeDays,
  onRefresh,
  theme = 'light',
}) => {
  const isDark = theme === 'dark';
  const cardBg = isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/90';

  const overview = summary?.overview;
  const perArticle = summary?.perArticle || [];
  const byCategory = summary?.byCategory || [];
  const dailyTrend = summary?.dailyTrend || [];
  const byReferrer = summary?.byReferrer || [];
  const byDevice = summary?.byDevice || [];

  const maxDaily = Math.max(1, ...dailyTrend.map((d) => d.total_visits));
  const maxCatViews = Math.max(1, ...byCategory.map((c) => c.views));
  const totalDeviceVisits = Math.max(1, byDevice.reduce((acc, d) => acc + d.visits, 0));

  // Derive actionable content strategy insight
  const topCategory = byCategory[0];
  const highestEngagementCategory = [...byCategory]
    .filter((c) => c.views >= 1)
    .sort((a, b) => (b.avg_read_seconds || 0) - (a.avg_read_seconds || 0))[0];
  const topArticle = perArticle[0];

  return (
    <div className={`space-y-5 font-sans ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
      {/* Controls Bar */}
      <div className={`p-3.5 rounded-2xl border shadow-2xs flex flex-wrap items-center justify-between gap-3 ${cardBg}`}>
        <div>
          <h2 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
            Blog Readership &amp; Content Intelligence
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Live audience metrics, actual read time, scroll completion, and topic performance to guide editorial strategy.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className={`inline-flex rounded-xl p-1 border ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'}`}>
            {([
              { id: '7', label: '7D' },
              { id: '30', label: '30D' },
              { id: '90', label: '90D' },
              { id: 'all', label: 'All' },
            ] as const).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeDays(opt.id)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  days === opt.id
                    ? 'bg-emerald-700 text-white shadow-2xs'
                    : isDark
                    ? 'text-slate-400 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
              isDark
                ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className={`p-4 rounded-2xl border shadow-2xs ${cardBg}`}>
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Article Views</div>
          <div className="text-2xl font-black mt-1 text-emerald-600 dark:text-emerald-400">
            {overview?.article_views ?? 0}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {overview?.blog_hub_visits ?? 0} blog hub visits
          </div>
        </div>

        <div className={`p-4 rounded-2xl border shadow-2xs ${cardBg}`}>
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Unique Readers</div>
          <div className={`text-2xl font-black mt-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {overview?.unique_visitors ?? 0}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {overview?.unique_readers ?? 0} opened articles
          </div>
        </div>

        <div className={`p-4 rounded-2xl border shadow-2xs ${cardBg}`}>
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Avg. Read Time</div>
          <div className={`text-2xl font-black mt-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {formatReadDuration(overview?.avg_read_seconds ?? 0)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Active tab time</div>
        </div>

        <div className={`p-4 rounded-2xl border shadow-2xs ${cardBg}`}>
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Completion Rate</div>
          <div className="text-2xl font-black mt-1 text-blue-600 dark:text-blue-400">
            {overview?.completion_rate ?? 0}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Scrolled &ge;75% or &ge;90s</div>
        </div>

        <div className={`p-4 rounded-2xl border shadow-2xs col-span-2 lg:col-span-1 ${cardBg}`}>
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Avg. Scroll Depth</div>
          <div className="text-2xl font-black mt-1 text-purple-600 dark:text-purple-400">
            {overview?.avg_scroll_pct ?? 0}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Average page depth</div>
        </div>
      </div>

      {/* Editorial Strategy Insight Callout */}
      {topCategory && (
        <div
          className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isDark
              ? 'bg-emerald-950/30 border-emerald-800/50 text-emerald-100'
              : 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
          }`}
        >
          <div className="space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Editorial Strategy Insight
            </div>
            <p className="text-xs sm:text-sm leading-relaxed">
              <strong>{topCategory.category}</strong> drives the most readership ({topCategory.views} views from{' '}
              {topCategory.unique_readers} unique readers).
              {highestEngagementCategory && highestEngagementCategory.avg_read_seconds > 0 && (
                <>
                  {' '}Readers stay longest on <strong>{highestEngagementCategory.category}</strong> (
                  {formatReadDuration(highestEngagementCategory.avg_read_seconds)} avg read,{' '}
                  {highestEngagementCategory.completion_rate}% completion).
                </>
              )}
              {topArticle && (
                <>
                  {' '}Top article: <strong>&ldquo;{topArticle.post_title}&rdquo;</strong>.
                </>
              )}
            </p>
          </div>
        </div>
      )}

      {/* Middle Row: Daily Trend + Category Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Daily Readership Trend */}
        <div className={`lg:col-span-7 p-5 rounded-2xl border shadow-2xs ${cardBg}`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Daily Blog Traffic Trend
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">Combined blog hub visits &amp; article views per day</p>
            </div>
          </div>

          {dailyTrend.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-slate-400 text-center px-4">
              Traffic data will appear here automatically as visitors browse /blog and read articles.
            </div>
          ) : (
            <div className="h-44 flex items-end gap-1.5 pt-4">
              {dailyTrend.slice(-21).map((day) => {
                const heightPct = Math.max(8, Math.round((day.total_visits / maxDaily) * 100));
                const label = new Date(day.date + 'T00:00:00Z').toLocaleDateString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                });
                return (
                  <div key={day.date} className="flex-1 flex flex-col items-center gap-1.5 group min-w-[12px]">
                    <div className="relative w-full flex items-end justify-center h-32">
                      <div
                        style={{ height: `${heightPct}%` }}
                        title={`${label}: ${day.total_visits} visits (${day.article_views} article views, ${day.unique_visitors} unique)`}
                        className="w-full max-w-[26px] rounded-t-md bg-emerald-600/85 group-hover:bg-emerald-500 transition-all"
                      />
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 truncate max-w-full">
                      {dailyTrend.length <= 10 ? label : label.split(' ')[0]}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Performance by Category */}
        <div className={`lg:col-span-5 p-5 rounded-2xl border shadow-2xs ${cardBg}`}>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-4">
            Topic / Category Performance
          </h3>

          {byCategory.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-slate-400 text-center px-4">
              No category reading data recorded yet.
            </div>
          ) : (
            <div className="space-y-3.5">
              {byCategory.map((cat) => {
                const widthPct = Math.max(8, Math.round((cat.views / maxCatViews) * 100));
                return (
                  <div key={cat.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-bold truncate">{cat.category}</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        <strong>{cat.views}</strong> views &middot; {formatReadDuration(cat.avg_read_seconds)} avg &middot;{' '}
                        {cat.completion_rate}% read
                      </span>
                    </div>
                    <div className={`h-2 rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
                      <div className="h-full rounded-full bg-emerald-600" style={{ width: `${widthPct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Top Articles Leaderboard + Traffic Sources & Devices */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Top Articles */}
        <div className={`lg:col-span-8 p-5 rounded-2xl border shadow-2xs ${cardBg}`}>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
            Article Engagement Breakdown
          </h3>

          {perArticle.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No article reads tracked in this time window yet.
            </div>
          ) : (
            <div className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
              {perArticle.map((art, idx) => (
                <div key={art.post_slug} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        #{idx + 1}
                      </span>
                      <span className="text-xs sm:text-sm font-bold truncate" title={art.post_title}>
                        {art.post_title}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{art.category}</div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs shrink-0">
                    <div className="text-right">
                      <div className="font-bold">{art.views}</div>
                      <div className="text-[10px] text-slate-400">Views</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold">{art.unique_readers}</div>
                      <div className="text-[10px] text-slate-400">Readers</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold">{formatReadDuration(art.avg_read_seconds)}</div>
                      <div className="text-[10px] text-slate-400">Avg Read</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-emerald-600 dark:text-emerald-400">{art.completion_rate}%</div>
                      <div className="text-[10px] text-slate-400">Completed</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Traffic Sources & Devices */}
        <div className="lg:col-span-4 space-y-5">
          <div className={`p-5 rounded-2xl border shadow-2xs ${cardBg}`}>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
              Traffic Sources
            </h3>
            {byReferrer.length === 0 ? (
              <p className="text-xs text-slate-400">No referrer data yet.</p>
            ) : (
              <div className="space-y-2.5">
                {byReferrer.map((r) => (
                  <div key={r.source} className="flex items-center justify-between text-xs">
                    <span className="font-semibold truncate">{r.source}</span>
                    <span className="font-mono text-slate-500 dark:text-slate-400">
                      {r.visits} ({r.unique_visitors} uniq)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={`p-5 rounded-2xl border shadow-2xs ${cardBg}`}>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
              Reader Devices
            </h3>
            {byDevice.length === 0 ? (
              <p className="text-xs text-slate-400">No device data yet.</p>
            ) : (
              <div className="space-y-2.5">
                {byDevice.map((d) => {
                  const pct = Math.round((d.visits / totalDeviceVisits) * 100);
                  return (
                    <div key={d.device} className="space-y-1">
                      <div className="flex items-center justify-between text-xs capitalize">
                        <span className="font-semibold">{d.device}</span>
                        <span className="font-mono text-slate-500 dark:text-slate-400">
                          {pct}% ({d.visits})
                        </span>
                      </div>
                      <div className={`h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
                        <div className="h-full rounded-full bg-slate-600 dark:bg-emerald-500" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminBlogAnalytics;
