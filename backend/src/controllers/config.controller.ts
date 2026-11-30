import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { RuleConfig } from '../models/RuleConfig';
import { getActiveRuleConfig, reevaluateAllOrders } from '../services/ruleEngine.service';
import { logAuditEvent } from '../services/audit.service';
import { STATUS_CODES } from "../constants/statusCode";


export const getRuleConfiguration = async (_req: AuthenticatedRequest,res: Response): Promise<void> => {
  try {
    const config = await getActiveRuleConfig();
    res.status(STATUS_CODES.OK).json({
      success: true,
      data: config,
    });
  } catch (error: any) {
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: error.message });
  }
};

export const updateRuleConfiguration = async (req: AuthenticatedRequest,res: Response): Promise<void> => {
  try {
    const updates = req.body;
    let config = await RuleConfig.findOne();
    if (!config) {
      config = new RuleConfig(updates);
    } else {
      const prev = config.toObject();
      Object.assign(config, updates);
      config.updatedBy = req.user?._id;
      config.updatedByName = req.user?.name;

      await logAuditEvent({
        action: 'RULE_CONFIG_UPDATED',
        entityType: 'RuleConfig',
        entityId: config._id.toString(),
        user: req.user,
        details: `Updated rule thresholds: Dispatch delay SLA ${config.dispatchDelayHoursThreshold}h, Unconfirmed SLA ${config.unconfirmedHoursThreshold}h, High-value ₹${config.highValueThreshold}`,
        previousValue: prev,
        newValue: config.toObject(),
      });
    }

    await config.save();

    // Trigger re-evaluation of all existing orders under the new thresholds
    const reevaluation = await reevaluateAllOrders(req.user);

    res.status(STATUS_CODES.OK).json({
      success: true,
      message: `Rule configuration updated. Re-evaluated ${reevaluation.totalOrdersEvaluated} orders, generated ${reevaluation.newExceptionsCount} new exceptions.`,
      data: {
        config,
        reevaluation,
      },
    });
  } catch (error: any) {
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: error.message });
  }
};
