/**
 * Biến thể theo số cực: thiết bị mới (ví dụ `mcb2`, `fuse3`, `rcd2`, `iso4`) có hình và số chân riêng
 * nhưng dùng chung hành vi mô phỏng với thiết bị gốc. Thiết bị cũ (`mcb`, `fuse`, `rcd`) giữ nguyên
 * `type` nên dự án đã lưu vẫn mở được.
 */
export const KIND_OF: Record<string, string> = {
  mcb1: 'mcb', mcb2: 'mcb', mcb4: 'mcb', mcbk1: 'mcb', mcbk2: 'mcb',
  fuse2: 'fuse', fuse3: 'fuse', fuse4: 'fuse',
  rcd1n: 'rcd', rcd2: 'rcd', rcd3: 'rcd',
  conveyor: 'motor3_kdb',
  conveyor_pro: 'motor3_kdb',
  conveyor_sort: 'motor3_kdb',
  conveyor_safe: 'motor3_kdb',
  contactor_a: 'contactor', contactor_b: 'contactor', contactor_aux4: 'contactor', contactor_4p: 'contactor', contactor_mod: 'contactor', contactor_aux_a: 'contactor', contactor_aux2: 'contactor', contactor_4aux: 'contactor', contactor_blk: 'contactor', contactor_mc: 'contactor',
  relay_spdt: 'relay', relay_8: 'relay', relay_11: 'relay', relay_led: 'relay',
  timer_dial_on: 'timer', timer_dial_off: 'timer', timer_dig_on: 'timer', timer_dig_off: 'timer', timer_twin: 'timer',
  plc_fx3u14: 'plc', plc_fx3u24: 'plc', plc_fx3u32: 'plc', plc_s71212: 'plc', plc_s71214: 'plc', plc_logo8: 'plc',
  plc_cp1e20: 'plc', plc_cp1e40: 'plc', plc_dvp14: 'plc', plc_dvp24: 'plc', plc_zelio10: 'plc', plc_zelio26: 'plc',
  plcx_i8: 'plcx', plcx_o8: 'plcx', plcx_io16: 'plcx', plcx_ai4: 'plcx', plcx_485: 'plcx',
  iso3: 'isolator', iso4: 'isolator', panel_main: 'isolator',
};

export const kindOf = (type: string): string => KIND_OF[type] ?? type;
