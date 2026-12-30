import { Capacitor, CapacitorHttp } from '@capacitor/core'
import { getTodayIST } from '../notifications/billSchedule'
import type { SavedPanProfile } from '../storage/ipoCheckStore'

export type RegistrarCode =
  | 'mufg'
  | 'kfintech'
  | 'bigshare'
  | 'skyline'
  | 'purva'
  | 'maashitla'
  | 'cameo'
  | 'mas'
  | 'bse'

export type CheckExecutionMode =
  | 'auto-mufg'
  | 'auto-skyline'
  | 'awaiting-upload'
  | 'portal-captcha'

export type AllotmentReadiness = 'out' | 'upcoming'

export interface AllotmentIpoOption {
  /** Stable composite ID e.g. `mufg:11992` or `ig:1942` */
  id: string
  name: string
  category: 'Mainboard' | 'SME'
  registrarCode: RegistrarCode
  /** Empty string when registrar is not yet resolved on the list view */
  registrarLabel: string
  checkMode: CheckExecutionMode
  allotmentStatus: AllotmentReadiness
  /** Registrar-specific internal company code (e.g. MUFG `11992` or Skyline `4175`) */
  registrarCompanyId?: string
  /** InvestorGain ID to lazily resolve registrar details when opened */
  investorGainId?: number
  boaDate?: string
  srtCloseDate?: string
  srtBoaDate?: string
  srtListingDate?: string
  listingDate?: string
  issuePrice?: string
  lotSize?: string
  subscription?: string
  portalUrl: string
}

export type AllotmentResultStatus =
  | 'allotted'
  | 'not-allotted'
  | 'not-applied'
  | 'awaiting-upload'
  | 'portal-required'
  | 'error'

export interface PanAllotmentResult {
  panId: string
  label: string
  pan: string
  status: AllotmentResultStatus
  applicantName?: string
  sharesApplied?: number
  sharesAllotted?: number
  applicationNo?: string
  amountAdjusted?: string
  message: string
}

export interface RetryProgressInfo {
  attempt: number
  maxAttempts: number
}

export const HIGH_TRAFFIC_ERROR_MESSAGE =
  'Registrar server is overloaded due to heavy traffic (failed after 3 attempts). Please try again in a few minutes.'

export const REGISTRAR_PORTAL_URLS: Record<
  RegistrarCode,
  {
    label: string
    shortLabel: string
    url: string
    devEmbedUrl?: string
    supportsWebIframe: boolean
  }
> = {
  mufg: {
    label: 'MUFG Intime (Link Intime)',
    shortLabel: 'MUFG Intime',
    url: 'https://in.mpms.mufg.com/Initial_Offer/public-issues.html',
    supportsWebIframe: false,
  },
  kfintech: {
    label: 'KFintech (KOSMIC)',
    shortLabel: 'KFintech',
    url: 'https://ipostatus.kfintech.com/',
    devEmbedUrl: '/portal-kfintech/',
    supportsWebIframe: true,
  },
  bigshare: {
    label: 'Bigshare Services',
    shortLabel: 'Bigshare',
    url: 'https://ipo.bigshareonline.com/ipo_status.html',
    supportsWebIframe: false,
  },
  skyline: {
    label: 'Skyline Financial Services',
    shortLabel: 'Skyline RTA',
    url: 'https://www.skylinerta.com/ipo.php',
    supportsWebIframe: false,
  },
  purva: {
    label: 'Purva Sharegistry',
    shortLabel: 'Purva RTA',
    url: 'https://www.purvashare.com/investor-service/ipo-query',
    supportsWebIframe: false,
  },
  maashitla: {
    label: 'Maashitla Securities',
    shortLabel: 'Maashitla',
    url: 'https://maashitla.com/allotment-status/public-issues',
    supportsWebIframe: true,
  },
  cameo: {
    label: 'Cameo Corporate Services',
    shortLabel: 'Cameo RTA',
    url: 'https://ipo.cameoindia.com/',
    supportsWebIframe: true,
  },
  mas: {
    label: 'MAS Services',
    shortLabel: 'MAS RTA',
    url: 'https://www.masserv.com/opt.asp',
    supportsWebIframe: false,
  },
  bse: {
    label: 'BSE India Universal Check',
    shortLabel: 'BSE Portal',
    url: 'https://www.bseindia.com/investors/appli_check.aspx',
    supportsWebIframe: false,
  },
}

const INVESTORGAIN_BASE = 'https://webnodejs.investorgain.com/cloud/v2'

/**
 * 3-attempt schedule for high-traffic registrar endpoints:
 * - Attempt 1: 10s timeout -> wait 1.5s on transient failure
 * - Attempt 2: 10s timeout -> wait 3.0s on transient failure
 * - Attempt 3: 12s timeout -> fail cleanly with HIGH_TRAFFIC_ERROR_MESSAGE
 */
const ATTEMPT_TIMEOUTS_MS = [10_000, 10_000, 12_000] as const
const RETRY_BACKOFF_DELAYS_MS = [1_500, 3_000] as const

class TransientRegistrarError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TransientRegistrarError'
  }
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

function isTransientStatus(status: number): boolean {
  return status === 0 || status === 400 || status === 408 || status === 429 || status >= 500
}

function getMufgBaseUrl(): string {
  if (Capacitor.isNativePlatform()) {
    return 'https://in.mpms.mufg.com'
  }
  if (import.meta.env.DEV) {
    return '/registrar-mufg'
  }
  return 'https://in.mpms.mufg.com'
}

function getSkylineBaseUrl(): string {
  if (Capacitor.isNativePlatform()) {
    return 'https://www.skylinerta.com'
  }
  if (import.meta.env.DEV) {
    return '/registrar-skyline'
  }
  return 'https://www.skylinerta.com'
}

export function canDirectFetchRegistrars(): boolean {
  return Capacitor.isNativePlatform() || import.meta.env.DEV
}

interface RawHttpResult {
  status: number
  text: string
  json: unknown
  cookies: string
}

function extractSetCookieHeader(headers: Record<string, string | string[]> | undefined): string {
  if (!headers) return ''
  const raw =
    headers['Set-Cookie'] ??
    headers['set-cookie'] ??
    Object.entries(headers).find(([k]) => k.toLowerCase() === 'set-cookie')?.[1]
  if (!raw) return ''
  const list = Array.isArray(raw) ? raw : [raw]
  return list
    .flatMap((entry) => entry.split(/,(?=\s*[A-Za-z0-9_-]+=)/))
    .map((part) => part.split(';')[0].trim())
    .filter(Boolean)
    .join('; ')
}

async function performHttpRequest(options: {
  url: string
  method: 'GET' | 'POST'
  headers?: Record<string, string>
  body?: string
  timeoutMs?: number
}): Promise<RawHttpResult> {
  const timeoutMs = options.timeoutMs ?? 10_000

  if (Capacitor.isNativePlatform()) {
    try {
      const res = await CapacitorHttp.request({
        url: options.url,
        method: options.method,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36',
          ...options.headers,
        },
        data: options.body,
        readTimeout: timeoutMs,
        connectTimeout: timeoutMs,
      })

      if (isTransientStatus(res.status)) {
        throw new TransientRegistrarError(`HTTP ${res.status}`)
      }

      const dataObj = res.data
      const text = typeof dataObj === 'string' ? dataObj : JSON.stringify(dataObj ?? '')
      let parsedJson: unknown = null
      if (typeof dataObj === 'object' && dataObj !== null) {
        parsedJson = dataObj
      } else {
        try {
          parsedJson = JSON.parse(text)
        } catch {
          parsedJson = null
        }
      }

      return {
        status: res.status,
        text,
        json: parsedJson,
        cookies: extractSetCookieHeader(res.headers as Record<string, string | string[]>),
      }
    } catch (err) {
      if (err instanceof TransientRegistrarError) throw err
      throw new TransientRegistrarError('Network or timeout error')
    }
  }

  const controller = new AbortController()
  const timerId = window.setTimeout(() => controller.abort(), timeoutMs)

  try {
    const fetchRes = await fetch(options.url, {
      method: options.method,
      headers: options.headers,
      body: options.body,
      credentials: 'include',
      signal: controller.signal,
    })

    if (isTransientStatus(fetchRes.status)) {
      throw new TransientRegistrarError(`HTTP ${fetchRes.status}`)
    }

    const text = await fetchRes.text()
    let parsedJson: unknown = null
    try {
      parsedJson = JSON.parse(text)
    } catch {
      parsedJson = null
    }
    return {
      status: fetchRes.status,
      text,
      json: parsedJson,
      cookies: '',
    }
  } catch (err) {
    if (err instanceof TransientRegistrarError) throw err
    throw new TransientRegistrarError('Network or timeout error')
  } finally {
    window.clearTimeout(timerId)
  }
}

/**
 * Executes an async registrar operation with up to 3 total attempts:
 * Attempt 1 (10s) -> 1.5s delay -> Attempt 2 (10s) -> 3.0s delay -> Attempt 3 (12s).
 */
async function executeWithRegistrarRetries<T>(
  operation: (timeoutMs: number, attempt: number) => Promise<T>,
  onProgress?: (info: RetryProgressInfo) => void,
): Promise<T> {
  const maxAttempts = ATTEMPT_TIMEOUTS_MS.length
  let lastErr: unknown = null

  for (let idx = 0; idx < maxAttempts; idx += 1) {
    const attempt = idx + 1
    const timeoutMs = ATTEMPT_TIMEOUTS_MS[idx]
    onProgress?.({ attempt, maxAttempts })

    try {
      return await operation(timeoutMs, attempt)
    } catch (err) {
      lastErr = err
      if (idx < RETRY_BACKOFF_DELAYS_MS.length) {
        // Notify UI before waiting so user immediately sees Retry 2/3 or Retry 3/3
        onProgress?.({ attempt: attempt + 1, maxAttempts })
        await sleepMs(RETRY_BACKOFF_DELAYS_MS[idx])
      }
    }
  }

  throw lastErr ?? new TransientRegistrarError(HIGH_TRAFFIC_ERROR_MESSAGE)
}

/**
 * Encrypts MUFG Intime's session token using AES-128-CBC (key & IV = `8080808080808080`)
 * via standard WebCrypto `crypto.subtle`.
 */
async function encryptMufgToken(plainToken: string): Promise<string> {
  const encoder = new TextEncoder()
  const keyBytes = encoder.encode('8080808080808080')
  const ivBytes = encoder.encode('8080808080808080')
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'AES-CBC' },
    false,
    ['encrypt'],
  )
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-CBC', iv: ivBytes },
    cryptoKey,
    encoder.encode(plainToken),
  )
  const bytes = new Uint8Array(encrypted)
  let binary = ''
  for (const b of bytes) {
    binary += String.fromCharCode(b)
  }
  return btoa(binary)
}

export function normalizeCompanyComparisonKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/&amp;/g, 'and')
    .replace(/\b(limited|ltd|private|pvt|india|ipo|sme|fpo|invit|trust|the)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&#8377;/g, '₹')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/<[^>]*>/g, '')
    .trim()
}

function getXmlTagText(node: Element, tagName: string): string {
  const match = node.getElementsByTagName(tagName)[0]
  return match?.textContent?.trim() ?? ''
}

export async function fetchMufgLiveCompanies(): Promise<
  Array<{ companyId: string; companyName: string }>
> {
  if (!canDirectFetchRegistrars()) return []
  try {
    const res = await performHttpRequest({
      url: `${getMufgBaseUrl()}/Initial_Offer/IPO.aspx/GetDetails`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: '{}',
      timeoutMs: 10_000,
    })
    const payload = res.json as { d?: string } | null
    if (!payload?.d) return []

    const doc = new DOMParser().parseFromString(payload.d, 'text/xml')
    const tables = Array.from(doc.getElementsByTagName('Table'))
    const items: Array<{ companyId: string; companyName: string }> = []

    for (const tbl of tables) {
      const companyId = getXmlTagText(tbl, 'company_id')
      const companyName = getXmlTagText(tbl, 'companyname')
      if (companyId && companyName) {
        items.push({ companyId, companyName })
      }
    }
    return items
  } catch {
    return []
  }
}

export async function fetchSkylineLiveCompanies(): Promise<
  Array<{ companyId: string; companyName: string }>
> {
  if (!canDirectFetchRegistrars()) return []
  try {
    const res = await performHttpRequest({
      url: `${getSkylineBaseUrl()}/ipo.php`,
      method: 'GET',
      timeoutMs: 10_000,
    })
    if (res.status !== 200 || !res.text) return []

    const doc = new DOMParser().parseFromString(res.text, 'text/html')
    const select = doc.getElementById('company')
    if (!select) return []

    const options = Array.from(select.querySelectorAll('option'))
    const items: Array<{ companyId: string; companyName: string }> = []
    for (const opt of options) {
      const val = opt.getAttribute('value')?.trim() ?? ''
      const name = opt.textContent?.trim() ?? ''
      if (val && val !== '0' && name && !/select company/i.test(name)) {
        items.push({ companyId: val, companyName: name })
      }
    }
    return items
  } catch {
    return []
  }
}

interface InvestorGainRow {
  '~id'?: number
  '~ipo_name'?: string
  '~ipo_status1'?: string
  '~IPO_Category'?: string
  'BoA Dt'?: string
  Listing?: string
  '~Srt_Open'?: string
  '~Srt_Close'?: string
  '~Srt_BoA_Dt'?: string
  '~Str_Listing'?: string
  'Price (₹)'?: string
  Lot?: string
  Sub?: string
}

function getFiscalParamsForDate(d: Date): { month: number; year: number; fy: string } {
  const month = d.getMonth() + 1
  const year = d.getFullYear()
  const fyStart = month >= 4 ? year : year - 1
  const fyEndShort = String((fyStart + 1) % 100).padStart(2, '0')
  return { month, year, fy: `${fyStart}-${fyEndShort}` }
}

async function fetchInvestorGainMonthReport(d: Date): Promise<InvestorGainRow[]> {
  try {
    const { month, year, fy } = getFiscalParamsForDate(d)
    const res = await fetch(
      `${INVESTORGAIN_BASE}/report/data-read/331/1/${month}/${year}/${fy}/0/all`,
      { headers: { Accept: 'application/json' }, cache: 'no-store' },
    )
    if (!res.ok) return []
    const data = (await res.json()) as { reportTableData?: InvestorGainRow[] }
    return Array.isArray(data.reportTableData) ? data.reportTableData : []
  } catch {
    return []
  }
}

async function fetchInvestorGainRecentIpos(): Promise<InvestorGainRow[]> {
  const now = new Date()
  // In the first 10 days of a month, also fetch previous month so closed-unlisted IPOs from late last month stay visible
  if (now.getDate() <= 10) {
    const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 15)
    const [cur, prev] = await Promise.all([
      fetchInvestorGainMonthReport(now),
      fetchInvestorGainMonthReport(prevMonthDate),
    ])
    const seen = new Set<number>()
    const merged: InvestorGainRow[] = []
    for (const row of [...cur, ...prev]) {
      const id = row['~id']
      if (id && !seen.has(id)) {
        seen.add(id)
        merged.push(row)
      }
    }
    return merged
  }
  return fetchInvestorGainMonthReport(now)
}

export function mapRegistrarNameToCode(rawName: string): RegistrarCode {
  const lower = rawName.toLowerCase()
  if (lower.includes('mufg') || lower.includes('link intime') || lower.includes('linkintime')) {
    return 'mufg'
  }
  if (lower.includes('kfin') || lower.includes('karvy')) {
    return 'kfintech'
  }
  if (lower.includes('bigshare')) {
    return 'bigshare'
  }
  if (lower.includes('skyline')) {
    return 'skyline'
  }
  if (lower.includes('purva')) {
    return 'purva'
  }
  if (lower.includes('maashitla')) {
    return 'maashitla'
  }
  if (lower.includes('cameo')) {
    return 'cameo'
  }
  if (lower.includes('mas ')) {
    return 'mas'
  }
  return 'bse'
}

export async function resolveInvestorGainRegistrar(
  investorGainId: number,
): Promise<{ code: RegistrarCode; label: string; portalUrl: string } | null> {
  try {
    const res = await fetch(`${INVESTORGAIN_BASE}/ipo/ipo-detail-read/${investorGainId}`, {
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) return null
    const json = (await res.json()) as {
      registrarInfo?: Array<{ registrar_name?: string }>
    }
    const rawName = json.registrarInfo?.[0]?.registrar_name?.trim()
    if (!rawName) return null
    const code = mapRegistrarNameToCode(rawName)
    return {
      code,
      label: REGISTRAR_PORTAL_URLS[code].shortLabel,
      portalUrl: REGISTRAR_PORTAL_URLS[code].url,
    }
  } catch {
    return null
  }
}

function isPastListingDay(row: InvestorGainRow, todayIST: string): boolean {
  const srtListing = row['~Str_Listing']?.trim()
  if (srtListing) {
    // Keep IPOs listing TODAY (`srtListing === todayIST`); only exclude strictly past listings
    return srtListing < todayIST
  }
  const status = (row['~ipo_status1'] ?? '').toUpperCase()
  return status === 'LP' || status === 'LN' || status === 'L'
}

function isEligibleAllotmentWindowRow(row: InvestorGainRow, todayIST: string): boolean {
  if (isPastListingDay(row, todayIST)) {
    return false
  }
  const srtClose = row['~Srt_Close']?.trim()
  if (srtClose) {
    // Includes IPOs closing today (`=== todayIST`) and already closed (`< todayIST`)
    return srtClose <= todayIST
  }
  const status = (row['~ipo_status1'] ?? '').toUpperCase()
  if (status === 'U' || status === 'O') {
    return false
  }
  return status === 'C' || status === 'CT'
}

/**
 * Builds the filtered list of IPOs in the active allotment window (`closeDate <= today <= listingDate`):
 * - Includes IPOs closing today, closed awaiting allotment/listing, and listing today
 * - Excludes IPOs that listed before today and open/upcoming IPOs closing after today
 * - Labels each IPO as `'out'` (`🟢 Allotment Out`) vs `'upcoming'` (`⏳ BoA <date> (Upcoming)`)
 * - Sorts `'out'` (`Allotment Out`) to the very top!
 */
export async function fetchUnifiedAllotmentIpos(): Promise<AllotmentIpoOption[]> {
  const todayIST = getTodayIST()
  const [mufgList, skylineList, igRows] = await Promise.all([
    fetchMufgLiveCompanies(),
    fetchSkylineLiveCompanies(),
    fetchInvestorGainRecentIpos(),
  ])

  const results: AllotmentIpoOption[] = []
  const knownMufgIdsFromIg = new Set<string>()

  const mufgIndexed = mufgList.map((item) => ({
    ...item,
    norm: normalizeCompanyComparisonKey(item.companyName),
  }))
  const skylineIndexed = skylineList.map((item) => ({
    ...item,
    norm: normalizeCompanyComparisonKey(item.companyName),
  }))

  // Record MUFG company IDs whose InvestorGain rows are outside the eligible window (e.g. listed before today)
  for (const row of igRows) {
    const rawName = row['~ipo_name']
    if (!rawName) continue
    const norm = normalizeCompanyComparisonKey(decodeHtmlEntities(rawName))
    const mufgMatch = mufgIndexed.find(
      (m) => m.norm && norm && (m.norm.includes(norm) || norm.includes(m.norm)),
    )
    if (mufgMatch && !isEligibleAllotmentWindowRow(row, todayIST)) {
      knownMufgIdsFromIg.add(mufgMatch.companyId)
    }
  }

  for (const row of igRows) {
    if (!isEligibleAllotmentWindowRow(row, todayIST)) continue

    const igId = row['~id']
    const rawName = row['~ipo_name']
    if (!igId || !rawName) continue

    const cleanName = decodeHtmlEntities(rawName)
    const norm = normalizeCompanyComparisonKey(cleanName)
    const category: 'Mainboard' | 'SME' =
      row['~IPO_Category']?.toUpperCase() === 'SME' ? 'SME' : 'Mainboard'
    const srtCloseDate = row['~Srt_Close']?.trim() || undefined
    const srtBoaDate = row['~Srt_BoA_Dt']?.trim() || undefined
    const srtListingDate = row['~Str_Listing']?.trim() || undefined

    const mufgMatch = mufgIndexed.find(
      (m) => m.norm && norm && (m.norm.includes(norm) || norm.includes(m.norm)),
    )
    if (mufgMatch) {
      knownMufgIdsFromIg.add(mufgMatch.companyId)
      results.push({
        id: `mufg:${mufgMatch.companyId}`,
        name: cleanName,
        category,
        registrarCode: 'mufg',
        registrarLabel: 'MUFG Intime',
        checkMode: canDirectFetchRegistrars() ? 'auto-mufg' : 'portal-captcha',
        allotmentStatus: 'out',
        registrarCompanyId: mufgMatch.companyId,
        investorGainId: igId,
        boaDate: row['BoA Dt'] || undefined,
        srtCloseDate,
        srtBoaDate,
        srtListingDate,
        listingDate: row.Listing || undefined,
        issuePrice: row['Price (₹)'] ? `₹${decodeHtmlEntities(row['Price (₹)'])}` : undefined,
        lotSize: row.Lot || undefined,
        subscription: row.Sub ? decodeHtmlEntities(row.Sub) : undefined,
        portalUrl: REGISTRAR_PORTAL_URLS.mufg.url,
      })
      continue
    }

    const skyMatch = skylineIndexed.find(
      (s) => s.norm && norm && (s.norm.includes(norm) || norm.includes(s.norm)),
    )
    if (skyMatch) {
      results.push({
        id: `skyline:${skyMatch.companyId}`,
        name: cleanName,
        category,
        registrarCode: 'skyline',
        registrarLabel: 'Skyline RTA',
        checkMode: canDirectFetchRegistrars() ? 'auto-skyline' : 'portal-captcha',
        allotmentStatus: 'out',
        registrarCompanyId: skyMatch.companyId,
        investorGainId: igId,
        boaDate: row['BoA Dt'] || undefined,
        srtCloseDate,
        srtBoaDate,
        srtListingDate,
        listingDate: row.Listing || undefined,
        issuePrice: row['Price (₹)'] ? `₹${decodeHtmlEntities(row['Price (₹)'])}` : undefined,
        lotSize: row.Lot || undefined,
        subscription: row.Sub ? decodeHtmlEntities(row.Sub) : undefined,
        portalUrl: REGISTRAR_PORTAL_URLS.skyline.url,
      })
      continue
    }

    // For non-auto-fetch registrars: if BoA date is strictly in the past (< todayIST), allotment is out; otherwise upcoming
    const allotmentStatus: AllotmentReadiness =
      srtBoaDate && srtBoaDate < todayIST ? 'out' : 'upcoming'

    results.push({
      id: `ig:${igId}`,
      name: cleanName,
      category,
      registrarCode: 'bse',
      registrarLabel: '',
      checkMode: 'portal-captcha',
      allotmentStatus,
      investorGainId: igId,
      boaDate: row['BoA Dt'] || undefined,
      srtCloseDate,
      srtBoaDate,
      srtListingDate,
      listingDate: row.Listing || undefined,
      issuePrice: row['Price (₹)'] ? `₹${decodeHtmlEntities(row['Price (₹)'])}` : undefined,
      lotSize: row.Lot || undefined,
      subscription: row.Sub ? decodeHtmlEntities(row.Sub) : undefined,
      portalUrl: REGISTRAR_PORTAL_URLS.bse.url,
    })
  }

  // Include any brand-new MUFG live allotment issue not yet matched in InvestorGain (and not known to be listed)
  for (const item of mufgList) {
    if (knownMufgIdsFromIg.has(item.companyId)) continue
    results.push({
      id: `mufg:${item.companyId}`,
      name: item.companyName.replace(/\s*-\s*IPO.*$/i, '').trim(),
      category: /sme/i.test(item.companyName) ? 'SME' : 'Mainboard',
      registrarCode: 'mufg',
      registrarLabel: 'MUFG Intime',
      checkMode: canDirectFetchRegistrars() ? 'auto-mufg' : 'portal-captcha',
      allotmentStatus: 'out',
      registrarCompanyId: item.companyId,
      portalUrl: REGISTRAR_PORTAL_URLS.mufg.url,
    })
  }

  // Sort `Allotment Out` ('out') to the very top, then by earliest BoA date
  results.sort((a, b) => {
    if (a.allotmentStatus !== b.allotmentStatus) {
      return a.allotmentStatus === 'out' ? -1 : 1
    }
    const aAuto = a.checkMode === 'auto-mufg' || a.checkMode === 'auto-skyline'
    const bAuto = b.checkMode === 'auto-mufg' || b.checkMode === 'auto-skyline'
    if (aAuto !== bAuto) {
      return aAuto ? -1 : 1
    }
    const dateA = a.srtBoaDate ?? '9999-12-31'
    const dateB = b.srtBoaDate ?? '9999-12-31'
    return dateA.localeCompare(dateB)
  })

  return results
}

async function checkSingleMufgBatchAttempt(
  companyId: string,
  pans: SavedPanProfile[],
  timeoutMs: number,
): Promise<PanAllotmentResult[]> {
  const baseUrl = getMufgBaseUrl()

  // Fresh token on every retry attempt
  const tokenRes = await performHttpRequest({
    url: `${baseUrl}/Initial_Offer/IPO.aspx/generateToken`,
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: '{}',
    timeoutMs,
  })

  const tokenPayload = tokenRes.json as { d?: string } | null
  if (!tokenPayload?.d) {
    throw new TransientRegistrarError('Missing MUFG session token')
  }

  const encryptedToken = await encryptMufgToken(String(tokenPayload.d))
  const cookieHeader = tokenRes.cookies

  const results: PanAllotmentResult[] = []
  for (const profile of pans) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json; charset=utf-8',
    }
    if (cookieHeader) {
      headers.Cookie = cookieHeader
    }

    const searchRes = await performHttpRequest({
      url: `${baseUrl}/Initial_Offer/IPO.aspx/SearchOnPan`,
      method: 'POST',
      headers,
      body: JSON.stringify({
        clientid: companyId,
        PAN: profile.pan,
        IFSC: '',
        CHKVAL: '1',
        token: encryptedToken,
      }),
      timeoutMs,
    })

    const searchJson = searchRes.json as { d?: string } | null
    if (!searchJson || typeof searchJson.d !== 'string') {
      throw new TransientRegistrarError('Malformed MUFG response')
    }

    const xmlRaw = searchJson.d

    if (!xmlRaw || xmlRaw.includes('<NewDataSet />') || xmlRaw.includes('<NewDataSet/>')) {
      results.push({
        panId: profile.id,
        label: profile.label,
        pan: profile.pan,
        status: 'not-applied',
        message: 'No application found for this PAN.',
      })
      continue
    }

    const doc = new DOMParser().parseFromString(xmlRaw, 'text/xml')
    const msgNode = doc.getElementsByTagName('Table1')[0]
    if (msgNode) {
      const serverMsg = getXmlTagText(msgNode, 'Msg') || 'No record found for this PAN.'
      if (/token|expired|invalid session|try again/i.test(serverMsg)) {
        throw new TransientRegistrarError(serverMsg)
      }
      results.push({
        panId: profile.id,
        label: profile.label,
        pan: profile.pan,
        status: 'not-applied',
        message: serverMsg,
      })
      continue
    }

    const row = doc.getElementsByTagName('Table')[0]
    if (!row) {
      results.push({
        panId: profile.id,
        label: profile.label,
        pan: profile.pan,
        status: 'not-applied',
        message: 'No matching application found for this PAN.',
      })
      continue
    }

    const applicantName = getXmlTagText(row, 'NAME1')
    const sharesApplied = Number.parseInt(getXmlTagText(row, 'SHARES') || '0', 10) || 0
    const sharesAllotted = Number.parseInt(getXmlTagText(row, 'ALLOT') || '0', 10) || 0
    const applicationNo = getXmlTagText(row, 'PEMNDG') || undefined
    const amountAdjusted = getXmlTagText(row, 'AMTADJ') || undefined

    if (sharesAllotted > 0) {
      results.push({
        panId: profile.id,
        label: profile.label,
        pan: profile.pan,
        status: 'allotted',
        applicantName,
        sharesApplied,
        sharesAllotted,
        applicationNo,
        amountAdjusted,
        message: `Congratulations! ${sharesAllotted} shares allotted (${sharesApplied} applied).`,
      })
    } else {
      results.push({
        panId: profile.id,
        label: profile.label,
        pan: profile.pan,
        status: 'not-allotted',
        applicantName,
        sharesApplied,
        sharesAllotted: 0,
        applicationNo,
        amountAdjusted,
        message: `0 shares allotted (${sharesApplied} shares applied).`,
      })
    }
  }

  return results
}

async function checkSingleSkylineBatchAttempt(
  companyId: string,
  pans: SavedPanProfile[],
  timeoutMs: number,
): Promise<PanAllotmentResult[]> {
  const baseUrl = getSkylineBaseUrl()
  const results: PanAllotmentResult[] = []

  for (const profile of pans) {
    const initRes = await performHttpRequest({
      url: `${baseUrl}/display_application.php`,
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `company=${encodeURIComponent(companyId)}`,
      timeoutMs,
    })
    const csrf =
      initRes.text.match(/name=['"]csrf_token['"][^>]*value=['"]([^'"]+)['"]/i)?.[1] ?? ''
    if (!csrf) {
      throw new TransientRegistrarError('Missing Skyline session token')
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/x-www-form-urlencoded',
    }
    if (initRes.cookies) {
      headers.Cookie = initRes.cookies
    }

    const body = new URLSearchParams({
      client_id: '',
      application_no: '',
      pan: profile.pan,
      csrf_token: csrf,
      company: companyId,
      action: 'search',
    }).toString()

    const searchRes = await performHttpRequest({
      url: `${baseUrl}/display_application.php`,
      method: 'POST',
      headers,
      body,
      timeoutMs,
    })

    const html = searchRes.text
    if (/no record found|could not find any application/i.test(html)) {
      results.push({
        panId: profile.id,
        label: profile.label,
        pan: profile.pan,
        status: 'not-applied',
        message: 'No application found for this PAN.',
      })
      continue
    }

    const doc = new DOMParser().parseFromString(html, 'text/html')
    const cells = Array.from(doc.querySelectorAll('table td')).map(
      (td) => td.textContent?.trim() ?? '',
    )
    if (cells.length >= 4) {
      const numericCells = cells
        .map((c) => Number.parseInt(c.replace(/,/g, ''), 10))
        .filter((n) => Number.isFinite(n))
      const sharesApplied = numericCells[0] ?? 0
      const sharesAllotted = numericCells[1] ?? 0
      results.push({
        panId: profile.id,
        label: profile.label,
        pan: profile.pan,
        status: sharesAllotted > 0 ? 'allotted' : 'not-allotted',
        sharesApplied,
        sharesAllotted,
        message:
          sharesAllotted > 0
            ? `Congratulations! ${sharesAllotted} shares allotted.`
            : `0 shares allotted (${sharesApplied} applied).`,
      })
    } else {
      results.push({
        panId: profile.id,
        label: profile.label,
        pan: profile.pan,
        status: 'portal-required',
        message: 'Tap Copy PAN & Open Portal to view detailed Skyline statement.',
      })
    }
  }

  return results
}

export async function runMultiPanAllotmentCheck(
  ipo: AllotmentIpoOption,
  pans: SavedPanProfile[],
  onProgress?: (info: RetryProgressInfo) => void,
): Promise<PanAllotmentResult[]> {
  if (pans.length === 0) return []

  if (ipo.checkMode === 'auto-mufg' && ipo.registrarCompanyId) {
    const companyId = ipo.registrarCompanyId
    try {
      return await executeWithRegistrarRetries(
        (timeoutMs) => checkSingleMufgBatchAttempt(companyId, pans, timeoutMs),
        onProgress,
      )
    } catch {
      return pans.map((p) => ({
        panId: p.id,
        label: p.label,
        pan: p.pan,
        status: 'error',
        message: HIGH_TRAFFIC_ERROR_MESSAGE,
      }))
    }
  }

  if (ipo.checkMode === 'auto-skyline' && ipo.registrarCompanyId) {
    const companyId = ipo.registrarCompanyId
    try {
      return await executeWithRegistrarRetries(
        (timeoutMs) => checkSingleSkylineBatchAttempt(companyId, pans, timeoutMs),
        onProgress,
      )
    } catch {
      return pans.map((p) => ({
        panId: p.id,
        label: p.label,
        pan: p.pan,
        status: 'error',
        message: HIGH_TRAFFIC_ERROR_MESSAGE,
      }))
    }
  }

  if (ipo.checkMode === 'awaiting-upload') {
    const registrarTitle = ipo.registrarLabel || 'Registrar'
    const boaHint = ipo.boaDate ? ` (expected BoA ${ipo.boaDate})` : ''
    return pans.map((p) => ({
      panId: p.id,
      label: p.label,
      pan: p.pan,
      status: 'awaiting-upload',
      message: `${registrarTitle} has not uploaded ${ipo.name} into their allotment dropdown yet${boaHint}. Once uploaded, MCore will auto-fetch your PANs automatically.`,
    }))
  }

  const registrarTitle = ipo.registrarLabel || 'Official Registrar'
  const upcomingNote =
    ipo.allotmentStatus === 'upcoming' && ipo.boaDate
      ? `Allotment is scheduled for ${ipo.boaDate}. Once live, ${registrarTitle} requires a security CAPTCHA—tap Copy PAN & Open below.`
      : `${registrarTitle} requires a security CAPTCHA on their official page. Tap Copy PAN & Open to check in seconds.`

  return pans.map((p) => ({
    panId: p.id,
    label: p.label,
    pan: p.pan,
    status: 'portal-required',
    message: upcomingNote,
  }))
}
