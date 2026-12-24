from ddgs import DDGS
from langchain_core.tools import tool
import trafilatura
import httpx
from contextvars import ContextVar
from urllib.parse import urlparse
import socket
import ipaddress

MAX_FETCHES_PER_TURN = 2
MAX_CHARS = 3500




# Stored in a mutable dict so updates made inside LangGraph's sync tool threadpool
# persist for the entire turn while staying isolated per concurrent request.
_turn_state: ContextVar[dict | None] = ContextVar("turn_state", default=None)


def reset_turn_fetch_state() -> None:
    _turn_state.set({"count": 0, "allowed_urls": set()})


def _get_turn_state() -> dict:
    state = _turn_state.get()
    if state is None:
        state = {"count": 0, "allowed_urls": set()}
        _turn_state.set(state)
    return state

def _is_safe_public_url(url: str) -> bool:
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        return False
    try:
        infos = socket.getaddrinfo(parsed.hostname, None)
        for info in infos:
            ip = ipaddress.ip_address(info[4][0])
            if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
                return False
        return True
    except Exception:
        return False


@tool
def web_search(query: str) -> str:
    """Search the web for recent events, updates, live facts and up-to-date informations."""
    try:
        results = list(DDGS().text(query, max_results=5))
        if not results:
            return "No relevant web search result found."

        allowed = _get_turn_state()["allowed_urls"]
        formatted = []

        for r in results:
            title = r.get("title", "No title")
            href = r.get("href", "").strip()
            body = r.get("body", "")
            if href:
                allowed.add(href)
            formatted.append(f"Title: {title}\nSummary: {body}\nURL: {href}")

        return "\n\n".join(formatted)

    except Exception as esc:
        return f"Web Search failed: {esc}"
    

@tool
def fetch_webpage(url: str) -> str:
    """Visit and read the main text of a URL returned by web_search. Max 2 pages per turn."""
    state = _get_turn_state()
    if state["count"] >= MAX_FETCHES_PER_TURN:
        return "Page fetch limit reached (max 2 pages per turn). Answer using the information already gathered."

    clean_url = url.strip()
    if clean_url not in state["allowed_urls"]:
        return "URL not allowed. Only fetch an exact URL returned by web_search in this turn."

    if not _is_safe_public_url(clean_url):
        return "Blocked unsafe or non-public URL. Try the next URL from web_search."

    # Count every attempt so blocked/broken pages still respect max 2
    state["count"] += 1

    try:
        with httpx.Client(
            timeout=7.0,
            follow_redirects=True,
            headers={"User-Agent": "Mozilla/5.0 (compatible; SutraBot/1.0)"},
        ) as client:
            resp = client.get(clean_url)
            if resp.status_code != 200:
                return f"Could not fetch page (HTTP {resp.status_code}). Try the next preferred URL from web_search."
            content_type = resp.headers.get("content-type", "")
            if "html" not in content_type and "text/plain" not in content_type:
                return "Unsupported page type (not HTML/text). Try the next preferred URL."
            raw_html = resp.text[:1_500_000]
    except Exception as exc:
        return f"Failed to fetch page: {exc}. Try the next preferred URL."

    extracted = trafilatura.extract(
        raw_html,
        include_comments=False,
        include_tables=True,
        favor_recall=True,
    )
    if not extracted or not extracted.strip():
        return "No readable article text found (site may require JavaScript). Try the next preferred URL."

    meta = trafilatura.extract_metadata(raw_html)
    title = meta.title if meta and meta.title else clean_url
    snippet = extracted.strip()[:MAX_CHARS]
    if len(extracted.strip()) > MAX_CHARS:
        snippet += "\n...[truncated]"

    # Matches your existing _extract_sources() regex format!
    return f"Title: {title}\nURL: {clean_url}\nContent:\n{snippet}"