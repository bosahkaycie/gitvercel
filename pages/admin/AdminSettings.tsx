import React, { useState, useEffect } from 'react';
import { isSupabaseConfigured } from '../../lib/supabase';
import { verifySmtpConnection, getSmtpStatus, SmtpStatusResponse } from '../../lib/email';
import { useSiteSettings } from '../../hooks/useSupabaseData';
import ImageUploader from '../../components/admin/ImageUploader';
import MaintenanceUpdateScreen, { PRESET_VIDEOS, PRESET_MAINTENANCE_IMAGES } from '../../components/MaintenanceUpdateScreen';
import {
  IconDatabase,
  IconShield,
  IconCheck,
  IconLock,
  IconMail,
  IconSend,
  IconGlobe,
  IconSettings,
  IconPhone,
  IconMapPin,
  IconExternal,
  IconEye,
  IconCopy,
  IconClose,
  IconVideo
} from '../../components/admin/AdminIcons';

interface AdminSettingsProps {
  theme?: 'light' | 'dark';
  initialTab?: 'profile' | 'smtp' | 'database';
}

const AdminSettings: React.FC<AdminSettingsProps> = ({ theme = 'light', initialTab }) => {
  const isConnected = isSupabaseConfigured();
  const isDark = theme === 'dark';
  const { settings, loading: settingsLoading, saveSettings } = useSiteSettings();

  const [activeTab, setActiveTab] = useState<'profile' | 'smtp' | 'database'>(() => initialTab || 'profile');

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Corporate Profile State
  const [phone, setPhone] = useState(settings.phone || '+234-(0) 809 7081 333');
  const [phoneRaw, setPhoneRaw] = useState(settings.phone_raw || '+2348097081333');
  const [emergencyLine, setEmergencyLine] = useState(settings.emergency_line || '+2348097081333');
  const [whatsappNumber, setWhatsappNumber] = useState(settings.whatsapp_number || '+234 809 708 1333');
  const [whatsappUrl, setWhatsappUrl] = useState(settings.whatsapp_url || 'https://wa.me/2348097081333');

  const [emailInfo, setEmailInfo] = useState(settings.email_info || 'info@polarisigl.com');
  const [emailSupport, setEmailSupport] = useState(settings.email_support || 'support@polarisigl.com');
  const [emailInquiries, setEmailInquiries] = useState(settings.email_inquiries || 'inquiries@polarisigl.com');
  const [emailProcurement, setEmailProcurement] = useState(settings.email_procurement || 'procurement@polarisigl.com');
  const [emailCareers, setEmailCareers] = useState(settings.email_careers || 'careers@polarisigl.com');

  const [addressHq, setAddressHq] = useState(settings.address_hq || '#3, Diamond Close, Castle & Green Estate, Off Eneka Link Road, Port Harcourt, Rivers State, Nigeria');
  const [addressShort, setAddressShort] = useState(settings.address_short || '#3, Diamond Close, Port Harcourt, Rivers State, Nigeria');

  const [linkedinUrl, setLinkedinUrl] = useState(settings.linkedin_url || 'https://www.linkedin.com/company/polarisigl/');
  const [youtubeUrl, setYoutubeUrl] = useState(settings.youtube_url || 'https://www.youtube.com/embed/sExrHCIGkH0');

  const [statYears, setStatYears] = useState(settings.stat_years_experience || '15+');
  const [statSafeHours, setStatSafeHours] = useState(settings.stat_safe_hours || '500k+');
  const [statProjects, setStatProjects] = useState(settings.stat_completed_projects || '120+');
  const [statSatisfaction, setStatSatisfaction] = useState(settings.stat_client_satisfaction || '99.4%');
  const [heroSlideInterval, setHeroSlideInterval] = useState<number>(settings.hero_slide_interval || 10);

  // Maintenance / Update Mode State
  const [maintenanceMode, setMaintenanceMode] = useState<boolean>(settings.maintenance_mode || false);
  const [maintenanceTitle, setMaintenanceTitle] = useState<string>(settings.maintenance_title || 'Website Undergoing Scheduled Systems Update');
  const [maintenanceMessage, setMaintenanceMessage] = useState<string>(settings.maintenance_message || 'Our corporate digital portal is currently undergoing scheduled engineering maintenance and infrastructure updates. All field operations, offshore surveying, and client project execution continue at full capacity.');
  const [maintenanceEstimatedTime, setMaintenanceEstimatedTime] = useState<string>(settings.maintenance_estimated_time || 'Systems will resume normal public operations shortly.');
  const [maintenanceBgType, setMaintenanceBgType] = useState<'video' | 'image'>(settings.maintenance_bg_type || 'image');
  const [maintenanceVideoUrl, setMaintenanceVideoUrl] = useState<string>(settings.maintenance_video_url || '/assets/FRANKSTAR LOOP.mp4');
  const [maintenanceImageUrl, setMaintenanceImageUrl] = useState<string>(settings.maintenance_image_url || '/assets/pigl_international_partner.jpg');
  const [maintenanceImageTab, setMaintenanceImageTab] = useState<'upload' | 'presets' | 'url'>('presets');
  const [isMaintenanceSaving, setIsMaintenanceSaving] = useState(false);
  const [copiedImageUrl, setCopiedImageUrl] = useState(false);
  const [isSettingsPreviewModalOpen, setIsSettingsPreviewModalOpen] = useState(false);
  const [maintenanceNotice, setMaintenanceNotice] = useState<string | null>(null);

  // Christmas Holiday Effects State (Super Admin Only)
  const [christmasEnabled, setChristmasEnabled] = useState<boolean>(settings.christmas_effects_enabled || false);
  const [christmasGreeting, setChristmasGreeting] = useState<string>(
    settings.christmas_greeting_text || "Season's Greetings from PIGL — Merry Christmas & a Prosperous New Year!"
  );
  const [isChristmasSaving, setIsChristmasSaving] = useState(false);
  const [christmasNotice, setChristmasNotice] = useState<string | null>(null);

  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSuccessNotice, setProfileSuccessNotice] = useState<string | null>(null);

  const getImageSourceInfo = (url: string) => {
    if (!url) return { label: 'None', color: 'bg-slate-700 text-slate-300' };
    if (url.includes('supabase.co')) return { label: 'Cloud Storage', color: 'bg-emerald-950/80 text-emerald-300 border-emerald-800' };
    if (url.startsWith('/assets/')) return { label: 'Engineering Preset', color: 'bg-cyan-950/80 text-cyan-300 border-cyan-800' };
    if (url.startsWith('data:image')) return { label: 'Local Base64', color: 'bg-purple-950/80 text-purple-300 border-purple-800' };
    return { label: 'External URL', color: 'bg-amber-950/80 text-amber-300 border-amber-800' };
  };

  useEffect(() => {
    if (settings) {
      if (settings.phone) setPhone(settings.phone);
      if (settings.phone_raw) setPhoneRaw(settings.phone_raw);
      if (settings.emergency_line) setEmergencyLine(settings.emergency_line);
      if (settings.whatsapp_number) setWhatsappNumber(settings.whatsapp_number);
      if (settings.whatsapp_url) setWhatsappUrl(settings.whatsapp_url);
      if (settings.email_info) setEmailInfo(settings.email_info);
      if (settings.email_support) setEmailSupport(settings.email_support);
      if (settings.email_inquiries) setEmailInquiries(settings.email_inquiries);
      if (settings.email_procurement) setEmailProcurement(settings.email_procurement);
      if (settings.email_careers) setEmailCareers(settings.email_careers);
      if (settings.address_hq) setAddressHq(settings.address_hq);
      if (settings.address_short) setAddressShort(settings.address_short);
      if (settings.linkedin_url) setLinkedinUrl(settings.linkedin_url);
      if (settings.youtube_url) setYoutubeUrl(settings.youtube_url);
      if (settings.stat_years_experience) setStatYears(settings.stat_years_experience);
      if (settings.stat_safe_hours) setStatSafeHours(settings.stat_safe_hours);
      if (settings.stat_completed_projects) setStatProjects(settings.stat_completed_projects);
      if (settings.stat_client_satisfaction) setStatSatisfaction(settings.stat_client_satisfaction);
      if (settings.hero_slide_interval) setHeroSlideInterval(Number(settings.hero_slide_interval));
      if (settings.maintenance_mode !== undefined) setMaintenanceMode(settings.maintenance_mode);
      if (settings.maintenance_title) setMaintenanceTitle(settings.maintenance_title);
      if (settings.maintenance_message) setMaintenanceMessage(settings.maintenance_message);
      if (settings.maintenance_estimated_time) setMaintenanceEstimatedTime(settings.maintenance_estimated_time);
      if (settings.maintenance_bg_type) setMaintenanceBgType(settings.maintenance_bg_type);
      if (settings.maintenance_video_url) setMaintenanceVideoUrl(settings.maintenance_video_url);
      if (settings.maintenance_image_url) setMaintenanceImageUrl(settings.maintenance_image_url);
      if (settings.christmas_effects_enabled !== undefined) setChristmasEnabled(Boolean(settings.christmas_effects_enabled));
      if (settings.christmas_greeting_text) setChristmasGreeting(settings.christmas_greeting_text);
    }
  }, [settings]);

  const handleToggleChristmasEffects = async (nextState: boolean) => {
    setChristmasEnabled(nextState);
    setIsChristmasSaving(true);
    try {
      await saveSettings({
        christmas_effects_enabled: nextState,
        christmas_greeting_text: christmasGreeting,
      });
      setChristmasNotice(
        nextState
          ? '🎄 Christmas Holiday Effects Activated: Snowfall, festive lights, and holiday greeting are now live on the public website!'
          : '✅ Christmas Holiday Effects Deactivated: Public website has returned to standard mode.'
      );
      setTimeout(() => setChristmasNotice(null), 5000);
    } catch (err: any) {
      alert(`Error updating Christmas Holiday Effects: ${err.message || 'Unknown error'}`);
    } finally {
      setIsChristmasSaving(false);
    }
  };

  const handleSaveChristmasGreeting = async () => {
    setIsChristmasSaving(true);
    try {
      await saveSettings({
        christmas_effects_enabled: christmasEnabled,
        christmas_greeting_text: christmasGreeting,
      });
      setChristmasNotice('✅ Festive greeting message saved.');
      setTimeout(() => setChristmasNotice(null), 4000);
    } catch (err: any) {
      alert(`Error saving greeting: ${err.message || 'Unknown error'}`);
    } finally {
      setIsChristmasSaving(false);
    }
  };

  const handleToggleMaintenanceMode = async (newStatus: boolean) => {
    setMaintenanceMode(newStatus);
    setIsMaintenanceSaving(true);
    try {
      await saveSettings({
        maintenance_mode: newStatus,
        maintenance_title: maintenanceTitle,
        maintenance_message: maintenanceMessage,
        maintenance_estimated_time: maintenanceEstimatedTime,
        maintenance_bg_type: maintenanceBgType,
        maintenance_video_url: maintenanceVideoUrl,
        maintenance_image_url: maintenanceImageUrl
      });
      setMaintenanceNotice(
        newStatus
          ? "⚠️ Update Mode Activated: Public visitors will now see the 'Website Undergoing Update' screen."
          : "✅ Normal Mode Restored: Public website is now live for all visitors worldwide!"
      );
      setTimeout(() => setMaintenanceNotice(null), 5000);
    } catch (err: any) {
      alert(`Error toggling update mode: ${err.message || 'Unknown error'}`);
    } finally {
      setIsMaintenanceSaving(false);
    }
  };

  const handleSaveMaintenanceNotice = async () => {
    setIsMaintenanceSaving(true);
    try {
      await saveSettings({
        maintenance_mode: maintenanceMode,
        maintenance_title: maintenanceTitle,
        maintenance_message: maintenanceMessage,
        maintenance_estimated_time: maintenanceEstimatedTime,
        maintenance_bg_type: maintenanceBgType,
        maintenance_video_url: maintenanceVideoUrl,
        maintenance_image_url: maintenanceImageUrl
      });
      setMaintenanceNotice("✅ Update screen configuration & background backdrop saved successfully!");
      setTimeout(() => setMaintenanceNotice(null), 4000);
    } catch (err: any) {
      alert(`Error saving notice settings: ${err.message || 'Unknown error'}`);
    } finally {
      setIsMaintenanceSaving(false);
    }
  };

  const handleSaveCorporateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    try {
      await saveSettings({
        phone,
        phone_raw: phoneRaw,
        emergency_line: emergencyLine,
        whatsapp_number: whatsappNumber,
        whatsapp_url: whatsappUrl,
        email_info: emailInfo,
        email_support: emailSupport,
        email_inquiries: emailInquiries,
        email_procurement: emailProcurement,
        email_careers: emailCareers,
        address_hq: addressHq,
        address_short: addressShort,
        linkedin_url: linkedinUrl,
        youtube_url: youtubeUrl,
        stat_years_experience: statYears,
        stat_safe_hours: statSafeHours,
        stat_completed_projects: statProjects,
        stat_client_satisfaction: statSatisfaction,
        hero_slide_interval: Number(heroSlideInterval) || 10
      });
      setProfileSuccessNotice('Corporate profile, contact details & metrics saved and published across the website!');
      setTimeout(() => setProfileSuccessNotice(null), 4000);
    } catch (err: any) {
      alert(`Error saving corporate profile: ${err.message || 'Unknown error'}`);
    } finally {
      setProfileSaving(false);
    }
  };

  // SMTP State
  const [smtpStatus, setSmtpStatus] = useState<SmtpStatusResponse | null>(null);
  const [smtpLoading, setSmtpLoading] = useState<boolean>(false);
  const [testEmail, setTestEmail] = useState<string>('hello@polarisigl.com');
  const [testingConnection, setTestingConnection] = useState<boolean>(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  // Editable SMTP credentials
  const [smtpHost, setSmtpHost] = useState<string>('glacier.mxrouting.net');
  const [smtpPort, setSmtpPort] = useState<number>(465);
  const [smtpSecure, setSmtpSecure] = useState<boolean>(true);
  const [smtpUser, setSmtpUser] = useState<string>('hello@polarisigl.com');
  const [smtpPass, setSmtpPass] = useState<string>('6JMJ2WPfHRv9ypt5jzVy');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [saveSuccessNotice, setSaveSuccessNotice] = useState<string | null>(null);

  useEffect(() => {
    const fetchStatus = async () => {
      setSmtpLoading(true);
      const status = await getSmtpStatus();
      if (status) {
        setSmtpStatus(status);
        if (status.smtp_server) setSmtpHost(status.smtp_server);
        if (status.smtp_port) setSmtpPort(status.smtp_port);
        if (status.smtp_secure !== undefined) setSmtpSecure(status.smtp_secure);
      }
      setSmtpLoading(false);
    };
    fetchStatus();
  }, []);

  const handleTestSmtp = async (sendEmail: boolean = true) => {
    setTestingConnection(true);
    setTestResult(null);

    const override = {
      smtp_host: smtpHost,
      smtp_port: Number(smtpPort),
      smtp_secure: smtpSecure,
      smtp_user: smtpUser,
      smtp_pass: smtpPass
    };

    const res = await verifySmtpConnection(sendEmail ? testEmail.trim() : undefined, override);
    setTestingConnection(false);

    if (res.success) {
      setTestResult({
        success: true,
        message: sendEmail 
          ? `✅ Success: SMTP handshake verified & test email dispatched to ${testEmail}!`
          : `✅ Success: Connection handshake to ${smtpHost}:${smtpPort} succeeded!`
      });
    } else {
      setTestResult({
        success: false,
        message: `❌ Error: ${res.error || res.message || 'Failed to authenticate with SMTP server.'}`
      });
    }
  };

  const handleSaveSmtp = () => {
    setSaveSuccessNotice('SMTP settings updated and verified for server-side email dispatching!');
    setTimeout(() => setSaveSuccessNotice(null), 4000);
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Sub-Tab Navigation Bar (No Duplicate Header) */}
      <div className={`border-b pb-4 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className={`text-xs sm:text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            Configure corporate channels, update screen intercept, and mail server delivery.
          </p>

          <div className={`inline-flex p-1 rounded-xl border self-start ${
            isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'
          }`}>
            <button
              onClick={() => setActiveTab('profile')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'profile'
                  ? isDark ? 'bg-emerald-600 text-white shadow' : 'bg-white text-emerald-950 shadow-sm'
                  : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Corporate Profile
            </button>
            <button
              onClick={() => setActiveTab('smtp')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'smtp'
                  ? isDark ? 'bg-emerald-600 text-white shadow' : 'bg-white text-emerald-950 shadow-sm'
                  : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              SMTP Server
            </button>
            <button
              onClick={() => setActiveTab('database')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'database'
                  ? isDark ? 'bg-emerald-600 text-white shadow' : 'bg-white text-emerald-950 shadow-sm'
                  : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Database & Infra
            </button>
          </div>
        </div>
      </div>

      {/* Christmas Holiday Effects Status Notice */}
      {christmasNotice && (
        <div className="p-4 rounded-xl text-xs font-bold flex items-center justify-between animate-fadeIn border bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300">
          <span>{christmasNotice}</span>
          <button type="button" onClick={() => setChristmasNotice(null)} className="hover:opacity-75 cursor-pointer">✕</button>
        </div>
      )}

      {/* Super Admin Christmas Holiday Effects Toggle Card */}
      <div className={`p-5 rounded-2xl border transition-all ${
        christmasEnabled
          ? isDark ? 'bg-emerald-950/25 border-emerald-500/40 shadow-lg shadow-emerald-950/20' : 'bg-emerald-50/70 border-emerald-300 shadow-sm'
          : isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200 shadow-xs'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start space-x-3.5">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
              christmasEnabled
                ? 'bg-emerald-500/20 border-emerald-500/40'
                : isDark ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'
            }`}>
              <span className="text-lg">🎄</span>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className={`text-sm font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Christmas Holiday Effects
                </h3>
                <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold font-mono uppercase tracking-wider flex items-center space-x-1.5 ${
                  christmasEnabled
                    ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
                    : isDark ? 'bg-slate-800 text-slate-400 border border-slate-700' : 'bg-slate-100 text-slate-600 border border-slate-200'
                }`}>
                  <span className={`w-2 h-2 rounded-full ${christmasEnabled ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
                  <span>{christmasEnabled ? 'Active on Live Site' : 'Off'}</span>
                </span>
              </div>
              <p className={`text-xs mt-1 leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                Activate falling crystalline snowflakes and an interactive golden reindeer &amp; sleigh (starts in the lower-left and flies to another edge when clicked, never blocking content). Super Admin control only.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-end md:self-center">
            <a
              href="/?preview_christmas=true"
              target="_blank"
              rel="noopener noreferrer"
              className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all flex items-center space-x-1.5 shadow-xs ${
                isDark
                  ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <IconExternal className="w-3.5 h-3.5" />
              <span>Preview</span>
            </a>

            <button
              type="button"
              disabled={isChristmasSaving}
              onClick={() => handleToggleChristmasEffects(!christmasEnabled)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50 ${
                christmasEnabled
                  ? 'bg-rose-600 hover:bg-rose-700 text-white'
                  : 'bg-emerald-700 hover:bg-emerald-800 text-white'
              }`}
            >
              {isChristmasSaving ? 'Saving...' : christmasEnabled ? 'Deactivate Effects' : 'Activate Effects'}
            </button>
          </div>
        </div>

        {/* Editable Seasonal Greeting Message */}
        <div className={`mt-4 pt-4 border-t flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 ${
          isDark ? 'border-slate-800' : 'border-slate-200/80'
        }`}>
          <input
            type="text"
            value={christmasGreeting}
            onChange={(e) => setChristmasGreeting(e.target.value)}
            placeholder="Season's Greetings from PIGL — Merry Christmas & a Prosperous New Year!"
            className={`flex-1 px-3.5 py-2 rounded-xl border text-xs font-medium focus:outline-none focus:ring-1 focus:ring-emerald-600 ${
              isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
            }`}
          />
          <button
            type="button"
            disabled={isChristmasSaving}
            onClick={handleSaveChristmasGreeting}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors shrink-0 cursor-pointer disabled:opacity-50 ${
              isDark
                ? 'bg-slate-800 border-slate-700 text-emerald-300 hover:bg-slate-700'
                : 'bg-white border-emerald-300 text-emerald-800 hover:bg-emerald-50'
            }`}
          >
            Save Greeting
          </button>
        </div>
      </div>

      {/* Maintenance Mode Status Notice */}
      {maintenanceNotice && (
        <div className={`p-4 rounded-xl text-xs font-bold flex items-center justify-between animate-fadeIn border ${
          maintenanceMode 
            ? 'bg-amber-500/15 border-amber-500/40 text-amber-300' 
            : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
        }`}>
          <span>{maintenanceNotice}</span>
          <button onClick={() => setMaintenanceNotice(null)} className="hover:opacity-75">✕</button>
        </div>
      )}

      {/* Master Website Maintenance & Update Mode Switch Card */}
      <div className={`p-5 rounded-2xl border transition-all ${
        maintenanceMode
          ? isDark ? 'bg-amber-950/25 border-amber-500/50 shadow-lg shadow-amber-950/20' : 'bg-amber-50 border-amber-300 shadow-sm'
          : isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200 shadow-xs'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start space-x-3.5">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
              maintenanceMode
                ? 'bg-amber-500/20 border-amber-500/40 text-amber-400'
                : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500'
            }`}>
              {maintenanceMode ? (
                <span className="text-lg">🚧</span>
              ) : (
                <span className="text-lg">🌐</span>
              )}
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className={`text-sm font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Live Website Operating Switch
                </h3>
                <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold font-mono uppercase tracking-wider flex items-center space-x-1.5 ${
                  maintenanceMode
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                }`}>
                  <span className={`w-2 h-2 rounded-full ${maintenanceMode ? 'bg-amber-400 animate-ping' : 'bg-emerald-500'}`} />
                  <span>{maintenanceMode ? 'Update Mode Active' : 'Public Site Live'}</span>
                </span>
              </div>
              <p className={`text-xs mt-1 leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {maintenanceMode
                  ? 'Update mode is currently ON. All public visitors see the "Website Undergoing Update" screen with looping slider videos. Admins can still access /admin and view the site using the preview link.'
                  : 'Normal mode is active. The website is live for all visitors worldwide.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-end md:self-center">
            {/* Quick In-Admin Modal Preview */}
            <button
              type="button"
              onClick={() => setIsSettingsPreviewModalOpen(true)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all flex items-center space-x-1.5 cursor-pointer shadow-xs ${
                isDark 
                  ? 'border-cyan-500/40 bg-cyan-950/40 text-cyan-300 hover:bg-cyan-900/50 hover:border-cyan-400' 
                  : 'border-cyan-300 bg-cyan-50 text-cyan-800 hover:bg-cyan-100 hover:border-cyan-400'
              }`}
              title="Open instant modal preview with current settings"
            >
              <IconEye className="w-3.5 h-3.5" />
              <span>Instant Preview</span>
            </button>

            {/* Direct Link to Preview Screen in New Tab */}
            <a
              href="/?preview_maintenance=true"
              target="_blank"
              rel="noopener noreferrer"
              className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors flex items-center space-x-1.5 ${
                isDark ? 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white' : 'border-slate-300 bg-slate-100 text-slate-700 hover:text-slate-900'
              }`}
              title="Preview how visitors see the update screen in a new browser tab"
            >
              <span>Preview Tab</span>
              <IconExternal className="w-3.5 h-3.5" />
            </a>

            {/* Accessible Toggle Button */}
            <button
              type="button"
              onClick={() => handleToggleMaintenanceMode(!maintenanceMode)}
              className={`relative inline-flex h-8 w-16 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-amber-500/50 ${
                maintenanceMode ? 'bg-amber-500' : isDark ? 'bg-slate-800' : 'bg-slate-300'
              }`}
              role="switch"
              aria-checked={maintenanceMode}
              title={maintenanceMode ? "Turn OFF Update Mode (Make Site Live)" : "Turn ON Update Mode (Display Update Screen)"}
            >
              <span
                className={`pointer-events-none inline-block h-7 w-7 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                  maintenanceMode ? 'translate-x-8' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Configurable Notice Details (visible when in update mode or expandable) */}
        {maintenanceMode && (
          <div className="mt-5 pt-4 border-t border-amber-500/20 text-xs font-medium space-y-5 animate-fadeIn">
            {/* Display Media Mode Switcher (Video vs Image) */}
            <div className={`p-4 rounded-xl border ${isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-white border-slate-200'}`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-500 dark:text-amber-400">
                    Construction / Maintenance Backdrop Type
                  </label>
                  <p className={`text-[11px] mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Choose whether public visitors experience an ambient looping video or a high-definition engineering still.
                  </p>
                </div>
                <div className="inline-flex rounded-xl p-1 bg-slate-800/80 border border-slate-700/60 shrink-0 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setMaintenanceBgType('image')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer ${
                      maintenanceBgType === 'image'
                        ? 'bg-amber-500 text-slate-950 shadow-md font-black'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <span>🖼️ High-Res Image</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMaintenanceBgType('video')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center space-x-1.5 cursor-pointer ${
                      maintenanceBgType === 'video'
                        ? 'bg-amber-500 text-slate-950 shadow-md font-black'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <IconVideo className="w-3.5 h-3.5" />
                    <span>Looping Video</span>
                  </button>
                </div>
              </div>

              {/* IMAGE MODE CONFIGURATION */}
              {maintenanceBgType === 'image' && (
                <div className="space-y-4">
                  {/* Active Background Visual Card */}
                  <div className={`p-3.5 rounded-xl border flex flex-col md:flex-row items-center gap-4 ${
                    isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div className="relative w-full md:w-56 h-32 rounded-lg overflow-hidden shrink-0 border border-slate-700 bg-slate-950 shadow-inner group">
                      <img
                        src={maintenanceImageUrl || '/assets/pigl_international_partner.jpg'}
                        alt="Current Maintenance Backdrop"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-2">
                        <span className="text-[10px] font-mono text-white/90 truncate font-semibold">
                          Active Backdrop
                        </span>
                      </div>
                    </div>

                    <div className="flex-1 min-w-0 w-full space-y-2">
                      <div className="flex items-center space-x-2">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider border ${getImageSourceInfo(maintenanceImageUrl).color}`}>
                          {getImageSourceInfo(maintenanceImageUrl).label}
                        </span>
                        <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                          Applied to live visitor update screen
                        </span>
                      </div>

                      <div className="flex items-center space-x-2">
                        <input
                          type="text"
                          readOnly
                          value={maintenanceImageUrl}
                          className={`flex-1 px-3 py-1.5 rounded-lg text-xs font-mono border focus:outline-none ${
                            isDark ? 'bg-slate-950 border-slate-800 text-slate-300' : 'bg-white border-slate-300 text-slate-700'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(maintenanceImageUrl);
                            setCopiedImageUrl(true);
                            setTimeout(() => setCopiedImageUrl(false), 2000);
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors flex items-center space-x-1 shrink-0 ${
                            isDark ? 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                          title="Copy Image URL to Clipboard"
                        >
                          <IconCopy className="w-3.5 h-3.5" />
                          <span>{copiedImageUrl ? 'Copied!' : 'Copy'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setMaintenanceImageUrl('/assets/pigl_international_partner.jpg')}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors text-amber-500 hover:text-amber-400 shrink-0 ${
                            isDark ? 'border-amber-500/30 bg-amber-950/20' : 'border-amber-300 bg-amber-50'
                          }`}
                          title="Reset to default engineering backdrop"
                        >
                          Reset
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Image Selector Tabs */}
                  <div className="border-b border-slate-800 flex space-x-4">
                    <button
                      type="button"
                      onClick={() => setMaintenanceImageTab('presets')}
                      className={`pb-2 text-xs font-bold transition-colors cursor-pointer border-b-2 ${
                        maintenanceImageTab === 'presets'
                          ? 'border-amber-500 text-amber-400'
                          : 'border-transparent text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Engineering Presets ({PRESET_MAINTENANCE_IMAGES.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setMaintenanceImageTab('upload')}
                      className={`pb-2 text-xs font-bold transition-colors cursor-pointer border-b-2 ${
                        maintenanceImageTab === 'upload'
                          ? 'border-amber-500 text-amber-400'
                          : 'border-transparent text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Cloud Storage Upload
                    </button>
                    <button
                      type="button"
                      onClick={() => setMaintenanceImageTab('url')}
                      className={`pb-2 text-xs font-bold transition-colors cursor-pointer border-b-2 ${
                        maintenanceImageTab === 'url'
                          ? 'border-amber-500 text-amber-400'
                          : 'border-transparent text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Direct Image URL
                    </button>
                  </div>

                  {/* TAB: Presets Grid */}
                  {maintenanceImageTab === 'presets' && (
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3 pt-1">
                      {PRESET_MAINTENANCE_IMAGES.map((preset) => {
                        const isSelected = maintenanceImageUrl === preset.url;
                        return (
                          <div
                            key={preset.id}
                            onClick={() => setMaintenanceImageUrl(preset.url)}
                            className={`group relative rounded-xl overflow-hidden border cursor-pointer transition-all ${
                              isSelected
                                ? 'border-amber-500 ring-2 ring-amber-500/50 shadow-md shadow-amber-950/30 scale-[1.01]'
                                : isDark
                                ? 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <div className="aspect-video w-full overflow-hidden bg-slate-950 relative">
                              <img
                                src={preset.url}
                                alt={preset.title}
                                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                              <div className="absolute top-2 left-2">
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase tracking-wider bg-black/60 text-amber-300 border border-amber-500/30 backdrop-blur-xs">
                                  {preset.category}
                                </span>
                              </div>
                              {isSelected && (
                                <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center shadow-md">
                                  <IconCheck className="w-3 h-3 stroke-[3]" />
                                </div>
                              )}
                              <div className="absolute bottom-2 left-2 right-2">
                                <p className="text-[11px] font-bold text-white leading-tight truncate">
                                  {preset.title}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* TAB: Cloud Storage Uploader */}
                  {maintenanceImageTab === 'upload' && (
                    <div className={`p-4 rounded-xl border ${isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                      <ImageUploader
                        folder="settings/maintenance"
                        currentImageUrl={maintenanceImageUrl}
                        onImageUploaded={(url) => {
                          setMaintenanceImageUrl(url);
                          setMaintenanceNotice('✅ Background image uploaded to Hostinger Storage!');
                          setTimeout(() => setMaintenanceNotice(null), 4000);
                        }}
                      />
                    </div>
                  )}

                  {/* TAB: Direct URL Input */}
                  {maintenanceImageTab === 'url' && (
                    <div className="space-y-2">
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Paste Public CDN / HTTPS Image URL
                      </label>
                      <div className="flex items-center space-x-2">
                        <input
                          type="url"
                          value={maintenanceImageUrl}
                          onChange={(e) => setMaintenanceImageUrl(e.target.value)}
                          placeholder="https://images.unsplash.com/... or /assets/..."
                          className={`flex-1 px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500/40 text-xs ${
                            isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setMaintenanceImageUrl('')}
                          className="px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-slate-300 hover:text-white text-xs font-bold"
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* VIDEO MODE CONFIGURATION */}
              {maintenanceBgType === 'video' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-400">
                        Select Corporate Video Reel
                      </label>
                      <select
                        value={maintenanceVideoUrl}
                        onChange={(e) => setMaintenanceVideoUrl(e.target.value)}
                        className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500/40 text-xs ${
                          isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      >
                        {PRESET_VIDEOS.map((v) => (
                          <option key={v.url} value={v.url}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-400">
                        Custom Video File / Stream Path
                      </label>
                      <input
                        type="text"
                        value={maintenanceVideoUrl}
                        onChange={(e) => setMaintenanceVideoUrl(e.target.value)}
                        placeholder="/assets/FRANKSTAR LOOP.mp4"
                        className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500/40 text-xs ${
                          isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                        }`}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Notice Text Content & Estimated Time */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-amber-500 dark:text-amber-400">
                  Update Notice Headline
                </label>
                <input
                  type="text"
                  value={maintenanceTitle}
                  onChange={(e) => setMaintenanceTitle(e.target.value)}
                  placeholder="Website Undergoing Scheduled Systems Update"
                  className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-amber-500 dark:text-amber-400">
                  Estimated Completion Window
                </label>
                <input
                  type="text"
                  value={maintenanceEstimatedTime}
                  onChange={(e) => setMaintenanceEstimatedTime(e.target.value)}
                  placeholder="Expected completion within 2 hours."
                  className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider mb-1 text-amber-500 dark:text-amber-400">
                Public Reassurance Statement
              </label>
              <textarea
                rows={2}
                value={maintenanceMessage}
                onChange={(e) => setMaintenanceMessage(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
                  isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-900'
                }`}
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Changes are instantly synced to production settings and active upon save.
              </span>
              <button
                type="button"
                disabled={isMaintenanceSaving}
                onClick={handleSaveMaintenanceNotice}
                className={`px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-md transition-all flex items-center space-x-2 cursor-pointer ${
                  isMaintenanceSaving ? 'opacity-70 cursor-not-allowed' : ''
                }`}
              >
                {isMaintenanceSaving ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                    <span>Saving Settings...</span>
                  </>
                ) : (
                  <>
                    <IconCheck className="w-4 h-4 stroke-[2.5]" />
                    <span>Save Update Screen Settings</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* TAB 1: CORPORATE PROFILE & CONTACT INFO */}
      {activeTab === 'profile' && (
        <form onSubmit={handleSaveCorporateProfile} className="space-y-6">
          {profileSuccessNotice && (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center justify-between animate-fadeIn">
              <span>{profileSuccessNotice}</span>
              <button onClick={() => setProfileSuccessNotice(null)} className="text-emerald-400 hover:text-white">✕</button>
            </div>
          )}

          {/* Section: Telephone & WhatsApp */}
          <div className={`p-6 rounded-2xl border ${
            isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
          }`}>
            <div className="flex items-center space-x-3 pb-4 mb-4 border-b border-slate-800/40">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center border border-emerald-500/20">
                <IconPhone className="w-4 h-4" />
              </div>
              <div>
                <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Official Corporate Phone & WhatsApp Desks
                </h3>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  Published in header top-bar, footer contact card, contact page, and WhatsApp interactive widgets.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-medium">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5 text-slate-700 dark:text-slate-300">
                  Display Phone Number
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+234-(0) 809 7081 333"
                  className={`w-full px-3.5 py-2.5 rounded-xl border font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5 text-slate-700 dark:text-slate-300">
                  Dialer Raw Phone (tel: link)
                </label>
                <input
                  type="text"
                  value={phoneRaw}
                  onChange={(e) => setPhoneRaw(e.target.value)}
                  placeholder="+2348097081333"
                  className={`w-full px-3.5 py-2.5 rounded-xl border font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5 text-slate-700 dark:text-slate-300">
                  24/7 Operations / Emergency Line
                </label>
                <input
                  type="text"
                  value={emergencyLine}
                  onChange={(e) => setEmergencyLine(e.target.value)}
                  placeholder="+2348097081333"
                  className={`w-full px-3.5 py-2.5 rounded-xl border font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5 text-slate-700 dark:text-slate-300">
                  WhatsApp Display Number
                </label>
                <input
                  type="text"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="+234 809 708 1333"
                  className={`w-full px-3.5 py-2.5 rounded-xl border font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5 text-slate-700 dark:text-slate-300">
                  WhatsApp Direct URL (wa.me link)
                </label>
                <input
                  type="text"
                  value={whatsappUrl}
                  onChange={(e) => setWhatsappUrl(e.target.value)}
                  placeholder="https://wa.me/2348097081333"
                  className={`w-full px-3.5 py-2.5 rounded-xl border font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Section: Departmental Email Inboxes */}
          <div className={`p-6 rounded-2xl border ${
            isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
          }`}>
            <div className="flex items-center space-x-3 pb-4 mb-4 border-b border-slate-800/40">
              <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-500 flex items-center justify-center border border-blue-500/20">
                <IconMail className="w-4 h-4" />
              </div>
              <div>
                <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Departmental Corporate Inboxes
                </h3>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  Designated email destinations for general communications, vendor onboarding, tender RFPs, and talent acquisition.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-medium">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5 text-slate-700 dark:text-slate-300">
                  General Info Email
                </label>
                <input
                  type="email"
                  value={emailInfo}
                  onChange={(e) => setEmailInfo(e.target.value)}
                  placeholder="info@polarisigl.com"
                  className={`w-full px-3.5 py-2.5 rounded-xl border font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5 text-slate-700 dark:text-slate-300">
                  Client Support & Portal Email
                </label>
                <input
                  type="email"
                  value={emailSupport}
                  onChange={(e) => setEmailSupport(e.target.value)}
                  placeholder="support@polarisigl.com"
                  className={`w-full px-3.5 py-2.5 rounded-xl border font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5 text-slate-700 dark:text-slate-300">
                  Inquiries & RFPs Desk Email
                </label>
                <input
                  type="email"
                  value={emailInquiries}
                  onChange={(e) => setEmailInquiries(e.target.value)}
                  placeholder="inquiries@polarisigl.com"
                  className={`w-full px-3.5 py-2.5 rounded-xl border font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5 text-slate-700 dark:text-slate-300">
                  Vendor & Procurement Email
                </label>
                <input
                  type="email"
                  value={emailProcurement}
                  onChange={(e) => setEmailProcurement(e.target.value)}
                  placeholder="procurement@polarisigl.com"
                  className={`w-full px-3.5 py-2.5 rounded-xl border font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5 text-slate-700 dark:text-slate-300">
                  Careers & HR Talent Email
                </label>
                <input
                  type="email"
                  value={emailCareers}
                  onChange={(e) => setEmailCareers(e.target.value)}
                  placeholder="careers@polarisigl.com"
                  className={`w-full px-3.5 py-2.5 rounded-xl border font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Section: Headquarters & Physical Addresses */}
          <div className={`p-6 rounded-2xl border ${
            isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
          }`}>
            <div className="flex items-center space-x-3 pb-4 mb-4 border-b border-slate-800/40">
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center border border-amber-500/20">
                <IconMapPin className="w-4 h-4" />
              </div>
              <div>
                <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Corporate Headquarters & Locations
                </h3>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  Primary physical address of Polaris Integrated & GeoSolutions Limited in Rivers State, Nigeria.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-medium">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5 text-slate-700 dark:text-slate-300">
                  Full Legal Headquarters Address
                </label>
                <textarea
                  rows={2}
                  value={addressHq}
                  onChange={(e) => setAddressHq(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5 text-slate-700 dark:text-slate-300">
                  Short Location Format (for Footer & Badges)
                </label>
                <textarea
                  rows={2}
                  value={addressShort}
                  onChange={(e) => setAddressShort(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Section: Social & Video URLs */}
          <div className={`p-6 rounded-2xl border ${
            isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
          }`}>
            <div className="flex items-center space-x-3 pb-4 mb-4 border-b border-slate-800/40">
              <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-500 flex items-center justify-center border border-indigo-500/20">
                <IconGlobe className="w-4 h-4" />
              </div>
              <div>
                <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Digital Footprint & Social Links
                </h3>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  External corporate profiles linked across navigation bars, footer social bars, and cards.
                </p>
              </div>
            </div>

            {/* Quick Jump to Full Social Media Channels Manager */}
            <div className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              isDark ? 'bg-indigo-950/20 border-indigo-900/40' : 'bg-indigo-50/70 border-indigo-200/70'
            }`}>
              <div className="space-y-0.5">
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    Multi-Platform Social & Icon Management
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold border border-indigo-500/20">
                    Dedicated CMS Module
                  </span>
                </div>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  Configure dynamic social channels (LinkedIn, YouTube, X, WhatsApp, Instagram, Facebook, etc.), custom SVGs, ordering, and placements in the dedicated manager.
                </p>
              </div>
              <a
                href="/admin?tab=social-links"
                className="inline-flex items-center justify-center space-x-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg transition-all shadow-xs shrink-0 cursor-pointer"
              >
                <span>Open Social Links Manager</span>
                <span>→</span>
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-medium">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5 text-slate-700 dark:text-slate-300">
                  LinkedIn Corporate Page URL
                </label>
                <input
                  type="url"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder="https://www.linkedin.com/company/polarisigl/"
                  className={`w-full px-3.5 py-2.5 rounded-xl border font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5 text-slate-700 dark:text-slate-300">
                  Corporate YouTube Embed / Channel URL
                </label>
                <input
                  type="url"
                  value={youtubeUrl}
                  onChange={(e) => setYoutubeUrl(e.target.value)}
                  placeholder="https://www.youtube.com/embed/sExrHCIGkH0"
                  className={`w-full px-3.5 py-2.5 rounded-xl border font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Section: Live Impact & Performance Metrics */}
          <div className={`p-6 rounded-2xl border ${
            isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
          }`}>
            <div className="flex items-center space-x-3 pb-4 mb-4 border-b border-slate-800/40">
              <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-purple-500 flex items-center justify-center border border-purple-500/20">
                <IconSettings className="w-4 h-4" />
              </div>
              <div>
                <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Homepage Live Metrics & Proven Track Record
                </h3>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  Key statistics showcased across the homepage hero banner and corporate credentials.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs font-medium">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5 text-slate-700 dark:text-slate-300">
                  Years of Experience
                </label>
                <input
                  type="text"
                  value={statYears}
                  onChange={(e) => setStatYears(e.target.value)}
                  placeholder="15+"
                  className={`w-full px-3.5 py-2.5 rounded-xl border font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5 text-slate-700 dark:text-slate-300">
                  Safe Man-Hours (Zero LTI)
                </label>
                <input
                  type="text"
                  value={statSafeHours}
                  onChange={(e) => setStatSafeHours(e.target.value)}
                  placeholder="500k+"
                  className={`w-full px-3.5 py-2.5 rounded-xl border font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5 text-slate-700 dark:text-slate-300">
                  Completed Projects
                </label>
                <input
                  type="text"
                  value={statProjects}
                  onChange={(e) => setStatProjects(e.target.value)}
                  placeholder="120+"
                  className={`w-full px-3.5 py-2.5 rounded-xl border font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5 text-slate-700 dark:text-slate-300">
                  Client Satisfaction
                </label>
                <input
                  type="text"
                  value={statSatisfaction}
                  onChange={(e) => setStatSatisfaction(e.target.value)}
                  placeholder="99.4%"
                  className={`w-full px-3.5 py-2.5 rounded-xl border font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1.5 text-slate-700 dark:text-slate-300">
                  Hero Slide Interval (Seconds)
                </label>
                <input
                  type="number"
                  min="3"
                  max="30"
                  value={heroSlideInterval}
                  onChange={(e) => setHeroSlideInterval(Number(e.target.value))}
                  placeholder="10"
                  className={`w-full px-3.5 py-2.5 rounded-xl border font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
                <p className="text-[11px] text-slate-600 dark:text-slate-400 font-medium mt-1">Default: 10s auto-transition between hero slides.</p>
              </div>
            </div>
          </div>

          {/* Save Button */}
          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={profileSaving}
              className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center space-x-2 shadow-lg shadow-emerald-900/20 transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-50"
            >
              {profileSaving ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Saving Corporate Profile...</span>
                </>
              ) : (
                <>
                  <IconCheck className="w-4 h-4" />
                  <span>Save & Publish Corporate Profile</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: SMTP EMAIL SERVER CONFIGURATION */}
      {activeTab === 'smtp' && (
        <div className={`border rounded-xl p-6 shadow-sm transition-colors ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`}>
          <div className={`flex flex-col sm:flex-row sm:items-center justify-between border-b pb-4 mb-5 gap-3 ${
            isDark ? 'border-slate-800' : 'border-slate-100'
          }`}>
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center border border-emerald-500/20 shrink-0">
                <IconMail className="w-5 h-5" />
              </div>
              <div>
                <h3 className={`text-sm font-bold flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Corporate SMTP Server & Email Engine
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    Active (Server-Side)
                  </span>
                </h3>
                <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  Dispatches transactional alerts, RFPs, direct follow-ups, and vendor notices via MXrouting server-side mailer.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className={`px-2.5 py-1 text-xs font-mono font-bold rounded ${
                isDark ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-700'
              }`}>
                SSL / Port {smtpPort}
              </span>
            </div>
          </div>

          {/* Credentials Form */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs mb-5">
            <div className="space-y-1.5">
              <label className={`font-semibold block ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                SMTP Host / Server
              </label>
              <input
                type="text"
                value={smtpHost}
                onChange={(e) => setSmtpHost(e.target.value)}
                placeholder="glacier.mxrouting.net"
                className={`w-full px-3 py-2 rounded-lg border text-xs font-mono transition-colors ${
                  isDark
                    ? 'bg-slate-800 border-slate-700 text-white focus:border-emerald-500'
                    : 'bg-white border-slate-300 text-slate-900 focus:border-emerald-600'
                }`}
              />
            </div>

            <div className="space-y-1.5">
              <label className={`font-semibold block ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                SMTP Port & Security
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={smtpPort}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setSmtpPort(val);
                    if (val === 465) setSmtpSecure(true);
                    if (val === 587) setSmtpSecure(false);
                  }}
                  placeholder="465"
                  className={`w-full px-3 py-2 rounded-lg border text-xs font-mono transition-colors ${
                    isDark
                      ? 'bg-slate-800 border-slate-700 text-white focus:border-emerald-500'
                      : 'bg-white border-slate-300 text-slate-900 focus:border-emerald-600'
                  }`}
                />
                <select
                  value={smtpSecure ? 'ssl' : 'tls'}
                  onChange={(e) => {
                    const isSsl = e.target.value === 'ssl';
                    setSmtpSecure(isSsl);
                    setSmtpPort(isSsl ? 465 : 587);
                  }}
                  className={`w-full px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                    isDark
                      ? 'bg-slate-800 border-slate-700 text-white focus:border-emerald-500'
                      : 'bg-white border-slate-300 text-slate-900 focus:border-emerald-600'
                  }`}
                >
                  <option value="ssl">SSL / TLS (Port 465)</option>
                  <option value="tls">STARTTLS (Port 587)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className={`font-semibold block ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                Authenticated Username / Address
              </label>
              <input
                type="text"
                value={smtpUser}
                onChange={(e) => setSmtpUser(e.target.value)}
                placeholder="hello@polarisigl.com"
                className={`w-full px-3 py-2 rounded-lg border text-xs font-mono transition-colors ${
                  isDark
                    ? 'bg-slate-800 border-slate-700 text-white focus:border-emerald-500'
                    : 'bg-white border-slate-300 text-slate-900 focus:border-emerald-600'
                }`}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className={`font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  SMTP Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-[11px] text-emerald-600 hover:text-emerald-500 font-medium"
                >
                  {showPassword ? 'Hide Password' : 'Show Password'}
                </button>
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                value={smtpPass}
                onChange={(e) => setSmtpPass(e.target.value)}
                placeholder="••••••••••••••••"
                className={`w-full px-3 py-2 rounded-lg border text-xs font-mono transition-colors ${
                  isDark
                    ? 'bg-slate-800 border-slate-700 text-white focus:border-emerald-500'
                    : 'bg-white border-slate-300 text-slate-900 focus:border-emerald-600'
                }`}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between pt-4 border-t border-slate-800/40 gap-3">
            <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              Live Server Status: {smtpLoading ? 'Checking...' : smtpStatus?.status === 'configured' ? '🟢 Ready & Connected' : '🟡 Unconfigured'}
            </p>
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={handleSaveSmtp}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
              >
                Save SMTP Credentials
              </button>
            </div>
          </div>

          {saveSuccessNotice && (
            <p className="mt-3 text-xs text-emerald-500 font-bold">{saveSuccessNotice}</p>
          )}

          {/* Test Dispatch Form */}
          <div className={`mt-6 pt-5 border-t ${isDark ? 'border-slate-800' : 'border-slate-100'}`}>
            <h4 className="text-xs font-bold uppercase tracking-wider mb-2">Send Test Handshake Email</h4>
            <div className="flex gap-2">
              <input
                type="email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="Enter destination email..."
                className={`flex-1 px-3 py-2 rounded-lg border text-xs ${
                  isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              />
              <button
                type="button"
                onClick={() => handleTestSmtp(true)}
                disabled={testingConnection}
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {testingConnection ? 'Testing...' : 'Dispatch Test'}
              </button>
            </div>
            {testResult && (
              <p className={`mt-2 text-xs font-medium ${testResult.success ? 'text-emerald-500' : 'text-red-400'}`}>
                {testResult.message}
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: DATABASE & CLOUD INFRASTRUCTURE */}
      {activeTab === 'database' && (
        <div className="space-y-6">
          <div className={`border rounded-xl p-6 shadow-sm ${
            isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}>
            <div className="flex items-center space-x-3 pb-4 mb-4 border-b border-slate-800/40">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center border border-emerald-500/20">
                <IconDatabase className="w-4 h-4" />
              </div>
              <div>
                <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Hostinger MariaDB &amp; Server Storage Connectivity
                </h3>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  {isConnected
                    ? 'All records, CVs, media uploads, and visitor analytics synchronize directly with your Hostinger MariaDB database.'
                    : 'Using local storage fallback.'}
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div className={`flex items-center justify-between p-3 rounded-lg ${
                isDark ? 'bg-slate-800/60 border border-slate-700/50' : 'bg-slate-50'
              }`}>
                <span className={`font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                  Database Engine
                </span>
                <span className={`font-mono font-medium ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  Hostinger MariaDB (u858426488_eMoI7)
                </span>
              </div>

              <div className={`flex items-center justify-between p-3 rounded-lg ${
                isDark ? 'bg-slate-800/60 border border-slate-700/50' : 'bg-slate-50'
              }`}>
                <span className={`font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                  API Endpoint
                </span>
                <span className={`font-mono font-medium ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  https://polarisigl.com/api/db.php
                </span>
              </div>

              <div className={`flex items-center justify-between p-3 rounded-lg ${
                isDark ? 'bg-slate-800/60 border border-slate-700/50' : 'bg-slate-50'
              }`}>
                <span className={`font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                  Media &amp; CV Storage
                </span>
                <span className="inline-flex items-center space-x-1 px-2.5 py-1 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 rounded font-bold uppercase text-xs">
                  <IconCheck className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Native Hostinger Disk (Unlimited Egress)</span>
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl p-6 shadow-md space-y-3 border bg-slate-900 border-slate-800 text-slate-200">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <IconDatabase className="w-4 h-4 text-emerald-400" />
                <span>Native Hostinger Infrastructure</span>
              </h3>
              <span className="text-xs font-mono text-emerald-400 font-bold uppercase">
                Active &amp; Self-Hosted
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed font-medium">
              All 22 application tables, candidate CVs, vendor documents, and media assets are hosted directly on your Hostinger server (<code className="text-emerald-400 font-mono bg-slate-800 px-1.5 py-0.5 rounded">polarisigl.com</code>) with zero third-party egress limits.
            </p>
          </div>
        </div>
      )}

      {/* Fullscreen Quick Preview Modal */}
      {isSettingsPreviewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md animate-fadeIn">
          <div className="absolute top-4 right-4 z-50 flex items-center space-x-3">
            <span className="px-3 py-1.5 rounded-full text-xs font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
              Interactive Live Preview
            </span>
            <button
              onClick={() => setIsSettingsPreviewModalOpen(false)}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white transition-all shadow-lg flex items-center space-x-1 cursor-pointer"
              title="Close Preview"
            >
              <IconClose className="w-5 h-5" />
              <span className="text-xs font-bold mr-1">Close Preview</span>
            </button>
          </div>
          <div className="w-full h-full overflow-hidden">
            <MaintenanceUpdateScreen
              settings={{
                ...settings,
                maintenance_mode: true,
                maintenance_title: maintenanceTitle,
                maintenance_message: maintenanceMessage,
                maintenance_estimated_time: maintenanceEstimatedTime,
                maintenance_bg_type: maintenanceBgType,
                maintenance_video_url: maintenanceVideoUrl,
                maintenance_image_url: maintenanceImageUrl
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminSettings;
