import React, { useState } from 'react';
import { AdminUser, AdminRole } from '../../types';
import {
  IconUsers,
  IconPlus,
  IconSearch,
  IconCheck,
  IconShield,
  IconEdit,
  IconTrash,
  IconClose,
  IconLock,
  IconEye,
  IconCopy,
  IconAlert
} from '../../components/admin/AdminIcons';

interface AdminUsersProps {
  users: AdminUser[];
  loading: boolean;
  onSave: (user: Partial<AdminUser> & { email: string; full_name: string; role: AdminRole; password?: string }) => Promise<any>;
  onDelete: (id: string) => Promise<any>;
  onToggleStatus: (id: string, currentStatus: 'active' | 'suspended') => Promise<any>;
  currentUserRole?: string;
  theme?: 'light' | 'dark';
}

const ROLE_PERMISSIONS: Record<AdminRole, { title: string; description: string; badges: string[] }> = {
  'Super Admin': {
    title: 'Super Admin (Unrestricted Authority)',
    description: 'Full unrestricted system authority across all PIGL database tables, user & role management, system settings, navigation, and destructive delete actions.',
    badges: ['Manage Admins', 'System Settings', 'Delete & Reset Rights', 'Careers & HR', 'Services & Blog', 'Inquiries & Vendors', 'Campaigns & Leads']
  },
  'Admin': {
    title: 'Admin (Operations & Management)',
    description: 'Full operational access to Careers, Inquiries, Vendors, Campaigns, Blog, Services, Projects, Teams, and Media — without Super Admin controls (User Management, System Settings, SEO/Navigation) or destructive delete permissions.',
    badges: ['Careers & Shortlisting', 'Inquiries & Vendors', 'Campaigns & Leads', 'Content & Media', 'No Delete Rights', 'No System Settings']
  },
  'Blog Manager': {
    title: 'Blog & Content Manager (Blog, Media & Marketing Desk)',
    description: 'Manages Overview, Blog & Publications, Equipment Catalog, Client Organisations, Company Profile Doc, Social Media Links, Media Library, Client Testimonials, and Newsletter Subscriptions — without access to Careers, Inquiries, Vendors, Event Campaigns, or System Settings.',
    badges: ['Overview & Blog', 'Equipment Catalog', 'Testimonials & Newsletter', 'Clients & Profile Doc', 'Social & Media Library', 'No Delete Rights']
  },
  'Campaign Manager': {
    title: 'Campaign Officer / Manager (Dedicated Event & Lead Desk)',
    description: 'Dedicated event desk. Manages campaigns, dynamic form builders, automated attendee emails, booth visitor captures, and lead exports without access to general website CMS, inquiries desk, or system settings.',
    badges: ['Campaigns & Leads', 'Stand Lead Capture', 'Form Builder', 'Automated Emails', 'Export Leads']
  },
  'Content Editor': {
    title: 'Content Administrator (Content Editor)',
    description: 'Can manage, draft, edit, and publish Services, Technical Articles, Case Studies, Homepage Sliders, and upload Media without delete or system settings rights.',
    badges: ['Services CMS', 'Blog CMS', 'Hero Sliders', 'Media Storage']
  },
  'Inquiries Manager': {
    title: 'Manager (Inquiries Desk)',
    description: 'Dedicated commercial & business development desk for reviewing and responding to client RFPs and consultation requests.',
    badges: ['Inquiries Desk', 'Consultation Export', 'Client Notes']
  },
  'Viewer': {
    title: 'Viewer (Read-Only)',
    description: 'Read-only access to review CMS content status, analytics overview, and inquiry logs without modification rights.',
    badges: ['Read-Only Analytics', 'Content Review']
  }
};

const AdminUsers: React.FC<AdminUsersProps> = ({
  users,
  loading,
  onSave,
  onDelete,
  onToggleStatus,
  currentUserRole,
  theme = 'light'
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<AdminRole>('Admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('All');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);

  const isDark = theme === 'dark';

  const generateStrongPassword = () => {
    // Generate secure, user-friendly password e.g. Pigl#Secure8429!
    const characters = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    let randomPart = '';
    for (let i = 0; i < 4; i++) {
      randomPart += characters.charAt(Math.floor(Math.random() * characters.length));
    }
    const numPart = Math.floor(1000 + Math.random() * 9000);
    const newPass = `Pigl.${randomPart}${numPart}!`;
    
    setPassword(newPass);
    setConfirmPassword(newPass);
    setShowPassword(true);

    try {
      navigator.clipboard.writeText(newPass);
      setCopiedNotice('Password generated & copied to clipboard!');
      setTimeout(() => setCopiedNotice(null), 4000);
    } catch {
      setCopiedNotice('Password generated!');
      setTimeout(() => setCopiedNotice(null), 3000);
    }
  };

  const copyCredentials = () => {
    const text = `Polaris Integrated Management Portal Access:
URL: ${window.location.origin}/admin
Email: ${email}
Password: ${password || '(existing password)'}
Role: ${role} (${ROLE_PERMISSIONS[role].title})`;

    try {
      navigator.clipboard.writeText(text);
      setCopiedNotice('Access credentials copied to clipboard!');
      setTimeout(() => setCopiedNotice(null), 4000);
    } catch {
      // fallback
    }
  };

  const openCreateModal = () => {
    setEditingUser(null);
    setEmail('');
    setFullName('');
    setRole('Content Editor');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setError(null);
    setCopiedNotice(null);
    setIsModalOpen(true);
  };

  const openEditModal = (user: AdminUser) => {
    setEditingUser(user);
    setEmail(user.email);
    setFullName(user.full_name);
    setRole(user.role);
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setError(null);
    setCopiedNotice(null);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !fullName.trim()) {
      setError('Please provide both full name and a valid corporate email.');
      return;
    }

    // Password validation for new users: password is required
    if (!editingUser) {
      if (!password || password.length < 6) {
        setError('Please set an initial access password (minimum 6 characters) so the user can log in immediately.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Access passwords do not match. Please verify both password fields.');
        return;
      }
    } else {
      // Password validation for editing: optional, but if entered must match and be >= 6 chars
      if (password) {
        if (password.length < 6) {
          setError('New password must be at least 6 characters long.');
          return;
        }
        if (password !== confirmPassword) {
          setError('New passwords do not match. Please verify both password fields.');
          return;
        }
      }
    }

    setSaving(true);
    setError(null);

    try {
      await onSave({
        ...(editingUser ? { id: editingUser.id, created_at: editingUser.created_at } : {}),
        email: email.trim().toLowerCase(),
        full_name: fullName.trim(),
        role,
        password: password.trim() || undefined
      });

      setSuccessMsg(
        editingUser
          ? password
            ? 'Administrator profile and password updated successfully.'
            : 'Administrator profile updated.'
          : 'New administrator added with immediate access credentials.'
      );
      setIsModalOpen(false);
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err: any) {
      setError(err?.message || 'Failed to save administrator.');
    } finally {
      setSaving(false);
    }
  };

  const filteredUsers = users.filter(u => {
    const matchesSearch = u.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          u.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === 'All' || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  return (
    <div className={`space-y-6 font-sans ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
      {/* Action Bar */}
      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b ${
        isDark ? 'border-slate-800' : 'border-slate-200'
      }`}>
        <div>
          <h2 className="text-base sm:text-lg font-bold tracking-tight">
            Administrator Directory & Access Control
          </h2>
          <p className={`text-xs sm:text-sm mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            Provision managers, administrators, and content editors with immediate login credentials.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-sm transition-all flex items-center space-x-2 shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <IconPlus className="w-4 h-4" />
          <span>Add New Administrator</span>
        </button>
      </div>

      {successMsg && (
        <div className="p-4 bg-emerald-100 border border-emerald-300 text-emerald-900 dark:bg-emerald-950 dark:border-emerald-800 dark:text-emerald-300 rounded-xl text-xs font-bold flex items-center justify-between animate-fadeIn">
          <div className="flex items-center space-x-2">
            <IconCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-emerald-700 dark:text-emerald-300 font-bold p-1">
            <IconClose className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Role Privileges Cards Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {(Object.keys(ROLE_PERMISSIONS) as AdminRole[]).map((r) => {
          const info = ROLE_PERMISSIONS[r];
          const count = users.filter(u => u.role === r).length;
          return (
            <div
              key={r}
              className={`p-5 rounded-2xl border transition-all ${
                r === 'Super Admin'
                  ? 'bg-slate-900 text-white border-slate-800 shadow-md'
                  : isDark 
                    ? 'bg-slate-900 text-slate-200 border-slate-800 hover:border-slate-700' 
                    : 'bg-white text-slate-800 border-slate-200/90 hover:border-slate-300 shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className={`text-xs font-bold px-2.5 py-1 rounded-md border ${
                  r === 'Super Admin' ? 'bg-amber-500/20 text-amber-300 border-amber-500/30' :
                  r === 'Content Editor' ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/80 dark:text-emerald-300 border-emerald-300/60 dark:border-emerald-700/50' :
                  r === 'Inquiries Manager' ? 'bg-blue-100 text-blue-900 dark:bg-blue-950/80 dark:text-blue-300 border-blue-300/60 dark:border-blue-700/50' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                }`}>
                  {r}
                </span>
                <span className={`text-xs font-bold ${r === 'Super Admin' ? 'text-slate-400' : 'text-slate-500'}`}>
                  {count} {count === 1 ? 'User' : 'Users'}
                </span>
              </div>
              <p className={`text-xs sm:text-sm leading-relaxed line-clamp-2 ${r === 'Super Admin' ? 'text-slate-300' : isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                {info.description}
              </p>
              <div className="mt-3.5 flex flex-wrap gap-1.5">
                {info.badges.slice(0, 3).map(b => (
                  <span
                    key={b}
                    className={`text-xs font-semibold px-2 py-0.5 rounded-md border ${
                      r === 'Super Admin' ? 'bg-slate-800 border-slate-700 text-slate-300' : isDark ? 'bg-slate-800 border-slate-700 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-700'
                    }`}
                  >
                    {b}
                  </span>
                ))}
                {info.badges.length > 3 && (
                  <span className="text-xs font-semibold px-1.5 py-0.5 rounded text-slate-400">
                    +{info.badges.length - 3} more
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Filter & Search Toolbar */}
      <div className={`p-4 rounded-2xl border shadow-xs flex flex-col sm:flex-row gap-4 items-center justify-between transition-colors ${
        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/90'
      }`}>
        <div className="relative w-full sm:w-84">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-500 dark:text-slate-400">
            <IconSearch className="w-4 h-4" />
          </span>
          <input
            type="text"
            placeholder="Search administrators by name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`w-full pl-10 pr-3.5 py-2.5 text-xs sm:text-sm border rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all ${
              isDark ? 'bg-slate-800/80 border-slate-700 text-white placeholder:text-slate-400' : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-500'
            }`}
          />
        </div>

        <div className="flex items-center space-x-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
          {['All', 'Super Admin', 'Admin', 'Blog Manager', 'Campaign Manager', 'Content Editor', 'Inquiries Manager', 'Viewer'].map((r) => (
            <button
              key={r}
              onClick={() => setRoleFilter(r)}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all ${
                roleFilter === r
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : isDark ? 'text-slate-300 hover:bg-slate-800' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Admin Users Table */}
      <div className={`border rounded-2xl shadow-xs overflow-hidden transition-colors ${
        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/90'
      }`}>
        {loading ? (
          <div className="p-12 text-center text-slate-400 text-sm font-medium">
            <svg className="animate-spin h-6 w-6 text-emerald-500 mx-auto mb-2" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            Loading administrator directory...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-sm font-medium">
            No administrators match your search or filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className={`border-b text-xs font-bold uppercase tracking-wider ${
                isDark ? 'bg-slate-800/60 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}>
                <tr>
                  <th className="py-3.5 px-4 sm:px-5">Administrator</th>
                  <th className="py-3.5 px-4 sm:px-5">Role & Privileges</th>
                  <th className="py-3.5 px-4 sm:px-5">Status</th>
                  <th className="py-3.5 px-4 sm:px-5">Last Active</th>
                  <th className="py-3.5 px-4 sm:px-5">Added On</th>
                  <th className="py-3.5 px-4 sm:px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-slate-800 text-slate-200' : 'divide-slate-100 text-slate-800'}`}>
                {filteredUsers.map((user) => {
                  const roleStyle =
                    user.role === 'Super Admin'
                      ? 'bg-amber-100 text-amber-900 border-amber-300/60 dark:bg-amber-950/80 dark:text-amber-300 dark:border-amber-700/50'
                      : user.role === 'Campaign Manager'
                      ? 'bg-emerald-100 text-emerald-900 border-emerald-300/60 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-700/50'
                      : user.role === 'Content Editor'
                      ? 'bg-blue-100 text-blue-900 border-blue-300/60 dark:bg-blue-950/80 dark:text-blue-300 dark:border-blue-700/50'
                      : user.role === 'Inquiries Manager'
                      ? 'bg-purple-100 text-purple-900 border-purple-300/60 dark:bg-purple-950/80 dark:text-purple-300 dark:border-purple-700/50'
                      : 'bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

                  return (
                    <tr key={user.id} className={`transition-colors ${isDark ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50/80'}`}>
                      <td className="py-4 px-4 sm:px-5">
                        <div className="flex items-center space-x-3.5">
                          <div className={`w-10 h-10 rounded-full font-bold text-xs flex items-center justify-center flex-shrink-0 shadow-xs border ${
                            isDark ? 'bg-slate-800 text-emerald-400 border-slate-700' : 'bg-slate-900 text-white border-slate-800'
                          }`}>
                            {user.full_name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className={`font-bold text-sm ${isDark ? 'text-white' : 'text-slate-900'}`}>
                              {user.full_name}
                            </div>
                            <div className={`text-xs font-mono mt-0.5 font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                              {user.email}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4 sm:px-5">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold border ${roleStyle}`}>
                          {user.role}
                        </span>
                      </td>

                      <td className="py-4 px-4 sm:px-5">
                        <button
                          onClick={() => onToggleStatus(user.id, user.status)}
                          className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer transition-all border ${
                            user.status === 'active'
                              ? 'bg-emerald-100 text-emerald-900 border-emerald-300/60 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-700/50'
                              : 'bg-rose-100 text-rose-900 border-rose-300/60 dark:bg-rose-950/80 dark:text-rose-300 dark:border-rose-700/50'
                          }`}
                          title="Click to toggle active/suspended status"
                        >
                          <span className={`w-2 h-2 rounded-full ${user.status === 'active' ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
                          <span className="capitalize">{user.status}</span>
                        </button>
                      </td>

                      <td className={`py-4 px-4 sm:px-5 font-mono text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        {user.last_login_at
                          ? new Date(user.last_login_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
                          : 'Recent'}
                      </td>

                      <td className={`py-4 px-4 sm:px-5 font-mono text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        {new Date(user.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </td>

                      <td className="py-4 px-4 sm:px-5 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <button
                            onClick={() => openEditModal(user)}
                            className={`inline-flex items-center space-x-1 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                              isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700' : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                            }`}
                          >
                            <IconEdit className="w-3.5 h-3.5" />
                            <span>Edit / Reset</span>
                          </button>
                          <button
                            onClick={() => {
                              if (window.confirm(`Are you sure you want to remove administrator "${user.full_name}"?`)) {
                                onDelete(user.id);
                              }
                            }}
                            className="inline-flex items-center space-x-1 px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:text-white hover:bg-rose-700 bg-rose-50 dark:bg-rose-950/50 dark:hover:bg-rose-800 rounded-lg transition-colors border border-rose-200 dark:border-rose-900/40 cursor-pointer"
                          >
                            <IconTrash className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Admin Modal with Immediate Password Management */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className={`rounded-2xl shadow-2xl border w-full max-w-xl overflow-hidden my-auto animate-scaleIn ${
            isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            {/* Modal Header */}
            <div className="p-5 sm:p-6 bg-slate-950 text-white flex items-center justify-between border-b border-slate-800">
              <div>
                <h3 className="text-base sm:text-lg font-bold tracking-tight flex items-center space-x-2">
                  <IconShield className="w-5 h-5 text-emerald-400" />
                  <span>{editingUser ? 'Edit Administrator Privileges & Password' : 'Add New Administrator & Set Password'}</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Establish immediate management access credentials without email confirmation wait times.
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <IconClose className="w-5 h-5" />
              </button>
            </div>

            {/* Direct Access Notification Banner */}
            <div className="px-5 sm:px-6 py-3 bg-emerald-950/50 border-b border-emerald-800/40 text-emerald-300 text-xs flex items-start space-x-2.5">
              <span className="flex-shrink-0 mt-0.5 px-2 py-0.5 bg-emerald-800/80 text-emerald-100 rounded-md font-bold uppercase tracking-wider text-[10px]">
                Direct Access
              </span>
              <span className="leading-relaxed">
                {editingUser
                  ? 'Update roles or enter a new password below to reset their access credentials immediately.'
                  : 'Enter the user’s corporate email and assign an access password below. The account is created immediately with active status and can sign in right away.'}
              </span>
            </div>

            <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 text-xs sm:text-sm">
              {error && (
                <div className="p-3.5 bg-rose-100 border border-rose-300 text-rose-900 dark:bg-rose-950/80 dark:text-rose-300 dark:border-rose-700/50 text-xs font-bold rounded-xl flex items-center space-x-2">
                  <IconAlert className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <span>{error}</span>
                </div>
              )}

              {copiedNotice && (
                <div className="p-3 bg-emerald-100 border border-emerald-300 text-emerald-900 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-800 text-xs font-bold rounded-xl flex items-center space-x-2">
                  <IconCheck className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>{copiedNotice}</span>
                </div>
              )}

              {/* Full Name & Corporate Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={`block text-xs font-bold uppercase mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Engr. Olabisi Craig"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className={`w-full px-3.5 py-2.5 border rounded-xl font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white placeholder:text-slate-500 focus:border-emerald-500' : 'bg-white border-slate-300 text-slate-950 placeholder:text-slate-400 focus:border-emerald-600 shadow-2xs'
                    }`}
                  />
                </div>

                <div>
                  <label className={`block text-xs font-bold uppercase mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>
                    Corporate Email Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="name@polarisigl.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={`w-full px-3.5 py-2.5 border rounded-xl font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white placeholder:text-slate-500 focus:border-emerald-500' : 'bg-white border-slate-300 text-slate-950 placeholder:text-slate-400 focus:border-emerald-600 shadow-2xs'
                    }`}
                  />
                </div>
              </div>

              {/* Assigned Role */}
              <div>
                <label className={`block text-xs font-bold uppercase mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>
                  Assigned Administrative Role <span className="text-rose-500">*</span>
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as AdminRole)}
                  className={`w-full px-3.5 py-2.5 border rounded-xl font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white focus:border-emerald-500' : 'bg-white border-slate-300 text-slate-950 focus:border-emerald-600 shadow-2xs'
                  }`}
                >
                  <option value="Super Admin">Super Admin (Full System &amp; Database Authority)</option>
                  <option value="Admin">Admin (Operations &amp; Management - No Delete or System Settings)</option>
                  <option value="Blog Manager">Blog &amp; Content Manager (Overview, Blog, Equipment, Clients, Profile Doc, Social, Media, Testimonials &amp; Newsletter)</option>
                  <option value="Campaign Manager">Campaign Officer / Manager (Dedicated Event Desk - Campaigns, Forms, Emails &amp; Leads ONLY)</option>
                  <option value="Content Editor">Content Administrator (Content Editor - Services, Blog, Sliders &amp; Media)</option>
                  <option value="Inquiries Manager">Manager (Inquiries Desk - Client RFPs &amp; Consultations Desk)</option>
                  <option value="Viewer">Viewer (Read-Only Metrics &amp; Content Review)</option>
                </select>
              </div>

              {/* Role description preview */}
              <div className={`p-3.5 rounded-xl border space-y-1.5 ${
                isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className={`text-xs font-bold flex items-center space-x-2 ${isDark ? 'text-emerald-400' : 'text-emerald-800'}`}>
                  <IconShield className="w-4 h-4" />
                  <span>{ROLE_PERMISSIONS[role].title}</span>
                </div>
                <p className={`text-xs leading-relaxed font-medium ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  {ROLE_PERMISSIONS[role].description}
                </p>
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {ROLE_PERMISSIONS[role].badges.map(b => (
                    <span key={b} className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${
                      isDark ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    }`}>
                      {b}
                    </span>
                  ))}
                </div>
              </div>

              {/* Immediate Password Section */}
              <div className={`p-4 rounded-xl border space-y-3 ${
                isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <IconLock className="w-4 h-4 text-emerald-500" />
                    <label className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                      {editingUser ? 'Reset Access Password (Optional)' : 'Set Immediate Access Password *'}
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={generateStrongPassword}
                    className="text-xs font-bold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300 inline-flex items-center space-x-1 cursor-pointer transition-colors"
                  >
                    <span>⚡ Generate Secure Password</span>
                  </button>
                </div>

                <p className={`text-[11px] leading-normal ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {editingUser
                    ? 'Leave both fields blank to keep existing password, or enter a new password to immediately update user access.'
                    : 'The user will use this password to immediately log in at /admin.'}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {/* Password Input */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-[11px] font-bold uppercase ${isDark ? 'text-slate-400' : 'text-slate-700'}`}>
                        Password {!editingUser && <span className="text-rose-500">*</span>}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="text-[11px] text-slate-400 hover:text-emerald-500 transition-colors"
                      >
                        {showPassword ? 'Hide' : 'Show'}
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required={!editingUser}
                        placeholder={editingUser ? 'Leave blank to keep' : 'Minimum 6 characters'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className={`w-full px-3 py-2 border rounded-xl font-mono text-xs sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 ${
                          isDark ? 'bg-slate-800 border-slate-700 text-white placeholder:text-slate-500 focus:border-emerald-500' : 'bg-white border-slate-300 text-slate-950 placeholder:text-slate-400 focus:border-emerald-600 shadow-2xs'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Confirm Password Input */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-[11px] font-bold uppercase ${isDark ? 'text-slate-400' : 'text-slate-700'}`}>
                        Confirm Password {!editingUser && <span className="text-rose-500">*</span>}
                      </span>
                      {password && confirmPassword && (
                        <span className={`text-[11px] font-bold ${password === confirmPassword ? 'text-emerald-500' : 'text-rose-500'}`}>
                          {password === confirmPassword ? '✓ Matches' : '✗ Mismatch'}
                        </span>
                      )}
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required={!editingUser && Boolean(password)}
                      placeholder={editingUser ? 'Repeat if changing' : 'Repeat password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className={`w-full px-3 py-2 border rounded-xl font-mono text-xs sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 ${
                        password && confirmPassword && password !== confirmPassword
                          ? 'border-rose-400 dark:border-rose-600'
                          : ''
                      } ${
                        isDark ? 'bg-slate-800 border-slate-700 text-white placeholder:text-slate-500 focus:border-emerald-500' : 'bg-white border-slate-300 text-slate-950 placeholder:text-slate-400 focus:border-emerald-600 shadow-2xs'
                      }`}
                    />
                  </div>
                </div>

                {password && (
                  <div className="pt-2 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={copyCredentials}
                      className="text-xs font-bold text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
                    >
                      <IconCopy className="w-3.5 h-3.5" />
                      <span>Copy Credentials Dossier</span>
                    </button>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Format: Link, Email, Password, Role
                    </span>
                  </div>
                )}
              </div>

              {/* Form Action Buttons */}
              <div className={`pt-4 flex items-center justify-end space-x-3 border-t ${isDark ? 'border-slate-800' : 'border-slate-100'}`}>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className={`px-4 py-2.5 font-bold rounded-xl text-xs uppercase border transition-colors cursor-pointer ${
                    isDark ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 shadow-2xs'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold uppercase tracking-wider rounded-xl shadow-md transition-all flex items-center space-x-2 cursor-pointer disabled:opacity-60"
                >
                  {saving ? (
                    <>
                      <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      <span>Saving & Granting Access...</span>
                    </>
                  ) : (
                    <span>{editingUser ? 'Update Administrator' : 'Create Account & Grant Access'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminUsers;
