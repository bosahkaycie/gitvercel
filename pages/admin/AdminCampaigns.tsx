import React, { useState, useRef, useEffect } from 'react';
import {
  EmailCampaign,
  EmailSubscriber,
  ContactInquiry,
  VendorApplication,
  CMSService
} from '../../types';
import {
  IconCampaign,
  IconMail,
  IconSend,
  IconPlus,
  IconSearch,
  IconUsers,
  IconActivity,
  IconCheck,
  IconExternal,
  IconTrendingUp,
  IconPieChart,
  IconTrash
} from '../../components/admin/AdminIcons';
import { sendCorporateEmail } from '../../lib/email';
import { uploadMediaFile } from '../../lib/supabase';
import CampaignContactPickerModal, { PickedContact } from '../../components/admin/CampaignContactPickerModal';

interface RecipientContact {
  email: string;
  name?: string;
  company?: string;
}

const MERGE_TAG_REGEX = /\{\{\s*(first_name|full_name|company)\s*\}\}/i;

const NAME_TITLES = new Set(['mr', 'mr.', 'mrs', 'mrs.', 'ms', 'ms.', 'miss', 'dr', 'dr.', 'engr', 'engr.', 'prof', 'prof.', 'chief', 'sir', 'lady', 'arc', 'arc.', 'surv', 'surv.']);

function formatDisplayToken(token: string): string {
  const cleaned = token.replace(/^[^a-zA-Z0-9'-]+|[^a-zA-Z0-9'-]+$/g, '');
  if (!cleaned) return '';
  if (cleaned === cleaned.toUpperCase() || cleaned === cleaned.toLowerCase()) {
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
  }
  return cleaned;
}

function extractFirstName(fullName?: string, fallback = 'Valued Partner'): string {
  const raw = (fullName || '').trim();
  if (!raw || raw.includes('@')) return fallback;
  const parts = raw.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback;
  const firstIdx = parts.length > 1 && NAME_TITLES.has(parts[0].toLowerCase()) ? 1 : 0;
  const candidate = formatDisplayToken(parts[firstIdx]);
  return candidate || fallback;
}

function hasPersonalizationTags(text: string): boolean {
  return MERGE_TAG_REGEX.test(text || '');
}

function applyPersonalization(template: string, recipient: RecipientContact, fallbackName = 'Valued Partner'): string {
  if (!template) return template;
  const safeFallback = fallbackName.trim() || 'Valued Partner';
  const firstName = extractFirstName(recipient.name, safeFallback);
  const fullName =
    recipient.name && recipient.name.trim() && !recipient.name.includes('@')
      ? recipient.name.trim()
      : safeFallback;
  const company =
    recipient.company && recipient.company.trim()
      ? recipient.company.trim()
      : 'your organization';

  return template
    .replace(/\{\{\s*first_name\s*\}\}/gi, firstName)
    .replace(/\{\{\s*full_name\s*\}\}/gi, fullName)
    .replace(/\{\{\s*company\s*\}\}/gi, company);
}

function parseManualRecipients(raw: string): RecipientContact[] {
  if (!raw || !raw.trim()) return [];
  const map = new Map<string, RecipientContact>();

  // Split by newlines or semicolons first, then handle commas smartly
  const lines = raw.split(/[\n;]+/);
  for (const line of lines) {
    const trimmedLine = line.trim();
    if (!trimmedLine) continue;

    // Case: "John Doe, john@company.com" (single line with name before comma and email after)
    const parts = trimmedLine.split(',').map(p => p.trim()).filter(Boolean);
    if (
      parts.length === 2 &&
      !parts[0].includes('@') &&
      parts[1].includes('@') &&
      !parts[1].includes('<')
    ) {
      const email = parts[1].toLowerCase();
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        map.set(email, { email, name: parts[0].replace(/^["']|["']$/g, '').trim() });
        continue;
      }
    }

    for (const entry of parts) {
      // Format: Full Name <email@domain.com>
      const angleMatch = entry.match(/^(.*?)<\s*([^\s@<>]+@[^\s@<>]+\.[^\s@<>]+)\s*>$/);
      if (angleMatch) {
        const name = angleMatch[1].replace(/^["']|["']$/g, '').trim();
        const email = angleMatch[2].trim().toLowerCase();
        if (!map.has(email) || (!map.get(email)?.name && name)) {
          map.set(email, { email, name: name || map.get(email)?.name });
        }
        continue;
      }

      // Plain email address
      const emailMatch = entry.match(/[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+/);
      if (emailMatch) {
        const email = emailMatch[0].trim().toLowerCase();
        if (!map.has(email)) {
          map.set(email, { email });
        }
      }
    }
  }

  return Array.from(map.values());
}

interface AdminCampaignsProps {
  campaigns: EmailCampaign[];
  subscribers: EmailSubscriber[];
  inquiries?: ContactInquiry[];
  vendors?: VendorApplication[];
  services?: CMSService[];
  loading?: boolean;
  onSaveCampaign: (campaign: Partial<EmailCampaign>) => Promise<{ success: boolean; campaign?: EmailCampaign; error?: string }>;
  onDispatchCampaign: (id: string, count: number, recipientEmails?: string[]) => Promise<{ success: boolean; error?: string }>;
  onDeleteCampaign: (id: string) => Promise<{ success: boolean; error?: string }>;
  onAddSubscriber: (sub: Partial<EmailSubscriber>) => Promise<{ success: boolean; error?: string }>;
  onDeleteSubscriber: (id: string) => Promise<{ success: boolean; error?: string }>;
  initialViewMode?: 'list' | 'editor';
  theme?: 'light' | 'dark';
}

const EMAIL_TEMPLATES = [
  {
    id: 'geotech_cpt',
    name: 'Ground Intelligence & CPT Investigation',
    category: 'service_promotion' as const,
    subject: 'Advance Your Subsurface Reliability: 20-Ton CPT & Marine Geotechnical Investigation',
    preheader: 'Explore PIGL high-capacity geotechnical investigations, pontoon drilling, and foundation engineering.',
    headline: 'Subsurface Precision for High-Stakes Infrastructure',
    body: `Polaris Integrated & GeoSolutions Limited (PIGL) delivers comprehensive geotechnical characterisation, in-situ soil testing, and geomechanical reporting across swamp, coastal, and onshore terrains in Nigeria.

Our high-capacity 20-Ton Hydraulic CPT rigs and modular pontoon drill units provide engineers with continuous, real-time cone resistance and pore pressure data required for deep foundation, piling, and reclamation engineering.`,
    ctaText: 'Request Geotechnical Scoping',
    ctaUrl: 'https://polarisigl.com/services/ground-intelligence'
  },
  {
    id: 'reality_capture',
    name: '3D Reality Capture & Digital Twins',
    category: 'technology_showcase' as const,
    subject: 'Millimeter-Accurate As-Built Digitalization for Offshore & Industrial Assets',
    preheader: 'Eliminate clash risks and reduce brownfield modification downtime with Leica RTC360 laser scanning.',
    headline: 'Intelligent As-Built Engineering at the Speed of Light',
    body: `Brownfield modifications and asset revamps demand absolute dimensional certainty. PIGL utilizes high-definition 3D laser scanners and drone LiDAR to transform physical plant structures into intelligent BIM models and interactive digital twins.

Identify tie-in clashes before fabrication, streamline equipment changeouts, and preserve lifetime facility intelligence with certified survey accuracy.`,
    ctaText: 'Explore Reality Capture Services',
    ctaUrl: 'https://polarisigl.com/services/digital-intelligence'
  },
  {
    id: 'quarterly_newsletter',
    name: 'PIGL Executive Quarterly Newsletter',
    category: 'newsletter' as const,
    subject: 'PIGL Technical Digest: Safe Operations, Project Milestones & Technology Insights',
    preheader: 'Quarterly review from Polaris Integrated & GeoSolutions Limited.',
    headline: 'Excellence in Engineering & Geosolutions',
    body: `Welcome to the latest edition of the PIGL Technical Digest. In this issue, we highlight our recent successful completion of multi-kilometer pipeline route mapping, over 500,000 continuous LTI-free man-hours, and new technological partnerships expanding our offshore hydrographic survey capabilities.

Read on to learn how our integrated intelligence and engineering solutions are driving efficiency across the West African energy and infrastructure sectors.`,
    ctaText: 'Read Full Case Studies',
    ctaUrl: 'https://polarisigl.com/projects'
  },
  {
    id: 'vendor_compliance',
    name: 'Vendor Re-Qualification Notice',
    category: 'announcement' as const,
    subject: 'Mandatory Vendor Onboarding & Nigerian Tax Compliance (Form VOTC/037)',
    preheader: 'Official procurement compliance update for all technical, marine, and engineering vendors.',
    headline: 'Standardized Vendor Qualification Framework',
    body: `Polaris Integrated & GeoSolutions Limited has launched its updated Digital Vendor Onboarding & Tax Clearance Portal (Form PIGL/F/VOTC/AHR/037).

All active and prospective subcontractors, equipment suppliers, and service providers must verify their company profile, TIN validation, VAT registration, and NUBAN bank details to remain eligible for upcoming procurement tenders.`,
    ctaText: 'Complete Vendor Verification',
    ctaUrl: 'https://polarisigl.com/vendors/portal'
  }
];

const AdminCampaigns: React.FC<AdminCampaignsProps> = ({
  campaigns = [],
  subscribers = [],
  inquiries = [],
  vendors = [],
  services = [],
  loading = false,
  onSaveCampaign,
  onDispatchCampaign,
  onDeleteCampaign,
  onAddSubscriber,
  onDeleteSubscriber,
  initialViewMode = 'list',
  theme = 'light'
}) => {
  const isDark = theme === 'dark';

  // Navigation View: 'list' (all campaigns & stats) or 'editor' (full-page dedicated campaign studio)
  const [viewMode, setViewMode] = useState<'list' | 'editor'>(initialViewMode);

  useEffect(() => {
    setViewMode(initialViewMode);
  }, [initialViewMode]);
  const [activeSubTab, setActiveSubTab] = useState<'campaigns' | 'subscribers'>('campaigns');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Editor State
  const [editingCampaignId, setEditingCampaignId] = useState<string | null>(null);
  const [campTitle, setCampTitle] = useState('');
  const [campSubject, setCampSubject] = useState('');
  const [campPreheader, setCampPreheader] = useState('');
  const [campBcc, setCampBcc] = useState('');
  const [campAudience, setCampAudience] = useState<EmailCampaign['audience_segment']>('all_subscribers');
  const [campCategory, setCampCategory] = useState<EmailCampaign['category']>('service_promotion');
  const [campHeadline, setCampHeadline] = useState('');
  const [campBody, setCampBody] = useState('');
  const [campCtaText, setCampCtaText] = useState('Explore Solutions');
  const [campCtaUrl, setCampCtaUrl] = useState('https://polarisigl.com/services');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  
  // Editor Formats
  const [editorMode, setEditorMode] = useState<'visual' | 'html'>('visual');
  const [rawHtmlCode, setRawHtmlCode] = useState('');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);

  // Email Header Banner Controls (Default | Custom Image | No Header)
  const [headerMode, setHeaderMode] = useState<'default' | 'custom' | 'none'>('default');
  const [customHeaderUrl, setCustomHeaderUrl] = useState('');
  const [isUploadingHeader, setIsUploadingHeader] = useState(false);
  const headerFileInputRef = useRef<HTMLInputElement>(null);

  // Campaign Contact Picker, Manual Recipients & Personalization State
  const [isContactPickerOpen, setIsContactPickerOpen] = useState(false);
  const [selectedCampaignContacts, setSelectedCampaignContacts] = useState<string[]>([]);
  const [selectedCampaignContactsData, setSelectedCampaignContactsData] = useState<PickedContact[]>([]);
  const [selectedContactsLabel, setSelectedContactsLabel] = useState('');
  const [excludeStudentsFromSegment, setExcludeStudentsFromSegment] = useState<boolean>(true);
  const [manualRecipients, setManualRecipients] = useState<string>('');
  const [fallbackName, setFallbackName] = useState<string>('Valued Partner');
  const [dispatchProgress, setDispatchProgress] = useState<string>('');
  const bodyTextareaRef = useRef<HTMLTextAreaElement>(null);
  const htmlTextareaRef = useRef<HTMLTextAreaElement>(null);
  const subjectInputRef = useRef<HTMLInputElement>(null);

  // Floating Toast State
  const [floatingToast, setFloatingToast] = useState<{
    type: 'success' | 'error' | 'info';
    title: string;
    message: string;
  } | null>(null);

  const showToast = (type: 'success' | 'error' | 'info', title: string, message: string) => {
    setFloatingToast({ type, title, message });
    setTimeout(() => {
      setFloatingToast(cur => (cur?.message === message ? null : cur));
    }, 6000);
  };

  // Test Email & Dispatch State
  const [isTestEmailModalOpen, setIsTestEmailModalOpen] = useState(false);
  const [testEmailAddress, setTestEmailAddress] = useState('');
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [isDispatchingLive, setIsDispatchingLive] = useState(false);

  // New Subscriber Modal / Drawer state
  const [isSubscriberModalOpen, setIsSubscriberModalOpen] = useState(false);
  const [subEmail, setSubEmail] = useState('');
  const [subName, setSubName] = useState('');
  const [subCompany, setSubCompany] = useState('');
  const [subTag, setSubTag] = useState('');

  const visualEditorRef = useRef<HTMLDivElement>(null);

  // Stats calculation
  const totalSent = campaigns.filter(c => c.status === 'sent').length;
  const totalSubscribers = subscribers.length;
  const totalDelivered = campaigns.reduce((acc, c) => acc + (c.delivered_count || 0), 0);
  const totalOpened = campaigns.reduce((acc, c) => acc + (c.opened_count || 0), 0);
  const totalClicked = campaigns.reduce((acc, c) => acc + (c.clicked_count || 0), 0);
  const avgOpenRate = totalDelivered > 0 ? Math.round((totalOpened / totalDelivered) * 100) : 62;
  const avgClickRate = totalDelivered > 0 ? Math.round((totalClicked / totalDelivered) * 100) : 24;

  const isStudentContact = (email?: string, company?: string, extra?: string) => {
    const e = (email || '').toLowerCase();
    if (e.endsWith('.edu') || e.includes('.edu.')) return true;
    const text = `${company || ''} ${extra || ''}`;
    return /\b(student|undergraduate|postgraduate|intern|internship|nysc|corps member|university|polytechnic|trainee)\b/i.test(text);
  };

  const parsedManualRecipients = parseManualRecipients(manualRecipients);

  const getAudienceRecipients = (
    seg: EmailCampaign['audience_segment'] | 'manual_only',
    includeManual = true
  ): RecipientContact[] => {
    const map = new Map<string, RecipientContact>();

    const upsert = (email?: string, name?: string, company?: string, extra?: string, skipStudentCheck = false) => {
      if (!email) return;
      const clean = email.trim().toLowerCase();
      if (!clean || !clean.includes('@')) return;
      if (!skipStudentCheck && excludeStudentsFromSegment && isStudentContact(clean, company, extra)) return;
      const existing = map.get(clean);
      const cleanName = (name || '').trim();
      const cleanCompany = (company || '').trim();
      if (!existing) {
        map.set(clean, { email: clean, name: cleanName || undefined, company: cleanCompany || undefined });
      } else {
        map.set(clean, {
          email: clean,
          name: existing.name || cleanName || undefined,
          company: existing.company || cleanCompany || undefined,
        });
      }
    };

    if (includeManual) {
      parsedManualRecipients.forEach((r) => upsert(r.email, r.name, r.company, undefined, true));
    }

    if (seg === 'manual_only') {
      return Array.from(map.values());
    }

    // If contacts were picked directly from Campaigns via the Contacts picker
    if (seg === 'custom' && selectedCampaignContacts.length > 0) {
      const dataByEmail = new Map<string, PickedContact>();
      selectedCampaignContactsData.forEach((c) => dataByEmail.set(c.email.trim().toLowerCase(), c));
      selectedCampaignContacts.forEach((e) => {
        const clean = e.trim().toLowerCase();
        const meta = dataByEmail.get(clean);
        upsert(clean, meta?.name, meta?.company, undefined, true);
      });
      return Array.from(map.values());
    }

    if (seg === 'all_subscribers') {
      subscribers.forEach(s => upsert(s.email, s.name, s.company, (s.tags || []).join(' ')));
      (inquiries || []).forEach(i => upsert(i.email, i.name, i.company, i.subject));
      (vendors || []).forEach(v => upsert(v.contact_email || v.email, v.contact_name || v.vendor_legal_name, v.vendor_legal_name));
    } else if (seg === 'inquiries_leads') {
      (inquiries || []).forEach(i => upsert(i.email, i.name, i.company, i.subject));
    } else if (seg === 'vendors') {
      (vendors || []).forEach(v => upsert(v.contact_email || v.email, v.contact_name || v.vendor_legal_name, v.vendor_legal_name));
    } else if (seg === 'newsletter_only') {
      subscribers
        .filter(s => s.source === 'newsletter')
        .forEach(s => upsert(s.email, s.name, s.company, (s.tags || []).join(' ')));
    } else if (seg !== 'custom') {
      subscribers.forEach(s => upsert(s.email, s.name, s.company, (s.tags || []).join(' ')));
    }

    return Array.from(map.values());
  };

  const getAudienceEmails = (seg: EmailCampaign['audience_segment'] | 'manual_only', bccStr?: string): string[] => {
    const emailSet = new Set<string>(getAudienceRecipients(seg, true).map(r => r.email));

    if (bccStr) {
      bccStr.split(/[,;\n]/).forEach(e => {
        const clean = e.trim().toLowerCase();
        if (clean && clean.includes('@')) emailSet.add(clean);
      });
    }

    return Array.from(emailSet);
  };

  const insertMergeTag = (tag: string, target: 'body' | 'subject' = 'body') => {
    if (target === 'subject') {
      const el = subjectInputRef.current;
      if (el) {
        const start = el.selectionStart ?? campSubject.length;
        const end = el.selectionEnd ?? campSubject.length;
        const next = campSubject.slice(0, start) + tag + campSubject.slice(end);
        setCampSubject(next);
        requestAnimationFrame(() => {
          el.focus();
          el.setSelectionRange(start + tag.length, start + tag.length);
        });
      } else {
        setCampSubject((prev) => (prev ? `${prev} ${tag}` : tag));
      }
      return;
    }

    if (editorMode === 'html') {
      const el = htmlTextareaRef.current;
      if (el) {
        const start = el.selectionStart ?? rawHtmlCode.length;
        const end = el.selectionEnd ?? rawHtmlCode.length;
        const next = rawHtmlCode.slice(0, start) + tag + rawHtmlCode.slice(end);
        setRawHtmlCode(next);
        requestAnimationFrame(() => {
          el.focus();
          el.setSelectionRange(start + tag.length, start + tag.length);
        });
      } else {
        setRawHtmlCode((prev) => `${prev}${tag}`);
      }
      return;
    }

    const el = bodyTextareaRef.current;
    if (el) {
      const start = el.selectionStart ?? campBody.length;
      const end = el.selectionEnd ?? campBody.length;
      const next = campBody.slice(0, start) + tag + campBody.slice(end);
      setCampBody(next);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + tag.length, start + tag.length);
      });
    } else {
      setCampBody((prev) => (prev ? `${prev} ${tag}` : `Dear ${tag},\n\n`));
    }
  };

  const handleHeaderImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingHeader(true);
    try {
      const res = await uploadMediaFile(file, 'media');
      if (res.error || !res.url) {
        showToast('error', 'Upload Failed', res.error || 'Could not upload custom header image.');
        return;
      }
      setCustomHeaderUrl(res.url);
      setHeaderMode('custom');
      showToast('success', 'Header Uploaded', 'Custom email header image uploaded and applied.');
    } catch (err: any) {
      showToast('error', 'Upload Error', err?.message || 'Failed to upload image.');
    } finally {
      setIsUploadingHeader(false);
      if (headerFileInputRef.current) headerFileInputRef.current.value = '';
    }
  };

  const calculateAudienceCount = (seg: EmailCampaign['audience_segment'] | 'manual_only', bccStr?: string) => {
    return getAudienceEmails(seg, bccStr).length;
  };

  const handleApplyTemplate = (tId: string) => {
    const t = EMAIL_TEMPLATES.find(temp => temp.id === tId);
    if (!t) return;
    setCampTitle(t.name);
    setCampSubject(t.subject);
    setCampPreheader(t.preheader);
    setCampCategory(t.category);
    setCampHeadline(t.headline);
    setCampBody(t.body);
    setCampCtaText(t.ctaText);
    setCampCtaUrl(t.ctaUrl);

    const generatedHtml = generateStandardHtml(t.headline, t.body, t.ctaText, t.ctaUrl);
    setRawHtmlCode(generatedHtml);
    if (visualEditorRef.current && editorMode === 'visual') {
      visualEditorRef.current.innerHTML = t.body;
    }
  };

  const generateStandardHtml = (headline: string, body: string, ctaText: string, ctaUrl: string) => {
    const headerBlock =
      headerMode === 'none'
        ? ''
        : headerMode === 'custom' && customHeaderUrl.trim()
        ? `<div style="padding: 0; margin: 0; line-height: 0; background: #0f172a;">
    <img src="${customHeaderUrl.trim()}" alt="Polaris Integrated & GeoSolutions" width="600" style="display: block; width: 100%; max-width: 600px; height: auto; border: 0;" />
  </div>`
        : `<div style="background: linear-gradient(135deg, #022c22 0%, #0f172a 100%); background-color: #022c22; padding: 28px 24px; text-align: center; border-bottom: 3px solid #10b981;">
    <h1 style="color: #ffffff; font-size: 16px; font-weight: 800; margin: 0; text-transform: uppercase; letter-spacing: 2px;">POLARIS INTEGRATED &amp; GEOSOLUTIONS</h1>
    <p style="color: #6ee7b7; font-size: 11px; margin: 6px 0 0 0; text-transform: uppercase; letter-spacing: 1.5px; font-family: monospace;">Intelligence &bull; Solutions &bull; Engineering</p>
  </div>`;

    const hasHtmlTags = /<(p|div|h[1-6]|ul|ol|li|strong|em|br|a|table|img)\b/i.test(body || '');
    const formattedBody = hasHtmlTags
      ? body
      : (body || '')
          .split(/\n\s*\n/)
          .map(p => `<p style="margin: 0 0 14px 0; color: #334155; font-size: 14px; line-height: 1.7;">${p.replace(/\n/g, '<br />')}</p>`)
          .join('');

    const ctaBlock =
      ctaText && ctaText.trim()
        ? `<div style="margin-top: 28px; text-align: center;">
      <a href="${ctaUrl || 'https://polarisigl.com/services'}" style="display: inline-block; background-color: #047857; color: #ffffff; font-size: 13px; font-weight: bold; padding: 13px 30px; border-radius: 6px; text-decoration: none; text-transform: uppercase; letter-spacing: 0.6px;">${ctaText.trim()}</a>
    </div>`
        : '';

    return `<!DOCTYPE html>
<html>
<body style="margin: 0; padding: 20px 12px; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden;">
    <tr>
      <td style="padding: 0;">
        ${headerBlock}
        <div style="padding: 32px 28px;">
          ${headline ? `<h2 style="color: #0f172a; font-size: 21px; font-weight: 800; line-height: 1.3; margin: 0 0 18px 0;">${headline}</h2>` : ''}
          <div style="color: #334155; font-size: 14px; line-height: 1.7;">${formattedBody}</div>
          ${ctaBlock}
        </div>
        <div style="background-color: #f8fafc; padding: 20px 28px; border-top: 1px solid #e2e8f0; text-align: center; font-size: 11px; color: #64748b; line-height: 1.6;">
          <p style="margin: 0 0 4px 0; color: #0f172a;"><strong>Polaris Integrated &amp; GeoSolutions Limited (PIGL)</strong></p>
          <p style="margin: 0;">#3 Diamond Close, Castle &amp; Green Estate, Off Eneka Link Road, Port Harcourt, Rivers State, Nigeria.</p>
          <p style="margin: 8px 0 0 0;">
            <a href="https://polarisigl.com" style="color: #047857; text-decoration: none; font-weight: 600;">polarisigl.com</a>
            &nbsp;&bull;&nbsp;
            <a href="mailto:hello@polarisigl.com" style="color: #047857; text-decoration: none; font-weight: 600;">hello@polarisigl.com</a>
          </p>
        </div>
      </td>
    </tr>
  </table>
</body>
</html>`;
  };

  const handleOpenNewCampaign = () => {
    setEditingCampaignId(null);
    setCampTitle('');
    setCampSubject('');
    setCampPreheader('');
    setCampBcc('');
    setCampAudience('all_subscribers');
    setCampCategory('service_promotion');
    setCampHeadline('');
    setCampBody('');
    setCampCtaText('');
    setCampCtaUrl('');
    setSelectedServiceId('');
    setRawHtmlCode('');
    setEditorMode('visual');
    if (visualEditorRef.current) {
      visualEditorRef.current.innerHTML = '';
    }
    setViewMode('editor');
  };

  const handleOpenEditCampaign = (camp: EmailCampaign) => {
    setEditingCampaignId(camp.id);
    setCampTitle(camp.title);
    setCampSubject(camp.subject);
    setCampPreheader(camp.preheader || '');
    setCampBcc(camp.bcc_recipients || '');
    setCampAudience(camp.audience_segment);
    setCampCategory(camp.category);
    setCampHeadline(camp.title);
    setRawHtmlCode(camp.content_html || '');
    setCampBody(camp.content_html || '');
    setViewMode('editor');
  };

  const handleSendTestEmail = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const targetEmail = testEmailAddress.trim() || 'hello@polarisigl.com';
    if (!targetEmail.includes('@')) {
      showToast('error', 'Invalid Email', 'Please provide a valid email address for the test.');
      return;
    }

    setIsSendingTest(true);
    showToast('info', 'Sending Test Email...', `Dispatching live preview to ${targetEmail} via SMTP...`);

    const finalHtml = editorMode === 'html' && rawHtmlCode.trim() 
      ? rawHtmlCode 
      : generateStandardHtml(campHeadline || campSubject, campBody, campCtaText, campCtaUrl);

    const sampleContact: RecipientContact =
      getAudienceRecipients(campAudience as any, true).find((r) => r.name) || {
        email: targetEmail,
        name: fallbackName || 'Valued Partner',
        company: 'Polaris Integrated & GeoSolutions',
      };
    const personalizedSubject = applyPersonalization(
      campSubject || 'PIGL Campaign Update',
      sampleContact,
      fallbackName
    );
    const personalizedHtml = applyPersonalization(finalHtml, sampleContact, fallbackName);
    const personalizedText = applyPersonalization(
      campBody || 'PIGL Campaign Preview',
      sampleContact,
      fallbackName
    );

    try {
      const res = await sendCorporateEmail({
        to: targetEmail,
        subject: `[TEST PREVIEW] ${personalizedSubject}`,
        html: personalizedHtml,
        text: personalizedText
      });

      setIsSendingTest(false);
      if (res.success) {
        showToast('success', 'Email Sent', `Test preview successfully delivered to ${targetEmail}!`);
        setIsTestEmailModalOpen(false);
      } else {
        showToast('error', 'Test Send Failed', res.error || 'SMTP server rejected the email.');
      }
    } catch (err: any) {
      setIsSendingTest(false);
      showToast('error', 'Test Send Error', err.message || 'Network error occurred while sending test email.');
    }
  };

  const handleSaveAndSend = async (asDraft = false) => {
    const finalHtml = editorMode === 'html' && rawHtmlCode.trim() 
      ? rawHtmlCode 
      : generateStandardHtml(campHeadline || campSubject, campBody, campCtaText, campCtaUrl);

    if (asDraft) {
      const draftPayload: Partial<EmailCampaign> = {
        id: editingCampaignId || undefined,
        title: campTitle || campSubject || 'Untitled Draft',
        subject: campSubject || 'Draft Subject',
        preheader: campPreheader,
        bcc_recipients: campBcc.trim() || undefined,
        audience_segment: campAudience,
        category: campCategory,
        featured_service_id: selectedServiceId,
        content_html: finalHtml,
        status: 'draft',
        recipients_count: 0,
        delivered_count: 0,
        opened_count: 0,
        clicked_count: 0,
      };

      const res = await onSaveCampaign(draftPayload);
      if (res.success) {
        showToast('success', 'Draft Saved', 'Campaign saved to drafts.');
        setViewMode('list');
      } else {
        showToast('error', 'Save Failed', res.error || 'Failed to save draft.');
      }
      return;
    }

    // LIVE DISPATCH
    if (!campSubject.trim()) {
      showToast('error', 'Subject Required', 'Please enter a campaign subject before dispatching.');
      return;
    }

    const audienceRecipients = getAudienceRecipients(campAudience as any, true);
    const internalBccEmails = campBcc
      .split(/[,;\n]/)
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e && e.includes('@'));

    const totalRecipients =
      audienceRecipients.length > 0
        ? audienceRecipients
        : internalBccEmails.map((email) => ({ email }));

    if (totalRecipients.length === 0) {
      showToast(
        'error',
        'No Recipients Found',
        'Add direct recipients, select contacts from a campaign, or choose an audience segment before dispatching.'
      );
      return;
    }

    const usesPersonalization =
      hasPersonalizationTags(campSubject) || hasPersonalizationTags(finalHtml);

    setIsDispatchingLive(true);
    setDispatchProgress(
      usesPersonalization ? `Sending 0 / ${totalRecipients.length}...` : 'Dispatching...'
    );
    showToast(
      'info',
      usesPersonalization ? 'Sending Personalized Emails...' : 'Sending Campaign...',
      usesPersonalization
        ? `Personalizing and dispatching to ${totalRecipients.length} recipient${totalRecipients.length > 1 ? 's' : ''} individually...`
        : `Dispatching via corporate SMTP to ${totalRecipients.length} recipient${totalRecipients.length > 1 ? 's' : ''}...`
    );

    try {
      let deliveredCount = 0;
      const failedAddresses: string[] = [];

      if (usesPersonalization) {
        // Send individualized personalized emails in small concurrent batches of 3
        const concurrency = 3;
        for (let i = 0; i < totalRecipients.length; i += concurrency) {
          const chunk = totalRecipients.slice(i, i + concurrency);
          const results = await Promise.all(
            chunk.map(async (recipient) => {
              const pSubject = applyPersonalization(campSubject, recipient, fallbackName);
              const pHtml = applyPersonalization(finalHtml, recipient, fallbackName);
              const pText = applyPersonalization(campBody, recipient, fallbackName);
              try {
                const res = await sendCorporateEmail({
                  to: recipient.email,
                  subject: pSubject,
                  html: pHtml,
                  text: pText,
                });
                return { email: recipient.email, ok: res.success, error: res.error };
              } catch (err: any) {
                return { email: recipient.email, ok: false, error: err?.message };
              }
            })
          );

          results.forEach((r) => {
            if (r.ok) deliveredCount += 1;
            else failedAddresses.push(r.email);
          });

          const processed = Math.min(i + chunk.length, totalRecipients.length);
          setDispatchProgress(`Sending ${processed} / ${totalRecipients.length}...`);
        }

        // Send a single internal archive copy to BCC addresses (if provided) so archive isn't spammed N times
        if (internalBccEmails.length > 0 && audienceRecipients.length > 0) {
          const sample = totalRecipients[0];
          await sendCorporateEmail({
            to: 'hello@polarisigl.com',
            bcc: internalBccEmails,
            subject: `[ARCHIVE COPY] ${applyPersonalization(campSubject, sample, fallbackName)}`,
            html: applyPersonalization(finalHtml, sample, fallbackName),
            text: applyPersonalization(campBody, sample, fallbackName),
          }).catch(() => {});
        }

        if (deliveredCount === 0) {
          setIsDispatchingLive(false);
          setDispatchProgress('');
          showToast(
            'error',
            'Dispatch Failed',
            'SMTP server could not deliver the personalized emails. Please verify your recipients and try again.'
          );
          return;
        }
      } else {
        const allEmails = Array.from(
          new Set([...totalRecipients.map((r) => r.email), ...internalBccEmails])
        );
        if (allEmails.length === 1) {
          const sendRes = await sendCorporateEmail({
            to: allEmails[0],
            subject: campSubject,
            html: finalHtml,
            text: campBody,
          });
          if (!sendRes.success) {
            setIsDispatchingLive(false);
            setDispatchProgress('');
            showToast('error', 'Dispatch Failed', sendRes.error || 'SMTP server error.');
            return;
          }
          deliveredCount = 1;
        } else {
          // Chunk large recipient lists into safe SMTP BCC batches of 40 so MXroute delivers reliably
          const batchSize = 40;
          for (let i = 0; i < allEmails.length; i += batchSize) {
            const batch = allEmails.slice(i, i + batchSize);
            const sendRes = await sendCorporateEmail({
              to: 'hello@polarisigl.com',
              bcc: batch,
              subject: campSubject,
              html: finalHtml,
              text: campBody,
            });

            if (!sendRes.success) {
              setIsDispatchingLive(false);
              setDispatchProgress('');
              showToast('error', 'Dispatch Failed', sendRes.error || 'SMTP server error. Check email deliverability settings.');
              return;
            }
            deliveredCount += batch.length;
          }
        }
      }

      const campaignPayload: Partial<EmailCampaign> = {
        id: editingCampaignId || undefined,
        title: campTitle || campSubject,
        subject: campSubject,
        preheader: campPreheader,
        bcc_recipients: campBcc.trim() || undefined,
        audience_segment: (campAudience as string) === 'manual_only' ? 'custom' : campAudience,
        category: campCategory,
        featured_service_id: selectedServiceId,
        content_html: finalHtml,
        status: 'sent',
        recipients_count: totalRecipients.length,
        delivered_count: deliveredCount,
        opened_count: 0,
        clicked_count: 0,
        sent_at: new Date().toISOString()
      };

      await onSaveCampaign(campaignPayload);
      setIsDispatchingLive(false);
      setDispatchProgress('');
      showToast(
        'success',
        usesPersonalization ? 'Personalized Emails Sent' : 'Email Sent',
        failedAddresses.length > 0
          ? `Delivered to ${deliveredCount} of ${totalRecipients.length} recipients (${failedAddresses.length} failed).`
          : `Campaign "${campTitle || campSubject}" successfully delivered to ${deliveredCount} recipient${deliveredCount > 1 ? 's' : ''}!`
      );
      setViewMode('list');
    } catch (err: any) {
      setIsDispatchingLive(false);
      setDispatchProgress('');
      showToast('error', 'Dispatch Error', err.message || 'An unexpected error occurred during dispatch.');
    }
  };

  const handleInstantDispatch = async (camp: EmailCampaign) => {
    const recipientEmails = getAudienceEmails(camp.audience_segment, camp.bcc_recipients);
    if (recipientEmails.length === 0) {
      showToast('error', 'No Recipients Found', 'No email addresses found for this campaign segment. Please configure BCC or add subscribers.');
      return;
    }

    setDispatchingId(camp.id);
    showToast('info', 'Sending Campaign...', `Dispatching "${camp.title}" to ${recipientEmails.length} recipient(s)...`);

    try {
      const sendRes = await sendCorporateEmail({
        to: 'hello@polarisigl.com',
        bcc: recipientEmails,
        subject: camp.subject,
        html: camp.content_html,
        text: camp.content_text
      });

      if (!sendRes.success) {
        setDispatchingId(null);
        showToast('error', 'Dispatch Failed', sendRes.error || 'SMTP delivery failed.');
        return;
      }

      await onDispatchCampaign(camp.id, recipientEmails.length, recipientEmails);
      setDispatchingId(null);
      showToast('success', 'Email Sent', `Campaign "${camp.title}" successfully dispatched to ${recipientEmails.length} recipient${recipientEmails.length > 1 ? 's' : ''}!`);
    } catch (err: any) {
      setDispatchingId(null);
      showToast('error', 'Dispatch Error', err.message || 'Error occurred while sending campaign.');
    }
  };

  const handleAddSubscriberSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subEmail) return;
    await onAddSubscriber({
      email: subEmail,
      name: subName,
      company: subCompany,
      tags: subTag ? subTag.split(',').map(t => t.trim()) : ['Manual Lead'],
      source: 'manual_import',
      status: 'active'
    });
    setSubEmail('');
    setSubName('');
    setSubCompany('');
    setSubTag('');
    setIsSubscriberModalOpen(false);
    showToast('success', 'Subscriber Added', `Subscriber "${subEmail}" added successfully.`);
  };

  // ==========================================
  // VIEW: FULL DEDICATED CAMPAIGN STUDIO
  // ==========================================
  if (viewMode === 'editor') {
    const renderedHtml = editorMode === 'html' && rawHtmlCode.trim() 
      ? rawHtmlCode 
      : generateStandardHtml(campHeadline || campSubject, campBody, campCtaText, campCtaUrl);

    const previewHasTags = hasPersonalizationTags(campSubject) || hasPersonalizationTags(renderedHtml);
    const activeRecipientsForPreview = getAudienceRecipients(campAudience as any, true);
    const previewSampleRecipient: RecipientContact =
      activeRecipientsForPreview.find((r) => r.name && !r.name.includes('@')) || {
        email: 'chika.okafor@partner.com',
        name: 'Chika Okafor',
        company: 'Polaris Partner Ltd',
      };
    const previewRenderedHtml = previewHasTags
      ? applyPersonalization(renderedHtml, previewSampleRecipient, fallbackName)
      : renderedHtml;
    const previewRenderedSubject = previewHasTags
      ? applyPersonalization(campSubject, previewSampleRecipient, fallbackName)
      : campSubject;

    return (
      <div className="space-y-6 animate-fade-in relative">
        {/* Floating Toast Notification */}
        {floatingToast && (
          <aside
            role="status"
            aria-live="polite"
            className="fixed top-6 right-6 z-[99999] max-w-md w-[calc(100vw-3rem)] sm:w-auto animate-fade-in pointer-events-auto"
          >
            <div className={`flex items-start p-4 rounded-2xl shadow-2xl border backdrop-blur-md transition-all ${
              floatingToast.type === 'success'
                ? 'bg-slate-900/95 text-white border-emerald-500/50 shadow-emerald-950/50'
                : floatingToast.type === 'error'
                ? 'bg-slate-900/95 text-white border-rose-500/50 shadow-rose-950/50'
                : 'bg-slate-900/95 text-white border-slate-700 shadow-slate-950/50'
            }`}>
              <div className={`p-2 rounded-xl mr-3.5 shrink-0 ${
                floatingToast.type === 'success' ? 'bg-emerald-500/20 text-emerald-400' :
                floatingToast.type === 'error' ? 'bg-rose-500/20 text-rose-400' : 'bg-emerald-500/20 text-emerald-400'
              }`}>
                {floatingToast.type === 'success' ? (
                  <IconCheck className="w-5 h-5" />
                ) : floatingToast.type === 'error' ? (
                  <svg className="w-5 h-5 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5 animate-spin text-emerald-400" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                )}
              </div>
              <div className="flex-1 min-w-[220px] mr-2">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-400 mb-0.5">
                  {floatingToast.title}
                </p>
                <p className="text-sm font-medium text-slate-200 leading-snug">
                  {floatingToast.message}
                </p>
              </div>
              <button
                onClick={() => setFloatingToast(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
                title="Close"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </aside>
        )}

        {/* Test Email Modal */}
        {isTestEmailModalOpen && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
            <div className={`w-full max-w-md p-6 rounded-2xl border shadow-2xl ${
              isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-2.5">
                  <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                    <IconMail className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base">Send Test Preview</h3>
                    <p className="text-xs text-slate-400">Test SMTP deliverability instantly</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsTestEmailModalOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <form onSubmit={handleSendTestEmail} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Recipient Test Email Address
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. your-email@polarisigl.com"
                    value={testEmailAddress}
                    onChange={e => setTestEmailAddress(e.target.value)}
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                      isDark ? 'bg-slate-800/80 border-slate-700 text-white placeholder-slate-500' : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
                    }`}
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Delivered via MXrouting (<code className="text-emerald-400 font-mono">glacier.mxrouting.net:465</code>).
                  </p>
                </div>

                <div className="flex items-center justify-end space-x-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsTestEmailModalOpen(false)}
                    className={`h-10 px-4 rounded-xl text-xs font-bold border transition-all ${
                      isDark
                        ? 'border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800'
                        : 'border-slate-300 text-slate-700 hover:bg-slate-100 hover:text-slate-900 shadow-xs'
                    }`}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSendingTest}
                    className="h-10 px-5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white shadow-sm flex items-center space-x-2"
                  >
                    {isSendingTest ? (
                      <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                    ) : (
                      <IconSend className="w-3.5 h-3.5" />
                    )}
                    <span>{isSendingTest ? 'Sending...' : 'Send Live Test'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Editor Page Header */}
        <div className={`p-5 sm:p-6 rounded-2xl border transition-all ${
          isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200/90 text-slate-900 shadow-xs'
        }`}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center space-x-3 sm:space-x-4">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`h-10 px-3.5 rounded-xl border text-xs font-bold flex items-center space-x-1.5 transition-all shadow-xs ${
                  isDark
                    ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                }`}
                title="Return to Campaigns & Subscribers List"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                <span>Back</span>
              </button>

              <div>
                <div className="flex items-center space-x-2.5 mb-1">
                  <h1 className={`text-xl sm:text-2xl font-black tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {editingCampaignId ? 'Edit Campaign' : 'Compose Email Campaign'}
                  </h1>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono border ${
                    isDark
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}>
                    Full Studio Mode
                  </span>
                </div>
                <p className={`text-xs sm:text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Author rich corporate newsletters, paste raw HTML templates, and preview real-time client rendering.
                </p>
              </div>
            </div>

            {/* Top Action Buttons: Vertically Aligned & Uniform Heights */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => handleSaveAndSend(true)}
                className={`h-10 px-4 rounded-xl text-xs font-bold border transition-all flex items-center space-x-1.5 shadow-xs ${
                  isDark
                    ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                </svg>
                <span>Save as Draft</span>
              </button>

              <button
                type="button"
                onClick={() => setIsTestEmailModalOpen(true)}
                className={`h-10 px-4 rounded-xl text-xs font-bold border transition-all flex items-center space-x-1.5 shadow-xs ${
                  isDark
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                    : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                }`}
                title="Send a live preview email to test deliverability"
              >
                <IconMail className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Send Test</span>
              </button>

              <button
                type="button"
                disabled={isDispatchingLive}
                onClick={() => handleSaveAndSend(false)}
                className="h-10 px-5 rounded-xl text-xs font-bold uppercase tracking-wider bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white shadow-sm hover:shadow-emerald-600/30 transition-all flex items-center space-x-2"
              >
                {isDispatchingLive ? (
                  <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                ) : (
                  <IconSend className="w-3.5 h-3.5" />
                )}
                <span>
                  {isDispatchingLive
                    ? dispatchProgress || 'Dispatching...'
                    : `Dispatch Campaign (${calculateAudienceCount(campAudience as any, campBcc)} Recipients)`}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Template & Preset Selector Bar */}
        <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/90 shadow-xs'
        }`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3.5 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center space-x-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                Campaign Presets & Templates
              </span>
              <span className={`hidden sm:inline text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                • Choose a pre-built template or start from a blank canvas
              </span>
            </div>

            <button
              type="button"
              onClick={handleOpenNewCampaign}
              className={`h-9 px-3.5 rounded-xl text-xs font-bold border transition-all flex items-center space-x-1.5 self-start sm:self-auto ${
                (!campTitle && !campSubject && !campBody && !rawHtmlCode)
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : isDark
                    ? 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span>✨ Blank Custom Canvas</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {EMAIL_TEMPLATES.map((tpl) => {
              const isSelected = campTitle === tpl.name || campSubject === tpl.subject;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleApplyTemplate(tpl.id)}
                  className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between group relative ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 shadow-xs ring-1 ring-emerald-500'
                      : isDark
                        ? 'border-slate-800 bg-slate-950/50 text-slate-300 hover:border-slate-700 hover:bg-slate-800/60'
                        : 'border-slate-200 bg-slate-50/80 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded ${
                      isSelected
                        ? 'bg-emerald-200/70 text-emerald-800 dark:bg-emerald-900/80 dark:text-emerald-300'
                        : isDark
                          ? 'bg-slate-800 text-slate-400'
                          : 'bg-slate-200 text-slate-600'
                    }`}>
                      {tpl.category.replace('_', ' ')}
                    </span>
                    {isSelected && (
                      <span className="text-emerald-600 dark:text-emerald-400 flex items-center text-[10px] font-bold">
                        <IconCheck className="w-3.5 h-3.5 mr-0.5" />
                        Selected
                      </span>
                    )}
                  </div>
                  <h4 className="text-xs font-bold leading-snug line-clamp-2 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                    {tpl.name}
                  </h4>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main 2-Column Split: Form on Left, Live HTML Viewer on Right */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 sm:gap-8">
          
          {/* Left Column: Form & Code/Visual Editor (7 cols) */}
          <div className="xl:col-span-7 space-y-6">
            <div className={`p-6 sm:p-7 rounded-2xl border transition-all ${
              isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200/90 text-slate-900 shadow-xs'
            }`}>
              <div className="space-y-4 text-xs">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    Campaign Internal Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={campTitle}
                    onChange={(e) => setCampTitle(e.target.value)}
                    placeholder="e.g. Q1 Geotechnical Capabilities Blast"
                    className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none transition-colors ${
                      isDark 
                        ? 'bg-slate-950 border-slate-800 text-white focus:border-emerald-500' 
                        : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-emerald-600 focus:bg-white'
                    }`}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Target Audience Segment
                      </label>
                      <button
                        type="button"
                        onClick={() => setIsContactPickerOpen(true)}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        <IconUsers className="w-3 h-3" />
                        <span>Contacts</span>
                      </button>
                    </div>
                    <select
                      value={campAudience}
                      onChange={(e) => setCampAudience(e.target.value as any)}
                      className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none transition-colors ${
                        isDark 
                          ? 'bg-slate-950 border-slate-800 text-white focus:border-emerald-500' 
                          : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-emerald-600 focus:bg-white'
                      }`}
                    >
                      {selectedCampaignContacts.length > 0 && (
                        <option value="custom">
                          Selected Campaign Contacts ({selectedCampaignContacts.length})
                        </option>
                      )}
                      <option value="manual_only">
                        Direct / Manual Recipients Only ({parsedManualRecipients.length})
                      </option>
                      <option value="all_subscribers">All Subscribers &amp; Leads ({getAudienceRecipients('all_subscribers', false).length})</option>
                      <option value="inquiries_leads">Inquiries &amp; Prospective Leads ({getAudienceRecipients('inquiries_leads', false).length})</option>
                      <option value="vendors">Subcontractors &amp; Vendors ({getAudienceRecipients('vendors', false).length})</option>
                      <option value="newsletter_only">Newsletter Subscribers ({getAudienceRecipients('newsletter_only', false).length})</option>
                    </select>

                    {/* Exclude Students Toggle + Selected Campaign Contacts Badge */}
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={excludeStudentsFromSegment}
                          onChange={(e) => setExcludeStudentsFromSegment(e.target.checked)}
                          className="w-3.5 h-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                        />
                        <span>Exclude Students</span>
                      </label>

                      {campAudience === 'custom' && selectedCampaignContacts.length > 0 && (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-[10.5px] font-bold text-emerald-700 dark:text-emerald-300">
                          <span>{selectedContactsLabel || `${selectedCampaignContacts.length} contacts`}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCampaignContacts([]);
                              setSelectedCampaignContactsData([]);
                              setSelectedContactsLabel('');
                              setCampAudience('all_subscribers');
                            }}
                            className="hover:text-rose-600 cursor-pointer"
                            title="Clear selected campaign contacts"
                          >
                            &times;
                          </button>
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                      Campaign Category
                    </label>
                    <select
                      value={campCategory}
                      onChange={(e) => setCampCategory(e.target.value as any)}
                      className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none transition-colors ${
                        isDark 
                          ? 'bg-slate-950 border-slate-800 text-white focus:border-emerald-500' 
                          : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-emerald-600 focus:bg-white'
                      }`}
                    >
                      <option value="service_promotion">Service Promotion</option>
                      <option value="technology_showcase">Technology Showcase</option>
                      <option value="newsletter">Quarterly Newsletter</option>
                      <option value="announcement">Corporate Announcement</option>
                    </select>
                  </div>
                </div>

                {/* Direct / Manual Recipients Input (Send without needing a campaign or lead list) */}
                <div className={`p-4 rounded-xl border space-y-2 ${
                  isDark ? 'bg-slate-950/40 border-slate-800/80' : 'bg-slate-50 border-slate-200'
                }`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        Direct Recipients (Manual Input)
                      </label>
                      {parsedManualRecipients.length > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                          {parsedManualRecipients.length} ready
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {parsedManualRecipients.length > 0 && (campAudience as string) !== 'manual_only' && (
                        <button
                          type="button"
                          onClick={() => setCampAudience('manual_only' as any)}
                          className="px-2 py-0.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-bold cursor-pointer transition-colors"
                        >
                          Send to Manual List Only
                        </button>
                      )}
                      {manualRecipients.trim() && (
                        <button
                          type="button"
                          onClick={() => setManualRecipients('')}
                          className="text-[10.5px] font-semibold text-rose-500 hover:underline cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={manualRecipients}
                    onChange={(e) => setManualRecipients(e.target.value)}
                    placeholder="Type or paste emails directly (comma or newline separated), e.g.&#10;Chika Okafor <chika@company.com>, john@client.com"
                    className={`w-full px-3.5 py-2 rounded-xl text-xs border focus:outline-none transition-colors leading-relaxed ${
                      isDark
                        ? 'bg-slate-950 border-slate-800 text-white focus:border-emerald-500 placeholder:text-slate-500'
                        : 'bg-white border-slate-200 text-slate-900 focus:border-emerald-600 placeholder:text-slate-400'
                    }`}
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Add manual recipients directly without selecting from any campaign or lead list. Include names as <code className="font-mono text-emerald-700 dark:text-emerald-400">Jane Doe &lt;jane@company.com&gt;</code> for automatic <code className="font-mono text-emerald-700 dark:text-emerald-400">{'{{first_name}}'}</code> personalization.
                  </p>
                </div>

                {/* Email Header Banner Controls (Default | Custom Designed Image | No Header) */}
                <div className={`p-4 rounded-xl border space-y-3 ${
                  isDark ? 'bg-slate-950/40 border-slate-800/80' : 'bg-slate-50 border-slate-200'
                }`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Email Header Banner
                    </label>
                    <div className={`inline-flex p-0.5 rounded-lg border ${
                      isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'
                    }`}>
                      {([
                        { id: 'default', label: 'Default PIGL Header' },
                        { id: 'custom', label: 'Custom Image' },
                        { id: 'none', label: 'No Header' },
                      ] as const).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setHeaderMode(opt.id)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                            headerMode === opt.id
                              ? 'bg-emerald-600 text-white shadow-2xs'
                              : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {headerMode === 'custom' && (
                    <div className="space-y-2.5">
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <input
                          ref={headerFileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleHeaderImageUpload}
                          className="hidden"
                        />
                        <button
                          type="button"
                          disabled={isUploadingHeader}
                          onClick={() => headerFileInputRef.current?.click()}
                          className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          {isUploadingHeader ? 'Uploading Banner...' : 'Upload Designed Header'}
                        </button>
                        <input
                          type="url"
                          value={customHeaderUrl}
                          onChange={(e) => setCustomHeaderUrl(e.target.value)}
                          placeholder="Or paste custom header image URL (https://...)"
                          className={`flex-1 px-3 py-2 rounded-xl text-xs border focus:outline-none ${
                            isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
                          }`}
                        />
                      </div>
                      {customHeaderUrl && (
                        <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                          <span className="truncate">Active custom header: {customHeaderUrl}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setCustomHeaderUrl('');
                              setHeaderMode('none');
                            }}
                            className="text-rose-600 hover:underline shrink-0 cursor-pointer"
                          >
                            Remove Image
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {headerMode === 'none' && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Header image removed — the email will open directly with your headline and formatted HTML content.
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Email Subject Line *
                    </label>
                    <button
                      type="button"
                      onClick={() => insertMergeTag('{{first_name}}', 'subject')}
                      className="px-2 py-0.5 rounded-md text-[10.5px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 cursor-pointer transition-colors"
                      title="Insert recipient's first name into the subject line"
                    >
                      + {'{{first_name}}'}
                    </button>
                  </div>
                  <input
                    ref={subjectInputRef}
                    type="text"
                    required
                    value={campSubject}
                    onChange={(e) => setCampSubject(e.target.value)}
                    placeholder="e.g. Subsurface Precision: 20-Ton CPT Operations"
                    className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none transition-colors ${
                      isDark 
                        ? 'bg-slate-950 border-slate-800 text-white focus:border-emerald-500' 
                        : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-emerald-600 focus:bg-white'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    Inbox Preview Text (Preheader)
                  </label>
                  <input
                    type="text"
                    value={campPreheader}
                    onChange={(e) => setCampPreheader(e.target.value)}
                    placeholder="Short text snippet shown in recipient inbox list..."
                    className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none transition-colors ${
                      isDark 
                        ? 'bg-slate-950 border-slate-800 text-white focus:border-emerald-500' 
                        : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-emerald-600 focus:bg-white'
                    }`}
                  />
                </div>

                {/* BCC Recipients for Campaign Broadcast */}
                <div className={`p-4 rounded-xl border ${
                  isDark ? 'bg-slate-950/40 border-slate-800/80' : 'bg-slate-50 border-slate-200'
                }`}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-2">
                      <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        BCC Recipients (Blind Carbon Copy)
                      </label>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                        Internal Archive
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400 font-mono">Optional</span>
                  </div>
                  <input
                    type="text"
                    value={campBcc}
                    onChange={(e) => setCampBcc(e.target.value)}
                    placeholder="e.g. executive@polarisigl.com, archive@polarisigl.com (comma-separated)"
                    className={`w-full px-3.5 py-2 rounded-xl text-xs border focus:outline-none transition-colors ${
                      isDark 
                        ? 'bg-slate-950 border-slate-800 text-white focus:border-amber-500' 
                        : 'bg-white border-slate-200 text-slate-900 focus:border-amber-500'
                    }`}
                  />
                </div>

                {/* Editor Mode Header */}
                <div className="pt-2">
                  <div className="flex items-center justify-between mb-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className={`p-1 rounded-xl border flex items-center space-x-1 ${
                      isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
                    }`}>
                      <button
                        type="button"
                        onClick={() => setEditorMode('visual')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                          editorMode === 'visual'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : isDark
                              ? 'text-slate-400 hover:text-white'
                              : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Visual Formatter
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!rawHtmlCode.trim() && (campHeadline || campBody)) {
                            setRawHtmlCode(renderedHtml);
                          }
                          setEditorMode('html');
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                          editorMode === 'html'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : isDark
                              ? 'text-slate-400 hover:text-white'
                              : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Paste Raw HTML
                      </button>
                    </div>

                    <span className={`text-[11px] font-mono font-semibold px-2.5 py-1 rounded-lg border ${
                      isDark
                        ? 'bg-slate-800/80 border-slate-700 text-slate-400'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}>
                      {editorMode === 'visual' ? 'Rich Text Mode' : 'HTML Source Mode'}
                    </span>
                  </div>

                  {/* Personalization Merge Tags Bar */}
                  <div className={`mb-4 p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2.5 ${
                    isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-emerald-50/50 border-emerald-200/80'
                  }`}>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mr-1">
                        Insert Name Tag:
                      </span>
                      <button
                        type="button"
                        onClick={() => insertMergeTag('{{first_name}}', 'body')}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs cursor-pointer transition-colors"
                        title="Automatically replaced with each recipient's first name"
                      >
                        + First Name
                      </button>
                      <button
                        type="button"
                        onClick={() => insertMergeTag('{{full_name}}', 'body')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                          isDark
                            ? 'bg-slate-900 border-slate-700 text-emerald-300 hover:bg-slate-800'
                            : 'bg-white border-emerald-300 text-emerald-800 hover:bg-emerald-50'
                        }`}
                        title="Automatically replaced with each recipient's full name"
                      >
                        + Full Name
                      </button>
                      <button
                        type="button"
                        onClick={() => insertMergeTag('{{company}}', 'body')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                          isDark
                            ? 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                        }`}
                        title="Automatically replaced with each recipient's company name"
                      >
                        + Company
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">Fallback:</span>
                      <input
                        type="text"
                        value={fallbackName}
                        onChange={(e) => setFallbackName(e.target.value)}
                        placeholder="Valued Partner"
                        className={`w-32 px-2 py-1 rounded-lg text-[11px] border focus:outline-none ${
                          isDark
                            ? 'bg-slate-900 border-slate-700 text-white focus:border-emerald-500'
                            : 'bg-white border-slate-300 text-slate-800 focus:border-emerald-600'
                        }`}
                        title="Used when a recipient does not have a name on file"
                      />
                    </div>
                  </div>

                  {editorMode === 'visual' ? (
                    <div className="space-y-4">
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                          Banner Headline
                        </label>
                        <input
                          type="text"
                          value={campHeadline}
                          onChange={(e) => setCampHeadline(e.target.value)}
                          placeholder="e.g. Subsurface Precision for Critical Energy Corridors"
                          className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none transition-colors ${
                            isDark 
                              ? 'bg-slate-950 border-slate-800 text-white focus:border-emerald-500' 
                              : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-emerald-600 focus:bg-white'
                          }`}
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                          Main Content Body
                        </label>
                        <textarea
                          ref={bodyTextareaRef}
                          rows={8}
                          value={campBody}
                          onChange={(e) => setCampBody(e.target.value)}
                          placeholder="e.g. Dear {{first_name}},&#10;&#10;Write your email body copy..."
                          className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none transition-colors leading-relaxed ${
                            isDark 
                              ? 'bg-slate-950 border-slate-800 text-white focus:border-emerald-500' 
                              : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-emerald-600 focus:bg-white'
                          }`}
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                            CTA Button Text
                          </label>
                          <input
                            type="text"
                            value={campCtaText}
                            onChange={(e) => setCampCtaText(e.target.value)}
                            placeholder="Explore Solutions"
                            className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none transition-colors ${
                              isDark 
                                ? 'bg-slate-950 border-slate-800 text-white focus:border-emerald-500' 
                                : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-emerald-600 focus:bg-white'
                            }`}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                            CTA Destination Link
                          </label>
                          <input
                            type="url"
                            value={campCtaUrl}
                            onChange={(e) => setCampCtaUrl(e.target.value)}
                            placeholder="https://polarisigl.com/services"
                            className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none transition-colors ${
                              isDark 
                                ? 'bg-slate-950 border-slate-800 text-white focus:border-emerald-500' 
                                : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-emerald-600 focus:bg-white'
                            }`}
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between px-3.5 py-2 bg-slate-900 rounded-t-xl border-x border-t border-slate-800 text-[11px] font-mono text-slate-400">
                        <span className="flex items-center space-x-2 text-emerald-400 font-semibold">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                          <span>Raw HTML Source Code Editor</span>
                        </span>
                        <span>{rawHtmlCode.length} characters • Visualized on the right</span>
                      </div>
                      <textarea
                        ref={htmlTextareaRef}
                        rows={18}
                        value={rawHtmlCode}
                        onChange={(e) => setRawHtmlCode(e.target.value)}
                        placeholder="<!-- Paste your HTML email template with inline styles here -->&#10;<div style='font-family: sans-serif; color: #1e293b; padding: 20px;'>&#10;  <h1 style='color: #059669;'>Polaris Corporate Newsletter</h1>&#10;  <p>Campaign body...</p>&#10;</div>"
                        className="w-full font-mono text-xs p-4 rounded-b-xl bg-slate-950 border border-slate-800 text-emerald-400 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 leading-relaxed shadow-inner"
                        spellCheck={false}
                      />
                      <p className="text-[11px] text-slate-400">
                        Paste full HTML email markup with inline CSS styling. It renders directly in the live client simulator on the right.
                      </p>
                    </div>
                  )}
                </div>

              </div>
            </div>
          </div>

          {/* Right Column: Live HTML Viewer Studio (5 cols) */}
          <div className="xl:col-span-5 space-y-4">
            <div className={`p-5 sm:p-6 rounded-2xl border transition-all ${
              isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200/90 text-slate-900 shadow-xs'
            }`}>
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center space-x-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                  <h3 className={`text-xs font-bold uppercase tracking-wider ${
                    isDark ? 'text-slate-200' : 'text-slate-800'
                  }`}>
                    Live Client Email Simulator
                  </h3>
                </div>

                <div className={`p-1 rounded-xl border flex items-center space-x-1 ${
                  isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
                }`}>
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('desktop')}
                    className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                      previewDevice === 'desktop'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Desktop
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('mobile')}
                    className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                      previewDevice === 'mobile'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Mobile (375px)
                  </button>
                </div>
              </div>

              {/* Realistic Email Client Frame */}
              <div className={`rounded-xl border overflow-hidden ${
                isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
              }`}>
                {/* Email Client Simulated Header Bar */}
                <div className={`px-4 py-2.5 border-b text-[11px] font-mono flex flex-col gap-1 ${
                  isDark ? 'bg-slate-900/90 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80 inline-block" />
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80 inline-block" />
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80 inline-block" />
                    </div>
                    <span className="text-[10px] text-slate-400">client_preview.html</span>
                  </div>
                  <div className="truncate">
                    <strong className={isDark ? 'text-slate-300' : 'text-slate-700'}>Subject:</strong> {previewRenderedSubject || 'No subject entered'}
                  </div>
                  <div className="truncate text-[10px] text-slate-400">
                    <strong>From:</strong> Polaris Integrated & GeoSolutions &lt;newsletter@polarisigl.com&gt;
                  </div>
                  {previewHasTags && (
                    <div className="mt-1 px-2 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[10px] font-sans font-semibold flex items-center justify-between gap-2">
                      <span>
                        Personalized preview: <strong>{previewSampleRecipient.name || fallbackName}</strong> (each recipient receives their own name)
                      </span>
                    </div>
                  )}
                </div>

                {/* Rendering Canvas */}
                <div className={`p-4 min-h-[460px] max-h-[620px] overflow-y-auto no-scrollbar flex flex-col justify-start ${
                  previewDevice === 'mobile' ? 'px-2' : ''
                }`}>
                  {(editorMode === 'html' ? rawHtmlCode.trim().length > 0 : (campHeadline.trim().length > 0 || campSubject.trim().length > 0 || campBody.trim().length > 0)) ? (
                    <div className="flex justify-center w-full">
                      <div 
                        className={`bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden transition-all duration-300 ${
                          previewDevice === 'mobile' ? 'max-w-[375px] w-full text-xs' : 'w-full'
                        }`}
                        dangerouslySetInnerHTML={{ __html: previewRenderedHtml }}
                      />
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center text-center p-8 space-y-3 my-auto">
                      <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                        <IconCampaign className="w-7 h-7" />
                      </div>
                      <div>
                        <p className="font-bold text-slate-800 dark:text-slate-200 text-sm">Blank Custom Canvas</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mt-1">
                          Compose your custom campaign on the left or choose a preset above. Your email design will render live here in real-time.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Campaign Contact Picker Modal */}
          <CampaignContactPickerModal
            isOpen={isContactPickerOpen}
            onClose={() => setIsContactPickerOpen(false)}
            initialSelectedEmails={selectedCampaignContacts}
            onApplyContacts={(emails, label, contacts) => {
              setSelectedCampaignContacts(emails);
              setSelectedCampaignContactsData(contacts || []);
              setSelectedContactsLabel(label);
              setCampAudience('custom');
              showToast('success', 'Contacts Selected', `Loaded ${label} for email dispatch.`);
            }}
            theme={theme}
          />
        </div>
      </div>
    );
  }

  // ==========================================
  // VIEW: LIST OF CAMPAIGNS & AUDIENCE
  // ==========================================
  return (
    <div className="space-y-8 animate-fade-in relative">
      {/* Floating Toast Notification */}
      {floatingToast && (
        <aside
          role="status"
          aria-live="polite"
          className="fixed top-6 right-6 z-[99999] max-w-md w-[calc(100vw-3rem)] sm:w-auto animate-fade-in pointer-events-auto"
        >
          <div className={`flex items-start p-4 rounded-2xl shadow-2xl border backdrop-blur-md transition-all ${
            floatingToast.type === 'success'
              ? 'bg-slate-900/95 text-white border-emerald-500/50 shadow-emerald-950/50'
              : floatingToast.type === 'error'
              ? 'bg-slate-900/95 text-white border-rose-500/50 shadow-rose-950/50'
              : 'bg-slate-900/95 text-white border-slate-700 shadow-slate-950/50'
          }`}>
            <div className={`p-2 rounded-xl mr-3.5 shrink-0 ${
              floatingToast.type === 'success' ? 'bg-emerald-500/20 text-emerald-400' :
              floatingToast.type === 'error' ? 'bg-rose-500/20 text-rose-400' : 'bg-emerald-500/20 text-emerald-400'
            }`}>
              {floatingToast.type === 'success' ? (
                <IconCheck className="w-5 h-5" />
              ) : floatingToast.type === 'error' ? (
                <svg className="w-5 h-5 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="w-5 h-5 animate-spin text-emerald-400" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              )}
            </div>
            <div className="flex-1 min-w-[220px] mr-2">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-400 mb-0.5">
                {floatingToast.title}
              </p>
              <p className="text-sm font-medium text-slate-200 leading-snug">
                {floatingToast.message}
              </p>
            </div>
            <button
              onClick={() => setFloatingToast(null)}
              className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
              title="Close"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </aside>
      )}

      {/* Action Bar (No Duplicate Header) */}
      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b ${
        isDark ? 'border-slate-800' : 'border-slate-200'
      }`}>
        <p className={`text-xs sm:text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
          Manage client newsletters, verified subscribers, and targeted email communications.
        </p>

        <button
          onClick={handleOpenNewCampaign}
          className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-xs transition-all flex items-center space-x-2 shrink-0 cursor-pointer self-start sm:self-auto"
        >
          <IconPlus className="w-4 h-4" />
          <span>Compose New Campaign</span>
        </button>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className={`p-5 rounded-2xl border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'}`}>
          <div className="flex items-center justify-between mb-2">
            <span className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Broadcasts</span>
            <IconSend className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className={`text-2xl sm:text-3xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>{totalSent}</p>
          <span className={`text-[11px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Delivered to client list</span>
        </div>

        <div className={`p-5 rounded-2xl border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'}`}>
          <div className="flex items-center justify-between mb-2">
            <span className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Subscribers</span>
            <IconUsers className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
          </div>
          <p className={`text-2xl sm:text-3xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>{totalSubscribers}</p>
          <span className={`text-[11px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Verified contacts</span>
        </div>

        <div className={`p-5 rounded-2xl border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'}`}>
          <div className="flex items-center justify-between mb-2">
            <span className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Avg Open Rate</span>
            <IconTrendingUp className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className={`text-2xl sm:text-3xl font-black ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>{avgOpenRate}%</p>
          <span className={`text-[11px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>High executive engagement</span>
        </div>

        <div className={`p-5 rounded-2xl border ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'}`}>
          <div className="flex items-center justify-between mb-2">
            <span className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Avg Click Rate</span>
            <IconPieChart className="w-4 h-4 text-purple-600 dark:text-purple-400" />
          </div>
          <p className={`text-2xl sm:text-3xl font-black ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>{avgClickRate}%</p>
          <span className={`text-[11px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Call-to-action responses</span>
        </div>
      </div>

      {/* Sub Tabs */}
      <div className={`flex items-center space-x-2 border-b pb-2 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
        <button
          onClick={() => setActiveSubTab('campaigns')}
          className={`px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-xl transition-all ${
            activeSubTab === 'campaigns'
              ? 'bg-emerald-600 text-white shadow-md'
              : isDark 
                ? 'text-slate-400 hover:text-white hover:bg-slate-800' 
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          Campaigns & Newsletters ({campaigns.length})
        </button>
        <button
          onClick={() => setActiveSubTab('subscribers')}
          className={`px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-xl transition-all ${
            activeSubTab === 'subscribers'
              ? 'bg-emerald-600 text-white shadow-md'
              : isDark 
                ? 'text-slate-400 hover:text-white hover:bg-slate-800' 
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          Audience Directory ({subscribers.length})
        </button>
      </div>

      {/* TAB 1: CAMPAIGNS LIST */}
      {activeSubTab === 'campaigns' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <IconSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search campaigns by title, subject or segment..."
                className={`w-full pl-9 pr-4 py-2.5 rounded-xl text-xs border focus:outline-none ${
                  isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
                }`}
              />
            </div>
            <button
              onClick={handleOpenNewCampaign}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center space-x-1.5 shadow-sm"
            >
              <IconPlus className="w-3.5 h-3.5" />
              <span>Compose Campaign</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {campaigns
              .filter(c => c.title.toLowerCase().includes(searchQuery.toLowerCase()) || c.subject.toLowerCase().includes(searchQuery.toLowerCase()))
              .map((camp) => (
                <div key={camp.id} className={`p-5 rounded-2xl border flex flex-col justify-between transition-all ${
                  isDark ? 'bg-slate-900 border-slate-800 hover:border-slate-700' : 'bg-white border-slate-200 shadow-sm'
                }`}>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full ${
                        camp.status === 'sent'
                          ? isDark ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'
                      }`}>
                        {camp.status === 'sent' ? '✓ Dispatched' : 'Draft'}
                      </span>
                      <span className={`text-[10px] font-mono ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        {camp.sent_at ? new Date(camp.sent_at).toLocaleDateString('en-GB') : new Date(camp.created_at).toLocaleDateString('en-GB')}
                      </span>
                    </div>

                    <div>
                      <h3 className={`text-base font-bold tracking-tight leading-snug ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        {camp.title}
                      </h3>
                      <p className={`text-xs mt-1 line-clamp-2 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        <strong>Subject:</strong> {camp.subject}
                      </p>
                    </div>

                    <div className={`p-3 border rounded-xl text-xs space-y-1 ${
                      isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <div className={`flex items-center justify-between ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        <span>Audience:</span>
                        <span className={`font-bold uppercase text-[11px] ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{camp.audience_segment.replace('_', ' ')}</span>
                      </div>
                      <div className={`flex items-center justify-between ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        <span>Recipients:</span>
                        <span className={`font-bold font-mono ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>{camp.recipients_count || 0}</span>
                      </div>
                      {camp.bcc_recipients && (
                        <div className={`flex items-center justify-between ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          <span>BCC:</span>
                          <span className={`font-mono text-[11px] truncate max-w-[160px] font-semibold ${isDark ? 'text-amber-400' : 'text-amber-700'}`} title={camp.bcc_recipients}>
                            {camp.bcc_recipients}
                          </span>
                        </div>
                      )}
                      {camp.status === 'sent' && (
                        <div className={`flex items-center justify-between pt-1 border-t ${
                          isDark ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-600'
                        }`}>
                          <span>Engagement:</span>
                          <span className={`font-bold ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                            {camp.opened_count} opens ({Math.round((camp.opened_count / (camp.recipients_count || 1)) * 100)}%)
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className={`pt-4 mt-4 border-t flex items-center justify-between ${
                    isDark ? 'border-slate-800/80' : 'border-slate-100'
                  }`}>
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => handleOpenEditCampaign(camp)}
                        className={`text-xs font-bold ${
                          isDark ? 'text-emerald-400 hover:text-white' : 'text-emerald-700 hover:text-emerald-900'
                        }`}
                      >
                        Edit / View Studio
                      </button>

                      {camp.status === 'draft' && (
                        <button
                          disabled={dispatchingId === camp.id}
                          onClick={() => handleInstantDispatch(camp)}
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-bold"
                        >
                          {dispatchingId === camp.id ? 'Sending...' : 'Dispatch'}
                        </button>
                      )}
                    </div>

                    <button
                      onClick={() => onDeleteCampaign(camp.id)}
                      className="text-xs text-rose-500 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300 font-semibold"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* TAB 2: SUBSCRIBERS DIRECTORY */}
      {activeSubTab === 'subscribers' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <IconSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search subscribers by name, email, or company..."
                className={`w-full pl-9 pr-4 py-2.5 rounded-xl text-xs border focus:outline-none ${
                  isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
                }`}
              />
            </div>
            <button
              onClick={() => setIsSubscriberModalOpen(true)}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center space-x-1.5 shadow-sm"
            >
              <IconPlus className="w-3.5 h-3.5" />
              <span>Add Subscriber</span>
            </button>
          </div>

          <div className={`rounded-2xl border overflow-hidden ${
            isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
          }`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className={`border-b uppercase font-bold tracking-wider ${
                    isDark ? 'bg-slate-950/60 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}>
                    <th className="py-3.5 px-4">Recipient / Contact</th>
                    <th className="py-3.5 px-4">Company / Organization</th>
                    <th className="py-3.5 px-4">Source</th>
                    <th className="py-3.5 px-4">Tags & Segment</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-200'}`}>
                  {subscribers
                    .filter(s => s.email.toLowerCase().includes(searchQuery.toLowerCase()) || (s.name || '').toLowerCase().includes(searchQuery.toLowerCase()) || (s.company || '').toLowerCase().includes(searchQuery.toLowerCase()))
                    .map((sub) => (
                      <tr key={sub.id} className={`transition-colors ${isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'}`}>
                        <td className="py-3 px-4">
                          <div className={`font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>{sub.name || 'Subscriber'}</div>
                          <div className={`font-mono text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{sub.email}</div>
                        </td>
                        <td className={`py-3 px-4 font-medium ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                          {sub.company || 'Corporate Client'}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`capitalize px-2 py-0.5 rounded font-medium text-[11px] ${
                            isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'
                          }`}>
                            {sub.source.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-1">
                            {sub.tags.map((tag, idx) => (
                              <span key={idx} className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                isDark ? 'bg-emerald-950 text-emerald-300 border-emerald-800/60' : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              }`}>
                                {tag}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                            isDark ? 'bg-emerald-500/10 text-emerald-400' : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {sub.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right space-x-3">
                          <button
                            onClick={() => onDeleteSubscriber(sub.id)}
                            className="text-rose-500 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300 font-semibold"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Add Subscriber Modal */}
      {isSubscriberModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-fade-in">
          <div className={`p-6 rounded-2xl max-w-md w-full shadow-2xl space-y-4 border ${
            isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className={`flex items-center justify-between pb-3 border-b ${
              isDark ? 'border-slate-800' : 'border-slate-200'
            }`}>
              <h3 className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-950'}`}>Add Verified Subscriber</h3>
              <button
                onClick={() => setIsSubscriberModalOpen(false)}
                className={`text-lg font-bold p-1 rounded-lg ${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'}`}
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleAddSubscriberSubmit} className="space-y-4 text-xs sm:text-sm">
              <div>
                <label className={`block uppercase font-bold mb-1.5 text-xs ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>Email Address *</label>
                <input
                  type="email"
                  required
                  value={subEmail}
                  onChange={(e) => setSubEmail(e.target.value)}
                  placeholder="contact@company.com"
                  className={`w-full px-3.5 py-2.5 border rounded-xl font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white placeholder:text-slate-400 focus:border-emerald-500' : 'bg-white border-slate-300 text-slate-950 placeholder:text-slate-400 focus:border-emerald-600 shadow-2xs'
                  }`}
                />
              </div>

              <div>
                <label className={`block uppercase font-bold mb-1.5 text-xs ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>Contact Name</label>
                <input
                  type="text"
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  placeholder="Engr. John Doe"
                  className={`w-full px-3.5 py-2.5 border rounded-xl font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white placeholder:text-slate-400 focus:border-emerald-500' : 'bg-white border-slate-300 text-slate-950 placeholder:text-slate-400 focus:border-emerald-600 shadow-2xs'
                  }`}
                />
              </div>

              <div>
                <label className={`block uppercase font-bold mb-1.5 text-xs ${isDark ? 'text-slate-300' : 'text-slate-800'}`}>Company / Organization</label>
                <input
                  type="text"
                  value={subCompany}
                  onChange={(e) => setSubCompany(e.target.value)}
                  placeholder="e.g. Energy Corporation"
                  className={`w-full px-3.5 py-2.5 border rounded-xl font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20 ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white placeholder:text-slate-400 focus:border-emerald-500' : 'bg-white border-slate-300 text-slate-950 placeholder:text-slate-400 focus:border-emerald-600 shadow-2xs'
                  }`}
                />
              </div>

              <div className={`pt-3 flex justify-end space-x-3 border-t ${isDark ? 'border-slate-800' : 'border-slate-100'}`}>
                <button
                  type="button"
                  onClick={() => setIsSubscriberModalOpen(false)}
                  className={`px-4 py-2 border rounded-xl font-bold text-xs uppercase transition-colors ${
                    isDark ? 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700' : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100 shadow-2xs'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs uppercase tracking-wider shadow-md transition-colors"
                >
                  Save Subscriber
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminCampaigns;
