// Support page contact form. Posts to the `contactForm` Cloud Function, which accepts only this
// site's origin, limits messages per visitor, and drops anything that fills the hidden field.
(() => {
  const ENDPOINT = "https://us-central1-miyru-prod.cloudfunctions.net/contactForm";
  const MESSAGES = {
    message: "Write between 5 and 2,000 characters.",
    email: "Add an email address so we can reply.",
    limit: "You've sent a few messages today. Email support@miyru.com if it's urgent.",
    failed: "Couldn't send. Check your connection, or email support@miyru.com.",
    sent: "Thanks. We'll reply by email, usually within a day.",
  };

  const form = document.getElementById("contact-form");
  if (!form) return;
  const status = document.getElementById("cf-status");
  const button = form.querySelector("button[type=submit]");

  const show = (text, isError) => {
    status.textContent = text;
    status.classList.toggle("is-error", Boolean(isError));
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    if (String(data.message ?? "").trim().length < 5) return show(MESSAGES.message, true);
    if (!form.elements.email.checkValidity() || !data.email) return show(MESSAGES.email, true);
    button.disabled = true;
    show("Sending…");
    try {
      const response = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const body = await response.json().catch(() => ({}));
      if (response.ok) {
        form.reset();
        show(MESSAGES.sent);
      } else {
        show(MESSAGES[body.error] ?? MESSAGES.failed, true);
      }
    } catch {
      show(MESSAGES.failed, true);
    } finally {
      button.disabled = false;
    }
  });
})();
