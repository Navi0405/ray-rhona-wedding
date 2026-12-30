const WEDDING_DATE = new Date('2027-02-03T14:00:00+08:00');

function initCountdown() {
  const root = document.getElementById('countdown');
  if (!root) return;

  const units = {
    days: root.querySelector('[data-unit="days"]'),
    hours: root.querySelector('[data-unit="hours"]'),
    minutes: root.querySelector('[data-unit="minutes"]'),
    seconds: root.querySelector('[data-unit="seconds"]')
  };

  function tick() {
    const diff = WEDDING_DATE.getTime() - Date.now();
    if (diff <= 0) {
      root.innerHTML = '<div style="grid-column:1/-1;border:0"><strong>Today.</strong><span>THE BEGINNING OF FOREVER</span></div>';
      return;
    }

    const totalSeconds = Math.floor(diff / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    units.days.textContent = String(days).padStart(2, '0');
    units.hours.textContent = String(hours).padStart(2, '0');
    units.minutes.textContent = String(minutes).padStart(2, '0');
    units.seconds.textContent = String(seconds).padStart(2, '0');
  }

  tick();
  setInterval(tick, 1000);
}

function initMenu() {
  const toggle = document.getElementById('menu-toggle');
  const nav = document.getElementById('site-nav');
  if (!toggle || !nav) return;

  toggle.addEventListener('click', () => {
    const open = toggle.classList.toggle('is-open');
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  });

  nav.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      toggle.classList.remove('is-open');
      nav.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
    });
  });
}

function initPlaceholderImages() {
  document.querySelectorAll('[data-photo]').forEach(el => {
    const src = el.dataset.photo;
    const img = new Image();
    img.onload = () => {
      el.style.backgroundImage = `url("${src}")`;
      el.style.backgroundSize = 'cover';
      el.style.backgroundPosition = 'center';
      el.classList.remove('placeholder-photo');
      el.removeAttribute('data-photo');
    };
    img.src = src;
  });
}

function initAnimations() {
  if (!window.gsap) {
    document.querySelectorAll('.reveal').forEach(el => {
      el.style.opacity = '1';
      el.style.transform = 'none';
    });
    return;
  }

  gsap.registerPlugin(ScrollTrigger);

  gsap.timeline({ defaults: { ease: 'power3.out' } })
    .to('.preloader__line', { scaleX: 1, duration: .8 })
    .to('.preloader__monogram, .preloader__date', { opacity: 0, y: -15, duration: .45 }, '+=.15')
    .to('.preloader', { yPercent: -100, duration: 1.1, ease: 'power4.inOut' })
    .fromTo('.hero .reveal', { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: .9, stagger: .1 }, '-=.35')
    .add(() => document.getElementById('preloader')?.remove());

  gsap.utils.toArray('.reveal').forEach(el => {
    if (el.closest('.hero')) return;
    gsap.to(el, {
      opacity: 1,
      y: 0,
      duration: .9,
      ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 88%', once: true }
    });
  });
}

const RSVP_API_URL = 'https://script.google.com/macros/s/AKfycbxmyLPrhU5BjFAMdIgpPO80_A998pyxNLZKTItqqJ3ZFL1fJemsbNpc5l264NvOAJFFeA/exec';

function rsvpJsonp(params) {
  return new Promise((resolve, reject) => {
    const callbackName = `__weddingRsvp_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const script = document.createElement('script');
    const query = new URLSearchParams({ ...params, callback: callbackName });
    let settled = false;

    const cleanup = () => {
      if (script.parentNode) script.parentNode.removeChild(script);
      try { delete window[callbackName]; } catch (_) { window[callbackName] = undefined; }
      clearTimeout(timeout);
    };

    const timeout = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('The RSVP service did not respond. Please try again.'));
    }, 15000);

    window[callbackName] = data => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(data);
    };

    script.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Could not connect to the RSVP service. Please try again.'));
    };

    script.src = `${RSVP_API_URL}?${query.toString()}`;
    document.head.appendChild(script);
  });
}

function initRSVP() {
  const form = document.getElementById('rsvp-form');
  const nameInput = document.getElementById('guest-name');
  const submitButton = document.getElementById('rsvp-submit');
  const message = document.getElementById('rsvp-message');
  const responseArea = document.getElementById('rsvp-response');
  if (!form || !nameInput || !submitButton || !message || !responseArea) return;

  let activeSubmissionId = null;
  let requestInProgress = false;

  const setMessage = (text, isError = false) => {
    message.textContent = text;
    message.style.color = isError ? '#9b3d36' : '';
  };

  const makeResponseButton = (label, response) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.style.cssText = 'margin:18px 18px 0 0;padding:14px 20px;border:1px solid #14283d;background:transparent;color:#14283d;font:600 .62rem Montserrat,sans-serif;letter-spacing:.12em;cursor:pointer;';
    button.addEventListener('click', () => submitAttendance(response, button));
    return button;
  };

  async function submitAttendance(response, clickedButton) {
    if (!activeSubmissionId || requestInProgress) return;
    requestInProgress = true;
    responseArea.querySelectorAll('button').forEach(button => { button.disabled = true; });
    setMessage('Recording your response…');

    try {
      const result = await rsvpJsonp({
        action: 'confirm',
        submissionId: activeSubmissionId,
        response
      });

      if (!result || !result.success) {
        throw new Error(result?.message || 'Your response could not be recorded.');
      }

      responseArea.replaceChildren();
      setMessage(response === 'Attending'
        ? 'Thank you. Your attendance has been confirmed.'
        : 'Thank you. Your response has been recorded.');
      activeSubmissionId = null;
    } catch (error) {
      setMessage(error.message || 'Something went wrong. Please try again.', true);
      responseArea.querySelectorAll('button').forEach(button => { button.disabled = false; });
    } finally {
      requestInProgress = false;
    }
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (requestInProgress) return;

    const name = nameInput.value.trim().replace(/\s+/g, ' ');
    if (!name) {
      nameInput.focus();
      setMessage('Please enter your full name.', true);
      return;
    }

    requestInProgress = true;
    activeSubmissionId = null;
    responseArea.replaceChildren();
    responseArea.hidden = true;
    submitButton.disabled = true;
    submitButton.textContent = 'CHECKING…';
    setMessage('Checking the guest list…');

    try {
      const result = await rsvpJsonp({ action: 'lookup', name });
      if (!result || !result.success) {
        throw new Error(result?.message || 'We could not check your name. Please try again.');
      }

      if (result.matchStatus === 'Matched' && result.submissionId) {
        activeSubmissionId = result.submissionId;
        setMessage(`Welcome, ${result.matchedGuest}. Please confirm your attendance below.`);
        responseArea.hidden = false;
        responseArea.appendChild(makeResponseButton('YES, I’LL BE THERE', 'Attending'));
        responseArea.appendChild(makeResponseButton('SORRY, I CAN’T ATTEND', 'Declined'));
      } else {
        setMessage('Thank you. Your name has been submitted for review by the wedding organizers. If you believe this is a mistake, please check the spelling and try again.', true);
      }
    } catch (error) {
      setMessage(error.message || 'Something went wrong. Please try again.', true);
    } finally {
      requestInProgress = false;
      submitButton.disabled = false;
      submitButton.textContent = 'FIND MY NAME';
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initCountdown();
  initMenu();
  initPlaceholderImages();
  initRSVP();
  initAnimations();
});
