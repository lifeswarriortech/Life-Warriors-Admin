'use strict';

const { Member, Availability } = require('../../models');
const { MEMBER_CATEGORIES, MEMBER_CATEGORY_LABELS, APPROVAL_POLICIES, MEETING_MODES } = require('../../config/constants');
const { uploadBuffer } = require('../../config/cloudinary');
const { recordAudit } = require('../../services/auditService');
const { addFlash } = require('../../utils/flash');

function slugify(str = '') {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 120);
}

async function listMembers(req, res, next) {
  try {
    const members = await Member.find().sort({ sortOrder: 1, name: 1 }).lean();
    res.render('admin/members', {
      pageTitle: 'Members & Leadership',
      adminSection: 'members',
      robotsContent: 'noindex, nofollow',
      members,
    });
  } catch (err) {
    next(err);
  }
}

async function renderMemberForm(req, res, next) {
  try {
    const member = req.params.id ? await Member.findById(req.params.id).lean() : null;
    res.render('admin/member-form', {
      pageTitle: member ? `Edit ${member.name}` : 'Add Member',
      adminSection: 'members',
      robotsContent: 'noindex, nofollow',
      member,
      categories: MEMBER_CATEGORIES,
      categoryLabels: MEMBER_CATEGORY_LABELS,
      approvalPolicies: APPROVAL_POLICIES,
      modes: MEETING_MODES,
    });
  } catch (err) {
    next(err);
  }
}

async function saveMember(req, res, next) {
  try {
    const isEdit = Boolean(req.params.id);
    const name = String(req.body.name || '').trim();
    const designation = String(req.body.designation || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();

    if (!name || !designation || !email) {
      addFlash(req, 'error', 'Name, designation, and email are required.');
      return res.redirect(isEdit ? `/admin/members/${req.params.id}/edit` : '/admin/members/new');
    }

    const committees = String(req.body.committees || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const rawModes = req.body.supportedModes;
    const supportedModes = Array.isArray(rawModes)
      ? rawModes
      : rawModes
        ? [rawModes]
        : ['video', 'phone', 'in_person'];

    const data = {
      name,
      slug: String(req.body.slug || slugify(name)).trim().toLowerCase(),
      designation,
      department: String(req.body.department || '').trim(),
      category: req.body.category,
      committees,
      din: String(req.body.din || '').trim(),
      shareholdingLabel: String(req.body.shareholdingLabel || '').trim(),
      email,
      shortBio: String(req.body.shortBio || '').trim(),
      bio: String(req.body.bio || '').trim(),
      isBookable: req.body.isBookable === 'on',
      approvalPolicy: req.body.approvalPolicy === 'auto' ? 'auto' : 'manual',
      defaultDurationMinutes: Math.max(15, Number.parseInt(req.body.defaultDurationMinutes || '30', 10)),
      bufferMinutes: Math.max(15, Number.parseInt(req.body.bufferMinutes || '15', 10)),
      supportedModes,
      sortOrder: Number.parseInt(req.body.sortOrder || '100', 10),
      isActive: req.body.isActive === 'on',
      isPlaceholder: req.body.isPlaceholder === 'on',
    };

    if (req.file && req.file.buffer) {
      const uploaded = await uploadBuffer(req.file.buffer, {
        folder: 'leadership',
        resourceType: 'image',
        originalFilename: req.file.originalname,
      });
      data.photoUrl = uploaded.url;
      data.photoPublicId = uploaded.publicId;
    }

    let doc;
    if (isEdit) {
      doc = await Member.findByIdAndUpdate(req.params.id, { $set: data }, { new: true, runValidators: true });
      await recordAudit({
        actor: req.user,
        req,
        action: 'MEMBER_UPDATED',
        entityType: 'Member',
        entityId: doc._id,
        summary: `Updated member profile: ${doc.name}.`,
      });
      addFlash(req, 'success', 'Member profile updated.');
    } else {
      doc = await Member.create(data);
      await recordAudit({
        actor: req.user,
        req,
        action: 'MEMBER_CREATED',
        entityType: 'Member',
        entityId: doc._id,
        summary: `Created member profile: ${doc.name}.`,
      });
      addFlash(req, 'success', 'Member created.');
    }

    return res.redirect('/admin/members');
  } catch (err) {
    return next(err);
  }
}

async function renderAvailability(req, res, next) {
  try {
    const member = await Member.findById(req.params.id).lean();
    if (!member) {
      addFlash(req, 'error', 'Member not found.');
      return res.redirect('/admin/members');
    }
    const rules = await Availability.find({ memberId: member._id })
      .sort({ ruleType: -1, dayOfWeek: 1, specificDate: 1 })
      .lean();

    return res.render('admin/availability', {
      pageTitle: `Availability — ${member.name}`,
      adminSection: 'members',
      robotsContent: 'noindex, nofollow',
      member,
      rules,
    });
  } catch (err) {
    return next(err);
  }
}

async function addAvailabilityRule(req, res, next) {
  try {
    const memberId = req.params.id;
    const ruleType = req.body.ruleType === 'date_override' ? 'date_override' : 'weekly';
    const rule = await Availability.create({
      memberId,
      ruleType,
      dayOfWeek: ruleType === 'weekly' ? Number.parseInt(req.body.dayOfWeek, 10) : null,
      specificDate: ruleType === 'date_override' ? String(req.body.specificDate || '') : null,
      isAvailable: req.body.isAvailable === 'true' || req.body.isAvailable === 'on',
      startTime: String(req.body.startTime || '10:00'),
      endTime: String(req.body.endTime || '17:00'),
      timezone: 'Asia/Kolkata',
      note: String(req.body.note || '').trim(),
      isActive: true,
    });

    await recordAudit({
      actor: req.user,
      req,
      action: 'AVAILABILITY_ADDED',
      entityType: 'Availability',
      entityId: rule._id,
      summary: `Added ${ruleType} rule for member ${memberId}.`,
    });
    addFlash(req, 'success', 'Availability rule added.');
    return res.redirect(`/admin/members/${memberId}/availability`);
  } catch (err) {
    addFlash(req, 'error', err.message || 'Could not save availability rule.');
    return res.redirect(`/admin/members/${req.params.id}/availability`);
  }
}

async function toggleAvailabilityRule(req, res, next) {
  try {
    const rule = await Availability.findById(req.params.ruleId);
    if (!rule) return res.redirect(`/admin/members/${req.params.id}/availability`);
    rule.isActive = !rule.isActive;
    await rule.save();
    await recordAudit({
      actor: req.user,
      req,
      action: 'AVAILABILITY_TOGGLED',
      entityType: 'Availability',
      entityId: rule._id,
      summary: `Set availability rule active=${rule.isActive}.`,
    });
    addFlash(req, 'info', `Rule ${rule.isActive ? 'activated' : 'disabled'}.`);
    return res.redirect(`/admin/members/${req.params.id}/availability`);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listMembers,
  renderMemberForm,
  saveMember,
  renderAvailability,
  addAvailabilityRule,
  toggleAvailabilityRule,
};
