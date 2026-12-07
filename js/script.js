/* ==========================================================================
   For My Lil Princess — منطق صفحه
   ساختار: تنظیمات ← ابزارهای کمکی ← ماژول‌ها (هر کدام یک کار) ← راه‌اندازی
   ========================================================================== */
(() => {
  "use strict";

  /* ───────────── تنظیمات (فقط همین بخش را ویرایش کن) ───────────── */
  const CONFIG = {
    // تاریخ شروع رابطه برای شمارنده، به شکل "سال-ماه-روز" یا با ساعت: "2025-03-21T18:30"
    // (تاریخ میلادی؛ این مقدار برابر ۶ خرداد ۱۴۰۵ است). اگر خالی بماند، شمارنده نمایش داده نمی‌شود.
    startDate: "2026-05-27T01:49",

    ambientHeartCount: 18, // تعداد قلب‌های شناور پس‌زمینه
    burstCount: 9,         // تعداد قلب در هر لمس
    bigBurstCount: 22,     // تعداد قلب برای دکمه‌های مهم
    maxParticles: 160,     // سقف ذرات هم‌زمان (برای روان ماندن گوشی‌های ضعیف)
    musicFadeInMs: 2500,   // مدت بالا آمدن آرام صدا
  };

  /* ───────────── ابزارهای کمکی ───────────── */
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const faNumber = new Intl.NumberFormat("fa-IR");

  /* ───────────── قلب‌ها: شناور پس‌زمینه + انفجار لمسی ───────────── */
  const Hearts = (() => {
    const AMBIENT_SYMBOLS = ["♡", "♥", "❤", "ღ"];
    const BURST_SYMBOLS = ["♥", "❤", "♡", "❀", "✿"];
    const BURST_COLORS = ["#ff7798", "#ff426b", "#8fc6ff", "#4c9df0", "#ffd1dc", "#a9d8ff"];
    let alive = 0;

    function startAmbient() {
      const layer = $("#ambient");
      if (!layer || reducedMotion) return;

      for (let i = 0; i < CONFIG.ambientHeartCount; i++) {
        const heart = document.createElement("span");
        heart.className = "ambient__heart";
        heart.textContent = pick(AMBIENT_SYMBOLS);
        heart.style.left = `${rand(0, 100)}vw`;
        heart.style.fontSize = `${rand(14, 34)}px`;
        heart.style.animationDuration = `${rand(12, 27)}s`;
        heart.style.animationDelay = `${-rand(0, 24)}s`;
        layer.appendChild(heart);
      }
    }

    function burst(x, y, count = CONFIG.burstCount) {
      if (reducedMotion) return;
      const fragment = document.createDocumentFragment();

      for (let i = 0; i < count && alive < CONFIG.maxParticles; i++) {
        const angle = rand(0, Math.PI * 2);
        const distance = rand(50, 70 + count * 4);
        const particle = document.createElement("span");

        particle.className = "burst";
        particle.textContent = pick(BURST_SYMBOLS);
        particle.style.left = `${x}px`;
        particle.style.top = `${y}px`;
        particle.style.color = pick(BURST_COLORS);
        particle.style.fontSize = `${rand(13, 26)}px`;
        particle.style.setProperty("--dx", `${Math.cos(angle) * distance}px`);
        particle.style.setProperty("--dy", `${Math.sin(angle) * distance - rand(20, 60)}px`);
        particle.style.setProperty("--r", `${rand(-60, 60)}deg`);
        particle.style.setProperty("--s", rand(.8, 1.4).toFixed(2));

        alive++;
        particle.addEventListener("animationend", () => {
          particle.remove();
          alive--;
        }, { once: true });
        fragment.appendChild(particle);
      }
      document.body.appendChild(fragment);
    }

    /** انفجار بزرگ از مرکز یک عنصر */
    function burstFrom(element, count = CONFIG.bigBurstCount) {
      const box = element.getBoundingClientRect();
      burst(box.left + box.width / 2, box.top + box.height / 2, count);
    }

    /** با هر لمس یا کلیک، چند قلب از همان نقطه پخش می‌شود */
    function listenToTouches() {
      document.addEventListener("pointerdown", (event) => {
        if (event.target.closest("input")) return; // روی نوار آهنگ قلب نریز
        const isBig = event.target.closest("[data-burst='big']");
        burst(event.clientX, event.clientY, isBig ? CONFIG.bigBurstCount : CONFIG.burstCount);
      });
    }

    return { startAmbient, burst, burstFrom, listenToTouches };
  })();

  /* ───────────── پخش‌کننده‌ی آهنگ ───────────── */
  const Music = (() => {
    const audio = $("#loveSong");
    const toggle = $("#musicToggle");
    const status = $("#musicStatus");
    const progress = $("#musicProgress");
    const current = $("#musicCurrent");
    const duration = $("#musicDuration");
    let fadeTimer = null;

    const formatTime = (seconds) => {
      if (!Number.isFinite(seconds)) return "0:00";
      const m = Math.floor(seconds / 60);
      const s = Math.floor(seconds % 60);
      return `${m}:${String(s).padStart(2, "0")}`;
    };

    const hasDuration = () => Number.isFinite(audio.duration) && audio.duration > 0;

    function render(isPlaying) {
      toggle.classList.toggle("is-playing", isPlaying);
      toggle.setAttribute("aria-pressed", String(isPlaying));
      toggle.setAttribute("aria-label", isPlaying ? "توقف آهنگ" : "پخش آهنگ");
      status.textContent = isPlaying
        ? "در حال پخش، تقدیم به تو ♡"
        : "برای شنیدن آهنگ روی قلب بزن";
    }

    function fadeIn() {
      clearInterval(fadeTimer);
      const steps = Math.max(1, CONFIG.musicFadeInMs / 100);
      let volume = 0;
      audio.volume = 0;
      fadeTimer = setInterval(() => {
        volume = Math.min(1, volume + 1 / steps);
        audio.volume = volume;
        if (volume >= 1) clearInterval(fadeTimer);
      }, 100);
    }

    /** پخش با صدای آرام‌آرام بالا‌رونده؛ اگر مرورگر اجازه ندهد بی‌صدا رد می‌شود */
    async function play({ fade = false } = {}) {
      try {
        if (fade) fadeIn();
        await audio.play();
      } catch {
        clearInterval(fadeTimer);
        audio.volume = 1;
      }
    }

    function init() {
      toggle.addEventListener("click", async () => {
        if (!audio.paused) return audio.pause();
        clearInterval(fadeTimer);
        audio.volume = 1;
        try {
          await audio.play();
        } catch {
          status.textContent = "پخش نشد؛ وجود فایل آهنگ و نام آن را بررسی کن.";
        }
      });

      audio.addEventListener("play", () => render(true));
      audio.addEventListener("pause", () => render(false));
      audio.addEventListener("loadedmetadata", () => {
        duration.textContent = formatTime(audio.duration);
      });
      audio.addEventListener("timeupdate", () => {
        current.textContent = formatTime(audio.currentTime);
        if (hasDuration()) progress.value = (audio.currentTime / audio.duration) * 100;
      });
      audio.addEventListener("error", () => {
        status.textContent = "فایل آهنگ پیدا نشد یا فرمت آن قابل پخش نیست.";
      });

      progress.addEventListener("input", () => {
        if (hasDuration()) audio.currentTime = (Number(progress.value) / 100) * audio.duration;
      });
    }

    return { init, play };
  })();

  /* ───────────── صفحه‌ی ورودی ───────────── */
  const Gate = (() => {
    function init() {
      const gate = $("#gate");
      const button = $("#gateOpen");
      const page = $("#page");

      page.inert = true;
      button.focus({ preventScroll: true });

      button.addEventListener("click", async () => {
        button.disabled = true;
        Music.play({ fade: true }); // این کلیک همان «تعامل کاربر» لازم برای پخش خودکار است

        gate.classList.add("is-leaving");
        document.body.classList.remove("is-locked");
        page.inert = false;

        await wait(reducedMotion ? 0 : 900);
        gate.remove();
      }, { once: true });
    }

    return { init };
  })();

  /* ───────────── شمارنده ───────────── */
  const Counter = (() => {
    function init() {
      const section = $("#counter");
      const start = new Date(CONFIG.startDate);
      if (!section || !CONFIG.startDate || Number.isNaN(start.getTime())) return;

      const cells = Object.fromEntries(
        $$("[data-unit]", section).map((el) => [el.dataset.unit, el])
      );

      const tick = () => {
        const total = Math.max(0, Math.floor((Date.now() - start.getTime()) / 1000));
        const values = {
          days: Math.floor(total / 86400),
          hours: Math.floor(total / 3600) % 24,
          minutes: Math.floor(total / 60) % 60,
          seconds: total % 60,
        };
        for (const [unit, value] of Object.entries(values)) {
          cells[unit].textContent = faNumber.format(value);
        }
      };

      tick();
      section.hidden = false;
      setInterval(tick, 1000);
    }

    return { init };
  })();

  /* ───────────── پاکت و نامه ───────────── */
  const Letter = (() => {
    const envelope = $("#envelope");
    const card = $("#letterCard");
    const text = $("#letterText");
    const finale = $("#finale");
    const footer = $(".footer");

    /** متن خام نامه را به پاراگراف تقسیم می‌کند (هر خط خالی = پاراگراف جدید) */
    function splitIntoParagraphs() {
      const paragraphs = text.textContent
        .trim()
        .split(/\n\s*\n/)
        .map((chunk) => chunk.trim())
        .filter(Boolean);

      text.textContent = "";
      for (const chunk of paragraphs) {
        const p = document.createElement("p");
        p.className = "reveal";
        p.textContent = chunk;
        text.appendChild(p);
      }
    }

    /** هر پاراگراف وقتی به صفحه رسید نرم ظاهر می‌شود */
    function revealOnScroll() {
      const targets = [...$$(".reveal", text), $(".letter__signature")];
      $(".letter__signature").classList.add("reveal");

      if (!("IntersectionObserver" in window)) {
        targets.forEach((el) => el.classList.add("is-visible"));
        return;
      }
      const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      }, { threshold: 0.2, rootMargin: "0px 0px -6% 0px" });

      targets.forEach((el) => observer.observe(el));
    }

    async function open() {
      envelope.setAttribute("aria-expanded", "true");
      envelope.classList.add("is-open"); // در پاکت باز می‌شود
      await wait(reducedMotion ? 0 : 850);

      envelope.classList.add("is-leaving");
      await wait(reducedMotion ? 0 : 600);
      envelope.hidden = true;

      card.hidden = false;
      card.classList.add("is-entering");
      revealOnScroll();
      card.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });

      finale.hidden = false;
      footer.hidden = false;
      footer.classList.add("reveal");
      requestAnimationFrame(() => footer.classList.add("is-visible"));
    }

    function init() {
      if (!envelope || !card || !text) return;
      splitIntoParagraphs();
      envelope.addEventListener("click", open, { once: true });
    }

    return { init };
  })();

  /* ───────────── پرسش پایانی ───────────── */
  const Finale = (() => {
    const TEASES = [
      "نه؟! 😏 دوباره امتحان کن",
      "اِ! دستم خورد، رفت 🙈",
      "بگیرش اگه می‌تونی 😜",
      "هی! یواش‌تر… ✋",
      "دیگه خسته شد 🥲 یه بار دیگه…",
    ];
    const TEXT = {
      confirm: "یه بار دیگه بزن تا مطمئن بشم 🥺",
      askQuestion: "بهم میگی دوستت دارم؟ 🥹",
      askHint: "یک بار دیگه تکرار کن، می‌خوام مطمئن بشم 💙",
      thanks: "هر چی دلت می‌خواد برام بنویس، ماه من 💙",
      noLabel: "باشه، آره 💙",
    };

    /** مرحله‌ها: ۰ = هنوز نزده، ۱ = یک بار زده (باید تأیید کند)، ۲ = پرسش تلگرام */
    let stage = 0;

    const reply = $("#finaleReply");
    const question = $("#finaleQuestion");
    const arena = $(".finale__buttons");
    const no = $("#finaleNo");
    const telegram = $("#finaleTelegram");

    function say(message) {
      reply.classList.remove("is-shown");
      void reply.offsetWidth; // ری‌استارت انیمیشن
      reply.textContent = message;
      reply.classList.add("is-shown");
    }

    function celebrate(element, extra = 12) {
      Hearts.burstFrom(element, CONFIG.bigBurstCount + extra);
      setTimeout(() => Hearts.burstFrom(reply, CONFIG.bigBurstCount), 180);
    }

    /** هر بار که یکی از دکمه‌های «آره» زده می‌شود */
    function onYes(button) {
      if (stage === 0) {
        stage = 1;
        say(TEXT.confirm);
        Hearts.burstFrom(button, CONFIG.bigBurstCount);
      } else if (stage === 1) {
        stage = 2;
        question.textContent = TEXT.askQuestion;
        $$("[data-reply]", arena).forEach((b) => (b.hidden = true));
        no.hidden = true;
        telegram.hidden = false;
        say(TEXT.askHint);
        celebrate(question, 0);
      }
    }

    /** دکمه‌ی «نه» با لمس یا نزدیک شدن موس فرار می‌کند؛ بعد از چند بار تسلیم می‌شود */
    function setupRunawayNo() {
      const MAX_DODGES = TEASES.length;
      let dodges = 0;
      let lastDodge = 0;
      let givenUp = false;

      const rectOf = (el) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
      const overlaps = (a, b, gap = 12) =>
        a.x < b.x + b.w + gap && a.x + a.w + gap > b.x &&
        a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;

      /** جای تازه‌ای داخل زمین بازی که روی دکمه‌های «آره» نیفتد */
      function pickSpot() {
        const me = rectOf(no);
        const areaW = arena.clientWidth;
        const areaH = arena.clientHeight;
        const obstacles = $$("[data-yes]", arena).filter((el) => !el.hidden).map(rectOf);

        for (let tries = 0; tries < 30; tries++) {
          const spot = {
            x: rand(0, Math.max(0, areaW - me.w)),
            y: rand(0, Math.max(0, areaH - me.h)),
            w: me.w,
            h: me.h,
          };
          if (!obstacles.some((o) => overlaps(spot, o))) return spot;
        }
        return { ...me, y: areaH - me.h }; // جایی پیدا نشد: پایین زمین
      }

      function dodge() {
        if (dodges >= MAX_DODGES) return;
        const now = Date.now();
        if (now - lastDodge < 250) return; // یک لمس = یک فرار
        lastDodge = now;

        const spot = pickSpot();
        const me = rectOf(no);
        const shrink = Math.max(0.7, 1 - dodges * 0.06);
        no.style.transform = `translate(${spot.x - me.x}px, ${spot.y - me.y}px) scale(${shrink})`;

        say(TEASES[dodges]);
        dodges++;
        $$("[data-yes]", arena).forEach((b) => b.style.setProperty("--grow", (1 + dodges * 0.03).toFixed(2)));
      }

      // موس: به محض نزدیک شدن. لمس: به محض خوردن انگشت، قبل از ثبت کلیک
      no.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") dodge(); });
      no.addEventListener("pointerdown", (e) => {
        if (dodges < MAX_DODGES) {
          e.preventDefault();
          dodge();
        }
      });

      no.addEventListener("click", (e) => {
        // کلیکِ هم‌زمان با لمسی که همین الان باعث فرار شد، حساب نمی‌شود
        if (dodges < MAX_DODGES || Date.now() - lastDodge < 500) return e.preventDefault();

        if (!givenUp) { // تسلیم شد: «نه» تبدیل به «آره» می‌شود
          givenUp = true;
          no.textContent = TEXT.noLabel;
          no.classList.replace("btn--ghost", "btn--primary");
          no.style.transform = "";
        }
        onYes(no);
      });
    }

    function init() {
      if (!reply || !question || !arena || !no || !telegram) return;

      $$("[data-reply]", arena).forEach((button) => {
        button.addEventListener("click", () => onYes(button));
      });

      // دکمه‌ی تلگرام یک لینک واقعی است (برای اینکه مرورگر موبایل مسدودش نکند)
      telegram.addEventListener("click", () => {
        say(TEXT.thanks);
        celebrate(telegram, 20);
      });

      setupRunawayNo();
    }

    return { init };
  })();

  /* ───────────── راه‌اندازی ───────────── */
  function init() {
    Hearts.startAmbient();
    Hearts.listenToTouches();
    Music.init();
    Counter.init();
    Letter.init();
    Finale.init();
    Gate.init();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
