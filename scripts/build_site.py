#!/usr/bin/env python3
"""Build a minimal GitHub Pages artifact and the standalone offline speech file."""

from __future__ import annotations

import argparse
import html
import json
import re
import shutil
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "_site"
SPEECH_FILENAME = "tekst-vystupleniya.html"
ENTRY_FILES = (
    "index.html",
    "quest.html",
    SPEECH_FILENAME,
    "manifest.webmanifest",
    "sw.js",
    "styles.css",
    "app.js",
    "deck-data.js",
    "speaker-notes.js",
    "globe.js",
)
ICON_FILES = (
    "icons/apple-touch-icon.png",
    "icons/icon-192.png",
    "icons/icon-512.png",
)
ASSET_RE = re.compile(
    r"(?<![A-Za-z0-9_.-])((?:images|audio|vendor|icons)/[A-Za-z0-9_./-]+\.(?:jpg|jpeg|png|webp|mp3|js|txt))"
)


class SlideMetaParser(HTMLParser):
    """Collect ordered (layout, title) pairs from presentation slide sections."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.slides: list[tuple[str, str]] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag != "section":
            return
        values = dict(attrs)
        classes = (values.get("class") or "").split()
        if "slide" not in classes:
            return
        layout = values.get("data-layout")
        title = values.get("data-title")
        if layout and title:
            self.slides.append((layout, title))


def _strip_js_comments(text: str) -> str:
    """Remove // and /* */ comments while preserving double-quoted JS strings."""
    result: list[str] = []
    i = 0
    length = len(text)
    in_string = False
    while i < length:
        char = text[i]
        if in_string:
            result.append(char)
            if char == "\\" and i + 1 < length:
                result.append(text[i + 1])
                i += 2
                continue
            if char == '"':
                in_string = False
            i += 1
            continue
        if char == '"':
            in_string = True
            result.append(char)
            i += 1
        elif char == "/" and i + 1 < length and text[i + 1] == "/":
            i += 2
            while i < length and text[i] != "\n":
                i += 1
        elif char == "/" and i + 1 < length and text[i + 1] == "*":
            i += 2
            while i + 1 < length and not (text[i] == "*" and text[i + 1] == "/"):
                i += 1
            i += 2
        else:
            result.append(char)
            i += 1
    return "".join(result)


def parse_speaker_notes(source: str) -> dict[str, dict[str, object]]:
    """Parse the plain exported object literal from speaker-notes.js as JSON."""
    cleaned = _strip_js_comments(source)
    match = re.search(
        r"export\s+const\s+speakerNotes\s*=\s*(\{.*\})\s*;?\s*$",
        cleaned,
        re.DOTALL,
    )
    if not match:
        raise ValueError("Could not find `export const speakerNotes = { ... }`")
    body = match.group(1)

    # Quote bare JS identifier keys outside double-quoted strings.
    out: list[str] = []
    i = 0
    length = len(body)
    in_string = False
    while i < length:
        char = body[i]
        if in_string:
            out.append(char)
            if char == "\\" and i + 1 < length:
                out.append(body[i + 1])
                i += 2
                continue
            if char == '"':
                in_string = False
            i += 1
            continue
        if char == '"':
            in_string = True
            out.append(char)
            i += 1
            continue
        if char.isalpha() or char in "_$":
            end = i + 1
            while end < length and (body[end].isalnum() or body[end] in "_$"):
                end += 1
            token = body[i:end]
            probe = end
            while probe < length and body[probe].isspace():
                probe += 1
            if probe < length and body[probe] == ":":
                out.append(f'"{token}"')
            else:
                out.append(token)
            i = end
            continue
        out.append(char)
        i += 1

    normalized = re.sub(r",\s*([}\]])", r"\1", "".join(out))
    data = json.loads(normalized)
    if not isinstance(data, dict):
        raise TypeError("speakerNotes must parse to an object")
    return data


def render_speech_html(root: Path = ROOT) -> str:
    """Render a fully self-contained offline HTML copy of the speech text."""
    quest_html = (root / "quest.html").read_text(encoding="utf-8")
    notes_js = (root / "speaker-notes.js").read_text(encoding="utf-8")
    version = json.loads((root / "package.json").read_text(encoding="utf-8"))["version"]

    parser = SlideMetaParser()
    parser.feed(quest_html)
    notes = parse_speaker_notes(notes_js)

    if not parser.slides:
        raise ValueError("No slides found in quest.html")

    missing = [layout for layout, _ in parser.slides if layout not in notes]
    if missing:
        raise ValueError(f"Missing speaker notes for layouts: {', '.join(missing)}")

    total = len(parser.slides)
    toc_items: list[str] = []
    sections: list[str] = []

    for index, (layout, title) in enumerate(parser.slides, start=1):
        entry = notes[layout]
        paragraphs = entry.get("paragraphs") or []
        blocks = entry.get("blocks") or []
        escaped_title = html.escape(title)
        escaped_layout = html.escape(layout)
        toc_items.append(
            f'<a class="toc-link" href="#slide-{index}" '
            f'aria-label="Слайд {index}: {escaped_title}">{index}</a>'
        )
        parts = [
            (
                f'<article class="slide-note" id="slide-{index}" '
                f'data-layout="{escaped_layout}">'
            ),
            f'<p class="slide-step">Слайд {index} из {total}</p>',
            f"<h2>{escaped_title}</h2>",
        ]
        for paragraph in paragraphs:
            parts.append(f"<p>{html.escape(str(paragraph))}</p>")
        for block in blocks:
            block_title = html.escape(str(block["title"]))
            block_text = html.escape(str(block["text"]))
            parts.append(
                f'<section class="note-block"><h3>{block_title}</h3>'
                f"<p>{block_text}</p></section>"
            )
        parts.append("</article>")
        sections.append("\n".join(parts))

    toc_html = "\n".join(toc_items)
    body_html = "\n".join(sections)
    safe_version = html.escape(version)

    return f"""<!doctype html>
<html lang="ru">
  <head>
    <meta charset="utf-8" />
    <meta
      name="viewport"
      content="width=device-width,initial-scale=1,viewport-fit=cover"
    />
    <meta name="theme-color" content="#0f1c27" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="Текст выступления" />
    <title>Текст выступления — Волшебное путешествие</title>
    <style>
      :root {{
        color-scheme: dark;
        --bg: #0c151d;
        --surface: #132230;
        --surface-soft: #ffffff0a;
        --ink: #f4f1e6;
        --muted: #b8c4ce;
        --accent: #e3b96f;
        --line: #ffffff24;
        --note-size: 20px;
      }}
      :root[data-theme="light"] {{
        color-scheme: light;
        --bg: #f8f5ed;
        --surface: #fffefa;
        --surface-soft: #20344b0a;
        --ink: #1a2734;
        --muted: #4b5c6e;
        --accent: #8f6219;
        --line: #20344b26;
      }}
      * {{
        box-sizing: border-box;
      }}
      html {{
        scroll-behavior: smooth;
        -webkit-text-size-adjust: 100%;
      }}
      body {{
        margin: 0;
        min-height: 100svh;
        background: var(--bg);
        color: var(--ink);
        font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter",
          "Segoe UI", Roboto, Arial, sans-serif;
        line-height: 1.55;
      }}
      .topbar {{
        position: sticky;
        top: 0;
        z-index: 10;
        background: var(--bg);
        border-bottom: 1px solid var(--line);
        padding: calc(env(safe-area-inset-top, 0px) + 10px)
          max(16px, env(safe-area-inset-right, 0px)) 10px
          max(16px, env(safe-area-inset-left, 0px));
      }}
      .topbar-inner {{
        max-width: 760px;
        margin: 0 auto;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
      }}
      .back-link,
      .tool-btn {{
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 44px;
        padding: 0 13px;
        border: 1px solid var(--line);
        border-radius: 999px;
        background: var(--surface);
        color: var(--ink);
        font: inherit;
        font-size: 14px;
        font-weight: 700;
        text-decoration: none;
        cursor: pointer;
        touch-action: manipulation;
        white-space: nowrap;
      }}
      .tool-btn[aria-pressed="true"] {{
        border-color: var(--accent);
        color: var(--accent);
      }}
      .spacer {{
        flex: 1 1 auto;
      }}
      .font-group {{
        display: inline-flex;
        gap: 6px;
      }}
      .font-group .tool-btn {{
        min-width: 46px;
        padding: 0 10px;
      }}
      .page {{
        max-width: 760px;
        margin: 0 auto;
        padding: 18px max(16px, env(safe-area-inset-right, 0px))
          calc(env(safe-area-inset-bottom, 0px) + 40px)
          max(16px, env(safe-area-inset-left, 0px));
      }}
      .intro {{
        margin: 0 0 16px;
      }}
      .eyebrow {{
        margin: 0 0 4px;
        color: var(--accent);
        font-size: 12px;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }}
      h1 {{
        margin: 0 0 6px;
        font-size: clamp(24px, 6.2vw, 34px);
        line-height: 1.18;
      }}
      .meta {{
        margin: 0;
        color: var(--muted);
        font-size: 14px;
      }}
      .toc {{
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin: 0 0 22px;
      }}
      .toc-link {{
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 44px;
        min-height: 44px;
        padding: 0 10px;
        border: 1px solid var(--line);
        border-radius: 12px;
        background: var(--surface);
        color: var(--ink);
        font-size: 15px;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        text-decoration: none;
      }}
      .slide-note {{
        scroll-margin-top: 86px;
        margin: 0 0 16px;
        padding: 18px 18px 20px;
        border: 1px solid var(--line);
        border-radius: 18px;
        background: var(--surface);
        font-size: var(--note-size);
        line-height: 1.62;
        overflow-wrap: break-word;
      }}
      .slide-step {{
        margin: 0 0 4px;
        color: var(--accent);
        font-size: 12px;
        font-weight: 800;
        letter-spacing: 0.07em;
        text-transform: uppercase;
      }}
      .slide-note h2 {{
        margin: 0 0 12px;
        font-size: clamp(20px, 5vw, 25px);
        line-height: 1.24;
      }}
      .slide-note p {{
        margin: 0 0 0.78em;
      }}
      .slide-note p:last-child {{
        margin-bottom: 0;
      }}
      .note-block {{
        margin: 12px 0 0;
        padding: 12px 14px;
        border: 1px solid var(--line);
        border-left: 3px solid var(--accent);
        border-radius: 12px;
        background: var(--surface-soft);
      }}
      .note-block h3 {{
        margin: 0 0 4px;
        color: var(--accent);
        font-size: 0.72em;
        font-weight: 800;
        letter-spacing: 0.06em;
        text-transform: uppercase;
      }}
      .note-block p {{
        margin: 0;
      }}
      .status-toast {{
        position: fixed;
        left: 50%;
        bottom: calc(env(safe-area-inset-bottom, 0px) + 18px);
        transform: translateX(-50%);
        padding: 10px 16px;
        border-radius: 999px;
        background: var(--ink);
        color: var(--bg);
        font-size: 14px;
        font-weight: 700;
        box-shadow: 0 8px 24px #00000055;
        z-index: 20;
      }}
      .status-toast[hidden] {{
        display: none;
      }}
      @media print {{
        :root,
        :root[data-theme="light"] {{
          --bg: #ffffff;
          --surface: #ffffff;
          --surface-soft: #f6f6f6;
          --ink: #000000;
          --muted: #333333;
          --accent: #000000;
          --line: #cccccc;
        }}
        .topbar,
        .toc,
        .status-toast {{
          display: none !important;
        }}
        .slide-note {{
          break-inside: avoid;
          border: 1px solid #cccccc;
          font-size: 13pt;
          padding: 12pt;
          margin: 0 0 10pt;
        }}
      }}
    </style>
  </head>
  <body>
    <header class="topbar">
      <div class="topbar-inner">
        <a class="back-link" id="backLink" href="quest.html">‹ К слайдам</a>
        <div class="spacer"></div>
        <div class="font-group" role="group" aria-label="Размер текста">
          <button class="tool-btn" id="fontSmaller" type="button" aria-label="Уменьшить текст">A−</button>
          <button class="tool-btn" id="fontLarger" type="button" aria-label="Увеличить текст">A+</button>
        </div>
        <button class="tool-btn" id="themeToggle" type="button" aria-pressed="false">Светлая</button>
        <button class="tool-btn" id="copyAll" type="button">Копировать</button>
        <button class="tool-btn" id="printPage" type="button">Печать</button>
      </div>
    </header>
    <main class="page">
      <header class="intro">
        <p class="eyebrow">Офлайн-версия для телефона · v{safe_version}</p>
        <h1>Текст выступления</h1>
        <p class="meta">«Волшебное путешествие» · {total} слайдов · работает без интернета</p>
      </header>
      <nav class="toc" aria-label="Быстрый переход к слайду">
        {toc_html}
      </nav>
      <div id="speechContent">
        {body_html}
      </div>
    </main>
    <div class="status-toast" id="toast" role="status" aria-live="polite" hidden></div>
    <script>
      (function () {{
        var FONT_KEY = "presentation-notes-font-size";
        var THEME_KEY = "speech-page-theme";
        var MIN = 16;
        var MAX = 30;
        var size = 20;
        var root = document.documentElement;
        var backLink = document.getElementById("backLink");
        var smaller = document.getElementById("fontSmaller");
        var larger = document.getElementById("fontLarger");
        var themeBtn = document.getElementById("themeToggle");
        var copyBtn = document.getElementById("copyAll");
        var printBtn = document.getElementById("printPage");
        var toast = document.getElementById("toast");
        var toastTimer = null;

        if (location.protocol === "file:" && backLink) {{
          backLink.hidden = true;
        }}

        function showToast(text) {{
          toast.textContent = text;
          toast.hidden = false;
          if (toastTimer) clearTimeout(toastTimer);
          toastTimer = setTimeout(function () {{
            toast.hidden = true;
          }}, 2200);
        }}

        function applySize(next) {{
          size = Math.min(MAX, Math.max(MIN, next));
          root.style.setProperty("--note-size", size + "px");
          smaller.disabled = size <= MIN;
          larger.disabled = size >= MAX;
          try {{
            localStorage.setItem(FONT_KEY, String(size));
          }} catch (e) {{}}
        }}

        try {{
          var savedSize = Number(localStorage.getItem(FONT_KEY));
          if (isFinite(savedSize) && savedSize > 0) size = savedSize;
        }} catch (e) {{}}
        applySize(size);

        smaller.addEventListener("click", function () {{ applySize(size - 2); }});
        larger.addEventListener("click", function () {{ applySize(size + 2); }});

        function applyTheme(theme) {{
          var isLight = theme === "light";
          if (isLight) root.setAttribute("data-theme", "light");
          else root.removeAttribute("data-theme");
          themeBtn.textContent = isLight ? "Тёмная" : "Светлая";
          themeBtn.setAttribute("aria-pressed", String(isLight));
          try {{
            localStorage.setItem(THEME_KEY, isLight ? "light" : "dark");
          }} catch (e) {{}}
        }}

        var savedTheme = "dark";
        try {{
          savedTheme = localStorage.getItem(THEME_KEY) || "dark";
        }} catch (e) {{}}
        applyTheme(savedTheme);

        themeBtn.addEventListener("click", function () {{
          applyTheme(root.getAttribute("data-theme") === "light" ? "dark" : "light");
        }});

        function collectPlainText() {{
          var cards = document.querySelectorAll(".slide-note");
          var out = [];
          for (var i = 0; i < cards.length; i += 1) {{
            var card = cards[i];
            var lines = [];
            var step = card.querySelector(".slide-step");
            var heading = card.querySelector("h2");
            if (step && heading) lines.push(step.textContent + " — " + heading.textContent);
            var paras = card.querySelectorAll(":scope > p:not(.slide-step)");
            for (var p = 0; p < paras.length; p += 1) {{
              lines.push(paras[p].textContent);
            }}
            var blocks = card.querySelectorAll(".note-block");
            for (var b = 0; b < blocks.length; b += 1) {{
              var bh = blocks[b].querySelector("h3");
              var bp = blocks[b].querySelector("p");
              lines.push((bh ? bh.textContent + ": " : "") + (bp ? bp.textContent : ""));
            }}
            out.push(lines.join("\\n"));
          }}
          return out.join("\\n\\n");
        }}

        copyBtn.addEventListener("click", function () {{
          var text = collectPlainText();
          if (navigator.clipboard && navigator.clipboard.writeText) {{
            navigator.clipboard.writeText(text).then(
              function () {{ showToast("Текст скопирован"); }},
              function () {{ showToast("Не удалось скопировать"); }}
            );
            return;
          }}
          var area = document.createElement("textarea");
          area.value = text;
          area.style.position = "fixed";
          area.style.opacity = "0";
          document.body.appendChild(area);
          area.select();
          try {{
            document.execCommand("copy");
            showToast("Текст скопирован");
          }} catch (e) {{
            showToast("Не удалось скопировать");
          }}
          document.body.removeChild(area);
        }});

        printBtn.addEventListener("click", function () {{
          window.print();
        }});

        if ("wakeLock" in navigator) {{
          var lock = null;
          function requestLock() {{
            if (lock || document.visibilityState !== "visible") return;
            navigator.wakeLock.request("screen").then(function (wl) {{
              lock = wl;
              wl.addEventListener("release", function () {{ lock = null; }});
            }}).catch(function () {{}});
          }}
          requestLock();
          document.addEventListener("visibilitychange", requestLock);
        }}
      }})();
    </script>
  </body>
</html>
"""


def write_speech_html(root: Path = ROOT) -> Path:
    target = root / SPEECH_FILENAME
    target.write_text(render_speech_html(root), encoding="utf-8")
    return target


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--write-speech",
        action="store_true",
        help=f"Regenerate {SPEECH_FILENAME} in the repository root and exit.",
    )
    args = parser.parse_args()

    if args.write_speech:
        target = write_speech_html(ROOT)
        print(f"Wrote {target.relative_to(ROOT)}.")
        return

    sources = [ROOT / name for name in ENTRY_FILES]
    missing_sources = [path.name for path in sources if not path.is_file()]
    if missing_sources:
        raise SystemExit(f"Missing site source files: {', '.join(missing_sources)}")

    source_text = "\n".join(path.read_text(encoding="utf-8") for path in sources)
    media = set(ASSET_RE.findall(source_text))
    missing_media = sorted(path for path in media if not (ROOT / path).is_file())
    if missing_media:
        raise SystemExit(f"Missing referenced assets: {', '.join(missing_media)}")

    # Narration filenames are generated from slide numbers at runtime.
    audio = {f"audio/narration-{number:02}.mp3" for number in range(1, 14)}
    missing_audio = sorted(path for path in audio if not (ROOT / path).is_file())
    if missing_audio:
        raise SystemExit(f"Missing generated audio assets: {', '.join(missing_audio)}")

    icons = set(ICON_FILES)
    missing_icons = sorted(path for path in icons if not (ROOT / path).is_file())
    if missing_icons:
        raise SystemExit(f"Missing PWA icons: {', '.join(missing_icons)}")

    if OUTPUT.exists():
        shutil.rmtree(OUTPUT)
    OUTPUT.mkdir(parents=True)
    for source in sources:
        if source.name == SPEECH_FILENAME:
            (OUTPUT / SPEECH_FILENAME).write_text(
                render_speech_html(ROOT), encoding="utf-8"
            )
        else:
            shutil.copy2(source, OUTPUT / source.name)

    for relative in sorted(media | audio | icons):
        source = ROOT / relative
        target = OUTPUT / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, target)

    # Vendor modules import one another by relative path; include the complete vendor set.
    shutil.copytree(ROOT / "vendor", OUTPUT / "vendor", dirs_exist_ok=True)
    total_bytes = sum(
        path.stat().st_size for path in OUTPUT.rglob("*") if path.is_file()
    )
    print(
        f"Built {OUTPUT.relative_to(ROOT)} with referenced media and "
        f"{total_bytes / 1_048_576:.2f} MiB total."
    )


if __name__ == "__main__":
    main()
