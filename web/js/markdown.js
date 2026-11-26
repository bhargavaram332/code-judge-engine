/**
 * Safe zero-dependency Markdown renderer for problem statements.
 * Escapes all raw HTML first to prevent XSS, then converts Markdown syntax.
 */
(function (global) {
  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderInline(text) {
    let s = escapeHtml(text);
    // Inline code
    s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
    // Bold
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    // Italic
    s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    // Links (only http/https)
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    return s;
  }

  function renderMarkdown(markdownText) {
    const raw = String(markdownText || "").replace(/\r\n/g, "\n");
    const lines = raw.split("\n");
    const out = [];
    let inCodeBlock = false;
    let codeLines = [];
    let listType = null; // 'ul' | 'ol'

    function closeList() {
      if (listType) {
        out.push(`</${listType}>`);
        listType = null;
      }
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      if (line.trim().startsWith("```")) {
        closeList();
        if (!inCodeBlock) {
          inCodeBlock = true;
          codeLines = [];
        } else {
          out.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
          inCodeBlock = false;
          codeLines = [];
        }
        continue;
      }

      if (inCodeBlock) {
        codeLines.push(line);
        continue;
      }

      const trimmed = line.trim();
      if (!trimmed) {
        closeList();
        continue;
      }

      // Headings
      const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (headingMatch) {
        closeList();
        const level = headingMatch[1].length;
        out.push(`<h${level}>${renderInline(headingMatch[2])}</h${level}>`);
        continue;
      }

      // Blockquote
      if (trimmed.startsWith("&gt;") || trimmed.startsWith(">")) {
        closeList();
        const quoteBody = trimmed.replace(/^>\s?/, "");
        out.push(`<blockquote>${renderInline(quoteBody)}</blockquote>`);
        continue;
      }

      // Unordered list
      const ulMatch = trimmed.match(/^[-*]\s+(.+)$/);
      if (ulMatch) {
        if (listType !== "ul") {
          closeList();
          listType = "ul";
          out.push("<ul>");
        }
        out.push(`<li>${renderInline(ulMatch[1])}</li>`);
        continue;
      }

      // Ordered list
      const olMatch = trimmed.match(/^\d+\.\s+(.+)$/);
      if (olMatch) {
        if (listType !== "ol") {
          closeList();
          listType = "ol";
          out.push("<ol>");
        }
        out.push(`<li>${renderInline(olMatch[1])}</li>`);
        continue;
      }

      closeList();
      out.push(`<p>${renderInline(trimmed)}</p>`);
    }

    if (inCodeBlock) {
      out.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
    }
    closeList();
    return out.join("\n");
  }

  global.CodeJudgeMarkdown = {
    escapeHtml,
    renderMarkdown,
  };
})(window);
