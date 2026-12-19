'use strict';

const crypto = require('crypto');
const { uploadBuffer } = require('../config/cloudinary');
const { Document, SiteConfig } = require('../models');

function touchSectionTimestamp(category) {
  const now = new Date();
  const financialCats = ['financial_result', 'annual_report', 'presentation'];
  const governanceCats = ['policy', 'governance_report', 'agm_egm_notice', 'voting_result', 'material_disclosure'];
  const update = {};
  if (financialCats.includes(category)) update.financialsLastUpdated = now;
  if (governanceCats.includes(category)) update.governanceLastUpdated = now;
  if (category === 'shareholding_pdf') update.shareholdingLastUpdated = now;
  if (category === 'brsr') update.esgLastUpdated = now;
  if (Object.keys(update).length === 0) return Promise.resolve();
  return SiteConfig.updateOne({ key: 'default' }, { $set: update });
}

/**
 * Uploads a PDF to Cloudinary and creates a versioned Document record.
 * When `supersedeId` is provided, the previous version is permanently archived (never deleted).
 */
async function createDocumentVersion({
  fileBuffer,
  originalFilename,
  metadata,
  actor,
  supersedeId = null,
}) {
  let previousDoc = null;
  let version = 1;

  if (supersedeId) {
    previousDoc = await Document.findById(supersedeId);
    if (!previousDoc) {
      const err = new Error('Previous document version not found.');
      err.statusCode = 404;
      throw err;
    }
    version = (previousDoc.version || 1) + 1;
  }

  let uploadMeta = {
    url: '',
    publicId: '',
    resourceType: 'raw',
    format: 'pdf',
    bytes: 0,
  };
  let checksumSha256 = '';

  if (fileBuffer && fileBuffer.length > 0) {
    checksumSha256 = crypto.createHash('sha256').update(fileBuffer).digest('hex');
    uploadMeta = await uploadBuffer(fileBuffer, {
      folder: `regulatory/${metadata.category}`,
      resourceType: 'raw',
      format: 'pdf',
      originalFilename,
    });
  }

  const newDoc = await Document.create({
    title: metadata.title,
    category: metadata.category,
    subCategory: metadata.subCategory || '',
    description: metadata.description || '',
    financialYear: metadata.financialYear || '',
    quarter: metadata.quarter || '',
    publishedDate: metadata.publishedDate ? new Date(metadata.publishedDate) : new Date(),
    fileUrl: uploadMeta.url,
    cloudinaryPublicId: uploadMeta.publicId,
    cloudinaryResourceType: uploadMeta.resourceType,
    fileFormat: uploadMeta.format || 'pdf',
    fileSizeBytes: uploadMeta.bytes,
    checksumSha256,
    version,
    previousVersionId: previousDoc ? previousDoc._id : null,
    isArchived: false,
    uploadedBy: actor._id,
    isPlaceholder: !uploadMeta.url,
  });

  if (previousDoc) {
    previousDoc.isArchived = true;
    previousDoc.archivedAt = new Date();
    previousDoc.archivedBy = actor._id;
    previousDoc.archiveReason = `Superseded by v${version} (${newDoc._id})`;
    await previousDoc.save();
  }

  await touchSectionTimestamp(metadata.category);
  return { newDoc, previousDoc };
}

async function archiveDocument(documentId, actor, reason = 'Archived by administrator') {
  const doc = await Document.findById(documentId);
  if (!doc) {
    const err = new Error('Document not found.');
    err.statusCode = 404;
    throw err;
  }
  const before = { isArchived: doc.isArchived, archiveReason: doc.archiveReason };
  doc.isArchived = true;
  doc.archivedAt = new Date();
  doc.archivedBy = actor._id;
  doc.archiveReason = String(reason || 'Archived by administrator').slice(0, 300);
  await doc.save();
  await touchSectionTimestamp(doc.category);
  return { doc, before };
}

module.exports = {
  createDocumentVersion,
  archiveDocument,
  touchSectionTimestamp,
};
