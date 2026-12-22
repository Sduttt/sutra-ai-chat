from ddgs import DDGS
from langchain_core.tools import tool

@tool
def web_search(query: str) -> str:
    """Search the web for recent events, updates, live facts and up-to-date informations."""
    try:
        results= list(DDGS().text(query, max_results=5))
        if not results:
            "No relevant web search result found."

        formatted=[]
        
        for r in results:
            title=r.get("title", "No title")
            href=r.get("href", "")
            body=r.get("body", "")
            formatted.append(f"Title: {title} \nSummary: {body} \nURL: {href}")
        
        return "\n\n".join(formatted)

    except Exception as esc:
        return f"Web Search failed: {esc}"
