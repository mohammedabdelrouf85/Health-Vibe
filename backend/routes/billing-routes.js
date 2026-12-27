/**
 * Health Vibe AI - Modular Subscription, Billing & Revenue Ledger Router
 * File: backend/routes/billing-routes.js
 *
 * Mounts at `/api/billing`:
 * - GET  /api/billing/plans
 * - GET  /api/billing/subscription
 * - POST /api/billing/subscription/subscribe
 * - POST /api/billing/subscription/payment-status
 * - GET  /api/billing/ledger
 * - POST /api/billing/ledger/record
 * - GET  /api/billing/summary
 */

'use strict';

const express = require('express');

function createBillingRouter({
  billingService,
  auditService,
  db,
  requireAuth,
  requireAdmin,
  resolveRequesterClinic,
  ROLES
}) {
  const router = express.Router();

  router.get('/plans', (req, res) => {
    try {
      res.json({
        success: true,
        plans: billingService.PLANS,
        operatingCostModel: billingService.OPERATING_COST_MODEL,
        initialSellablePlan: billingService.OPERATING_COST_MODEL.commercialRecommendation.initialSellablePlan,
        pricingDecisionPending: billingService.PRICING_DECISION_PENDING,
        pricingDisclaimer: billingService.PRICING_DISCLAIMER
      });
    } catch (err) {
      res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
    }
  });

  router.get('/subscription', requireAuth, async (req, res) => {
    try {
      const scope = await resolveRequesterClinic(req);
      const targetClinicId = req.query.clinicId && scope.role === ROLES.SUPER_ADMIN
        ? req.query.clinicId
        : (scope.clinicId || 'default_clinic');

      const subscription = await billingService.getClinicSubscription(db, targetClinicId);
      const plan = billingService.PLANS[subscription.planId] || billingService.PLANS.CLINIC_BASIC;

      const intakeEntitlement = billingService.checkSubscriptionEntitlement(subscription, 'CREATE_ASSESSMENT');
      const approvalEntitlement = billingService.checkSubscriptionEntitlement(subscription, 'APPROVE_ASSESSMENT');
      const archiveEntitlement = billingService.checkSubscriptionEntitlement(subscription, 'READ_MEDICAL_RECORDS');

      res.json({
        success: true,
        clinicId: targetClinicId,
        subscription,
        plan,
        entitlements: {
          canIntakeCases: intakeEntitlement.allowed,
          canCertifyCases: approvalEntitlement.allowed,
          canAccessMedicalArchive: archiveEntitlement.allowed,
          intakeStatus: intakeEntitlement,
          approvalStatus: approvalEntitlement
        },
        pricingDisclaimer: billingService.PRICING_DISCLAIMER
      });
    } catch (err) {
      res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
    }
  });

  router.post('/subscription/subscribe', requireAuth, requireAdmin, async (req, res) => {
    try {
      const scope = await resolveRequesterClinic(req);
      const targetClinicId = req.body.clinicId && scope.role === ROLES.SUPER_ADMIN
        ? req.body.clinicId
        : (scope.clinicId || req.body.clinicId || 'default_clinic');

      const { planId, billingCycle = 'monthly', paymentMethod, notes } = req.body || {};

      if (!planId || !billingService.PLANS[planId]) {
        return res.status(400).json({
          error: 'INVALID_PLAN',
          message: `Plan '${planId}' does not exist. Available: ${Object.keys(billingService.PLANS).join(', ')}`
        });
      }

      const updatedSub = await billingService.updateSubscription(db, targetClinicId, {
        planId,
        billingCycle,
        paymentMethod,
        notes,
        actorUid: req.user.uid
      });

      if (db) {
        auditService.recordAuditEvent(db, {
          type: 'SUBSCRIPTION_PLAN_CHANGED',
          req,
          clinicId: targetClinicId,
          details: { planId, billingCycle, paymentMethod }
        }).catch(() => {});
      }

      res.json({
        success: true,
        message: `Subscription successfully updated to ${billingService.PLANS[planId].name}.`,
        subscription: updatedSub,
        pricingDisclaimer: billingService.PRICING_DISCLAIMER
      });
    } catch (err) {
      res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
    }
  });

  router.post('/subscription/payment-status', requireAuth, requireAdmin, async (req, res) => {
    try {
      const scope = await resolveRequesterClinic(req);
      const targetClinicId = req.body.clinicId && scope.role === ROLES.SUPER_ADMIN
        ? req.body.clinicId
        : (scope.clinicId || req.body.clinicId || 'default_clinic');

      const { status, reason, recordPayment } = req.body || {};

      if (!status || !Object.values(billingService.SUBSCRIPTION_STATUS).includes(status)) {
        return res.status(400).json({
          error: 'INVALID_STATUS',
          message: `Status must be one of: ${Object.values(billingService.SUBSCRIPTION_STATUS).join(', ')}`
        });
      }

      const updatedSub = await billingService.setSubscriptionPaymentStatus(db, targetClinicId, {
        status,
        reason,
        actorUid: req.user.uid
      });

      let ledgerRecord = null;
      if (recordPayment && typeof recordPayment.grossAmount === 'number') {
        ledgerRecord = await billingService.recordLedgerEntry(db, {
          entryType: billingService.LEDGER_ENTRY_TYPES.PAYMENT_RECEIVED,
          subscriptionId: updatedSub.subscriptionId,
          clinicId: targetClinicId,
          planId: updatedSub.planId,
          grossAmount: recordPayment.grossAmount,
          taxAmount: recordPayment.taxAmount || 0,
          currency: recordPayment.currency || 'EGP',
          paymentMethod: recordPayment.paymentMethod || updatedSub.paymentMethod,
          gatewayRef: recordPayment.gatewayRef || null,
          notes: reason || 'Subscription renewal payment',
          recordedBy: req.user.uid
        });
      }

      if (db) {
        auditService.recordAuditEvent(db, {
          type: 'SUBSCRIPTION_PAYMENT_STATUS_UPDATED',
          req,
          clinicId: targetClinicId,
          details: { newStatus: status, reason, ledgerId: ledgerRecord?.id || null }
        }).catch(() => {});
      }

      res.json({
        success: true,
        subscription: updatedSub,
        ledgerRecord
      });
    } catch (err) {
      res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
    }
  });

  router.get('/ledger', requireAuth, requireAdmin, async (req, res) => {
    try {
      const scope = await resolveRequesterClinic(req);
      const targetClinicId = scope.role === ROLES.SUPER_ADMIN
        ? (req.query.clinicId || null)
        : scope.clinicId;

      const entries = await billingService.getLedgerEntries(db, {
        clinicId: targetClinicId,
        entryType: req.query.entryType || null,
        limit: parseInt(req.query.limit, 10) || 100
      });

      res.json({
        success: true,
        clinicId: targetClinicId || 'all_clinics',
        entriesCount: entries.length,
        entries
      });
    } catch (err) {
      res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
    }
  });

  router.post('/ledger/record', requireAuth, requireAdmin, async (req, res) => {
    try {
      const scope = await resolveRequesterClinic(req);
      const targetClinicId = req.body.clinicId && scope.role === ROLES.SUPER_ADMIN
        ? req.body.clinicId
        : (scope.clinicId || req.body.clinicId || 'default_clinic');

      const {
        entryType,
        subscriptionId,
        planId,
        grossAmount,
        taxAmount = 0,
        currency = 'EGP',
        paymentMethod,
        gatewayRef,
        notes
      } = req.body || {};

      if (!entryType || typeof grossAmount !== 'number') {
        return res.status(400).json({
          error: 'INVALID_PAYLOAD',
          message: 'entryType and numeric grossAmount are required.'
        });
      }

      const entry = await billingService.recordLedgerEntry(db, {
        entryType,
        subscriptionId,
        clinicId: targetClinicId,
        planId,
        grossAmount,
        taxAmount,
        currency,
        paymentMethod,
        gatewayRef,
        notes,
        recordedBy: req.user.uid
      });

      if (db) {
        auditService.recordAuditEvent(db, {
          type: 'REVENUE_LEDGER_ENTRY_RECORDED',
          req,
          clinicId: targetClinicId,
          details: { ledgerId: entry.id, entryType, grossAmount, currency }
        }).catch(() => {});
      }

      res.status(201).json({
        success: true,
        message: 'Ledger entry recorded successfully and marked immutable.',
        entry
      });
    } catch (err) {
      res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
    }
  });

  router.get('/summary', requireAuth, requireAdmin, async (req, res) => {
    try {
      const scope = await resolveRequesterClinic(req);
      const targetClinicId = scope.role === ROLES.SUPER_ADMIN
        ? (req.query.clinicId || null)
        : scope.clinicId;

      const summary = await billingService.getRevenueSummary(db, { clinicId: targetClinicId });

      res.json({
        success: true,
        summary
      });
    } catch (err) {
      res.status(500).json({ error: 'SERVER_ERROR', message: err.message });
    }
  });

  return router;
}

module.exports = { createBillingRouter };
