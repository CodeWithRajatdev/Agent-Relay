/* ==========================================================================
   AGENT RELAY (PS-05) — NEO-BRUTALIST GSAP 3.15.1 + LIVE CONTROL PLANE
   ========================================================================== */

(() => {
  'use strict';

  const state = {
    space: 'team_relay',
    live: null,
    editingId: null,
    activeFilter: 'all',
    toastTimer: null,
    refreshTimer: null,
    mm: null,
    syncing: false,
    lastFocused: null,
    counters: new Map(),
  };

  function refreshScrollTrigger() {
    if (!window.ScrollTrigger) return;
    clearTimeout(state.refreshTimer);
    state.refreshTimer = setTimeout(() => {
      window.ScrollTrigger.refresh();
    }, 120);
  }

  function animateCounter(el, targetNum, formatFn = (n) => String(n)) {
    if (!el) return;
    const key = el.id || el;
    const num = Number(targetNum);
    if (!Number.isFinite(num)) {
      el.textContent = formatFn(targetNum);
      return;
    }

    const prev = state.counters.get(key);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduced || !window.gsap || !window.ScrollTrigger) {
      if (prev?.tween) prev.tween.kill();
      state.counters.delete(key);
      el.textContent = formatFn(num);
      return;
    }

    // Already animated once on scroll: update directly to latest live value
    if (prev && prev.triggered) {
      el.textContent = formatFn(num);
      return;
    }

    // Cancel any un-triggered stale tween before creating a fresh one
    if (prev && prev.tween) {
      prev.tween.scrollTrigger?.kill();
      prev.tween.kill();
      state.counters.delete(key);
    }

    if (num === 0) {
      el.textContent = formatFn(0);
      return;
    }

    const entry = { tween: null, triggered: false };
    const obj = { val: 0 };
    entry.tween = window.gsap.to(obj, {
      val: num,
      duration: 0.75,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: el,
        start: 'top 92%',
        once: true,
      },
      onStart: () => {
        entry.triggered = true;
      },
      onUpdate: () => {
        el.textContent = formatFn(Math.round(obj.val));
      },
      onComplete: () => {
        entry.triggered = true;
        el.textContent = formatFn(num);
      },
    });
    state.counters.set(key, entry);
  }

  // ---------- UTILITIES ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(state.toastTimer);
    if (window.gsap && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.gsap.fromTo(
        el,
        { y: 36, opacity: 0, scale: 0.92 },
        { y: 0, opacity: 1, scale: 1, duration: 0.32, ease: 'back.out(1.7)', overwrite: true }
      );
    }
    state.toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 3400);
  }

  async function apiCall(url, body = null) {
    const opts = body !== null
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : { method: 'GET' };
    const res = await fetch(url, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.detail || `HTTP ${res.status}`);
    }
    return data;
  }

  // ---------- GSAP 3.15.1 MOTION SYSTEM ----------
  function initMotion() {
    if (!window.gsap) return;
    const {
      gsap,
      ScrollTrigger,
      SplitText,
      ScrambleTextPlugin,
      DrawSVGPlugin,
      CustomEase,
      Flip,
    } = window;

    const plugins = [
      ScrollTrigger,
      SplitText,
      ScrambleTextPlugin,
      DrawSVGPlugin,
      CustomEase,
      Flip,
    ].filter(Boolean);
    gsap.registerPlugin(...plugins);

    if (CustomEase) {
      CustomEase.create('brutalPop', 'M0,0 C0.14,0 0.24,1.28 0.56,1.08 0.74,0.97 0.86,1 1,1');
    }

    state.mm = gsap.matchMedia();

    // 1. Full Neo-Brutalist Motion (respects prefers-reduced-motion)
    state.mm.add('(prefers-reduced-motion: no-preference)', () => {
      let heroSplit = null;
      let speedReset = null;
      const scrambleCleanups = [];

      // Top scroll progress bar
      const progressFill = $('#scroll-progress-fill');
      if (progressFill && ScrollTrigger) {
        gsap.to(progressFill, {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: document.body,
            start: 'top top',
            end: 'bottom bottom',
            scrub: true,
          },
        });
      }

      // Hero SplitText entrance (ignores .highlight-box so tilted boxes stay intact)
      const headline = $('#hero-headline');
      if (headline && SplitText) {
        try {
          heroSplit = new SplitText(headline, { type: 'words', ignore: '.highlight-box' });
          const boxes = $$('.highlight-box', headline);
          const targets = [...heroSplit.words, ...boxes].sort((a, b) =>
            a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
          );
          gsap.from(targets, {
            y: 72,
            rotation: -6,
            opacity: 0,
            duration: 0.58,
            stagger: 0.06,
            ease: 'back.out(1.7)',
            onComplete: () => {
              if (heroSplit) {
                heroSplit.revert();
                heroSplit = null;
              }
              gsap.set(boxes, { clearProps: 'transform,opacity' });
            },
          });
        } catch (_) {
          gsap.from(headline, { y: 40, opacity: 0, duration: 0.5, ease: 'back.out(1.7)', clearProps: 'transform,opacity' });
        }
      }

      // Hero browser-window slam-in
      const heroWin = $('.js-hero-window');
      if (heroWin) {
        gsap.from(heroWin, {
          scale: 0.88,
          y: 48,
          rotation: 2.5,
          opacity: 0,
          duration: 0.65,
          delay: 0.15,
          ease: 'back.out(1.6)',
          clearProps: 'transform,opacity',
        });
      }

      // DrawSVG on relay diagram connectors
      const drawPaths = $$('.js-draw-path');
      if (drawPaths.length && DrawSVGPlugin) {
        gsap.from(drawPaths, {
          drawSVG: '0%',
          duration: 0.9,
          stagger: 0.25,
          delay: 0.45,
          ease: 'power3.out',
        });
      }

      // Sticker wiggle
      $$('.js-wiggle').forEach((el, idx) => {
        gsap.to(el, {
          rotation: idx % 2 === 0 ? 7 : -7,
          duration: 1.4 + idx * 0.2,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        });
      });

      // Parallax stickers
      if (ScrollTrigger) {
        $$('.js-parallax').forEach((el) => {
          const speed = Number(el.dataset.speed || -25);
          gsap.to(el, {
            yPercent: speed,
            ease: 'none',
            scrollTrigger: {
              trigger: '#hero',
              start: 'top top',
              end: 'bottom top',
              scrub: true,
            },
          });
        });
      }

      // Velocity Marquee
      const track = $('#marquee-track');
      if (track) {
        const marqueeTween = gsap.to(track, {
          xPercent: -50,
          repeat: -1,
          duration: 22,
          ease: 'none',
        });

        if (ScrollTrigger) {
          ScrollTrigger.create({
            onUpdate(self) {
              const v = self.getVelocity();
              const dir = v < 0 ? -1 : 1;
              const boost = Math.min(4.5, Math.max(1, 1 + Math.abs(v) / 600));
              gsap.to(marqueeTween, {
                timeScale: dir * boost,
                duration: 0.2,
                overwrite: true,
              });
              clearTimeout(speedReset);
              speedReset = setTimeout(() => {
                gsap.to(marqueeTween, { timeScale: dir, duration: 0.45, overwrite: true });
              }, 160);
            },
          });
        }
      }

      // ScrambleText on nav links hover (cleaned up on matchMedia revert)
      if (ScrambleTextPlugin) {
        $$('.nav-link[data-scramble]').forEach((link) => {
          const original = link.dataset.scramble;
          const onEnter = () => {
            gsap.to(link, {
              duration: 0.4,
              scrambleText: { text: original, chars: 'UPPERCASE', speed: 0.5 },
              overwrite: true,
            });
          };
          link.addEventListener('mouseenter', onEnter);
          scrambleCleanups.push(() => {
            link.removeEventListener('mouseenter', onEnter);
            link.textContent = original;
          });
        });
      }

      // Pop-in reveals for stats & CTA
      if (ScrollTrigger) {
        $$('.js-reveal').forEach((el) => {
          gsap.from(el, {
            scale: 0.88,
            y: 48,
            opacity: 0,
            duration: 0.5,
            ease: 'back.out(1.7)',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: el,
              start: 'top 88%',
              once: true,
            },
          });
        });

        // Staggered Bento Grid batch
        ScrollTrigger.batch('.js-bento-card', {
          start: 'top 86%',
          once: true,
          onEnter: (els) => {
            gsap.from(els, {
              scale: 0.86,
              y: 56,
              rotation: () => gsap.utils.random(-3, 3),
              opacity: 0,
              duration: 0.55,
              stagger: 0.1,
              ease: 'back.out(1.7)',
              clearProps: 'transform,opacity',
            });
          },
        });
      }

      return () => {
        clearTimeout(speedReset);
        scrambleCleanups.forEach((fn) => fn());
        if (heroSplit) {
          heroSplit.revert();
          heroSplit = null;
        }
      };
    });

    // 2. Desktop-only Pinned 3-Step Handoff Storytelling (stacked papers; normal flow on mobile/reduced-motion)
    state.mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
      const section = $('#handoff-story');
      const stack = $('#story-stack');
      const cards = $$('.js-story-card');
      const pills = $$('.story-pill');
      if (!section || !stack || cards.length < 3 || !ScrollTrigger) return;

      stack.classList.add('is-stacked');
      const syncHeight = () => {
        const maxH = Math.max(...cards.map((c) => c.offsetHeight || 260));
        stack.style.minHeight = `${maxH + 56}px`;
      };
      syncHeight();

      const setActivePill = (step) => {
        pills.forEach((p, i) => {
          const active = i === step;
          p.classList.toggle('is-active', active);
          p.setAttribute('aria-pressed', String(active));
        });
      };

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top 86px',
          end: '+=1100',
          pin: true,
          anticipatePin: 1,
          scrub: 0.5,
          invalidateOnRefresh: true,
          onRefreshInit: syncHeight,
          onUpdate(self) {
            const step = self.progress < 0.34 ? 0 : self.progress < 0.68 ? 1 : 2;
            setActivePill(step);
          },
        },
      });

      tl.fromTo(
        cards[1],
        { y: 240, rotation: 3, opacity: 0 },
        { y: 24, rotation: 0, opacity: 1, duration: 1, ease: 'power2.out' },
        0.15
      ).fromTo(
        cards[2],
        { y: 260, rotation: -3, opacity: 0 },
        { y: 48, rotation: 0, opacity: 1, duration: 1, ease: 'power2.out' },
        0.9
      );

      const pillHandlers = pills.map((pill, idx) => {
        const onClick = () => {
          const st = tl.scrollTrigger;
          if (!st) return;
          const targetProgress = idx === 0 ? 0.02 : idx === 1 ? 0.5 : 0.98;
          const y = st.start + (st.end - st.start) * targetProgress;
          window.scrollTo({ top: y, behavior: 'smooth' });
        };
        pill.addEventListener('click', onClick);
        return () => pill.removeEventListener('click', onClick);
      });

      return () => {
        pillHandlers.forEach((fn) => fn());
        stack.classList.remove('is-stacked');
        stack.style.minHeight = '';
      };
    });

    if (document.fonts && document.fonts.ready && ScrollTrigger) {
      document.fonts.ready.then(() => ScrollTrigger.refresh());
    }
  }

  // ---------- CONTROL PLANE FILTER TABS (GSAP FLIP) ----------
  function initTabs() {
    const tabs = $$('.cp-tab');
    const panels = $$('.cp-panel');
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const filter = tab.dataset.filter || 'all';
        state.activeFilter = filter;
        tabs.forEach((t) => {
          const active = t === tab;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-selected', String(active));
        });

        const flipState = window.Flip ? window.Flip.getState(panels) : null;
        panels.forEach((p) => {
          const show = filter === 'all' || p.dataset.panel === filter;
          p.classList.toggle('is-hidden-panel', !show);
          if (filter !== 'all' && show) {
            p.style.gridColumn = 'span 12';
          } else {
            p.style.gridColumn = '';
          }
        });

        if (flipState && window.Flip && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          window.Flip.from(flipState, {
            duration: 0.35,
            ease: 'power3.out',
            absolute: false,
            simple: true,
            onEnter: (els) => window.gsap.fromTo(
              els,
              { opacity: 0, scale: 0.94, y: 20 },
              { opacity: 1, scale: 1, y: 0, duration: 0.35, ease: 'back.out(1.5)', clearProps: 'transform,opacity' }
            ),
            onComplete: refreshScrollTrigger,
          });
        } else {
          refreshScrollTrigger();
        }
      });
    });
  }

  // ---------- LIVE STATE RENDERING ----------
  function renderStatusBadges(pendingCount) {
    const navText = $('#nav-status-text');
    const navDot = $('#nav-status-dot');
    const navPill = $('#nav-status-pill');
    const cpText = $('#cp-baton-text');
    const cpDot = $('#cp-baton-dot');
    const cpPill = $('#cp-baton-pill');
    const heroPending = $('#hero-pending-badge');

    const isPending = pendingCount > 0;
    const label = isPending ? `PENDING (${pendingCount})` : 'BATON READY';

    if (navText) navText.textContent = label;
    if (cpText) cpText.textContent = label;
    if (heroPending) {
      heroPending.textContent = isPending ? `${pendingCount} PENDING` : '0 PENDING · READY';
      heroPending.className = `sticker ${isPending ? 'sticker-orange' : 'sticker-green'}`;
      heroPending.style.boxShadow = 'none';
    }
    [navDot, cpDot].forEach((d) => d && d.classList.toggle('is-pending', isPending));
    [navPill, cpPill].forEach((p) => {
      if (!p) return;
      p.classList.toggle('sticker-orange', isPending);
      p.classList.toggle('sticker-green', !isPending);
    });
  }

  function renderTelemetry(metrics) {
    const container = $('#telemetry-bars');
    if (!container) return;
    const runs = (metrics && Array.isArray(metrics.runs)) ? metrics.runs : [];
    if (!runs.length) {
      container.innerHTML = '<p class="font-mono" style="font-size:0.8rem; margin:0;">No pytest runs logged yet. Run <code>pytest</code> to record telemetry.</p>';
      return;
    }

    const recent = runs.slice(-6);
    container.innerHTML = recent
      .map((r, idx) => {
        const runNo = runs.length - recent.length + idx + 1;
        const passed = Number(r.passed || 0);
        const failed = Number(r.failed || 0);
        const total = Math.max(1, passed + failed);
        const passPct = Math.round((passed / total) * 100);
        const failPct = 100 - passPct;
        const secs = r.elapsed_seconds != null ? `${r.elapsed_seconds}s` : '—';
        return `
          <div class="telemetry-row">
            <span>RUN #${runNo}</span>
            <div class="bar-track" title="${passed} passed, ${failed} failed">
              ${passed ? `<div class="bar-pass" style="width:${passPct}%"></div>` : ''}
              ${failed ? `<div class="bar-fail" style="width:${failPct}%"></div>` : ''}
            </div>
            <span style="text-align:right;">${passed}/${passed + failed} · ${esc(secs)}</span>
          </div>
        `;
      })
      .join('');
  }

  function renderDeadEnds(items, force = false) {
    const list = $('#dead-end-list');
    const pill = $('#dead-end-pill');
    const kpiCount = $('#kpi-deadend-count');
    if (pill) pill.textContent = `${items.length} ITEMS`;
    if (kpiCount) animateCounter(kpiCount, items.length);
    if (!list) return;

    // Preserve active inline CORRECT() editor across 15s background polling
    if (!force && state.editingId !== null && list.querySelector('.js-edit-textarea')) {
      const stillPresent = items.some((m) => String(m.id ?? '').replace(/^memory:/, '') === state.editingId);
      if (stillPresent) return;
      state.editingId = null;
    }

    if (!items.length) {
      list.innerHTML = `
        <div class="memory-item">
          <p class="memory-text">No DEAD END memories recorded in ${esc(state.space)} yet. Log one above or run pytest on a failing test.</p>
        </div>
      `;
      return;
    }

    list.innerHTML = items
      .map((m) => {
        const idStr = m.id != null ? String(m.id) : '';
        const numericId = idStr.replace(/^memory:/, '');
        const isEditing = state.editingId === numericId && numericId !== '';
        const text = m.text || '';
        const canMutate = /^\d+$/.test(numericId);

        if (isEditing) {
          return `
            <div class="memory-item" data-id="${esc(numericId)}">
              <div class="memory-item-head">
                <span class="memory-id-badge">MEMORY #${esc(numericId)}</span>
                <span class="font-mono" style="font-size:0.72rem; font-weight:700;">EDITING</span>
              </div>
              <textarea class="input js-edit-textarea" rows="3">${esc(text)}</textarea>
              <div class="memory-actions">
                <button type="button" class="btn btn-sm btn-green js-save-edit" data-id="${esc(numericId)}">SAVE CORRECT()</button>
                <button type="button" class="btn btn-sm btn-paper js-cancel-edit">CANCEL</button>
              </div>
            </div>
          `;
        }

        return `
          <div class="memory-item" data-id="${esc(numericId)}">
            <div class="memory-item-head">
              <span class="memory-id-badge">${numericId ? `MEMORY #${esc(numericId)}` : 'DEAD END'}</span>
              <span class="font-mono" style="font-size:0.72rem; font-weight:700;">${esc(m.status || 'current')}</span>
            </div>
            <p class="memory-text">${esc(text)}</p>
            ${canMutate ? `
              <div class="memory-actions">
                <button type="button" class="btn btn-sm btn-yellow js-start-edit" data-id="${esc(numericId)}">CORRECT()</button>
                <button type="button" class="btn btn-sm btn-pink js-delete-mem" data-id="${esc(numericId)}">FORGET</button>
              </div>
            ` : ''}
          </div>
        `;
      })
      .join('');
  }

  function renderHandoffs(items) {
    const list = $('#handoff-list');
    const badge = $('#handoff-count-badge');
    if (badge) badge.textContent = `${items.length} NOTES`;
    if (!list) return;

    if (!items.length) {
      list.innerHTML = `
        <div class="memory-item">
          <p class="memory-text">No HANDOFF packets found yet in ${esc(state.space)}.</p>
        </div>
      `;
      return;
    }

    list.innerHTML = items
      .slice(0, 8)
      .map((m) => `
        <div class="memory-item">
          <div class="memory-item-head">
            <span class="memory-id-badge" style="background:var(--green);">HANDOFF</span>
            <span class="font-mono" style="font-size:0.7rem;">${esc((m.said_at || m.learned_at || '').slice(0, 16))}</span>
          </div>
          <p class="memory-text">${esc(m.text || '')}</p>
        </div>
      `)
      .join('');
  }

  function renderState() {
    const live = state.live;
    if (!live) return;

    if (live.space) {
      state.space = live.space;
      $$('.js-space-name').forEach((el) => {
        el.textContent = state.space;
      });
    }

    const errBanner = $('#backend-error-banner');
    if (errBanner) {
      if (live.errors && live.errors.length) {
        errBanner.innerHTML = live.errors.map((e) => `<div>✕ ${esc(e)}</div>`).join('');
        errBanner.hidden = false;
      } else {
        errBanner.hidden = true;
      }
    }

    renderStatusBadges(Number(live.pending_count || 0));

    // KPIs
    const m = live.metrics || {};
    const last = m.last;
    const base = m.baseline;
    const comp = live.compression || {};

    const kpiTests = $('#kpi-test-runs');
    const kpiPass = $('#kpi-pass-rate');
    const kpiWall = $('#kpi-wallclock');
    const kpiComp = $('#kpi-compression');
    const kpiFailed = $('#kpi-failed-cycles');
    const kpiTotal = $('#kpi-total-runs');
    const kpiDeadSub = $('#kpi-deadend-sub');

    if (last) {
      const passed = Number(last.passed || 0);
      const failed = Number(last.failed || 0);
      const total = passed + failed;
      const pct = total ? ((passed / total) * 100).toFixed(1) : '0.0';
      if (kpiTests) animateCounter(kpiTests, passed, (n) => `${n} / ${total}`);
      if (kpiPass) kpiPass.textContent = `${pct}% pass rate`;
      if (kpiWall) kpiWall.textContent = last.elapsed_seconds != null ? `${last.elapsed_seconds}s` : '—';
      if (kpiComp) {
        const baseTxt = base && base.elapsed_seconds != null ? `Base ${base.elapsed_seconds}s` : 'Baseline —';
        const ratioTxt = comp.ratio ? ` · ${comp.ratio}×` : '';
        kpiComp.textContent = `${baseTxt}${ratioTxt}`;
      }
    } else {
      if (kpiTests) kpiTests.textContent = '0 / 0';
      if (kpiPass) kpiPass.textContent = 'Run pytest to measure';
      if (kpiWall) kpiWall.textContent = comp.ratio ? `${comp.ratio}×` : '—';
      if (kpiComp) {
        kpiComp.textContent = comp.briefing_bytes
          ? `${comp.repo_bytes} B → ${comp.briefing_bytes} B`
          : 'No timing data yet';
      }
    }

    if (kpiFailed) animateCounter(kpiFailed, Number(m.failed_cycles ?? 0));
    if (kpiTotal) kpiTotal.textContent = `of ${m.total_runs ?? 0} runs logged`;
    if (kpiDeadSub) kpiDeadSub.textContent = `Live in ${state.space}`;

    // Briefing
    const briefingPre = $('#live-briefing-pre');
    const briefingBadge = $('#briefing-bytes-badge');
    if (briefingPre) {
      briefingPre.textContent = live.briefing || 'Briefing is currently empty for this space.';
    }
    if (briefingBadge) {
      briefingBadge.textContent = `${comp.briefing_bytes ?? 0} B${comp.ratio ? ` · ${comp.ratio}×` : ''}`;
    }

    renderDeadEnds(Array.isArray(live.dead_ends) ? live.dead_ends : []);
    renderHandoffs(Array.isArray(live.handoffs) ? live.handoffs : []);
    renderTelemetry(m);
    refreshScrollTrigger();
  }

  async function loadState(notify = false) {
    try {
      state.live = await apiCall('/api/state');
      renderState();
      if (notify) showToast(`Refreshed live state (${state.space})`);
    } catch (err) {
      const errBanner = $('#backend-error-banner');
      if (errBanner) {
        errBanner.innerHTML = `<div>✕ Could not reach /api/state: ${esc(err.message)}</div>`;
        errBanner.hidden = false;
      }
    }
  }

  // ---------- LIVE ACTIONS ----------
  async function triggerHandoff() {
    if (state.syncing) return;
    state.syncing = true;
    const btns = ['#nav-sync-btn', '#hero-sync-btn', '#cp-sync-btn', '#cta-sync-btn']
      .map((s) => $(s))
      .filter(Boolean);
    btns.forEach((b) => {
      b.disabled = true;
      b.dataset.orig = b.textContent;
      b.textContent = 'SYNCING…';
    });
    try {
      const res = await apiCall('/api/handoff', {});
      showToast(`Baton Ready! Synced ${res.synced} source(s) in ${res.elapsed_seconds}s.`);
      burstConfetti();
      await loadState(false);
    } catch (err) {
      showToast(`Sync failed: ${err.message}`);
    } finally {
      state.syncing = false;
      btns.forEach((b) => {
        b.disabled = false;
        if (b.dataset.orig) b.textContent = b.dataset.orig;
      });
    }
  }

  async function submitAsk(question) {
    const clean = (question || '').trim();
    if (!clean) return;
    const btn = $('#ask-submit-btn');
    const box = $('#ask-answer-box');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'ASKING…';
    }
    if (box) box.textContent = `Querying Geniffy (${state.space})…`;
    try {
      const res = await apiCall('/api/ask', { question: clean });
      if (box) box.textContent = res.answer || 'No answer returned.';
    } catch (err) {
      if (box) box.textContent = `✕ Ask failed: ${err.message}`;
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'ASK BRAIN';
      }
    }
  }

  function initFormsAndButtons() {
    // Sync buttons
    ['#nav-sync-btn', '#hero-sync-btn', '#cp-sync-btn', '#cta-sync-btn'].forEach((sel) => {
      const el = $(sel);
      if (el) el.addEventListener('click', triggerHandoff);
    });

    // Refresh
    const refreshBtn = $('#refresh-state-btn');
    if (refreshBtn) refreshBtn.addEventListener('click', () => loadState(true));

    // Copy Briefing
    const copyBtn = $('#copy-briefing-btn');
    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        const text = $('#live-briefing-pre')?.textContent || '';
        try {
          await navigator.clipboard.writeText(text);
          showToast('Briefing copied to clipboard!');
        } catch (_) {
          showToast('Clipboard blocked by browser.');
        }
      });
    }

    // Ask Brain form + quick chips
    const askForm = $('#ask-form');
    const askInput = $('#ask-input');
    if (askForm && askInput) {
      askForm.addEventListener('submit', (e) => {
        e.preventDefault();
        submitAsk(askInput.value);
      });
    }
    $$('.js-ask-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const q = chip.dataset.q || '';
        if (askInput) askInput.value = q;
        submitAsk(q);
      });
    });

    // Log Dead End form
    const deadEndForm = $('#dead-end-form');
    if (deadEndForm) {
      deadEndForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const noteEl = $('#dead-end-note');
        const fileEl = $('#dead-end-file');
        const testEl = $('#dead-end-test');
        const btn = $('#dead-end-submit-btn');
        const note = (noteEl?.value || '').trim();
        if (!note) return;

        if (btn) {
          btn.disabled = true;
          btn.textContent = 'LOGGING…';
        }
        try {
          await apiCall('/api/dead-end', {
            note,
            file: (fileEl?.value || 'manual').trim() || 'manual',
            test: (testEl?.value || 'control_plane').trim() || 'control_plane',
          });
          if (noteEl) noteEl.value = '';
          showToast('Dead end logged! Hit SYNC BATON to index.');
          await loadState(false);
        } catch (err) {
          showToast(`Log failed: ${err.message}`);
        } finally {
          if (btn) {
            btn.disabled = false;
            btn.textContent = 'LOG DEAD END';
          }
        }
      });
    }

    // Dead-End list delegation (Edit / Save / Cancel / Delete)
    const deadEndList = $('#dead-end-list');
    if (deadEndList) {
      deadEndList.addEventListener('click', async (e) => {
        const startBtn = e.target.closest('.js-start-edit');
        if (startBtn) {
          state.editingId = startBtn.dataset.id;
          renderDeadEnds(state.live?.dead_ends || [], true);
          return;
        }

        if (e.target.closest('.js-cancel-edit')) {
          state.editingId = null;
          renderDeadEnds(state.live?.dead_ends || [], true);
          return;
        }

        const saveBtn = e.target.closest('.js-save-edit');
        if (saveBtn) {
          const id = saveBtn.dataset.id;
          const card = saveBtn.closest('.memory-item');
          const updated = card?.querySelector('.js-edit-textarea')?.value.trim() || '';
          if (!updated) return;
          saveBtn.disabled = true;
          saveBtn.textContent = 'SAVING…';
          try {
            await apiCall('/api/correct', { memory_id: id, updated_text: updated });
            state.editingId = null;
            showToast(`Corrected memory #${id}`);
            burstConfetti();
            await loadState(false);
          } catch (err) {
            showToast(`Correct failed: ${err.message}`);
            saveBtn.disabled = false;
            saveBtn.textContent = 'SAVE CORRECT()';
          }
          return;
        }

        const delBtn = e.target.closest('.js-delete-mem');
        if (delBtn) {
          const id = delBtn.dataset.id;
          delBtn.disabled = true;
          delBtn.textContent = 'DELETING…';
          try {
            await apiCall('/api/forget-memory', { memory_id: id });
            showToast(`Forgot memory #${id}`);
            await loadState(false);
          } catch (err) {
            showToast(`Delete failed: ${err.message}`);
            delBtn.disabled = false;
            delBtn.textContent = 'FORGET';
          }
        }
      });
    }

    // Mobile Menu Drawer
    const menuBtn = $('#mobile-menu-btn');
    const drawer = $('#mobile-drawer');
    if (menuBtn && drawer) {
      menuBtn.addEventListener('click', () => {
        const open = drawer.classList.toggle('is-open');
        menuBtn.setAttribute('aria-expanded', String(open));
      });
      $$('a', drawer).forEach((a) => {
        a.addEventListener('click', () => {
          drawer.classList.remove('is-open');
          menuBtn.setAttribute('aria-expanded', 'false');
        });
      });
    }
  }

  // ---------- MODALS: WIPE GUARD + ⌘K COMMAND PALETTE ----------
  function initModals() {
    // Wipe Modal
    const wipeModal = $('#wipe-modal');
    const wipeInput = $('#wipe-confirm-input');
    const wipePhrase = $('#wipe-phrase-label');
    const execWipeBtn = $('#execute-wipe-btn');

    function openWipeModal() {
      state.lastFocused = document.activeElement;
      const phrase = `WIPE ${state.space}`;
      if (wipePhrase) wipePhrase.textContent = phrase;
      if (wipeInput) {
        wipeInput.value = '';
        wipeInput.placeholder = `Type ${phrase}`;
      }
      if (execWipeBtn) {
        execWipeBtn.disabled = true;
        execWipeBtn.textContent = 'CONFIRM WIPE';
      }
      if (wipeModal) wipeModal.hidden = false;
      setTimeout(() => wipeInput?.focus(), 30);
    }

    function closeWipeModal() {
      if (wipeModal && !wipeModal.hidden) {
        wipeModal.hidden = true;
        state.lastFocused?.focus?.();
      }
    }

    ['#open-wipe-modal-btn', '#footer-wipe-btn'].forEach((s) => {
      const el = $(s);
      if (el) el.addEventListener('click', openWipeModal);
    });
    ['#close-wipe-btn', '#cancel-wipe-btn'].forEach((s) => {
      const el = $(s);
      if (el) el.addEventListener('click', closeWipeModal);
    });
    wipeModal?.addEventListener('click', (e) => {
      if (e.target === wipeModal) closeWipeModal();
    });
    wipeInput?.addEventListener('input', () => {
      if (execWipeBtn) {
        execWipeBtn.disabled = wipeInput.value.trim() !== `WIPE ${state.space}`;
      }
    });
    wipeInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && execWipeBtn && !execWipeBtn.disabled) {
        e.preventDefault();
        execWipeBtn.click();
      }
    });
    execWipeBtn?.addEventListener('click', async () => {
      if (wipeInput?.value.trim() !== `WIPE ${state.space}`) return;
      execWipeBtn.disabled = true;
      execWipeBtn.textContent = 'WIPING…';
      try {
        await apiCall('/api/forget-space', {});
        closeWipeModal();
        showToast(`Wiped space ${state.space}`);
        await loadState(false);
      } catch (err) {
        showToast(`Wipe failed: ${err.message}`);
        execWipeBtn.disabled = false;
        execWipeBtn.textContent = 'CONFIRM WIPE';
      }
    });

    // Command Palette (⌘K)
    const cmdModal = $('#cmd-modal');
    const cmdInput = $('#cmd-search-input');
    const cmdResults = $('#cmd-results');

    const commands = [
      { label: 'Sync Pending Sources (Pass Baton)', tag: 'LIVE', run: () => triggerHandoff() },
      { label: 'Refresh Live Geniffy State', tag: 'API', run: () => loadState(true) },
      { label: 'Jump to Control Plane', tag: 'VIEW', run: () => $('#control-plane')?.scrollIntoView({ behavior: 'smooth' }) },
      { label: 'Focus Project Brain Q&A', tag: 'ASK', run: () => { $('#control-plane')?.scrollIntoView({ behavior: 'smooth' }); setTimeout(() => $('#ask-input')?.focus(), 250); } },
      { label: 'Jump to Ground-Truth Telemetry', tag: 'DATA', run: () => $('#stats')?.scrollIntoView({ behavior: 'smooth' }) },
      { label: 'Open Typed Wipe Guard', tag: 'DANGER', run: () => openWipeModal() },
    ];

    function renderCommands(q = '') {
      if (!cmdResults) return;
      const needle = q.trim().toLowerCase();
      const filtered = commands.filter(
        (c) => c.label.toLowerCase().includes(needle) || c.tag.toLowerCase().includes(needle)
      );
      cmdResults.innerHTML = filtered.length
        ? filtered
            .map(
              (c) => `
                <button type="button" class="cmd-item" data-idx="${commands.indexOf(c)}">
                  <span>${esc(c.label)}</span>
                  <span class="memory-id-badge">${esc(c.tag)}</span>
                </button>
              `
            )
            .join('')
        : '<div class="font-mono" style="padding:0.75rem; text-align:center;">No matching commands</div>';
    }

    function openCmd() {
      state.lastFocused = document.activeElement;
      if (cmdInput) cmdInput.value = '';
      renderCommands('');
      if (cmdModal) cmdModal.hidden = false;
      setTimeout(() => cmdInput?.focus(), 30);
    }

    function closeCmd(restoreFocus = true) {
      if (cmdModal && !cmdModal.hidden) {
        cmdModal.hidden = true;
        if (restoreFocus) state.lastFocused?.focus?.();
      }
    }

    ['#open-cmd-btn', '#hero-cmd-btn', '#cta-cmd-btn', '#footer-cmd-btn', '#mobile-cmd-btn'].forEach((s) => {
      const el = $(s);
      if (el) el.addEventListener('click', openCmd);
    });
    $('#close-cmd-btn')?.addEventListener('click', () => closeCmd(true));
    cmdModal?.addEventListener('click', (e) => {
      if (e.target === cmdModal) closeCmd(true);
    });
    cmdInput?.addEventListener('input', () => renderCommands(cmdInput.value));
    cmdInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const firstBtn = cmdResults?.querySelector('.cmd-item');
        if (firstBtn) {
          e.preventDefault();
          firstBtn.click();
        }
      }
    });
    cmdResults?.addEventListener('click', (e) => {
      const btn = e.target.closest('.cmd-item');
      if (!btn) return;
      closeCmd(false);
      const cmd = commands[Number(btn.dataset.idx)];
      if (cmd) cmd.run();
    });

    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openCmd();
      } else if (e.key === 'Escape') {
        closeCmd(true);
        closeWipeModal();
        const drawer = $('#mobile-drawer');
        const menuBtn = $('#mobile-menu-btn');
        if (drawer?.classList.contains('is-open')) {
          drawer.classList.remove('is-open');
          menuBtn?.setAttribute('aria-expanded', 'false');
          menuBtn?.focus?.();
        }
      }
    });
  }

  // ---------- NEO-BRUTALIST FX: CONFETTI BURST & MAGNETIC BUTTONS ----------
  function burstConfetti() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999;';
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    const colors = ['#FFD93D', '#FF6B9D', '#6BCB77', '#4D96FF', '#FFFFFF'];
    const particles = Array.from({ length: 48 }, () => ({
      x: canvas.width * (0.25 + Math.random() * 0.5),
      y: canvas.height * 0.35,
      vx: (Math.random() - 0.5) * 14,
      vy: -6 - Math.random() * 10,
      size: 8 + Math.random() * 8,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.25,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 1,
    }));
    let frame = 0;
    function tick() {
      frame += 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = 0;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.38;
        p.rot += p.vrot;
        p.life -= 0.015;
        if (p.life <= 0) continue;
        alive += 1;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.strokeRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      }
      if (alive > 0 && frame < 110) {
        requestAnimationFrame(tick);
      } else {
        canvas.remove();
      }
    }
    requestAnimationFrame(tick);
  }

  function initMagneticButtons() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    $$('.btn-lg, .sticker').forEach((el) => {
      el.addEventListener('mousemove', (e) => {
        const rect = el.getBoundingClientRect();
        const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 7;
        const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 5;
        el.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      });
      el.addEventListener('mouseleave', () => {
        el.style.transform = '';
      });
    });
  }

  // ---------- BOOT ----------
  document.addEventListener('DOMContentLoaded', () => {
    initMotion();
    initMagneticButtons();
    initTabs();
    initFormsAndButtons();
    initModals();
    loadState(false);
    setInterval(() => loadState(false), 15000);
  });
})();
