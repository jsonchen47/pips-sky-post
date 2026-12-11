"""Optional creator links; no payment credentials or purchase state live here."""
from urllib.parse import urlsplit

PROVIDERS = {'ko-fi.com', 'www.ko-fi.com', 'patreon.com', 'www.patreon.com',
             'gumroad.com', 'www.gumroad.com', 'buy.stripe.com', 'paypal.me', 'www.paypal.com'}
LABELS = {'tip': 'Support Pip', 'membership': 'Supporter membership', 'shop': 'Visit the shop'}


def creator_links(value) -> list[dict]:
    result, seen = [], set()
    if not isinstance(value, list):
        return result
    for entry in value:
        if not isinstance(entry, dict) or entry.get('id') not in LABELS or entry['id'] in seen:
            continue
        url = entry.get('url', '')
        if not isinstance(url, str) or len(url) > 1000 or any(c.isspace() or ord(c) < 32 for c in url):
            continue
        try:
            parsed = urlsplit(url)
            host = parsed.hostname or ''
            valid = parsed.scheme == 'https' and not parsed.username and not parsed.password and parsed.port in (None, 443)
        except ValueError:
            continue
        if not valid or not (host in PROVIDERS or host.endswith('.gumroad.com')):
            continue
        result.append({'id': entry['id'], 'label': LABELS[entry['id']], 'url': url})
        seen.add(entry['id'])
    return result
