/**
 * Shared UI utilities: accessible verdict badges, toast alerts, and code editor helpers.
 */
(function (global) {
  const { escapeHtml } = global.CodeJudgeMarkdown;

  const ICONS = {
    check:
      '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 8.5L6.5 11.5L12.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    cross:
      '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4.5 4.5L11.5 11.5M11.5 4.5L4.5 11.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    clock:
      '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.8"/><path d="M8 4.8V8.2L10.4 9.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    alert:
      '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 2.5L14 13H2L8 2.5Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8 6.5V9.5M8 11.3H8.01" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    code:
      '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M5.5 4.5L2 8L5.5 11.5M10.5 4.5L14 8L10.5 11.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    spinner:
      '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>',
    minus:
      '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 8H12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  };

  function getVerdictMeta(verdict) {
    switch (verdict) {
      case "Accepted":
      case "Solved":
        return { cls: "cj-verdict-accepted", icon: ICONS.check };
      case "Wrong Answer":
        return { cls: "cj-verdict-error", icon: ICONS.cross };
      case "Runtime Error":
      case "Internal Error":
        return { cls: "cj-verdict-error", icon: ICONS.alert };
      case "Syntax Error":
        return { cls: "cj-verdict-error", icon: ICONS.code };
      case "Time Limit Exceeded":
      case "Attempted":
        return { cls: "cj-verdict-warning", icon: ICONS.clock };
      case "Running":
      case "Queued":
      case "Pending":
        return { cls: "cj-verdict-running", icon: ICONS.spinner };
      default:
        return { cls: "cj-verdict-neutral", icon: ICONS.minus };
    }
  }

  function renderVerdictBadge(verdict) {
    const label = verdict || "Pending";
    const meta = getVerdictMeta(label);
    return `<span class="cj-verdict-badge ${meta.cls}">${meta.icon}<span>${escapeHtml(label)}</span></span>`;
  }

  function renderDifficulty(difficulty) {
    const diff = difficulty || "Easy";
    const cls =
      diff === "Easy"
        ? "cj-diff-easy"
        : diff === "Medium"
        ? "cj-diff-medium"
        : "cj-diff-hard";
    return `<span class="cj-diff ${cls}">${escapeHtml(diff)}</span>`;
  }

  function formatTimestamp(isoStr) {
    if (!isoStr) return "—";
    try {
      const d = new Date(isoStr);
      if (Number.isNaN(d.getTime())) return isoStr;
      return d.toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return isoStr;
    }
  }

  function formatJsonValue(val) {
    try {
      return JSON.stringify(val);
    } catch {
      return String(val);
    }
  }

  function showToast(message, variant = "info") {
    const container = document.getElementById("toastContainer");
    if (!container) return;

    const bgClass =
      variant === "success"
        ? "text-bg-success"
        : variant === "danger"
        ? "text-bg-danger"
        : variant === "warning"
        ? "text-bg-warning"
        : "text-bg-dark";

    const toastEl = document.createElement("div");
    toastEl.className = `toast align-items-center ${bgClass} border-0`;
    toastEl.setAttribute("role", "status");
    toastEl.setAttribute("aria-live", "polite");
    toastEl.setAttribute("aria-atomic", "true");
    toastEl.innerHTML = `
      <div class="d-flex">
        <div class="toast-body">${escapeHtml(message)}</div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close notification"></button>
      </div>
    `;
    container.appendChild(toastEl);

    if (global.bootstrap && global.bootstrap.Toast) {
      const toast = new global.bootstrap.Toast(toastEl, { delay: 3400 });
      toastEl.addEventListener("hidden.bs.toast", () => toastEl.remove());
      toast.show();
    } else {
      setTimeout(() => toastEl.remove(), 3400);
    }
  }

  function attachCodeEditorBehavior(textareaEl, gutterEl) {
    if (!textareaEl || !gutterEl) return;

    function updateLineNumbers() {
      const lineCount = Math.max(1, textareaEl.value.split("\n").length);
      const nums = [];
      for (let i = 1; i <= lineCount; i++) {
        nums.push(String(i));
      }
      gutterEl.textContent = nums.join("\n");
    }

    textareaEl.addEventListener("input", updateLineNumbers);
    textareaEl.addEventListener("scroll", () => {
      gutterEl.scrollTop = textareaEl.scrollTop;
    });

    textareaEl.addEventListener("keydown", (e) => {
      if (e.key === "Tab") {
        e.preventDefault();
        const start = textareaEl.selectionStart;
        const end = textareaEl.selectionEnd;
        const val = textareaEl.value;

        if (e.shiftKey) {
          const lineStart = val.lastIndexOf("\n", start - 1) + 1;
          if (val.slice(lineStart, lineStart + 4) === "    ") {
            textareaEl.value = val.slice(0, lineStart) + val.slice(lineStart + 4);
            textareaEl.selectionStart = Math.max(lineStart, start - 4);
            textareaEl.selectionEnd = Math.max(lineStart, end - 4);
          }
        } else {
          textareaEl.value = val.slice(0, start) + "    " + val.slice(end);
          textareaEl.selectionStart = textareaEl.selectionEnd = start + 4;
        }
        updateLineNumbers();
        return;
      }

      if (e.key === "Enter") {
        const start = textareaEl.selectionStart;
        const val = textareaEl.value;
        const lineStart = val.lastIndexOf("\n", start - 1) + 1;
        const currentLine = val.slice(lineStart, start);
        const indentMatch = currentLine.match(/^(\s*)/);
        let indent = indentMatch ? indentMatch[1] : "";
        if (currentLine.trimEnd().endsWith(":")) {
          indent += "    ";
        }
        if (indent) {
          e.preventDefault();
          const insert = "\n" + indent;
          textareaEl.value = val.slice(0, start) + insert + val.slice(textareaEl.selectionEnd);
          textareaEl.selectionStart = textareaEl.selectionEnd = start + insert.length;
          updateLineNumbers();
        }
      }
    });

    updateLineNumbers();
    return updateLineNumbers;
  }

  global.CodeJudgeUI = {
    renderVerdictBadge,
    renderDifficulty,
    formatTimestamp,
    formatJsonValue,
    showToast,
    attachCodeEditorBehavior,
  };
})(window);
