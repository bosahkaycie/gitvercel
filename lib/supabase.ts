/**
 * Polaris Integrated & GeoSolutions (PIGL)
 * Native Hostinger MariaDB & Local Disk Storage Client
 * Drop-in replacement — zero external Supabase dependencies or egress caps.
 */

import { compressImageForUpload } from '../utils/imageCompressor';

const PROD_ORIGIN = 'https://polarisigl.com';

function getApiBase(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'polarisigl.com' || host === 'www.polarisigl.com') {
      return '/api/db.php';
    }
  }
  return `${PROD_ORIGIN}/api/db.php`;
}

function getUploadApiUrl(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'polarisigl.com' || host === 'www.polarisigl.com') {
      return '/api/upload.php';
    }
  }
  return `${PROD_ORIGIN}/api/upload.php`;
}

export function getAdminUsersApiUrl(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'polarisigl.com' || host === 'www.polarisigl.com') {
      return '/api/admin-users.php';
    }
  }
  return `${PROD_ORIGIN}/api/admin-users.php`;
}

type DbResult<T = any> = {
  data: T | null;
  error: { message: string; code?: string } | null;
  count?: number | null;
};

class HostingerQueryBuilder implements PromiseLike<DbResult> {
  private table: string;
  private op: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
  private columns: string = '*';
  private filters: Array<{ op: string; col: string; val: any }> = [];
  private orderList: Array<{ col: string; ascending: boolean }> = [];
  private limitVal?: number;
  private rangeVal?: [number, number];
  private isSingle = false;
  private isMaybeSingle = false;
  private wantCount = false;
  private payloadRows: any = null;
  private payloadValues: any = null;
  private onConflictVal?: string;

  constructor(table: string) {
    this.table = table;
  }

  select(columns = '*', opts?: { count?: string; head?: boolean }) {
    this.columns = columns;
    if (opts?.count) this.wantCount = true;
    return this;
  }

  insert(rows: any) {
    this.op = 'insert';
    this.payloadRows = rows;
    return this;
  }

  update(values: any) {
    this.op = 'update';
    this.payloadValues = values;
    return this;
  }

  upsert(rows: any, opts?: { onConflict?: string }) {
    this.op = 'upsert';
    this.payloadRows = rows;
    this.onConflictVal = opts?.onConflict;
    return this;
  }

  delete() {
    this.op = 'delete';
    return this;
  }

  eq(col: string, val: any) {
    this.filters.push({ op: 'eq', col, val });
    return this;
  }

  neq(col: string, val: any) {
    this.filters.push({ op: 'neq', col, val });
    return this;
  }

  in(col: string, val: any[]) {
    this.filters.push({ op: 'in', col, val });
    return this;
  }

  ilike(col: string, val: string) {
    this.filters.push({ op: 'ilike', col, val });
    return this;
  }

  gte(col: string, val: any) {
    this.filters.push({ op: 'gte', col, val });
    return this;
  }

  lte(col: string, val: any) {
    this.filters.push({ op: 'lte', col, val });
    return this;
  }

  order(col: string, opts?: { ascending?: boolean }) {
    this.orderList.push({ col, ascending: opts?.ascending !== false });
    return this;
  }

  limit(n: number) {
    this.limitVal = n;
    return this;
  }

  range(from: number, to: number) {
    this.rangeVal = [from, to];
    return this;
  }

  single() {
    this.isSingle = true;
    return this;
  }

  maybeSingle() {
    this.isMaybeSingle = true;
    return this;
  }

  private async execute(): Promise<DbResult> {
    try {
      const res = await fetch(getApiBase(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          op: this.op,
          table: this.table,
          columns: this.columns,
          filters: this.filters,
          order: this.orderList,
          limit: this.limitVal,
          range: this.rangeVal,
          single: this.isSingle,
          maybeSingle: this.isMaybeSingle,
          count: this.wantCount,
          rows: this.payloadRows,
          values: this.payloadValues,
          onConflict: this.onConflictVal,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        return { data: null, error: json?.error || { message: `HTTP ${res.status}` } };
      }
      return {
        data: json?.data ?? null,
        error: json?.error ?? null,
        count: json?.count ?? null,
      };
    } catch (err: any) {
      return { data: null, error: { message: err?.message || 'Hostinger DB request failed' } };
    }
  }

  then<TResult1 = DbResult, TResult2 = never>(
    onfulfilled?: ((value: DbResult) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
  ): PromiseLike<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }
}

function createStorageBucketClient(bucket: string) {
  return {
    async upload(path: string, fileBody: File | Blob | string, _options?: any) {
      try {
        const apiUrl = `${getApiBase()}?storage=upload&bucket=${encodeURIComponent(bucket)}&path=${encodeURIComponent(path)}`;
        let res: Response;
        if (typeof fileBody === 'string') {
          res = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: fileBody,
          });
        } else {
          const formData = new FormData();
          formData.append('file', fileBody);
          formData.append('bucket', bucket);
          formData.append('path', path);
          res = await fetch(apiUrl, {
            method: 'POST',
            body: formData,
          });
        }
        const json = await res.json();
        return { data: json?.data || null, error: json?.error || null };
      } catch (err: any) {
        return { data: null, error: { message: err?.message || 'Storage upload failed' } };
      }
    },

    async download(path: string) {
      try {
        const apiUrl = `${getApiBase()}?storage=download&bucket=${encodeURIComponent(bucket)}&path=${encodeURIComponent(path)}&_t=${Date.now()}`;
        const res = await fetch(apiUrl);
        if (!res.ok) {
          return { data: null, error: { message: `HTTP ${res.status}` } };
        }
        const blob = await res.blob();
        return { data: blob, error: null };
      } catch (err: any) {
        return { data: null, error: { message: err?.message || 'Storage download failed' } };
      }
    },

    async list(prefix = '', _options?: any) {
      try {
        const apiUrl = `${getApiBase()}?storage=list&bucket=${encodeURIComponent(bucket)}&prefix=${encodeURIComponent(prefix)}&_t=${Date.now()}`;
        const res = await fetch(apiUrl);
        const json = await res.json();
        return { data: Array.isArray(json?.data) ? json.data : [], error: json?.error || null };
      } catch (err: any) {
        return { data: [], error: { message: err?.message || 'Storage list failed' } };
      }
    },

    async remove(paths: string[]) {
      try {
        const apiUrl = `${getApiBase()}?storage=remove&bucket=${encodeURIComponent(bucket)}`;
        const res = await fetch(apiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paths }),
        });
        const json = await res.json();
        return { data: json?.data || [], error: json?.error || null };
      } catch (err: any) {
        return { data: null, error: { message: err?.message || 'Storage remove failed' } };
      }
    },

    getPublicUrl(path: string) {
      const clean = path.replace(/^\/+/, '');
      const encoded = clean.split('/').map(encodeURIComponent).join('/');
      return {
        data: {
          publicUrl: `${PROD_ORIGIN}/storage/${bucket}/${encoded}`,
        },
      };
    },
  };
}

function createHostingerDbClient() {
  return {
    from(table: string) {
      return new HostingerQueryBuilder(table);
    },
    storage: {
      from(bucket: string) {
        return createStorageBucketClient(bucket);
      },
    },
    auth: {
      async getSession() {
        return { data: { session: null }, error: null };
      },
      async signInWithPassword(creds: { email: string; password: string }) {
        try {
          const res = await fetch(getAdminUsersApiUrl(), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({
              action: 'login',
              email: creds.email,
              password: creds.password,
            }),
          });
          const json = await res.json();
          if (!res.ok || !json?.success || !json?.user) {
            return {
              data: { user: null, session: null },
              error: { message: json?.error || 'Invalid corporate email or password.' },
            };
          }
          const u = json.user;
          return {
            data: {
              user: {
                id: u.id,
                email: u.email,
                user_metadata: {
                  name: u.full_name,
                  full_name: u.full_name,
                  role: u.role,
                  avatar_url: u.avatar_url,
                  job_title: u.job_title,
                  phone: u.phone,
                  bio: u.bio,
                },
              },
              session: { user: u },
            },
            error: null,
          };
        } catch (err: any) {
          return {
            data: { user: null, session: null },
            error: { message: err?.message || 'Unable to reach Hostinger authentication service.' },
          };
        }
      },
      async updateUser(attrs: any) {
        if (attrs?.password) {
          try {
            let email = attrs?.email || '';
            if (!email && typeof window !== 'undefined') {
              const saved = localStorage.getItem('pigl_admin_user_session');
              if (saved) email = JSON.parse(saved)?.email || '';
            }
            if (email) {
              const res = await fetch(getAdminUsersApiUrl(), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ action: 'update_password', email, password: attrs.password }),
              });
              const json = await res.json();
              if (!res.ok || !json?.success) {
                return { data: { user: null }, error: { message: json?.error || 'Password update failed' } };
              }
            }
          } catch (err: any) {
            return { data: { user: null }, error: { message: err?.message || 'Password update failed' } };
          }
        }
        return { data: { user: null }, error: null };
      },
      async signOut() {
        return { error: null };
      },
    },
  };
}

export type HostingerClient = ReturnType<typeof createHostingerDbClient>;

export const isSupabaseConfigured = (): boolean => true;

let clientInstance: HostingerClient | null = null;

export const getSupabaseClient = (): HostingerClient => {
  if (!clientInstance) {
    clientInstance = createHostingerDbClient();
  }
  return clientInstance;
};

export const supabase = getSupabaseClient();

// Media Upload Helper
export interface UploadResult {
  url: string;
  path: string;
  error: string | null;
}

const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (error) => reject(error);
    reader.readAsDataURL(file);
  });
};

export const uploadMediaFile = async (
  file: File,
  bucket: 'services' | 'blog' | 'sliders' | 'media' | 'videos' = 'media'
): Promise<UploadResult> => {
  const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|ogg|mov)$/i.test(file.name);
  const MAX_SIZE = isVideo ? 50 * 1024 * 1024 : 15 * 1024 * 1024;
  if (file.size > MAX_SIZE) {
    return { url: '', path: '', error: `File exceeds maximum ${isVideo ? '50MB' : '15MB'} limit.` };
  }

  const validFormats = [
    'image/jpeg', 'image/png', 'image/webp', 'image/svg+xml', 'image/gif', 'application/pdf',
    'video/mp4', 'video/webm', 'video/ogg', 'video/quicktime',
  ];
  if (!validFormats.includes(file.type) && !isVideo) {
    return { url: '', path: '', error: 'Invalid file format. Supported: JPG, PNG, WEBP, SVG, GIF, PDF, MP4, WebM, OGG, MOV.' };
  }

  let uploadFile = file;
  if (!isVideo && file.type.startsWith('image/')) {
    try {
      uploadFile = await compressImageForUpload(file, {
        maxWidth: 1600,
        maxHeight: 1600,
        quality: 0.84,
        mimeType: 'image/webp',
      });
    } catch (compErr) {
      console.warn('Image pre-compression notice:', compErr);
    }
  }

  const cleanName = uploadFile.name.replace(/[^a-zA-Z0-9.-]/g, '_');
  const timestamp = Date.now();
  const isVideoBucket = bucket === 'videos';
  const targetBucket = isVideoBucket ? 'media' : bucket;
  const filePath = isVideoBucket ? `videos/${timestamp}_${cleanName}` : `${timestamp}_${cleanName}`;

  // Tier 1: Hostinger Native Media Upload API (/api/upload.php)
  try {
    const formData = new FormData();
    formData.append('file', uploadFile);
    formData.append('filename', cleanName);
    formData.append('bucket', targetBucket);

    const response = await fetch(getUploadApiUrl(), {
      method: 'POST',
      body: formData,
    });

    if (response.ok) {
      const data = await response.json();
      if (data && data.success && data.url) {
        return {
          url: data.url,
          path: data.relative_url || filePath,
          error: null,
        };
      }
    }
  } catch (apiErr) {
    console.warn('/api/upload multipart fallback:', apiErr);
  }

  // Tier 2: Hostinger Direct Storage API (/api/db.php?storage=upload)
  const client = getSupabaseClient();
  try {
    const { data, error } = await client.storage.from(targetBucket).upload(filePath, uploadFile, {
      cacheControl: '3600',
      upsert: true,
    });
    if (!error && data?.path) {
      const { data: publicUrlData } = client.storage.from(targetBucket).getPublicUrl(data.path);
      if (publicUrlData?.publicUrl) {
        return { url: publicUrlData.publicUrl, path: data.path, error: null };
      }
    }
  } catch (directErr) {
    console.warn('Hostinger storage upload fallback:', directErr);
  }

  if (isVideo) {
    return {
      url: '',
      path: '',
      error: 'Failed to upload video to Hostinger storage. Please check your connection and try again.',
    };
  }

  try {
    const fallbackBase64 = await fileToBase64(uploadFile);
    return { url: fallbackBase64, path: filePath, error: null };
  } catch {
    const objectUrl = URL.createObjectURL(uploadFile);
    return { url: objectUrl, path: filePath, error: null };
  }
};
