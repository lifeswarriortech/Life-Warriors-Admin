'use strict';

function addFlash(req, type, message) {
  if (!req.session) return;
  if (!Array.isArray(req.session.flash)) {
    req.session.flash = [];
  }
  req.session.flash.push({ type, message });
}

function consumeFlash(req) {
  if (!req.session || !Array.isArray(req.session.flash)) return [];
  const messages = req.session.flash;
  req.session.flash = [];
  return messages;
}

module.exports = {
  addFlash,
  consumeFlash,
};
