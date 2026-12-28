(() => {
  "use strict";

  /* ---------- Mobile navigation ---------- */
  function initNav() {
    const toggle = document.querySelector(".nav-toggle");
    const nav = document.getElementById("site-nav");
    if (!toggle || !nav) return;
    const setOpen = (open) => {
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      nav.classList.toggle("is-open", open);
    };
    toggle.addEventListener("click", () => setOpen(toggle.getAttribute("aria-expanded") !== "true"));
    nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setOpen(false)));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
    window.addEventListener("resize", () => { if (window.innerWidth >= 768) setOpen(false); });
  }

  /* ---------- Mobile sticky estimate button ---------- */
  function initMobileCta() {
    const bar = document.querySelector(".mobile-cta");
    const form = document.getElementById("estimate");
    if (!bar) return;
    document.body.classList.add("has-mobile-cta");
    const hero = document.querySelector(".hero, .guide-header");
    const update = () => {
      const pastHero = hero ? window.scrollY > hero.offsetTop + hero.offsetHeight * 0.6 : window.scrollY > 500;
      let formVisible = false;
      if (form) {
        const r = form.getBoundingClientRect();
        formVisible = r.top < window.innerHeight && r.bottom > 0;
      }
      bar.classList.toggle("is-visible", pastHero && !formVisible);
    };
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  /* ---------- Lead form -> GoHighLevel webhook ---------- */
  function getUtms() {
    const params = new URLSearchParams(window.location.search);
    const keys = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "fbclid"];
    const out = {};
    keys.forEach((k) => {
      const v = params.get(k);
      if (v) out[k] = v;
    });
    return out;
  }

  function cleanPhone(raw) {
    return (raw || "").replace(/[^0-9]/g, "");
  }

  function initForm(form) {
    const statusEl = form.querySelector(".form-status");
    const submitBtn = form.querySelector('button[type="submit"]');

    function showStatus(type, html) {
      if (!statusEl) return;
      statusEl.className = "form-status " + type;
      statusEl.innerHTML = html;
      statusEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const data = new FormData(form);
      const full_name = String(data.get("full_name") || "").trim();
      const phoneRaw = String(data.get("phone") || "").trim();
      const phoneDigits = cleanPhone(phoneRaw);
      const email = String(data.get("email") || "").trim();
      const zip_code = String(data.get("zip_code") || "").trim();
      const town = String(data.get("town") || form.getAttribute("data-town") || "").trim() || "Plano";
      const damage_type = String(data.get("damage_type") || "").trim();
      const standing_water = String(data.get("standing_water") || "").trim() || "Not specified";
      const insurance_claim = String(data.get("insurance_claim") || "").trim() || "Not sure";
      const urgency = String(data.get("urgency") || "").trim();
      const notes = String(data.get("notes") || "").trim();
      const tcpa_consent = form.querySelector('input[name="tcpa_consent"]')?.checked === true;

      if (!full_name) return showStatus("error", "Please enter your full name.");
      if (phoneDigits.length < 10) return showStatus("error", "Please enter a valid 10-digit U.S. phone number.");
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showStatus("error", "Please enter a valid email address.");
      if (!/^\d{5}$/.test(zip_code)) return showStatus("error", "Please enter a valid 5-digit Texas ZIP code.");
      if (!damage_type) return showStatus("error", "Please select the service you need so we can prepare your estimate.");
      if (!urgency) return showStatus("error", "Please tell us how soon you need help.");
      if (!tcpa_consent) {
        return showStatus("error", "Please check the consent box so our team can contact you about your estimate.");
      }

      const cfg = window.SITE_CONFIG || {};
      const payload = {
        full_name,
        phone: phoneRaw,
        phone_digits: phoneDigits,
        email,
        zip_code,
        town,
        damage_type,
        standing_water,
        insurance_claim,
        urgency,
        notes,
        tcpa_consent: true,
        consent_timestamp: new Date().toISOString(),
        page_url: window.location.href,
        page_title: document.title,
        referrer: document.referrer || "",
        market: cfg.market || "plano-tx-foundation",
        ...getUtms()
      };

      window.__LAST_LEAD_PAYLOAD__ = payload;
      const originalText = submitBtn ? submitBtn.textContent : "";
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Sending your request...";
      }

      try {
        if (cfg.ghlWebhookUrl && cfg.ghlWebhookUrl.trim().length > 0) {
          const resp = await fetch(cfg.ghlWebhookUrl.trim(), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          });
          if (!resp.ok) throw new Error("Webhook HTTP " + resp.status);
        }

        form.reset();
        showStatus(
          "success",
          "<strong>Thank you, " + full_name.split(" ")[0] + ". Your estimate request for " + town + " (" + zip_code + ") was received.</strong><br>" +
          "A local foundation specialist will contact you shortly about your " + damage_type.toLowerCase() + " at <strong>" + phoneRaw + "</strong>. Please keep your phone nearby."
        );
      } catch (err) {
        showStatus(
          "error",
          "We hit a temporary connection issue sending your request. Please try submitting again in a moment."
        );
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalText;
        }
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initNav();
    initMobileCta();
    document.querySelectorAll("form.lead-form").forEach(initForm);
  });
})();
