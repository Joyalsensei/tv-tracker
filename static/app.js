/* ── Shared app JS: toasts, celebration, CSRF-safe actions, optimistic UI ── */
(function () {
    'use strict';

    // Read the CSRF token from a meta tag injected by base.html (single source of truth)
    function getCsrf() {
        const meta = document.querySelector('meta[name="csrf-token"]');
        return meta ? meta.getAttribute('content') : '';
    }

    // ── Toast Notifications ──
    function showToast(message, type) {
        const container = document.getElementById('toastContainer');
        if (!container) return;
        const icons = { error: '❌', success: '✅', info: 'ℹ️' };
        const toast = document.createElement('div');
        toast.className = 'toast ' + (type || 'info');
        const icon = document.createElement('span');
        icon.className = 'toast-icon';
        icon.setAttribute('aria-hidden', 'true');
        icon.textContent = icons[type] || 'ℹ️';
        const text = document.createElement('span');
        // textContent, NOT innerHTML: server-provided strings (show names etc.)
        // can never become markup — XSS-safe by construction.
        text.textContent = message || '';
        toast.appendChild(icon);
        toast.appendChild(text);
        container.appendChild(toast);

        requestAnimationFrame(function () { toast.classList.add('show'); });

        setTimeout(function () {
            toast.classList.remove('show');
            setTimeout(function () { toast.remove(); }, 400);
        }, 4000);
    }

    // Convert server-side flash messages to toasts
    const flashData = document.getElementById('flashData');
    if (flashData) {
        try {
            const messages = JSON.parse(flashData.dataset.messages);
            messages.forEach(function (msg) { showToast(msg[1], msg[0]); });
        } catch (e) { /* ignore malformed flash payload */ }
    }

    // ── Confirm dialog helper ──
    function confirmAction(msg) {
        return window.confirm(msg);
    }

    // ── Celebration (confetti + finished banner) — shared by shows AND movies ──
    function celebrate(message, sub) {
        const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!reduced) {
            const container = document.getElementById('confettiContainer');
            if (container) {
                const colors = ['#e50914','#f5c518','#2ecc71','#3498db','#e74c3c','#9b59b6','#f39c12','#1abc9c'];
                for (let i = 0; i < 80; i++) {
                    const piece = document.createElement('div');
                    piece.className = 'confetti-piece';
                    piece.style.cssText = 'left:' + (Math.random() * 100) + '%;width:' + (Math.random() * 8 + 6) + 'px;height:' +
                        (Math.random() * 8 + 6) + 'px;background:' + colors[Math.floor(Math.random() * colors.length)] +
                        ';border-radius:' + (Math.random() > .5 ? '50%' : '2px') + ';animation-delay:' +
                        (Math.random() * 2) + 's;--fall-duration:' + (Math.random() * 2 + 2) + 's';
                    container.appendChild(piece);
                }
                setTimeout(function () { container.innerHTML = ''; }, 6000);
            }
        }
        const banner = document.getElementById('finishedBanner');
        if (banner) {
            if (message) banner.firstChild.textContent = message + ' ';
            if (sub) banner.querySelector('.sub').textContent = sub;
            banner.classList.add('show');
            setTimeout(function () { banner.classList.remove('show'); }, 5000);
        }
        showToast(message || 'Finished!', 'success');
    }

    // ── CSRF-safe POST helper (used by all fetch actions) ──
    function csrfPost(url, extra) {
        const formData = new FormData();
        formData.append('_csrf_token', getCsrf());
        if (extra) {
            Object.keys(extra).forEach(function (k) { formData.append(k, extra[k]); });
        }
        return fetch(url, { method: 'POST', body: formData });
    }

    // ── Add-to-list (replaces old GET /add/<id> links — CSRF-safe POST) ──
    // Any element with [data-add-url] triggers this handler.
    document.addEventListener('click', function (e) {
        const trigger = e.target.closest('[data-add-url]');
        if (!trigger) return;
        e.preventDefault();
        if (trigger.disabled) return;
        const original = trigger.textContent;
        trigger.disabled = true;
        trigger.style.opacity = '.6';
        csrfPost(trigger.dataset.addUrl)
            .then(function (res) { return res.ok ? res.json() : Promise.reject(new Error('Request failed')); })
            .then(function (data) {
                if (data.status === 'ok') {
                    trigger.textContent = trigger.dataset.addedText || '✓ Added';
                    showToast(data.message || 'Added!', 'success');
                } else if (data.status === 'info') {
                    // Already in the user's list — inform, don't error
                    trigger.disabled = false;
                    trigger.style.opacity = '';
                    trigger.textContent = original;
                    showToast(data.message || 'Already in your list.', 'info');
                } else {
                    trigger.disabled = false;
                    trigger.style.opacity = '';
                    trigger.textContent = original;
                    showToast(data.message || 'Could not add.', 'error');
                }
            })
            .catch(function () {
                trigger.disabled = false;
                trigger.style.opacity = '';
                trigger.textContent = original;
                showToast('Could not add. Please try again.', 'error');
            });
    });

    // ── Disable button on form submit to prevent double-clicks ──
    document.addEventListener('submit', function (e) {
        const form = e.target;
        if (!form.checkValidity || form.checkValidity()) {
            const btn = form.querySelector('button[type="submit"]');
            if (btn && !btn.disabled) {
                btn.disabled = true;
                btn.classList.add('loading');
            }
        }
    });

    // ══════════════════════════════════════════════════════════════
    //  Motion layer: scroll reveal, sticky bar, progress line, poster
    //  fade, shelf arrows/drag, count-up, back-to-top.
    //  Everything degrades to a static page without JS or with
    //  prefers-reduced-motion: reduce.
    // ══════════════════════════════════════════════════════════════
    const reducedMotion = !!(window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    // 1 ── Scroll reveal
    function initReveal() {
        const targets = document.querySelectorAll(
            '.page-header, .shelf, .section-header, .panel, .stat-card, .milestone-item, ' +
            '.detail-hero, .detail-block, .card-grid > .card, .media-grid > .media-card, ' +
            '.profile-header, .empty-state'
        );
        if (!targets.length) return;

        if (reducedMotion || !('IntersectionObserver' in window)) {
            targets.forEach(function (el) { el.classList.add('reveal', 'in'); });
            return;
        }

        const io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                entry.target.classList.add('in');
                io.unobserve(entry.target);
            });
        }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });

        targets.forEach(function (el, i) {
            el.classList.add('reveal');
            el.style.setProperty('--reveal-delay', (Math.min(i, 8) * 0.04).toFixed(3) + 's');
            io.observe(el);
        });
    }

    // 2 + 3 + 7 ── Sticky bar state, progress line, back-to-top
    function initScrollUI() {
        const bar = document.querySelector('.top-bar');
        const progress = document.getElementById('scrollProgress');
        const toTop = document.getElementById('toTop');
        let ticking = false;

        function update() {
            const y = window.scrollY || document.documentElement.scrollTop || 0;
            const max = document.documentElement.scrollHeight - window.innerHeight;
            if (progress) {
                progress.style.setProperty('--progress', max > 0 ? Math.min(y / max, 1).toFixed(4) : 0);
            }
            if (bar) bar.classList.toggle('scrolled', y > 8);
            if (toTop) toTop.classList.toggle('show', y > 600);
            ticking = false;
        }

        function onScroll() {
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(update);
        }

        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll, { passive: true });
        update();

        if (toTop) {
            toTop.addEventListener('click', function () {
                window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
            });
        }
    }

    // 4 ── Poster fade-in (only newly loaded images, never cached ones)
    function initPosterFade() {
        const main = document.getElementById('main-content');
        if (!main) return;
        main.querySelectorAll('img').forEach(function (img) {
            if (img.classList.contains('fade-in')) return;
            if (img.complete && img.naturalWidth) return;  // already painted: leave it
            img.classList.add('fade-in');
            img.addEventListener('load', function () { img.classList.add('loaded'); }, { once: true });
            img.addEventListener('error', function () { img.classList.add('loaded'); }, { once: true });
        });
    }

    // 5 ── Shelf arrows (mouse drag on desktop; native swipe on touch)
    function initShelves() {
        document.querySelectorAll('.shelf-scroll').forEach(function (track) {
            const shelf = track.closest('.shelf');
            const header = shelf ? shelf.querySelector('.shelf-header') : null;
            let prevBtn = null;
            let nextBtn = null;

            if (header && !header.querySelector('.shelf-arrows')) {
                const nav = document.createElement('div');
                nav.className = 'shelf-arrows';
                prevBtn = document.createElement('button');
                nextBtn = document.createElement('button');
                prevBtn.type = 'button';
                nextBtn.type = 'button';
                prevBtn.className = 'shelf-arrow';
                nextBtn.className = 'shelf-arrow';
                prevBtn.setAttribute('aria-label', 'Scroll shelf left');
                nextBtn.setAttribute('aria-label', 'Scroll shelf right');
                prevBtn.textContent = '\u2039';
                nextBtn.textContent = '\u203A';
                nav.appendChild(prevBtn);
                nav.appendChild(nextBtn);
                header.appendChild(nav);
            }

            function step() {
                return Math.max(track.clientWidth * 0.8, 240);
            }

            function syncArrows() {
                if (!prevBtn || !nextBtn) return;
                const max = track.scrollWidth - track.clientWidth;
                prevBtn.disabled = track.scrollLeft <= 4;
                nextBtn.disabled = track.scrollLeft >= max - 4;
            }

            if (prevBtn) {
                prevBtn.addEventListener('click', function () {
                    track.scrollBy({ left: -step(), behavior: 'smooth' });
                });
            }
            if (nextBtn) {
                nextBtn.addEventListener('click', function () {
                    track.scrollBy({ left: step(), behavior: 'smooth' });
                });
            }
            track.addEventListener('scroll', syncArrows, { passive: true });
            window.addEventListener('resize', syncArrows, { passive: true });
            syncArrows();

            // Mouse drag-to-scroll (touch uses the browser's own swipe)
            let down = false;
            let dragging = false;
            let startX = 0;
            let startLeft = 0;

            track.addEventListener('pointerdown', function (e) {
                if (e.pointerType !== 'mouse' || e.button !== 0) return;
                down = true;
                dragging = false;
                startX = e.clientX;
                startLeft = track.scrollLeft;
            });

            track.addEventListener('pointermove', function (e) {
                if (!down) return;
                const dx = e.clientX - startX;
                if (!dragging && Math.abs(dx) < 8) return;
                dragging = true;
                track.classList.add('dragging');
                track.scrollLeft = startLeft - dx;
            });

            function endDrag() {
                down = false;
                track.classList.remove('dragging');
                syncArrows();
            }
            track.addEventListener('pointerup', endDrag);
            track.addEventListener('pointercancel', endDrag);
            track.addEventListener('pointerleave', endDrag);

            // A drag must not count as a click on the card underneath
            track.addEventListener('click', function (e) {
                if (!dragging) return;
                e.preventDefault();
                e.stopPropagation();
                dragging = false;
            }, true);
        });
    }

    // 6 ── Count-up numbers for the profile stats
    function initCountUp() {
        const numbers = document.querySelectorAll('.stat-number');
        if (!numbers.length || reducedMotion || !('IntersectionObserver' in window)) return;

        function animate(el) {
            const raw = el.textContent.trim();
            const match = raw.match(/^([\d.,]+)(.*)$/);
            if (!match) return;
            const target = parseFloat(match[1].replace(/,/g, ''));
            if (!isFinite(target) || target <= 0) return;
            const suffix = match[2] || '';
            const decimals = (match[1].split('.')[1] || '').length;
            const start = performance.now();
            const duration = 900;

            function frame(now) {
                const t = Math.min((now - start) / duration, 1);
                const eased = 1 - Math.pow(1 - t, 3);
                el.textContent = (target * eased).toFixed(decimals) + suffix;
                if (t < 1) requestAnimationFrame(frame);
                else el.textContent = raw;
            }
            requestAnimationFrame(frame);
        }

        const io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                animate(entry.target);
                io.unobserve(entry.target);
            });
        }, { threshold: 0.4 });
        numbers.forEach(function (n) { io.observe(n); });
    }

    // 8 ── Navigation feedback: react the moment a link is pressed.
    //      The server on PythonAnywhere needs ~1s per page, so show the tap
    //      and start a thin line instead of leaving the screen frozen.
    function initNavFeedback() {
        const progress = document.getElementById('navProgress');

        function start() {
            document.documentElement.classList.add('is-loading');
            if (progress) progress.style.width = '80%';
        }

        function reset() {
            document.documentElement.classList.remove('is-loading');
            if (progress) progress.style.width = '0';
            document.querySelectorAll('.pressed').forEach(function (el) {
                el.classList.remove('pressed');
            });
        }

        document.addEventListener('click', function (e) {
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
            const link = e.target.closest('a[href]');
            if (!link || link.target === '_blank' || link.hasAttribute('download')) return;

            const url = new URL(link.href, location.href);
            if (url.origin !== location.origin) return;
            // Same page (anchor or repeated tab) — no page load, no spinner.
            if (url.pathname === location.pathname && url.search === location.search) return;

            link.classList.add('pressed');
            start();
        }, true);

        window.addEventListener('pageshow', reset);
    }

    // 9 ── Section tabs (Watching / Completed, To watch / Watched).
    //      Pure client-side switch: no reload, keeps the scroll position.
    function initSegTabs() {
        document.querySelectorAll('[data-tabs]').forEach(function (wrap) {
            const tabs = wrap.querySelectorAll('.seg-tab');
            const panels = wrap.querySelectorAll('.tab-panel');
            if (!tabs.length) return;

            function show(name) {
                tabs.forEach(function (tab) {
                    const on = tab.dataset.tab === name;
                    tab.classList.toggle('active', on);
                    tab.setAttribute('aria-selected', on ? 'true' : 'false');
                    tab.tabIndex = on ? 0 : -1;
                });
                panels.forEach(function (panel) {
                    panel.hidden = panel.dataset.panel !== name;
                });
                if (history.replaceState) history.replaceState(null, '', '#' + name);
            }

            tabs.forEach(function (tab, i) {
                tab.addEventListener('click', function () { show(tab.dataset.tab); });
                tab.addEventListener('keydown', function (e) {
                    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
                    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
                    next.focus();
                    show(next.dataset.tab);
                });
            });

            function fromHash() {
                const name = (location.hash || '').replace(/[^a-z0-9_-]/gi, '');
                if (name && wrap.querySelector('[data-panel="' + name + '"]')) show(name);
            }
            fromHash();
            window.addEventListener('hashchange', fromHash);
        });
    }

    function initMotion() {
        initReveal();
        initNavFeedback();
        initSegTabs();
        initScrollUI();
        initPosterFade();
        initShelves();
        initCountUp();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initMotion);
    } else {
        initMotion();
    }

    window.TVTracker = {
        showToast: showToast,
        refreshShelves: initShelves,
        confirmAction: confirmAction,
        celebrate: celebrate,
        csrfPost: csrfPost,
        getCsrf: getCsrf,
    };
})();
