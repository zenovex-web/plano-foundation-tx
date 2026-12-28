(function () {
  "use strict";

  function getUtms() {
    var params = new URLSearchParams(window.location.search);
    return {
      utm_source: params.get("utm_source") || "",
      utm_medium: params.get("utm_medium") || "",
      utm_campaign: params.get("utm_campaign") || "",
      utm_term: params.get("utm_term") || "",
      utm_content: params.get("utm_content") || ""
    };
  }

  function normalizePhoneDigits(raw) {
    var digits = String(raw || "").replace(/\D/g, "");
    if (digits.length === 11 && digits.charAt(0) === "1") {
      digits = digits.slice(1);
    }
    return digits;
  }

  function initForm(form) {
    var statusEl = form.querySelector(".form-status");
    var submitBtn = form.querySelector('button[type="submit"]');

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!statusEl) return;

      var cfg = window.SITE_CONFIG || {};
      var fd = new FormData(form);

      var fullName = String(fd.get("full_name") || "").trim();
      var phoneRaw = String(fd.get("phone") || "").trim();
      var phoneDigits = normalizePhoneDigits(phoneRaw);
      var email = String(fd.get("email") || "").trim();
      var zipCode = String(fd.get("zip_code") || "").trim();
      var town = String(fd.get("town") || cfg.defaultTown || "Plano").trim();
      var damageType = String(fd.get("damage_type") || "").trim();
      var standingWater = String(fd.get("standing_water") || "Unknown").trim();
      var insuranceClaim = String(fd.get("insurance_claim") || "Unsure").trim();
      var urgency = String(fd.get("urgency") || "Within 1 week").trim();
      var notes = String(fd.get("notes") || "").trim();
      var tcpaEl = form.querySelector('input[name="tcpa_consent"]');
      var tcpaConsent = !!(tcpaEl && tcpaEl.checked);

      if (!fullName || phoneDigits.length < 10) {
        statusEl.className = "form-status is-error";
        statusEl.textContent = "Please enter your name and a valid 10-digit phone number.";
        return;
      }
      if (!/^\d{5}$/.test(zipCode)) {
        statusEl.className = "form-status is-error";
        statusEl.textContent = "Please enter a valid 5-digit North Texas ZIP code.";
        return;
      }
      if (!tcpaConsent) {
        statusEl.className = "form-status is-error";
        statusEl.textContent = "Please check the consent box so a matched local specialist can contact you.";
        return;
      }

      var utms = getUtms();
      var payload = {
        full_name: fullName,
        phone: phoneRaw,
        phone_digits: phoneDigits,
        email: email,
        zip_code: zipCode,
        town: town,
        market: cfg.market || "plano-tx-foundation",
        damage_type: damageType,
        standing_water: standingWater,
        insurance_claim: insuranceClaim,
        urgency: urgency,
        notes: notes,
        tcpa_consent: true,
        consent_timestamp: new Date().toISOString(),
        page_url: window.location.href,
        page_title: document.title,
        referrer: document.referrer || "",
        utm_source: utms.utm_source,
        utm_medium: utms.utm_medium,
        utm_campaign: utms.utm_campaign,
        utm_term: utms.utm_term,
        utm_content: utms.utm_content
      };

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.dataset.origText = submitBtn.textContent;
        submitBtn.textContent = "Matching Your Request...";
      }
      statusEl.className = "form-status is-pending";
      statusEl.textContent = "Submitting your foundation evaluation request...";

      var url = cfg.ghlWebhookUrl;
      if (!url) {
        statusEl.className = "form-status is-error";
        statusEl.textContent = "Dispatch endpoint is temporarily unavailable. Please try again shortly.";
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = submitBtn.dataset.origText || "Request Free Evaluation Match";
        }
        return;
      }

      fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      })
        .then(function (res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          statusEl.className = "form-status is-success";
          statusEl.textContent =
            "Request received! We are matching your " +
            town +
            " (" +
            zipCode +
            ") property with a vetted North Texas foundation specialist. Expect a call or text shortly.";
          form.reset();
        })
        .catch(function () {
          // Fallback no-cors POST so CORS-restricted browsers still deliver to GHL
          fetch(url, {
            method: "POST",
            mode: "no-cors",
            headers: { "Content-Type": "text/plain;charset=UTF-8" },
            body: JSON.stringify(payload)
          })
            .then(function () {
              statusEl.className = "form-status is-success";
              statusEl.textContent =
                "Request received! We are matching your " +
                town +
                " (" +
                zipCode +
                ") property with a vetted North Texas foundation specialist. Expect a call or text shortly.";
              form.reset();
            })
            .catch(function () {
              statusEl.className = "form-status is-error";
              statusEl.textContent = "Could not submit right now. Please check your connection and try again.";
            });
        })
        .finally(function () {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = submitBtn.dataset.origText || "Request Free Evaluation Match";
          }
        });
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    var forms = document.querySelectorAll("form.lead-form");
    for (var i = 0; i < forms.length; i++) {
      initForm(forms[i]);
    }
  });
})();
