// Public settings only. Never put passwords, Cloudflare credentials or secret keys here.
window.KDS_CONFIG = Object.freeze({
  // Leave blank when deploying the whole project to Cloudflare Workers.
  // For a separate static frontend, set to https://YOUR-WORKER.workers.dev (no trailing slash).
  apiBase: "",
  // Replace with your PUBLIC Cloudflare Turnstile site key before accepting live requests.
  turnstileSiteKey: "",
  // Formspree delivers both types of inquiry to the verified recipient.
  formspreeEndpoint: "https://formspree.io/f/mzegaoll",
  // Switch to "d1" only after the Workers API and Turnstile are configured.
  serviceRequestMode: "email",
  businessPhone: "623-204-0213",
  businessEmail: "kdsmobile23@gmail.com",
  serviceArea: "",
  youtubeChannel: ""
});
