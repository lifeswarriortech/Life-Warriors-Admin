(function () {
  'use strict';

  function bindInvestorEnquiryForm() {
    var form = document.getElementById('investor-enquiry-form');
    if (!form || !window.fetch) return;

    var statusBox = document.getElementById('investor-enquiry-status');
    var submitBtn = form.querySelector('button[type="submit"]');

    function showStatus(ok, message) {
      if (!statusBox) return;
      statusBox.hidden = false;
      statusBox.className = 'enquiry-status ' + (ok ? 'enquiry-status--ok' : 'enquiry-status--err');
      statusBox.textContent = message;
      statusBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    function clearFieldErrors() {
      form.querySelectorAll('[data-field-error]').forEach(function (el) {
        el.textContent = '';
        el.hidden = true;
      });
      form.querySelectorAll('[aria-invalid="true"]').forEach(function (el) {
        el.removeAttribute('aria-invalid');
      });
    }

    function renderFieldErrors(fieldErrors) {
      if (!fieldErrors) return;
      Object.keys(fieldErrors).forEach(function (name) {
        var input = form.elements[name];
        if (input && input.setAttribute) {
          input.setAttribute('aria-invalid', 'true');
        }
        var errEl = form.querySelector('[data-field-error="' + name + '"]');
        if (errEl) {
          errEl.textContent = fieldErrors[name];
          errEl.hidden = false;
        }
      });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      clearFieldErrors();
      if (statusBox) statusBox.hidden = true;

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.dataset.originalText = submitBtn.textContent;
        submitBtn.textContent = 'Submitting securely…';
      }

      var data = {};
      var fd = new FormData(form);
      fd.forEach(function (value, key) {
        data[key] = value;
      });
      var consentEl = form.querySelector('input[name="privacyConsent"]');
      data.privacyConsent = Boolean(consentEl && consentEl.checked);

      var csrfInput = form.querySelector('input[name="_csrf"]');
      var headers = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      };
      if (csrfInput && csrfInput.value) {
        headers['x-csrf-token'] = csrfInput.value;
      }

      fetch(form.action, {
        method: 'POST',
        headers: headers,
        credentials: 'same-origin',
        body: JSON.stringify(data),
      })
        .then(function (res) {
          return res.json().then(function (body) {
            return { ok: res.ok, body: body };
          });
        })
        .then(function (result) {
          if (result.ok && result.body && result.body.ok) {
            showStatus(true, result.body.message || 'Your investor enquiry has been submitted.');
            form.reset();
            return;
          }
          renderFieldErrors(result.body && result.body.fieldErrors);
          showStatus(
            false,
            (result.body && result.body.error) || 'Please check the highlighted fields and try again.'
          );
        })
        .catch(function () {
          showStatus(
            false,
            'Network error while submitting your enquiry. Please try again or email lifewarriorsoffical@gmail.com.'
          );
        })
        .finally(function () {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = submitBtn.dataset.originalText || 'Submit Confidential Enquiry';
          }
        });
    });
  }

  function bindCareerRolePreselect() {
    document.querySelectorAll('[data-apply-role]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var jobId = btn.getAttribute('data-job-id') || '';
        var jobTitle = btn.getAttribute('data-apply-role') || '';
        var idInput = document.getElementById('apply-jobId');
        var titleInput = document.getElementById('apply-jobTitle');
        if (idInput) idInput.value = jobId;
        if (titleInput) titleInput.value = jobTitle;
        var target = document.getElementById('apply');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        var nameInput = document.getElementById('apply-fullName');
        if (nameInput) nameInput.focus({ preventScroll: true });
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    bindInvestorEnquiryForm();
    bindCareerRolePreselect();
  });
})();
