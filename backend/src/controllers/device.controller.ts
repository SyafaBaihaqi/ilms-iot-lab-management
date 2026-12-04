import { Request, Response, NextFunction } from 'express';
import { DeviceService } from '../services/device.service';
import { registerDeviceSchema, updateDeviceSchema } from '../validators/device.validator';
import { sendSuccess } from '../utils/response';
import { auditRequest } from '../utils/audit';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { DeviceRequest } from '../middlewares/apiKey.middleware';

export class DeviceController {
  static async getAll(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await DeviceService.getAll();
      return sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }

  static async create(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const validated = registerDeviceSchema.parse(req.body);
      const existing = await DeviceService.getByEsp32Id(validated.esp32Id);
      if (existing) {
        throw {
          statusCode: 409,
          message: `Device dengan ESP32 ID "${validated.esp32Id}" sudah terdaftar`,
          code: 'DEVICE_EXISTS'
        };
      }
      const result = await DeviceService.registerDevice(validated);
      await auditRequest(req, 'device.create', 'Device', validated.esp32Id, {
        esp32Id: validated.esp32Id,
        deviceName: validated.deviceName
      });
      return sendSuccess(res, result, 'Device created. Save the API key!', 201);
    } catch (err) {
      next(err);
    }
  }

  static async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await DeviceService.getById(req.params.id);
      return sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }

  static async update(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const validated = updateDeviceSchema.parse(req.body);
      const result = await DeviceService.update(req.params.id, validated);
      await auditRequest(req, 'device.update', 'Device', req.params.id, {
        changes: Object.keys(validated)
      });
      return sendSuccess(res, result, 'Device updated successfully');
    } catch (err) {
      next(err);
    }
  }

  static async delete(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      await DeviceService.delete(req.params.id);
      await auditRequest(req, 'device.delete', 'Device', req.params.id);
      return sendSuccess(res, null, 'Device deleted successfully');
    } catch (err) {
      next(err);
    }
  }

  // ===== ESP32 Public/Device Endpoints =====

  static async register(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = registerDeviceSchema.parse(req.body);
      const result = await DeviceService.registerDevice(validated);
      return sendSuccess(res, result, 'Device registered. Save your API key!', result.apiKey ? 201 : 200);
    } catch (err) {
      next(err);
    }
  }

  static async heartbeat(req: DeviceRequest, res: Response, next: NextFunction) {
    try {
      const ip = req.ip || req.headers['x-forwarded-for'] as string;
      const result = await DeviceService.heartbeat(req.device!.id, ip);
      return sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }

  static async getConfig(req: DeviceRequest, res: Response, next: NextFunction) {
    try {
      const device = await DeviceService.getById(req.device!.id);
      return sendSuccess(res, {
        deviceId: device.id,
        esp32Id: device.esp32Id,
        location: device.location,
        firmwareVersion: device.firmwareVersion,
        heartbeatIntervalSeconds: 60,
        serverTime: new Date().toISOString()
      });
    } catch (err) {
      next(err);
    }
  }
}