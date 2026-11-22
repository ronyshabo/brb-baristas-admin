// Event links (tickets, Facebook event, band page…). Stored on events as
// `link`. Only http(s) is accepted — anything else (javascript:, mailto:)
// would be unsafe or useless as a button on the website. A bare
// 'instagram.com/x' gets https:// added. Returns '' for empty, null if invalid.
export const normalizeEventLink = (value) => {
  const raw = String(value || '').trim()
  if (!raw) return ''
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`
  try {
    const url = new URL(withScheme)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    if (!url.hostname.includes('.')) return null
    return url.href
  } catch {
    return null
  }
}

// Short label for showing a link: 'instagram.com/brbcoffee'.
export const eventLinkLabel = (href) => {
  try {
    const url = new URL(href)
    const path = url.pathname === '/' ? '' : url.pathname.replace(/\/$/, '')
    return `${url.hostname.replace(/^www\./, '')}${path}`
  } catch {
    return href
  }
}
