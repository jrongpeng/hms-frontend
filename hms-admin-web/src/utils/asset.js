/**
 * 设备与试剂台账接口层（P1-8）。
 * 后端 AssetController，统一挂 /admin/v2/asset。
 * 设备档案 / 校准维保记录 / 试剂档案 / 批号效期库存 / 出入库流水 / 临期提醒。
 */
import request from '@/utils/request'
import { ctx } from '@/utils/v2'

const B = '/admin/v2/asset'
const get = (path, params) => request.get(B + path, { params, silent: true })
const post = (path, data) => request.post(B + path, data, { silent: true })

export const assetApi = {
  overview: (params) => get('/overview', params),

  /* 设备 */
  devicePage: (params) => get('/device/page', params),
  deviceDetail: (id) => get('/device/' + id),
  deviceNextCode: () => get('/device/next-code'),
  deviceSave: (data) => post('/device/save', { ...ctx('md-device', 'asset.device.save'), ...data }),
  deviceStatus: (deviceIds, status) =>
    post('/device/status', { ...ctx('md-device', 'asset.device.status'), deviceIds, status }),
  deviceRemove: (deviceIds) => post('/device/delete', { ...ctx('md-device', 'asset.device.delete'), deviceIds }),
  deviceOptions: (params) => get('/device/options', params),
  deviceRecords: (id) => get('/device/' + id + '/records'),
  deviceRecordSave: (data) => post('/device/record/save', { ...ctx('md-device', 'asset.record.save'), ...data }),
  deviceRecordRemove: (recordId) => post('/device/record/delete', { recordId }),

  /* 试剂 */
  reagentPage: (params) => get('/reagent/page', params),
  reagentDetail: (id) => get('/reagent/' + id),
  reagentNextCode: () => get('/reagent/next-code'),
  reagentSave: (data) => post('/reagent/save', { ...ctx('md-reagent', 'asset.reagent.save'), ...data }),
  reagentStatus: (reagentIds, status) =>
    post('/reagent/status', { ...ctx('md-reagent', 'asset.reagent.status'), reagentIds, status }),
  reagentRemove: (reagentIds) => post('/reagent/delete', { ...ctx('md-reagent', 'asset.reagent.delete'), reagentIds }),
  reagentOptions: (params) => get('/reagent/options', params),

  /* 批号与出入库 */
  batches: (reagentId) => get('/reagent/batches', { reagentId }),
  batchPage: (params) => get('/batch/page', params),
  batchSave: (data) => post('/batch/save', { ...ctx('md-reagent', 'asset.batch.save'), ...data }),
  batchStatus: (batchIds, status) => post('/batch/status', { batchIds, status }),
  flowSave: (data) => post('/flow/save', { ...ctx('md-reagent', 'asset.flow.save'), ...data }),
  flowPage: (params) => get('/flow/page', params),

  /* 临期提醒 */
  alertList: (params) => get('/alert/list', params),
  alertScan: (warnDays) => post('/alert/scan', { warnDays }),
  alertHandle: (alertIds, status, remark) =>
    post('/alert/handle', { ...ctx('md-alert', 'asset.alert.handle'), alertIds, status, remark })
}
