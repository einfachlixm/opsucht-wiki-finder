#!/usr/bin/env python3
"""Build a local JSON search index from publicly accessible OPSUCHT Wiki pages."""
from __future__ import annotations

import json
import re
import time
from collections import deque
from urllib.parse import urljoin, urlparse, urldefrag
from urllib.robotparser import RobotFileParser

import requests
from bs4 import BeautifulSoup

BASE = "https://wiki.opsucht.net"
START_URL = BASE + "/uebersicht/"
OUTPUT = "docs/index.json"
MAX_PAGES = 1200
DELAY_SECONDS = 0.45
USER_AGENT = "OPSUCHT-Wiki-Finder/1.0 (polite public wiki indexer)"
SKIP_EXTENSIONS = (".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".pdf", ".zip", ".css", ".js")

session = requests.Session()
session.headers.update({"User-Agent": USER_AGENT})
robots = RobotFileParser()
robots.set_url(BASE + "/robots.txt")
try:
    robots.read()
except Exception:
    print("WARN: robots.txt konnte nicht gelesen werden; Crawl wird vorsichtshalber abgebrochen.")
    raise SystemExit(1)


def canonical(url: str) -> str | None:
    url = urldefrag(url)[0]
    p = urlparse(url)
    if p.scheme not in ("http", "https") or p.netloc.lower() != "wiki.opsucht.net":
        return None
    if p.path.lower().endswith(SKIP_EXTENSIONS):
        return None
    if any(x in p.path.lower() for x in ("/wp-admin", "/login", "/search", "/tag/", "/author/")):
        return None
    # Keep query-free canonical article URLs.
    return p.scheme + "://" + p.netloc + (p.path or "/")


def category_for(url: str, title: str) -> str:
    s = (url + " " + title).lower()
    if "regelwerk" in s:
        return "Regelwerk"
    if any(x in s for x in ("job", "angler", "builder", "farmer", "gräber", "holzfäller", "jäger", "minenarbeiter")):
        return "Jobs"
    if any(x in s for x in ("wirtschaft", "auktion", "bank", "immobilien", "marktplatz", "shopkisten", "tresor", "wertstoff")):
        return "Wirtschaft"
    if any(x in s for x in ("discord", "teamspeak", "clan", "freunde", "affiliate", "community")):
        return "Community"
    if any(x in s for x in ("welt", "citybuild", "plot", "farmwelt", "redstone", "luxury", "warp")):
        return "Welten"
    if any(x in s for x in ("shop", "kisten", "kristalle", "ränge", "treuepunkte")):
        return "Shop"
    if any(x in s for x in ("achievement", "belohnung", "op-pass", "booster", "perk", "sammlung", "pet")):
        return "Features"
    return "Wiki"


def clean_text(soup: BeautifulSoup) -> str:
    for node in soup.select("script, style, nav, header, footer, aside, form, noscript"):
        node.decompose()
    main = soup.select_one("main") or soup.select_one("article") or soup.select_one(".content") or soup.body or soup
    text = main.get_text(" ", strip=True)
    return re.sub(r"\s+", " ", text).strip()


def main():
    queue = deque([START_URL])
    seen = set()
    pages = []
    while queue and len(seen) < MAX_PAGES:
        url = canonical(queue.popleft())
        if not url or url in seen:
            continue
        seen.add(url)
        if not robots.can_fetch(USER_AGENT, url):
            print("robots.txt disallows:", url)
            continue
        try:
            response = session.get(url, timeout=25)
            if response.status_code != 200 or "text/html" not in response.headers.get("content-type", ""):
                continue
            response.encoding = response.apparent_encoding
            soup = BeautifulSoup(response.text, "html.parser")
            title_node = soup.find("h1") or soup.find("title")
            title = title_node.get_text(" ", strip=True) if title_node else urlparse(url).path.strip("/") or "Wiki"
            body = clean_text(soup)
            if len(body) >= 80:
                pages.append({
                    "title": title[:240],
                    "url": url,
                    "category": category_for(url, title),
                    "text": body[:30000]
                })
            for a in soup.select("a[href]"):
                nxt = canonical(urljoin(url, a.get("href", "")))
                if nxt and nxt not in seen:
                    queue.append(nxt)
            print(f"[{len(seen)}] {title}")
        except requests.RequestException as exc:
            print("WARN:", url, exc)
        time.sleep(DELAY_SECONDS)

    if not pages:
        raise SystemExit("Keine Wiki-Seiten erfasst. Bitte robots.txt, Verbindung und Wiki-Struktur prüfen.")
    import os
    os.makedirs("docs", exist_ok=True)
    with open(OUTPUT, "w", encoding="utf-8") as f:
        json.dump({"source": BASE, "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                   "page_count": len(pages), "pages": pages}, f, ensure_ascii=False)
    print(f"Fertig: {len(pages)} Seiten in {OUTPUT}")


if __name__ == "__main__":
    main()
