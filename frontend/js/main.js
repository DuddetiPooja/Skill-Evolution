// ===== Skill Evolution — shared behaviour =====

(function () {
  // ---- Theme (dark / light) ----
  const root = document.documentElement;
  const saved = localStorage.getItem('se-theme');
  if (saved === 'dark') root.setAttribute('data-theme', 'dark');

  function applyToggleIcon() {
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      const isDark = root.getAttribute('data-theme') === 'dark';
      btn.innerHTML = isDark
        ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
        : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"/></svg>';
    });
  }
  applyToggleIcon();

  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const isDark = root.getAttribute('data-theme') === 'dark';
      if (isDark) {
        root.removeAttribute('data-theme');
        localStorage.setItem('se-theme', 'light');
      } else {
        root.setAttribute('data-theme', 'dark');
        localStorage.setItem('se-theme', 'dark');
      }
      applyToggleIcon();
    });
  });

  // ---- Theme switch (settings page toggle, keeps its pill look) ----
  document.querySelectorAll('[data-theme-switch]').forEach((sw) => {
    if (root.getAttribute('data-theme') === 'dark') sw.classList.add('on');
    sw.addEventListener('click', () => {
      const isDark = root.getAttribute('data-theme') === 'dark';
      if (isDark) {
        root.removeAttribute('data-theme');
        localStorage.setItem('se-theme', 'light');
      } else {
        root.setAttribute('data-theme', 'dark');
        localStorage.setItem('se-theme', 'dark');
      }
      sw.classList.toggle('on');
      applyToggleIcon();
    });
  });

  // ---- Mobile sidebar ----
  const app = document.querySelector('.app');
  document.querySelectorAll('[data-menu-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => app && app.classList.toggle('nav-open'));
  });
  document.querySelectorAll('.scrim').forEach((s) => {
    s.addEventListener('click', () => app && app.classList.remove('nav-open'));
  });

  // ---- Collapse sidebar (desktop) ----
  document.querySelectorAll('[data-collapse-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => app && app.classList.toggle('collapsed'));
  });

  // ---- Generic dropdown ----
  document.querySelectorAll('[data-dropdown]').forEach((wrap) => {
    const trigger = wrap.querySelector('[data-dropdown-trigger]');
    const menu = wrap.querySelector('[data-dropdown-menu]');
    if (!trigger || !menu) return;
    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      document.querySelectorAll('[data-dropdown-menu]').forEach((m) => {
        if (m !== menu) m.style.display = 'none';
      });
      menu.style.display = menu.style.display === 'block' ? 'none' : 'block';
    });
  });
  document.addEventListener('click', () => {
    document.querySelectorAll('[data-dropdown-menu]').forEach((m) => (m.style.display = 'none'));
  });

  // ---- Tabs ----
  document.querySelectorAll('[data-tabs]').forEach((group) => {
    const tabs = group.querySelectorAll('.tab');
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        tabs.forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        const target = tab.getAttribute('data-tab-target');
        const panelGroup = document.querySelector(group.getAttribute('data-tabs'));
        if (!panelGroup) return;
        panelGroup.querySelectorAll('[data-tab-panel]').forEach((p) => {
          p.style.display = p.getAttribute('data-tab-panel') === target ? '' : 'none';
        });
      });
    });
  });

  // ---- Toggle switches (generic, excludes the dedicated theme switch above) ----
  document.querySelectorAll('.switch:not([data-theme-switch])').forEach((sw) => {
    sw.addEventListener('click', () => sw.classList.toggle('on'));
  });

  // ---- Fade-up on scroll (landing page) ----
  const observed = document.querySelectorAll('.observe-fade');
  if (observed.length && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('fade-up');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15 }
    );
    observed.forEach((el) => io.observe(el));
  }

  // ---- Password visibility toggle ----
  document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.querySelector(btn.getAttribute('data-toggle-password'));
      if (!input) return;
      input.type = input.type === 'password' ? 'text' : 'password';
    });
  });

  // ---- Simple chat demo (AI Mentor page) ----
  const chatForm = document.querySelector('[data-chat-form]');
  if (chatForm) {
    const messages = document.querySelector('[data-chat-messages]');
    const input = chatForm.querySelector('input');
    const replies = [
      "Great question! Let's break that down step by step \u2014 start by reviewing the last lesson's core concept, then try the practice set again.",
      "You're doing well \u2014 72% course completion puts you ahead of most learners at this stage. Keep the streak going!",
      "I'd recommend revisiting the React Hooks module before your live class on the 20th \u2014 want me to pull up the notes?",
      "Nice! I've logged that as a doubt for your mentor to review during the next live session too.",
    ];
    chatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = input.value.trim();
      if (!val || !messages) return;
      messages.insertAdjacentHTML(
        'beforeend',
        `<div class="msg user"><div class="msg-avatar">S</div><div class="msg-bubble">${val.replace(/</g,'&lt;')}</div></div>`
      );
      input.value = '';
      messages.scrollTop = messages.scrollHeight;
      setTimeout(() => {
        const reply = replies[Math.floor(Math.random() * replies.length)];
        messages.insertAdjacentHTML(
          'beforeend',
          `<div class="msg"><div class="msg-avatar">🤖</div><div class="msg-bubble">${reply}</div></div>`
        );
        messages.scrollTop = messages.scrollHeight;
      }, 500);
    });
  }

  // ---- Fake video play/pause ----
  document.querySelectorAll('[data-play-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const playing = btn.getAttribute('data-state') === 'playing';
      btn.setAttribute('data-state', playing ? 'paused' : 'playing');
      btn.innerHTML = playing
        ? '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>'
        : '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/></svg>';
    });
  });
})();
