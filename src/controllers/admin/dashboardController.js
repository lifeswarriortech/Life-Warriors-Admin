'use strict';

const { ROLES } = require('../../config/constants');
const {
  Appointment,
  Document,
  AuditLog,
  ContactInquiry,
  InvestorEnquiry,
  JobApplication,
  Member,
} = require('../../models');

async function renderDashboard(req, res, next) {
  try {
    // Founder / Admin profile is strictly view-only for Appointments.
    if (req.user.role === ROLES.FOUNDER) {
      return res.redirect('/admin/appointments');
    }

    const isCeo = req.user.role === ROLES.CEO;

    const [
      pendingApprovals,
      upcomingApproved,
      pendingList,
      activeDocs,
      archivedDocs,
      newInquiries,
      newInvestorEnquiries,
      newJobApplications,
      bookableMembers,
      recentAudit,
    ] = await Promise.all([
      Appointment.countDocuments({ status: 'Requested' }),
      Appointment.countDocuments({
        status: { $in: ['Approved', 'Rescheduled'] },
        startUtc: { $gte: new Date() },
      }),
      Appointment.find({ status: 'Requested' })
        .populate('memberId', 'name designation')
        .sort({ startUtc: 1 })
        .limit(6)
        .lean(),
      isCeo ? Document.countDocuments({ isArchived: false }) : 0,
      isCeo ? Document.countDocuments({ isArchived: true }) : 0,
      isCeo ? ContactInquiry.countDocuments({ status: 'New' }) : 0,
      isCeo ? InvestorEnquiry.countDocuments({ status: 'New' }) : 0,
      isCeo ? JobApplication.countDocuments({ status: 'New' }) : 0,
      isCeo ? Member.countDocuments({ isActive: true, isBookable: true }) : 0,
      isCeo ? AuditLog.find().sort({ createdAt: -1 }).limit(8).lean() : [],
    ]);

    return res.render('admin/dashboard', {
      pageTitle: isCeo ? 'CEO Dashboard' : 'Manager — Appointments Dashboard',
      adminSection: 'dashboard',
      robotsContent: 'noindex, nofollow',
      stats: {
        pendingApprovals,
        upcomingApproved,
        activeDocs,
        archivedDocs,
        newInquiries,
        newInvestorEnquiries,
        newJobApplications,
        bookableMembers,
      },
      recentAudit,
      pendingList,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  renderDashboard,
};
