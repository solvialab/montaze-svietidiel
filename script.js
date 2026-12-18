document.documentElement.classList.remove('no-js');

// A short light-switch sequence on a direct first visit. Internal navigation,
// reloads and reduced-motion visits skip it without writing browser storage.
const pageLoader = document.querySelector('.site-loader');
const skipPageLoader = document.documentElement.classList.contains('skip-loader');

if (!pageLoader || skipPageLoader) {
  document.body.classList.remove('is-loading');
  pageLoader?.remove();
} else {
  const loaderStartedAt = performance.now();
  let loaderDismissed = false;

  const dismissPageLoader = () => {
    if (loaderDismissed) return;
    loaderDismissed = true;

    const remainingTime = Math.max(0, 3000 - (performance.now() - loaderStartedAt));
    window.setTimeout(() => {
      pageLoader.classList.add('is-leaving');
      pageLoader.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('is-loading');
      window.setTimeout(() => pageLoader.remove(), 650);
    }, remainingTime);
  };

  if (document.readyState === 'complete') {
    dismissPageLoader();
  } else {
    window.addEventListener('load', dismissPageLoader, { once: true });
    window.setTimeout(dismissPageLoader, 3500);
  }
}

const isEnglish = document.documentElement.lang.toLowerCase().startsWith('en');
const interfaceCopy = isEnglish
  ? {
      galleryCategory: 'Project',
      galleryTitle: 'Light fitting installation',
      generalEnquiry: 'General enquiry',
      notProvided: 'Not provided',
      agreed: 'To be agreed',
      noMessage: 'No additional message',
      subject: (category) => `Website enquiry — ${category}`,
      emailBody: ({ category, name, phone, email, location, scope, term, message }) => [
        'Hello,',
        '',
        `I am interested in: ${category}`,
        '',
        `Name: ${name}`,
        `Phone: ${phone}`,
        `Email: ${email}`,
        `Installation location: ${location}`,
        `Project scope: ${scope}`,
        `Preferred timing: ${term}`,
        '',
        'Enquiry details:',
        message,
        '',
        'I can attach photos to this email.',
      ].join('\n'),
      sending: 'Sending your enquiry…',
      sendingSlow: 'Sending is taking longer than usual, please wait a moment…',
      sent: 'Thank you, we have received your enquiry. We will get back to you as soon as possible.',
      sendError: 'Your enquiry could not be sent. Please try again, call us, or',
      sendErrorLink: 'send it by email',
    }
  : {
      galleryCategory: 'Realizácia',
      galleryTitle: 'Montáž svietidla',
      generalEnquiry: 'Všeobecný dopyt',
      notProvided: 'Neuvedené',
      agreed: 'Dohodou',
      noMessage: 'Bez doplňujúcej správy',
      subject: (category) => `Dopyt z webu — ${category}`,
      emailBody: ({ category, name, phone, email, location, scope, term, message }) => [
        'Dobrý deň,',
        '',
        `mám záujem o službu: ${category}`,
        '',
        `Meno: ${name}`,
        `Telefón: ${phone}`,
        `E-mail: ${email}`,
        `Lokalita montáže: ${location}`,
        `Rozsah zákazky: ${scope}`,
        `Preferovaný termín: ${term}`,
        '',
        'Popis dopytu:',
        message,
        '',
        'Fotografie môžem priložiť do tohto e-mailu.',
      ].join('\n'),
      sending: 'Odosielam dopyt…',
      sendingSlow: 'Odosielanie trvá dlhšie ako zvyčajne, ešte chvíľu strpenia…',
      sent: 'Ďakujeme, dopyt sme prijali. Ozveme sa vám čo najskôr.',
      sendError: 'Dopyt sa nepodarilo odoslať. Skúste to znova, zavolajte nám alebo',
      sendErrorLink: 'pošlite dopyt e-mailom',
    };

// Compact sticky navigation after the visitor leaves the top of the page.
const siteHeader = document.querySelector('.site-header');
const keepHeaderSolid = document.body.classList.contains('legal-page');
const updateStickyHeader = () => siteHeader?.classList.toggle('is-scrolled', keepHeaderSolid || window.scrollY > 24);
updateStickyHeader();
window.addEventListener('scroll', updateStickyHeader, { passive: true });

// Reveal sections as they enter the viewport.
const revealItems = document.querySelectorAll('.reveal');

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(
    (entries, currentObserver) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        currentObserver.unobserve(entry.target);
      });
    },
    { threshold: 0.12 }
  );

  revealItems.forEach((item) => observer.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add('is-visible'));
}

// Close the mobile menu after choosing a section.
const mobileMenu = document.querySelector('.mobile-menu');
mobileMenu?.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => mobileMenu.removeAttribute('open'));
});

// Keep the video control accessible while CSS draws the play/pause icon.
const updateMediaButton = (button, isPaused) => {
  if (!button) return;
  button.setAttribute('aria-pressed', String(isPaused));
  button.setAttribute('aria-label', isPaused ? button.dataset.playLabel : button.dataset.pauseLabel);
};

const installationVideo = document.querySelector('.about-media video');
const mediaToggle = document.querySelector('.media-toggle');

const syncMediaToggle = () => updateMediaButton(mediaToggle, installationVideo?.paused ?? true);

mediaToggle?.addEventListener('click', () => {
  if (!installationVideo) return;

  if (installationVideo.paused) {
    const playRequest = installationVideo.play();
    playRequest?.catch(syncMediaToggle);
  } else {
    installationVideo.pause();
  }
});

installationVideo?.addEventListener('play', syncMediaToggle);
installationVideo?.addEventListener('pause', syncMediaToggle);
if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) installationVideo?.pause();
syncMediaToggle();

// Keep project photographs on the page in an accessible modal gallery.
const galleryLinks = [...document.querySelectorAll('[data-lightbox]')];
const lightbox = document.querySelector('.lightbox');
const lightboxImage = lightbox?.querySelector('.lightbox-media img');
const lightboxCategory = lightbox?.querySelector('figcaption div span');
const lightboxTitle = lightbox?.querySelector('figcaption strong');
const lightboxNumber = lightbox?.querySelector('figcaption small b');
const lightboxClose = lightbox?.querySelector('.lightbox-close');
const lightboxPrevious = lightbox?.querySelector('.lightbox-prev');
const lightboxNext = lightbox?.querySelector('.lightbox-next');

let activeImage = 0;
let galleryReturnFocus = null;

const showGalleryImage = (index) => {
  activeImage = (index + galleryLinks.length) % galleryLinks.length;
  const link = galleryLinks[activeImage];
  const image = link.querySelector('img');
  const figure = link.closest('.gallery-item');

  lightboxImage.src = link.getAttribute('href');
  lightboxImage.alt = image?.alt || '';
  lightboxCategory.textContent = figure?.querySelector('figcaption span')?.textContent || interfaceCopy.galleryCategory;
  lightboxTitle.textContent = figure?.querySelector('figcaption strong')?.textContent || interfaceCopy.galleryTitle;
  lightboxNumber.textContent = String(activeImage + 1);
};

if (lightbox && typeof lightbox.showModal === 'function' && galleryLinks.length) {
  galleryLinks.forEach((link, index) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      galleryReturnFocus = link;
      showGalleryImage(index);
      lightbox.showModal();
      document.body.classList.add('modal-open');
    });
  });

  lightboxClose.addEventListener('click', () => lightbox.close());
  lightboxPrevious.addEventListener('click', () => showGalleryImage(activeImage - 1));
  lightboxNext.addEventListener('click', () => showGalleryImage(activeImage + 1));

  lightbox.addEventListener('click', (event) => {
    if (event.target !== lightbox) return;
    const bounds = lightbox.getBoundingClientRect();
    const clickedOutside =
      event.clientX < bounds.left ||
      event.clientX > bounds.right ||
      event.clientY < bounds.top ||
      event.clientY > bounds.bottom;

    if (clickedOutside) lightbox.close();
  });

  lightbox.addEventListener('close', () => {
    document.body.classList.remove('modal-open');
    galleryReturnFocus?.focus();
  });

  document.addEventListener('keydown', (event) => {
    if (!lightbox.open) return;
    if (event.key === 'ArrowLeft') showGalleryImage(activeImage - 1);
    if (event.key === 'ArrowRight') showGalleryImage(activeImage + 1);
  });
}

// Enquiries are delivered to the company inbox by FormSubmit (formsubmit.co).
// The very first submission from the site sends an activation e-mail to the
// inbox; until that link is clicked, submissions are not delivered.
// If sending fails, the visitor can still open a prefilled e-mail instead.
const INQUIRY_INBOX = 'info@montaze-svietidiel.eu';
const INQUIRY_ENDPOINT = `https://formsubmit.co/ajax/${INQUIRY_INBOX}`;
// FormSubmit sometimes takes tens of seconds to answer. Tell the visitor after
// a short while, and give up with the e-mail fallback rather than spin forever.
const INQUIRY_SLOW_NOTICE_MS = 8000;
const INQUIRY_TIMEOUT_MS = 45000;
const inquiryForm = document.querySelector('#contact-form');
const formStatus = inquiryForm?.querySelector('.form-status');
const formSubmitButton = inquiryForm?.querySelector('.form-submit');

const readInquiry = (formData) => ({
  category: String(formData.get('category') || interfaceCopy.generalEnquiry),
  name: String(formData.get('name') || interfaceCopy.notProvided),
  phone: String(formData.get('phone') || interfaceCopy.notProvided),
  email: String(formData.get('email') || interfaceCopy.notProvided),
  location: String(formData.get('location') || interfaceCopy.notProvided),
  scope: String(formData.get('scope') || interfaceCopy.notProvided),
  term: String(formData.get('term') || interfaceCopy.agreed),
  message: String(formData.get('message') || interfaceCopy.noMessage),
});

// The notification e-mail is always in Slovak, for the company's inbox.
const inquiryNotification = (inquiry, replyTo) => ({
  _subject: `Dopyt z webu — ${inquiry.category}${isEnglish ? ' (anglická verzia webu)' : ''}`,
  _template: 'table',
  _captcha: 'false',
  ...(replyTo ? { _replyto: replyTo } : {}),
  'Služba': inquiry.category,
  'Meno': inquiry.name,
  'Telefón': inquiry.phone,
  'E-mail': inquiry.email,
  'Lokalita montáže': inquiry.location,
  'Rozsah zákazky': inquiry.scope,
  'Preferovaný termín': inquiry.term,
  'Popis dopytu': inquiry.message,
  'Jazyk webu': isEnglish ? 'anglický' : 'slovenský',
});

const setFormStatus = (state, text, fallbackHref) => {
  formStatus.dataset.state = state;
  formStatus.textContent = text;
  if (!fallbackHref) return;
  const fallbackLink = document.createElement('a');
  fallbackLink.href = fallbackHref;
  fallbackLink.textContent = interfaceCopy.sendErrorLink;
  formStatus.append(' ', fallbackLink, '.');
};

inquiryForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (inquiryForm.getAttribute('aria-busy') === 'true') return;

  const formData = new FormData(inquiryForm);
  // Honeypot: real visitors never see this field, so a value means a bot.
  if (formData.get('_honey')) {
    inquiryForm.reset();
    setFormStatus('sent', interfaceCopy.sent);
    return;
  }

  const inquiry = readInquiry(formData);
  const replyTo = String(formData.get('email') || '').trim();
  const fallbackHref = `mailto:${INQUIRY_INBOX}?subject=${encodeURIComponent(interfaceCopy.subject(inquiry.category))}&body=${encodeURIComponent(interfaceCopy.emailBody(inquiry))}`;

  inquiryForm.setAttribute('aria-busy', 'true');
  formSubmitButton.disabled = true;
  setFormStatus('sending', interfaceCopy.sending);

  const controller = new AbortController();
  const slowNotice = setTimeout(() => setFormStatus('sending', interfaceCopy.sendingSlow), INQUIRY_SLOW_NOTICE_MS);
  const timeout = setTimeout(() => controller.abort(), INQUIRY_TIMEOUT_MS);

  try {
    // A form-encoded body keeps this a simple CORS request, so the browser
    // does not wait for a separate preflight request first.
    const response = await fetch(INQUIRY_ENDPOINT, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: new URLSearchParams(inquiryNotification(inquiry, replyTo)),
      signal: controller.signal,
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || String(result.success) !== 'true') {
      throw new Error(result.message || `HTTP ${response.status}`);
    }
    inquiryForm.reset();
    setFormStatus('sent', interfaceCopy.sent);
  } catch (error) {
    console.warn('Inquiry form could not be sent:', error);
    setFormStatus('error', interfaceCopy.sendError, fallbackHref);
  } finally {
    clearTimeout(slowNotice);
    clearTimeout(timeout);
    inquiryForm.removeAttribute('aria-busy');
    formSubmitButton.disabled = false;
  }
});

// Lightweight 3D parallax. The page remains fully usable without JavaScript.
const hero = document.querySelector('.hero');
const lampStage = document.querySelector('.lamp-stage');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const precisePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

if (hero && lampStage && !reduceMotion.matches && precisePointer.matches) {
  hero.addEventListener('pointermove', (event) => {
    const bounds = hero.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;

    lampStage.style.setProperty('--pointer-x', `${x * 7}deg`);
    lampStage.style.setProperty('--pointer-y', `${y * -5}deg`);
  });

  hero.addEventListener('pointerleave', () => {
    lampStage.style.setProperty('--pointer-x', '0deg');
    lampStage.style.setProperty('--pointer-y', '0deg');
  });
}
