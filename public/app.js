/**
 * Reality Check – Idea Validator
 * public/app.js | Frontend logic
 *
 * Calls /api/analyze (POST) on the Node server.
 * All state is local — no global pollution.
 */

const App = (() => {
  'use strict';

  /* ── State ─────────────────────────────────────────── */
  const state = {
    theme:     localStorage.getItem('rc_theme') || 'dark',
    roastMode: false,
    analyzing: false,
    votes:     JSON.parse(localStorage.getItem('rc_votes') || '{"up":0,"down":0}'),
    userVoted: localStorage.getItem('rc_voted') || null,
    history:   JSON.parse(localStorage.getItem('rc_history') || '[]'),
    activeId:  null
  };

  /* ── DOM refs ──────────────────────────────────────── */
  const $ = id => document.getElementById(id);
  const el = {
    html:           document.documentElement,
    body:           document.body,
    themeToggle:    $('themeToggle'),
    roastToggle:    $('roastToggle'),
    ideaInput:      $('ideaInput'),
    charCount:      $('charCount'),
    analyzeBtn:     $('analyzeBtn'),
    errorBanner:    $('errorBanner'),
    errorText:      $('errorText'),
    loadingSection: $('loadingSection'),
    loadingLabel:   $('loadingLabel'),
    resultsSection: $('resultsSection'),
    resetBtn:       $('resetBtn'),
    scoreBadge:     $('scoreBadge'),
    meterFill:      $('meterFill'),
    scoreVerdict:   $('scoreVerdict'),
    scoreCard:      $('scoreCard'),
    marketBody:     $('marketBody'),
    competitorBody: $('competitorBody'),
    monetBody:      $('monetizationBody'),
    audienceBody:   $('audienceBody'),
    risksBody:      $('risksBody'),
    roastCard:        $('roastCard'),
    roastBody:        $('roastBody'),
    roadmapSection:   $('roadmapSection'),
    roadmapTimeline:  $('roadmapTimeline'),
    voteUpBtn:        $('voteUpBtn'),
    voteDownBtn:      $('voteDownBtn'),
    voteFeedback:     $('voteFeedback'),
    feedbackInput:    $('feedbackInput'),
    submitFeedbackBtn: $('submitFeedbackBtn'),
    toast:            $('toast'),
    sidebar:          $('sidebar'),
    sidebarToggle:    $('sidebarToggle'),
    sidebarNewBtn:    $('sidebarNewBtn'),
    historyList:      $('historyList'),
  };

  /* ── Utilities ─────────────────────────────────────── */
  const clamp   = (n, a, b) => Math.min(Math.max(n, a), b);
  const escHTML = str => { const d = document.createElement('div'); d.textContent = str; return d.innerHTML; };
  const debounce = (fn, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  const showToast = (msg, ms = 3000) => {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    setTimeout(() => el.toast.classList.remove('show'), ms);
  };

  const setError = (msg) => {
    if (msg) { el.errorText.textContent = msg; el.errorBanner.hidden = false; }
    else      { el.errorBanner.hidden = true; }
  };

  /* ── Theme ─────────────────────────────────────────── */
  const applyTheme = theme => {
    el.html.setAttribute('data-theme', theme);
    el.themeToggle.querySelector('.theme-icon').textContent = theme === 'dark' ? '☀' : '☾';
    localStorage.setItem('rc_theme', theme);
    state.theme = theme;
  };

  /* ── Roast Mode ────────────────────────────────────── */
  const setRoastMode = active => {
    state.roastMode = active;
    el.roastToggle.setAttribute('aria-checked', String(active));
    el.body.classList.toggle('roast-active', active);
  };

  /* ── Char Count ────────────────────────────────────── */
  const updateCharCount = () => {
    const len = el.ideaInput.value.length;
    el.charCount.textContent = `${len} / 1000`;
    el.charCount.className = 'char-count' + (len > 900 ? ' limit' : len > 700 ? ' warn' : '');
  };

  /* ── Loading ───────────────────────────────────────── */
  const showLoading = () => {
    el.loadingSection.hidden = false;
    el.loadingSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const hideLoading = () => { el.loadingSection.hidden = true; };

  /* ── Render ────────────────────────────────────────── */
  const renderScore = (score, verdict) => {
    const s = clamp(score, 0, 10);
    el.scoreBadge.textContent = `${s}/10`;
    el.scoreVerdict.textContent = verdict;
    el.scoreBadge.style.color = s >= 7 ? 'var(--accent)' : s >= 4 ? 'var(--warning)' : 'var(--danger)';
    el.scoreCard.querySelector('.score-meter').setAttribute('aria-valuenow', s);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      el.meterFill.style.width = `${(s / 10) * 100}%`;
    }));
  };

  const renderMarket = (md) => {
    if (!md) { el.marketBody.textContent = 'No market data.'; return; }
    const pct = clamp(md.percentage || 0, 0, 100);
    el.marketBody.innerHTML = `
      <p style="margin-bottom:.875rem">${escHTML(md.summary || '')}</p>
      <div class="demand-bar-wrap">
        <div class="demand-label-row">
          <span>Demand: <strong>${escHTML(md.level || '')}</strong></span>
          <span>${pct}%</span>
        </div>
        <div class="demand-bar-track">
          <div class="demand-bar-fill" style="width:0%" data-target="${pct}"></div>
        </div>
      </div>`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const fill = el.marketBody.querySelector('.demand-bar-fill');
      if (fill) fill.style.width = `${pct}%`;
    }));
  };

  const renderList = (container, items) => {
    container.innerHTML = '';
    const ul = document.createElement('ul');
    (Array.isArray(items) ? items : [items]).forEach(item => {
      const li = document.createElement('li'); li.textContent = item; ul.appendChild(li);
    });
    container.appendChild(ul);
  };

  const renderTags = (tags) => {
    el.audienceBody.innerHTML = '';
    const wrap = document.createElement('div'); wrap.className = 'tag-list';
    (Array.isArray(tags) ? tags : [tags]).forEach(tag => {
      const s = document.createElement('span'); s.className = 'tag'; s.textContent = tag; wrap.appendChild(s);
    });
    el.audienceBody.appendChild(wrap);
  };

  const renderResults = (data) => {
    renderScore(data.score, data.verdict);
    renderMarket(data.marketDemand || { level: 'N/A', percentage: 0, summary: data.market || '' });
    renderList(el.competitorBody, data.competitors || []);
    renderList(el.monetBody,      data.monetization || []);
    renderTags(data.audience || []);

    el.risksBody.textContent = data.risks || 'No significant risks identified.';
    renderRoadmap(data.roadmap);

    if (state.roastMode && data.roast) {
      el.roastCard.hidden = false;
      el.roastBody.textContent = data.roast;
    } else {
      el.roastCard.hidden = true;
    }

    el.voteUpBtn.textContent   = `👍 Helpful`;
    el.voteDownBtn.textContent = `👎 Not Helpful`;
    renderVoteState();

    el.resultsSection.hidden = false;
    el.resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  /* ── Roadmap ─────────────────────────────────────────── */
  const renderRoadmap = (phases) => {
    if (!Array.isArray(phases) || phases.length === 0) {
      el.roadmapSection.hidden = true;
      return;
    }
    el.roadmapTimeline.innerHTML = '';
    phases.forEach((phase, i) => {
      const div = document.createElement('div');
      div.className = 'roadmap-phase';
      div.style.animationDelay = `${i * 0.1}s`;

      let tasks = phase.tasks || [];
      if (typeof tasks === 'string') {
        tasks = [tasks];
      }
      
      const tasksHTML = tasks.map(t =>
        `<li>${escHTML(t)}</li>`
      ).join('');

      div.innerHTML = `
        <div class="roadmap-dot"></div>
        <div class="roadmap-phase-label">${escHTML(phase.phase)}</div>
        <div class="roadmap-phase-title">${escHTML(phase.title)}</div>
        <ul class="roadmap-tasks">${tasksHTML}</ul>
      `;
      el.roadmapTimeline.appendChild(div);
    });
    el.roadmapSection.hidden = false;
  };

  /* ── History ────────────────────────────────────────── */
  const renderHistory = () => {
    el.historyList.innerHTML = '';
    if (state.history.length === 0) {
      el.historyList.innerHTML = '<div style="padding: 1rem; color: var(--text-muted); font-size: 0.8rem; text-align: center;">No past ideas yet.</div>';
      return;
    }
    state.history.forEach(item => {
      const div = document.createElement('div');
      div.className = `history-item ${item.id === state.activeId ? 'active' : ''}`;
      const textSpan = document.createElement('span');
      textSpan.className = 'history-text';
      textSpan.textContent = item.idea;
      const delBtn = document.createElement('button');
      delBtn.className = 'history-delete';
      delBtn.innerHTML = '✕';
      delBtn.title = 'Delete';
      delBtn.addEventListener('click', (e) => { e.stopPropagation(); deleteHistory(item.id); });
      div.addEventListener('click', () => {
        loadHistory(item);
        if (window.innerWidth <= 768) el.sidebar.classList.remove('open');
      });
      div.appendChild(textSpan);
      div.appendChild(delBtn);
      el.historyList.appendChild(div);
    });
  };

  const loadHistory = (item) => {
    state.activeId = item.id;
    el.ideaInput.value = item.idea;
    updateCharCount();
    renderResults(item.data);
    renderHistory();
  };

  const deleteHistory = (id) => {
    state.history = state.history.filter(i => i.id !== id);
    localStorage.setItem('rc_history', JSON.stringify(state.history));
    if (state.activeId === id) reset();
    renderHistory();
  };

  /* ── Voting ────────────────────────────────────────── */
  const renderVoteState = () => {
    el.voteUpBtn.classList.toggle('voted',   state.userVoted === 'up');
    el.voteDownBtn.classList.toggle('voted', state.userVoted === 'down');
    const total = state.votes.up + state.votes.down;
    el.voteFeedback.textContent = total && state.userVoted
      ? `${Math.round((state.votes.up / total) * 100)}% found this helpful (${total} vote${total !== 1 ? 's' : ''})`
      : '';
  };

  const handleVote = type => {
    if (state.userVoted === type) { state.votes[type]--; state.userVoted = null; }
    else {
      if (state.userVoted) state.votes[state.userVoted]--;
      state.votes[type]++; state.userVoted = type;
    }
    localStorage.setItem('rc_votes', JSON.stringify(state.votes));
    localStorage.setItem('rc_voted', state.userVoted || '');
    renderVoteState();
    showToast(state.userVoted ? '✅ Vote recorded!' : '↩️ Vote removed');
  };

  /* ── Feedback ──────────────────────────────────────── */
  const submitFeedback = async () => {
    const text = el.feedbackInput.value.trim();
    try {
      await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feedback: text, timestamp: new Date().toISOString() }),
      });
      el.feedbackInput.value = '';
      showToast('🙏 Feedback received, thanks!');
    } catch { showToast('⚠ Could not send feedback.'); }
  };

  /* ── Analyze ───────────────────────────────────────── */
  const analyze = async () => {
    if (state.analyzing) return;
    const idea = el.ideaInput.value.trim();

    if (!idea) { setError('Please describe your idea first!'); el.ideaInput.focus(); return; }
    if (idea.length < 10) { setError('Give us a bit more — at least 10 characters.'); el.ideaInput.focus(); return; }

    setError('');
    state.analyzing = true;
    el.analyzeBtn.disabled = true;
    el.resultsSection.hidden = true;
    showLoading();

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea, roastMode: state.roastMode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      
      const id = Date.now().toString();
      state.activeId = id;
      state.history.unshift({ id, idea, data, date: new Date().toISOString() });
      localStorage.setItem('rc_history', JSON.stringify(state.history));
      renderHistory();
      
      hideLoading();
      renderResults(data);
    } catch (err) {
      console.error('Analysis failed:', err);
      hideLoading();
      setError(`Error: ${err.message}`);
    } finally {
      state.analyzing = false;
      el.analyzeBtn.disabled = false;
    }
  };

  /* ── Reset ─────────────────────────────────────────── */
  const reset = () => {
    el.resultsSection.hidden = true;
    el.ideaInput.value = '';
    state.activeId = null;
    updateCharCount();
    setError('');
    renderHistory();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    el.ideaInput.focus();
  };

  /* ── Events ────────────────────────────────────────── */
  const bindEvents = () => {
    el.themeToggle.addEventListener('click', () => applyTheme(state.theme === 'dark' ? 'light' : 'dark'));
    el.roastToggle.addEventListener('click', () => setRoastMode(!state.roastMode));
    el.ideaInput.addEventListener('input', debounce(updateCharCount, 100));
    el.ideaInput.addEventListener('input', () => setError(''));
    el.ideaInput.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); analyze(); }
    });
    el.analyzeBtn.addEventListener('click', analyze);
    el.resetBtn.addEventListener('click', reset);
    el.voteUpBtn.addEventListener('click',   () => handleVote('up'));
    el.voteDownBtn.addEventListener('click', () => handleVote('down'));
    el.submitFeedbackBtn.addEventListener('click', submitFeedback);
    el.sidebarToggle.addEventListener('click', () => el.sidebar.classList.toggle('open'));
    el.sidebarNewBtn.addEventListener('click', () => {
      reset();
      if (window.innerWidth <= 768) el.sidebar.classList.remove('open');
    });
  };

  /* ── Init ──────────────────────────────────────────── */
  const init = () => {
    applyTheme(state.theme);
    bindEvents();
    renderHistory();
    updateCharCount();
    const isMac = navigator.platform?.toLowerCase().includes('mac');
    el.ideaInput.placeholder = `e.g. An app that matches dog owners with freelance dog psychologists...\n\n(${isMac ? '⌘' : 'Ctrl'}+Enter to analyze)`;
  };

  init();
  return { analyze, reset };
})();
