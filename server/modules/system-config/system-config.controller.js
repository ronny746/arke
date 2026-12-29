const SystemConfigService = require('./system-config.service');
const { successResponse } = require('../../common/responses');
const { resolveConfig } = require('../exams/jee-percentile');
const { resolveNeetConfig } = require('../exams/neet-percentile');

exports.updateConfig = async (req, res, next) => {
  try {
    const data = await SystemConfigService.updateConfig(req.user, req.body);
    return successResponse(res, 'System configuration updated successfully', data);
  } catch (error) {
    next(error);
  }
};

exports.getConfig = async (req, res, next) => {
  try {
    const config = await SystemConfigService.getConfig(req.user);
    const data = config?.toObject ? config.toObject() : { ...config };
    // The table and level numbers actually in use (built-in defaults while
    // nothing is saved), so System Settings can show and edit them.
    data.jeePercentileEffective = resolveConfig(data.jeePercentileConfig);
    data.neetPercentileEffective = resolveNeetConfig(data.neetPercentileConfig);
    return successResponse(res, 'System configuration retrieved successfully', data);
  } catch (error) {
    next(error);
  }
};
