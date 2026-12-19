'use strict';

const { Document } = require('../../models');
const { DOCUMENT_CATEGORIES } = require('../../config/constants');
const { isConfigured: cloudinaryConfigured } = require('../../config/cloudinary');
const documentService = require('../../services/documentService');
const { recordAudit } = require('../../services/auditService');
const { addFlash } = require('../../utils/flash');

async function listDocuments(req, res, next) {
  try {
    const showArchived = req.query.archived === '1';
    const category = String(req.query.category || '');
    const filter = { isArchived: showArchived };
    if (category) filter.category = category;

    const documents = await Document.find(filter)
      .sort({ publishedDate: -1, createdAt: -1 })
      .limit(200)
      .lean();

    res.render('admin/documents', {
      pageTitle: 'Regulatory Documents & Archive',
      adminSection: 'documents',
      robotsContent: 'noindex, nofollow',
      documents,
      categories: DOCUMENT_CATEGORIES,
      selectedCategory: category,
      showArchived,
      cloudinaryConfigured,
    });
  } catch (err) {
    next(err);
  }
}

async function renderUploadForm(req, res, next) {
  try {
    const supersedeDoc = req.query.supersede
      ? await Document.findById(req.query.supersede).lean()
      : null;

    res.render('admin/document-form', {
      pageTitle: supersedeDoc ? `Upload New Version — ${supersedeDoc.title}` : 'Upload Regulatory Document',
      adminSection: 'documents',
      robotsContent: 'noindex, nofollow',
      categories: DOCUMENT_CATEGORIES,
      supersedeDoc,
      cloudinaryConfigured,
    });
  } catch (err) {
    next(err);
  }
}

async function uploadDocument(req, res, next) {
  try {
    const title = String(req.body.title || '').trim();
    const category = String(req.body.category || '');
    if (!title || !DOCUMENT_CATEGORIES.some((c) => c.value === category)) {
      addFlash(req, 'error', 'Valid title and category are required.');
      return res.redirect('/admin/documents/new');
    }

    const supersedeId = req.body.supersedeId || null;
    const { newDoc, previousDoc } = await documentService.createDocumentVersion({
      fileBuffer: req.file?.buffer || null,
      originalFilename: req.file?.originalname || '',
      metadata: {
        title,
        category,
        subCategory: String(req.body.subCategory || '').trim(),
        description: String(req.body.description || '').trim(),
        financialYear: String(req.body.financialYear || '').trim(),
        quarter: String(req.body.quarter || '').trim(),
        publishedDate: req.body.publishedDate || new Date().toISOString().slice(0, 10),
      },
      actor: req.user,
      supersedeId,
    });

    await recordAudit({
      actor: req.user,
      req,
      action: previousDoc ? 'DOCUMENT_VERSION_UPLOADED' : 'DOCUMENT_UPLOADED',
      entityType: 'Document',
      entityId: newDoc._id,
      summary: `Uploaded "${newDoc.title}" (v${newDoc.version}) in ${newDoc.category}.${previousDoc ? ` Archived prior v${previousDoc.version}.` : ''}`,
      afterSnapshot: {
        title: newDoc.title,
        category: newDoc.category,
        version: newDoc.version,
        fileUrl: newDoc.fileUrl,
        checksumSha256: newDoc.checksumSha256,
      },
    });

    addFlash(
      req,
      'success',
      newDoc.fileUrl
        ? `Document uploaded to Cloudinary (v${newDoc.version}).`
        : `Document record saved without PDF attachment (configure Cloudinary env vars to attach files).`
    );
    return res.redirect('/admin/documents');
  } catch (err) {
    addFlash(req, 'error', err.message || 'Document upload failed.');
    return res.redirect('/admin/documents/new');
  }
}

async function archive(req, res, next) {
  try {
    const reason = String(req.body.reason || 'Moved to permanent archive').trim();
    const { doc, before } = await documentService.archiveDocument(req.params.id, req.user, reason);
    await recordAudit({
      actor: req.user,
      req,
      action: 'DOCUMENT_ARCHIVED',
      entityType: 'Document',
      entityId: doc._id,
      summary: `Archived document "${doc.title}" (reason: ${reason}).`,
      beforeSnapshot: before,
      afterSnapshot: { isArchived: true, archiveReason: doc.archiveReason },
    });
    addFlash(req, 'info', `"${doc.title}" moved to the permanent archive (never deleted).`);
    return res.redirect('/admin/documents');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listDocuments,
  renderUploadForm,
  uploadDocument,
  archive,
};
