import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { CMSBlogPost } from '../../types';
import AdminBlogEditor from './AdminBlogEditor';
import AdminBlogAnalytics from '../../components/admin/AdminBlogAnalytics';
import {
  BlogAnalyticsSummary,
  fetchBlogAnalyticsSummary,
  formatReadDuration,
} from '../../lib/blogAnalytics';
import {
  IconBlog,
  IconPlus,
  IconEdit,
  IconTrash,
  IconSearch,
  IconExternal,
  IconCheck,
  IconTrendingUp
} from '../../components/admin/AdminIcons';

interface AdminBlogProps {
  posts: CMSBlogPost[];
  loading: boolean;
  onSave: (post: Partial<CMSBlogPost> & { title: string; content: string }) => Promise<any>;
  onDelete: (id: string) => Promise<any>;
  canDelete?: boolean;
  theme?: 'light' | 'dark';
}

const AdminBlog: React.FC<AdminBlogProps> = ({
  posts,
  loading,
  onSave,
  onDelete,
  canDelete = false,
  theme = 'light'
}) => {
  const [editingPost, setEditingPost] = useState<CMSBlogPost | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<'articles' | 'analytics'>('articles');
  const [analyticsDays, setAnalyticsDays] = useState<'7' | '30' | '90' | 'all'>('30');
  const [analyticsSummary, setAnalyticsSummary] = useState<BlogAnalyticsSummary | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadAnalytics = useCallback(async (days: '7' | '30' | '90' | 'all') => {
    setAnalyticsLoading(true);
    try {
      const data = await fetchBlogAnalyticsSummary(days);
      setAnalyticsSummary(data);
    } catch {
      // Non-blocking: keep UI responsive even if analytics table is initializing
    } finally {
      setAnalyticsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics(analyticsDays);
  }, [analyticsDays, loadAnalytics]);

  const statsBySlug = useMemo(() => {
    const map = new Map<string, { views: number; unique_readers: number; avg_read_seconds: number; completion_rate: number }>();
    (analyticsSummary?.perArticle || []).forEach((row) => {
      if (row.post_slug) {
        map.set(row.post_slug, {
          views: row.views,
          unique_readers: row.unique_readers,
          avg_read_seconds: row.avg_read_seconds,
          completion_rate: row.completion_rate,
        });
      }
    });
    return map;
  }, [analyticsSummary]);

  const isDark = theme === 'dark';

  const categories = ['All', 'Technical Updates', 'Project Milestones', 'Industry Insights', 'HSSEQ & Safety', 'Company News'];

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const counts = useMemo(() => {
    const published = posts.filter(p => p.status === 'published').length;
    const draft = posts.filter(p => p.status === 'draft').length;
    const archived = posts.filter(p => p.status === 'archived').length;
    return { total: posts.length, published, draft, archived };
  }, [posts]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter(p => {
      if (filterCategory !== 'All' && p.category !== filterCategory) return false;
      if (filterStatus !== 'All' && p.status !== filterStatus) return false;
      if (q) {
        const hay = `${p.title || ''} ${p.author || ''} ${p.slug || ''} ${p.category || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [posts, filterCategory, filterStatus, searchQuery]);

  const handleSaveAndClose = async (payload: any) => {
    await onSave(payload);
    setEditingPost(null);
    setIsCreating(false);
  };

  const handleToggleStatus = async (post: CMSBlogPost, nextStatus: 'published' | 'draft') => {
    setBusyId(post.id);
    try {
      await onSave({
        ...post,
        status: nextStatus,
        featured: nextStatus === 'draft' ? false : post.featured,
      });
      showToast(
        nextStatus === 'draft'
          ? `"${post.title}" moved to Draft and hidden from the live website.`
          : `"${post.title}" published live on the website.`
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteOrUnpublish = async (post: CMSBlogPost) => {
    if (post.status === 'published') {
      if (
        confirm(
          `Remove "${post.title}" from the live website and move it to Draft?\n\nIt will remain safely in your Drafts list and will NOT appear on the public website.`
        )
      ) {
        await handleToggleStatus(post, 'draft');
      }
      return;
    }

    // Already a draft/archived article
    if (!canDelete) {
      showToast('This article is already in Draft and hidden from the public website.');
      return;
    }

    if (
      confirm(
        `Permanently delete draft "${post.title}" from the database? This cannot be undone.`
      )
    ) {
      setBusyId(post.id);
      try {
        await onDelete(post.id);
        showToast(`Draft "${post.title}" permanently deleted.`);
      } finally {
        setBusyId(null);
      }
    }
  };

  if (isCreating || editingPost) {
    return (
      <AdminBlogEditor
        initialData={editingPost}
        onSave={handleSaveAndClose}
        theme={theme}
        onCancel={() => {
          setEditingPost(null);
          setIsCreating(false);
        }}
      />
    );
  }

  return (
    <div className={`space-y-5 font-sans ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
      {/* Toast feedback */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl bg-slate-900 border border-emerald-700/60 text-white text-xs font-semibold shadow-xl flex items-center gap-2">
          <IconCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Sub-navigation Tabs: Articles | Analytics & Insights */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className={`inline-flex rounded-xl p-1 border ${
            isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-2xs'
          }`}
        >
          <button
            type="button"
            onClick={() => setActiveSubTab('articles')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeSubTab === 'articles'
                ? 'bg-emerald-700 text-white shadow-2xs'
                : isDark
                ? 'text-slate-400 hover:text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <IconBlog className="w-3.5 h-3.5" />
            <span>Articles ({counts.total})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('analytics')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeSubTab === 'analytics'
                ? 'bg-emerald-700 text-white shadow-2xs'
                : isDark
                ? 'text-slate-400 hover:text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <IconTrendingUp className="w-3.5 h-3.5" />
            <span>Analytics &amp; Insights</span>
            {(analyticsSummary?.overview?.article_views ?? 0) > 0 && (
              <span
                className={`ml-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                  activeSubTab === 'analytics'
                    ? 'bg-emerald-800 text-emerald-100'
                    : isDark
                    ? 'bg-slate-800 text-emerald-400'
                    : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                {analyticsSummary?.overview?.article_views} views
              </span>
            )}
          </button>
        </div>

        {activeSubTab === 'analytics' && (
          <button
            type="button"
            onClick={() => setIsCreating(true)}
            className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-xs transition-all flex items-center space-x-2 shrink-0 cursor-pointer"
          >
            <IconPlus className="w-4 h-4" />
            <span>Write Article</span>
          </button>
        )}
      </div>

      {activeSubTab === 'analytics' ? (
        <AdminBlogAnalytics
          summary={analyticsSummary}
          loading={analyticsLoading}
          days={analyticsDays}
          onChangeDays={setAnalyticsDays}
          onRefresh={() => loadAnalytics(analyticsDays)}
          theme={theme}
        />
      ) : (
        <>
      {/* Compact Toolbar: Search + Category Dropdown + Status Dropdown + Write Button */}
      <div
        className={`p-3.5 rounded-2xl border shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/90'
        }`}
      >
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 min-w-0">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
            <IconSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search articles, author, or slug..."
              className={`w-full pl-9 pr-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-1 focus:ring-emerald-600 ${
                isDark
                  ? 'bg-slate-800 border-slate-700 text-white placeholder:text-slate-400'
                  : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
              }`}
            />
          </div>

          {/* Category Dropdown */}
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            aria-label="Filter by category"
            className={`px-3 py-2 text-xs rounded-xl border font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-600 cursor-pointer ${
              isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-800'
            }`}
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'All' ? `All Categories (${counts.total})` : cat}
              </option>
            ))}
          </select>

          {/* Status Dropdown */}
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            aria-label="Filter by status"
            className={`px-3 py-2 text-xs rounded-xl border font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-600 cursor-pointer ${
              isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-800'
            }`}
          >
            <option value="All">All Statuses ({counts.total})</option>
            <option value="published">Published ({counts.published})</option>
            <option value="draft">Drafts ({counts.draft})</option>
            {counts.archived > 0 && <option value="archived">Archived ({counts.archived})</option>}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setIsCreating(true)}
          className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-xs transition-all flex items-center justify-center space-x-2 shrink-0 cursor-pointer"
        >
          <IconPlus className="w-4 h-4" />
          <span>Write Article</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-3">
          <span>
            Showing <strong className={isDark ? 'text-white' : 'text-slate-800'}>{filtered.length}</strong> of{' '}
            <strong className={isDark ? 'text-white' : 'text-slate-800'}>{counts.total}</strong> articles
          </span>
          <span className="text-slate-300 dark:text-slate-700">&bull;</span>
          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">{counts.published} Live</span>
          <span className="text-amber-700 dark:text-amber-400 font-semibold">{counts.draft} Draft</span>
        </div>
        <span className="text-[11px] text-slate-400">
          Draft articles are hidden from the public website.
        </span>
      </div>

      {/* Zero-Overflow Responsive Article List */}
      <div
        className={`border rounded-2xl shadow-xs overflow-hidden transition-colors ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/90'
        }`}
      >
        {loading ? (
          <div className="p-12 text-center text-slate-400 text-sm font-medium">
            <svg className="animate-spin h-6 w-6 text-emerald-500 mx-auto mb-2" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            Loading articles from database...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <IconBlog className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
            <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
              No articles match your current filter.
            </p>
            <p className="text-xs text-slate-400">
              Click &ldquo;Write Article&rdquo; to create a new publication.
            </p>
          </div>
        ) : (
          <div className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
            {filtered.map((post) => {
              const isDraft = post.status !== 'published';
              const isBusy = busyId === post.id;
              const previewHref = isDraft ? `/blog/${post.slug}?preview=1` : `/blog/${post.slug}`;
              const artStats = statsBySlug.get(post.slug);

              return (
                <div
                  key={post.id}
                  className={`p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                    isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50/80'
                  }`}
                >
                  {/* Left: Thumbnail + Title + Inline Metadata */}
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                    <div
                      className={`w-16 h-12 rounded-xl overflow-hidden border shrink-0 ${
                        isDark ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-100'
                      }`}
                    >
                      <img
                        src={post.featured_image || '/assets/IMG_6170.jpg'}
                        alt={post.title}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3
                          className={`text-sm font-bold truncate max-w-full ${
                            isDark ? 'text-white' : 'text-slate-900'
                          }`}
                          title={post.title}
                        >
                          {post.title}
                        </h3>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border whitespace-nowrap ${
                            isDark
                              ? 'bg-slate-800 border-slate-700 text-slate-300'
                              : 'bg-slate-100 border-slate-200 text-slate-700'
                          }`}
                        >
                          {post.category}
                        </span>
                        <span className={`font-medium whitespace-nowrap ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                          {post.author}
                        </span>
                        <span className="text-slate-300 dark:text-slate-700">&bull;</span>
                        <span className={`font-mono text-[11px] whitespace-nowrap ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                          {new Date(post.published_at).toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric'
                          })}
                        </span>
                        {artStats && (
                          <>
                            <span className="text-slate-300 dark:text-slate-700">&bull;</span>
                            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                              {artStats.views} {artStats.views === 1 ? 'view' : 'views'} &middot; {artStats.unique_readers}{' '}
                              {artStats.unique_readers === 1 ? 'reader' : 'readers'}
                              {artStats.avg_read_seconds > 0 && ` · ${formatReadDuration(artStats.avg_read_seconds)} avg`}
                            </span>
                          </>
                        )}
                        <span className="hidden xl:inline text-slate-300 dark:text-slate-700">&bull;</span>
                        <span
                          className={`hidden xl:inline font-mono text-[11px] truncate max-w-[220px] ${
                            isDark ? 'text-slate-500' : 'text-slate-400'
                          }`}
                          title={`/blog/${post.slug}`}
                        >
                          /blog/{post.slug}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Status Pills + Always-Visible Action Buttons */}
                  <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2 shrink-0">
                    {/* Status Badges */}
                    <div className="flex items-center gap-1.5 mr-1">
                      <span
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wide border ${
                          post.status === 'published'
                            ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                            : post.status === 'draft'
                            ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
                            : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {post.status}
                      </span>
                      {post.featured && post.status === 'published' && (
                        <span className="px-2 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wide bg-purple-50 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60">
                          Featured
                        </span>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-1.5">
                      <a
                        href={previewHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={isDraft ? 'Admin Draft Preview (not visible to public)' : 'View live article on website'}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                          isDark
                            ? 'border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white'
                            : 'border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                      >
                        <IconExternal className="w-3.5 h-3.5" />
                        <span>{isDraft ? 'Draft Preview' : 'View'}</span>
                      </a>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleStatus(post, isDraft ? 'published' : 'draft')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                          isDraft
                            ? 'bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-700'
                            : isDark
                            ? 'bg-amber-950/60 hover:bg-amber-900/80 text-amber-300 border-amber-800/60'
                            : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                        }`}
                      >
                        <span>{isBusy ? '...' : isDraft ? 'Publish' : 'Unpublish'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setEditingPost(post)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          isDark
                            ? 'bg-emerald-950/80 hover:bg-emerald-800 text-emerald-300 border-emerald-800/50'
                            : 'bg-emerald-50 hover:bg-emerald-700 text-emerald-800 hover:text-white border-emerald-200'
                        }`}
                      >
                        <IconEdit className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      {(post.status === 'published' || canDelete) && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDeleteOrUnpublish(post)}
                          title={
                            post.status === 'published'
                              ? 'Remove from website and move to Draft'
                              : 'Permanently delete draft'
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-rose-600 hover:text-white hover:bg-rose-700 bg-rose-50 dark:bg-rose-950/50 dark:hover:bg-rose-800 rounded-lg text-xs font-semibold transition-colors border border-rose-200 dark:border-rose-900/40 cursor-pointer disabled:opacity-50"
                        >
                          <IconTrash className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">
                            {post.status === 'published' ? 'Remove' : 'Delete'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
        </>
      )}
    </div>
  );
};

export default AdminBlog;
