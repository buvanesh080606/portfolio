/**
 * Portfolio Live Data Sync (assets/portfolio-sync.js)
 * Hydrates index.html from data/portfolio-data.json BEFORE GSAPReady fires
 * so SplitText, Flip, and Engineer Mode stay 100% in sync.
 */
(() => {
  const escapeHtml = (str) =>
    String(str ?? "").replace(/[&<>"']/g, (m) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[m]));

  const safeHref = (url, fallback = "#") => {
    const u = String(url ?? "").trim();
    if (!u) return fallback;
    if (/^(https?:|mailto:|tel:|\/|\.)/i.test(u)) return u;
    return fallback;
  };

  const fetchWithTimeout = (url, ms = 2000) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    return fetch(url, { cache: "no-store", signal: controller.signal })
      .finally(() => clearTimeout(timer));
  };

  const loadPortfolioData = async () => {
    try {
      const res = await fetchWithTimeout("./data/portfolio-data.json", 2200);
      if (res.ok) {
        const json = await res.json();
        if (json && json.hero && Array.isArray(json.projects)) {
          return json;
        }
      }
    } catch {}

    return null;
  };

  const hydratePortfolio = (data) => {
    if (!data) return;
    window.__PORTFOLIO_DATA__ = data;

    // 1. Navbar & Hero
    const hero = data.hero || {};
    const navBrand = document.querySelector(".logo-banner-w a span:first-child");
    if (navBrand && hero.brandName) navBrand.textContent = hero.brandName;

    const navBadge = document.querySelector(".nav-role-badge");
    if (navBadge && hero.roleBadge) navBadge.textContent = hero.roleBadge;

    const emBrand = document.querySelector(".em-brand-title");
    if (emBrand && hero.brandName) emBrand.textContent = hero.brandName;

    const heroSpans = document.querySelectorAll("[data-hero='title'] .main-he-span");
    if (heroSpans.length >= 2) {
      if (hero.headlineLine1) heroSpans[0].textContent = hero.headlineLine1;
      if (hero.headlineLine2) heroSpans[1].textContent = hero.headlineLine2;
    }

    const heroPar = document.querySelector("[data-hero='par']");
    if (heroPar && hero.subtext) heroPar.textContent = hero.subtext;

    const eduLine = document.querySelector(".em-edu-line");
    if (eduLine && hero.eduLine) eduLine.textContent = hero.eduLine;

    const certsPill = document.querySelector(".em-wins-list")?.closest(".em-card")?.querySelector(".em-card-pill");
    if (certsPill && hero.certsBadge) certsPill.textContent = hero.certsBadge;

    // Engineer Mode Stats
    if (Array.isArray(hero.stats) && hero.stats.length) {
      const statsWrap = document.querySelector(".em-core-stats");
      if (statsWrap) {
        const accentMap = { lime: "accent-lime", blue: "accent-blue", yellow: "accent-yellow" };
        statsWrap.innerHTML = hero.stats
          .slice(0, 3)
          .map((st, idx) => {
            const fallbackAcc = idx === 0 ? "accent-lime" : idx === 1 ? "accent-blue" : "accent-yellow";
            const accClass = accentMap[st.accent] || fallbackAcc;
            return `
              <div class="em-stat">
                <div class="em-stat-val ${accClass}">${escapeHtml(st.value)}</div>
                <div class="em-stat-lbl">${escapeHtml(st.label)}</div>
              </div>
            `;
          })
          .join("");
      }
    }

    // 2. Selected Projects Section (ul.flip-list-w)
    if (Array.isArray(data.projects) && data.projects.length) {
      const flipList = document.querySelector("ul.flip-list-w");
      if (flipList) {
        flipList.innerHTML = data.projects
          .map((p, idx) => {
            const num = String(idx + 1).padStart(2, "0");
            const itemClass = idx === 0 ? "flip-item" : `flip-item is-${idx + 1}`;
            const numStyle = `background: ${escapeHtml(p.numBg || "#ffe600")}; color: ${escapeHtml(p.numColor || "#080808")};`;
            const cardStyle = `background: ${escapeHtml(p.gradient || "linear-gradient(135deg, #0b132b 0%, #1d4ed8 100%)")}; color: ${escapeHtml(p.textColor || "#ffffff")};`;
            const titleStyle = `color: ${escapeHtml(p.titleColor || "#ffe600")};`;
            const tagsHtml = (p.tags || [])
              .map((tag) => `<span class="vbr-proj-tag">${escapeHtml(tag)}</span>`)
              .join("");

            return `
              <li>
                <div class="flip-card-container">
                  <div class="${itemClass}">
                    <div class="flip-project-frame">
                      <div class="flip-project-img vbr-proj-card" style="${cardStyle}">
                        <div class="vbr-proj-top">
                          <span class="vbr-proj-num" style="${numStyle}">${num}</span>
                          <span class="vbr-proj-cat">${escapeHtml(p.category || "Project")}</span>
                        </div>
                        <div class="vbr-proj-body">
                          <h3 class="vbr-proj-title" style="${titleStyle}">${escapeHtml(p.title)}</h3>
                          <p class="vbr-proj-sub">${escapeHtml(p.subtitle || "")}</p>
                          <p class="vbr-proj-desc">${escapeHtml(p.description || "")}</p>
                        </div>
                        <div class="vbr-proj-tags">${tagsHtml}</div>
                      </div>
                    </div>
                  </div>
                  <a href="${escapeHtml(safeHref(p.githubUrl, "https://github.com/buvanesh080606"))}" target="_blank" rel="noopener noreferrer" class="flip-visit-btn">
                    <span>${escapeHtml(p.buttonLabel || "View GitHub")}</span>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"></line><polyline points="7 7 17 7 17 17"></polyline></svg>
                  </a>
                </div>
              </li>
            `;
          })
          .join("");
      }

      // 3. Engineer Mode Shipped Systems (up to 4 featured projects)
      const emGrid = document.getElementById("em-projects-grid");
      const featured = data.projects.filter((p) => p.featuredInEngineerMode);
      const emList = (featured.length ? featured : data.projects).slice(0, 4);

      const emMap = {};
      emList.forEach((p) => {
        emMap[p.id] = {
          name: p.title,
          badge: p.category || p.emType || "System",
          role: p.subtitle || p.category || "Full-Stack System",
          desc: p.description || p.emSummary || "",
          pipeline: Array.isArray(p.pipeline) && p.pipeline.length ? p.pipeline : ["Frontend", "Backend", "Database"],
          stack: Array.isArray(p.stackKeys) ? p.stackKeys : [],
          tags: Array.isArray(p.emTags) && p.emTags.length ? p.emTags : (p.tags || []).slice(0, 3)
        };
      });
      window.__EM_PROJECTS_OVERRIDE__ = emMap;

      if (emGrid) {
        emGrid.innerHTML = emList
          .map((p) => `
            <button type="button" class="em-proj-card" data-project="${escapeHtml(p.id)}">
              <div class="em-proj-top">
                <span class="em-proj-name">${escapeHtml(p.shortTitle || p.title)}</span>
                <span class="em-proj-type">${escapeHtml(p.emType || p.category || "App")}</span>
              </div>
              <div class="em-proj-summary">${escapeHtml(p.emSummary || p.description || "")}</div>
            </button>
          `)
          .join("");
      }
    }

    // 4. Services Cards
    if (Array.isArray(data.services)) {
      data.services.forEach((svc, idx) => {
        const card = document.querySelector(`.service-card[data-card="${idx + 1}"]`);
        if (!card) return;
        const pill = card.querySelector(".service-title-pill");
        const desc = card.querySelector(".service-desc");
        if (pill && svc.title) pill.textContent = svc.title;
        if (desc && svc.description) desc.textContent = svc.description;
      });
    }

    // 5. Engineer Mode Awards & Recognition
    if (Array.isArray(data.awards) && data.awards.length) {
      const winsList = document.querySelector(".em-wins-list");
      if (winsList) {
        winsList.innerHTML = data.awards
          .map((aw) => `
            <li>
              <span class="em-win-title">${escapeHtml(aw.icon || "🏆")} ${escapeHtml(aw.title)}</span>
              <span class="em-win-badge">${escapeHtml(aw.badge || "")}</span>
            </li>
          `)
          .join("");
      }
    }

    // 6. Contact & Social Cards
    const c = data.contact || {};
    const socialCards = document.querySelectorAll(".social-cards-list .social-neo-card");
    if (socialCards.length >= 4) {
      const setCard = (card, href, subtitle) => {
        if (!card) return;
        if (href) card.setAttribute("href", href);
        const texts = card.querySelectorAll("div[style*='line-height: 1.2']");
        if (texts.length >= 2 && subtitle) texts[1].textContent = subtitle;
      };
      if (c.email) setCard(socialCards[0], `mailto:${c.email}`, c.email);
      if (c.phone) setCard(socialCards[1], `tel:${c.phone.replace(/\s+/g, "")}`, c.phone);
      if (c.linkedinUrl || c.linkedinLabel) setCard(socialCards[2], safeHref(c.linkedinUrl), c.linkedinLabel);
      if (c.githubUrl || c.githubLabel) setCard(socialCards[3], safeHref(c.githubUrl), c.githubLabel);
    }

    // 7. Dynamic Resume PDF Download Links (cache-busted whenever admin uploads a new resume)
    const resume = data.resume || {};
    const baseHref = safeHref(resume.filePath || "./assets/V_S_Buvanesh_Raj_Resume.pdf", "./assets/V_S_Buvanesh_Raj_Resume.pdf");
    const ver = resume.updatedAt ? encodeURIComponent(resume.updatedAt) : "";
    const resumeHref = ver ? `${baseHref}${baseHref.includes("?") ? "&" : "?"}v=${ver}` : baseHref;
    const downloadName = String(resume.fileName || "V_S_Buvanesh_Raj_Resume.pdf").trim() || "V_S_Buvanesh_Raj_Resume.pdf";

    document.querySelectorAll("[data-resume-download], a[download][href*='Resume.pdf']").forEach((link) => {
      link.setAttribute("href", resumeHref);
      link.setAttribute("download", downloadName);
    });
  };

  window.__portfolioSyncReady = loadPortfolioData().then((data) => {
    hydratePortfolio(data);
    return data;
  });
})();
