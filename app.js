const PAGE_SIZE = 10;
let pages = [];
let filtered = [];
let currentPage = 1;

const $ = (id) => document.getElementById(id);
const queryInput = $("query");
const resultsEl = $("results");

function normalize(value) {
  return (value || "").toLocaleLowerCase("de")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[§]/g, " paragraph ").replace(/[^\p{L}\p{N}.]+/gu, " ")
    .trim();
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function makeSnippet(text, terms) {
  const lower = text.toLocaleLowerCase("de");
  let at = -1;
  for (const term of terms) {
    const pos = lower.indexOf(term.toLocaleLowerCase("de"));
    if (pos >= 0 && (at < 0 || pos < at)) at = pos;
  }
  if (at < 0) at = 0;
  let start = Math.max(0, at - 105);
  let end = Math.min(text.length, start + 300);
  if (start > 0) start = text.indexOf(" ", start) + 1;
  let snippet = text.slice(start, end).trim();
  if (start > 0) snippet = "… " + snippet;
  if (end < text.length) snippet += " …";
  // Escape first, then highlight only literal user terms.
  let html = escapeHtml(snippet);
  for (const term of [...terms].sort((a,b) => b.length-a.length)) {
    if (term.length < 2) continue;
    const safe = escapeHtml(term).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    html = html.replace(new RegExp(`(${safe})`, "gi"), "<mark>$1</mark>");
  }
  return html;
}
function search() {
  const raw = queryInput.value.trim();
  const terms = normalize(raw).split(/\s+/).filter(Boolean);
  const category = $("category").value;
  currentPage = 1;

  if (!terms.length) {
    filtered = [];
    render();
    return;
  }
  filtered = pages.map(page => {
    const title = normalize(page.title);
    const text = normalize(page.text);
    const cat = normalize(page.category);
    let score = 0;
    for (const term of terms) {
      if (title.includes(term)) score += 12;
      if (cat.includes(term)) score += 5;
      if (text.includes(term)) score += 2;
      // Exact rule/paragraph references get a strong boost.
      if (term.startsWith("5.") && text.includes(term)) score += 10;
    }
    return {...page, score};
  }).filter(p => p.score > 0 && (category === "Alle" || p.category === category))
    .sort((a,b) => b.score - a.score || a.title.localeCompare(b.title, "de"));
  render(terms);
}
function render(terms = normalize(queryInput.value).split(/\s+/).filter(Boolean)) {
  $("resultCount").textContent = filtered.length.toLocaleString("de");
  if (!pages.length) {
    resultsEl.innerHTML = `<div class="empty"><div class="empty-icon">!</div><b>Suchindex nicht gefunden</b><p>Starte in GitHub unter Actions den Workflow „Update Wiki Search Index“.</p></div>`;
    return;
  }
  if (!filtered.length) {
    resultsEl.innerHTML = `<div class="empty"><div class="empty-icon">⌕</div><b>${queryInput.value.trim() ? "Keine Treffer gefunden" : "Was möchtest du wissen?"}</b><p>${queryInput.value.trim() ? "Probiere einen anderen Begriff oder wähle „Alle Bereiche“." : "Gib oben einen Suchbegriff oder eine Paragraphennummer ein."}</p></div>`;
    $("pagination").innerHTML = "";
    return;
  }
  const start = (currentPage - 1) * PAGE_SIZE;
  const chunk = filtered.slice(start, start + PAGE_SIZE);
  resultsEl.innerHTML = chunk.map(p => `
    <article class="result">
      <div class="result-head">
        <h3><a href="${escapeHtml(p.url)}" target="_blank" rel="noopener">${escapeHtml(p.title)}</a></h3>
        <span class="tag">${escapeHtml(p.category || "Wiki")}</span>
      </div>
      <p class="snippet">${makeSnippet(p.text, terms)}</p>
      <div class="result-foot"><span>Relevanz: ${p.score}</span><a href="${escapeHtml(p.url)}" target="_blank" rel="noopener">Originalartikel öffnen ↗</a></div>
    </article>`).join("");
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  $("pagination").innerHTML = totalPages <= 1 ? "" : `
    <button ${currentPage===1?"disabled":""} data-page="${currentPage-1}">←</button>
    <button class="active">${currentPage} / ${totalPages}</button>
    <button ${currentPage===totalPages?"disabled":""} data-page="${currentPage+1}">→</button>`;
  $("pagination").querySelectorAll("button[data-page]").forEach(b => b.addEventListener("click", () => {
    currentPage = Number(b.dataset.page); render(terms); window.scrollTo({top: $("results").offsetTop - 30, behavior:"smooth"});
  }));
}

async function init() {
  try {
    const response = await fetch("./index.json", {cache:"no-store"});
    if (!response.ok) throw new Error("Indexdatei fehlt");
    const data = await response.json();
    pages = Array.isArray(data.pages) ? data.pages : [];
    $("status").textContent = `${pages.length.toLocaleString("de")} Wiki-Artikel · Stand ${data.generated_at ? new Date(data.generated_at).toLocaleDateString("de-DE") : "unbekannt"}`;
    $("resultCount").textContent = "0";
    resultsEl.innerHTML = `<div class="empty"><div class="empty-icon">⌕</div><b>Was möchtest du wissen?</b><p>Suche nach einem Thema, Begriff oder Paragraphen.</p></div>`;
  } catch (error) {
    $("status").textContent = "Suchindex noch nicht erstellt";
    resultsEl.innerHTML = `<div class="empty"><div class="empty-icon">!</div><b>Suchindex fehlt noch</b><p>Starte in GitHub unter Actions den Workflow „Update Wiki Search Index“.</p></div>`;
  }
}
$("searchButton").addEventListener("click", search);
queryInput.addEventListener("keydown", e => { if (e.key === "Enter") search(); });
$("category").addEventListener("change", search);
$("clear").addEventListener("click", () => { queryInput.value = ""; search(); queryInput.focus(); });
document.querySelectorAll(".example").forEach(b => b.addEventListener("click", () => { queryInput.value = b.dataset.query; search(); }));
init();
