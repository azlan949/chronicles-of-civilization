export interface CommonsMapResult {
  id: string;
  title: string;
  thumbnailUrl: string;
  pageUrl: string;
  creator: string;
  date: string;
  license: string;
  licenseUrl: string | null;
}

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function metadataText(metadata: JsonRecord, key: string): string | null {
  const field = metadata[key];
  if (!isRecord(field) || typeof field.value !== 'string') return null;
  return field.value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim() || null;
}

function secureUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return null;
    return url.toString();
  } catch {
    return null;
  }
}

function commonsUrl(value: unknown): string | null {
  const url = secureUrl(value);
  if (!url) return null;
  const hostname = new URL(url).hostname;
  return hostname === 'wikimedia.org' || hostname.endsWith('.wikimedia.org') ? url : null;
}

export async function searchCommonsMaps(searchTerm: string): Promise<CommonsMapResult[]> {
  const normalizedTerm = searchTerm.trim() || 'historical map';
  const searchQuery = /\bmaps?\b/i.test(normalizedTerm)
    ? normalizedTerm
    : `${normalizedTerm} historical map`;
  const url = new URL('https://commons.wikimedia.org/w/api.php');
  url.search = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: searchQuery,
    gsrnamespace: '6',
    gsrlimit: '20',
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiurlwidth: '560',
    format: 'json',
    formatversion: '2',
    origin: '*'
  }).toString();

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Wikimedia Commons search failed (${response.status} ${response.statusText}).`);
  }

  const payload: unknown = await response.json();
  if (!isRecord(payload) || !isRecord(payload.query)) {
    throw new Error('Wikimedia Commons returned an invalid search response.');
  }

  const pages = payload.query.pages;
  if (!Array.isArray(pages)) return [];

  return pages.flatMap((page): CommonsMapResult[] => {
    if (!isRecord(page) || typeof page.title !== 'string' || !Array.isArray(page.imageinfo)) {
      return [];
    }

    const image = page.imageinfo[0];
    if (!isRecord(image)) return [];
    const thumbnailUrl = commonsUrl(image.thumburl) || commonsUrl(image.url);
    if (!thumbnailUrl) return [];

    const metadata = isRecord(image.extmetadata) ? image.extmetadata : {};
    const pageUrl = commonsUrl(image.descriptionurl) ||
      `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`;
    const pageId = typeof page.pageid === 'number' ? String(page.pageid) : page.title;

    return [{
      id: pageId,
      title: page.title.replace(/^File:/, ''),
      thumbnailUrl,
      pageUrl,
      creator: metadataText(metadata, 'Artist') || metadataText(metadata, 'Credit') || 'Creator not listed',
      date: metadataText(metadata, 'DateTimeOriginal') || metadataText(metadata, 'DateTime') || 'Date not listed',
      license: metadataText(metadata, 'LicenseShortName') || 'License details on Commons',
      licenseUrl: secureUrl(metadataText(metadata, 'LicenseUrl'))
    }];
  });
}
