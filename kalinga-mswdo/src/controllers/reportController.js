'use strict';

const { Application, Client, Service, User } = require('../models');
const { Op, fn, col, literal } = require('sequelize');
const moment = require('moment');
const PDFDocument = require('pdfkit');
const logger = require('../utils/logger');
const { formatCurrency, formatDate } = require('../utils/helpers');

/**
 * GET /reports
 */
exports.index = async (req, res) => {
  try {
    const services = await Service.findAll({ where: { is_active: true }, attributes: ['id', 'name', 'category'] });
    res.render('reports/index', {
      title: 'Reports & Analytics',
      layout: 'layouts/main',
      services,
      error: req.flash('error'),
      success: req.flash('success')
    });
  } catch (err) {
    logger.error('Reports index error:', err);
    req.flash('error', 'Failed to load reports page.');
    res.redirect('/dashboard');
  }
};

/**
 * GET /reports/data (API - returns JSON for charts)
 */
exports.getData = async (req, res) => {
  try {
    const { type, year, month, service_id } = req.query;
    const currentYear = parseInt(year) || new Date().getFullYear();

    let data = {};

    if (type === 'monthly_applications') {
      const monthly = [];
      for (let m = 1; m <= 12; m++) {
        const start = moment(`${currentYear}-${m}-01`).startOf('month').toDate();
        const end = moment(`${currentYear}-${m}-01`).endOf('month').toDate();
        const count = await Application.count({
          where: { submission_date: { [Op.between]: [start, end] }, deleted_at: null }
        });
        monthly.push({ month: moment(`${currentYear}-${m}-01`).format('MMM'), count });
      }
      data = { monthly };
    }

    if (type === 'by_status') {
      const byStatus = await Application.findAll({
        attributes: ['status', [fn('COUNT', col('id')), 'count']],
        group: ['status'],
        where: { deleted_at: null },
        raw: true
      });
      data = { byStatus };
    }

    if (type === 'by_service') {
      const byService = await Application.findAll({
        attributes: ['service_id', [fn('COUNT', col('Application.id')), 'count']],
        include: [{ model: Service, as: 'service', attributes: ['name', 'category'] }],
        group: ['service_id', 'service.id', 'service.name', 'service.category'],
        order: [[literal('count'), 'DESC']],
        where: { deleted_at: null }
      });
      data = { byService };
    }

    if (type === 'by_barangay') {
      const byBarangay = await Client.findAll({
        attributes: ['barangay', [fn('COUNT', col('id')), 'count']],
        group: ['barangay'],
        order: [[literal('count'), 'DESC']],
        limit: 15,
        where: { deleted_at: null },
        raw: true
      });
      data = { byBarangay };
    }

    if (type === 'summary') {
      const startOfYear = moment().startOf('year').toDate();
      const endOfYear = moment().endOf('year').toDate();
      const [total, approved, rejected, pending, totalClients, totalAmount] = await Promise.all([
        Application.count({ where: { deleted_at: null } }),
        Application.count({ where: { status: 'Approved', deleted_at: null } }),
        Application.count({ where: { status: 'Rejected', deleted_at: null } }),
        Application.count({ where: { status: 'Pending', deleted_at: null } }),
        Client.count({ where: { deleted_at: null } }),
        Application.sum('amount_approved', { where: { status: ['Approved', 'Released'], deleted_at: null } })
      ]);
      data = { total, approved, rejected, pending, totalClients, totalAmount: totalAmount || 0 };
    }

    res.json({ success: true, data });
  } catch (err) {
    logger.error('Report data error:', err);
    res.status(500).json({ success: false, message: 'Failed to generate report data.' });
  }
};

/**
 * GET /reports/generate (PDF)
 */
exports.generatePDF = async (req, res) => {
  try {
    const { report_type, date_from, date_to, service_id, status } = req.query;
    const where = { deleted_at: null };

    if (date_from && date_to) {
      where.submission_date = { [Op.between]: [new Date(date_from), new Date(date_to + ' 23:59:59')] };
    }
    if (service_id) where.service_id = service_id;
    if (status) where.status = status;

    const applications = await Application.findAll({
      where,
      include: [
        { model: Client, as: 'client', attributes: ['client_id', 'first_name', 'last_name', 'barangay'] },
        { model: Service, as: 'service', attributes: ['name', 'category'] }
      ],
      order: [['submission_date', 'DESC']]
    });

    // Generate PDF
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="KALINGA-MSWDO-Report-${moment().format('YYYY-MM-DD')}.pdf"`);
    doc.pipe(res);

    // Header
    doc.fontSize(16).font('Helvetica-Bold').text('Republic of the Philippines', { align: 'center' });
    doc.fontSize(12).font('Helvetica').text('Province of Camarines Norte', { align: 'center' });
    doc.text('Municipality of Vinzons', { align: 'center' });
    doc.fontSize(14).font('Helvetica-Bold').text('MUNICIPAL SOCIAL WELFARE AND DEVELOPMENT OFFICE', { align: 'center' });
    doc.moveDown(0.5);
    doc.fontSize(16).fillColor('#1a3a6b').text('KALINGA-MSWDO', { align: 'center' });
    doc.fillColor('#000000');
    doc.moveDown(0.5);
    doc.fontSize(12).font('Helvetica-Bold').text(`${report_type === 'applications' ? 'Applications Report' : 'Summary Report'}`, { align: 'center' });
    doc.fontSize(10).font('Helvetica').text(`Generated: ${moment().format('MMMM DD, YYYY HH:mm')}`, { align: 'center' });
    if (date_from && date_to) {
      doc.text(`Period: ${moment(date_from).format('MMMM DD, YYYY')} to ${moment(date_to).format('MMMM DD, YYYY')}`, { align: 'center' });
    }
    doc.moveDown();

    // Divider
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
    doc.moveDown(0.5);

    // Summary stats
    const approved = applications.filter(a => a.status === 'Approved' || a.status === 'Released').length;
    const pending = applications.filter(a => a.status === 'Pending').length;
    const rejected = applications.filter(a => a.status === 'Rejected').length;
    const totalAmount = applications.reduce((sum, a) => sum + (parseFloat(a.amount_approved) || 0), 0);

    doc.fontSize(11).font('Helvetica-Bold').text('SUMMARY');
    doc.fontSize(10).font('Helvetica');
    doc.text(`Total Applications: ${applications.length}`);
    doc.text(`Approved/Released: ${approved}`);
    doc.text(`Pending: ${pending}`);
    doc.text(`Rejected: ${rejected}`);
    doc.text(`Total Amount Approved: PHP ${totalAmount.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`);
    doc.moveDown();

    // Table header
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
    doc.moveDown(0.3);
    doc.fontSize(9).font('Helvetica-Bold');
    const tableTop = doc.y;
    doc.text('REF NO.', 50, tableTop, { width: 90 });
    doc.text('CLIENT', 145, tableTop, { width: 120 });
    doc.text('SERVICE', 270, tableTop, { width: 120 });
    doc.text('DATE', 395, tableTop, { width: 70 });
    doc.text('STATUS', 470, tableTop, { width: 75 });
    doc.moveDown(0.3);
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
    doc.moveDown(0.3);

    // Table rows
    doc.font('Helvetica').fontSize(8);
    for (const app of applications) {
      if (doc.y > 720) {
        doc.addPage();
        doc.y = 50;
      }
      const rowY = doc.y;
      doc.text(app.reference_no, 50, rowY, { width: 90 });
      doc.text(`${app.client?.first_name || ''} ${app.client?.last_name || ''}`, 145, rowY, { width: 120 });
      doc.text(app.service?.name || 'N/A', 270, rowY, { width: 120 });
      doc.text(moment(app.submission_date).format('MM/DD/YYYY'), 395, rowY, { width: 70 });
      doc.text(app.status, 470, rowY, { width: 75 });
      doc.moveDown(0.8);
    }

    doc.moveDown();
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
    doc.moveDown();
    doc.fontSize(9).text(`Prepared by: ${req.session.user.full_name}`, { align: 'left' });
    doc.text(`Position: ${req.session.user.position || 'MSWDO Staff'}`, { align: 'left' });
    doc.moveDown(2);
    doc.text('_______________________________', { align: 'center' });
    doc.text('Authorized Signatory', { align: 'center' });
    doc.text('Municipal Social Welfare and Development Officer', { align: 'center' });

    doc.end();

  } catch (err) {
    logger.error('PDF generation error:', err);
    res.status(500).send('Failed to generate PDF report.');
  }
};
