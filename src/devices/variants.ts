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
  contactor_a: 'contactor', contactor_b: 'contactor', contactor_aux4: 'contactor', contactor_4p: 'contactor', contactor_mod: 'contactor', contactor_aux_a: 'contactor', contactor_aux2: 'contactor', contactor_4aux: 'contactor', contactor_blk: 'contactor',
  relay_spdt: 'relay', relay_8: 'relay', relay_11: 'relay', relay_led: 'relay',
  timer_dial_on: 'timer', timer_dial_off: 'timer', timer_dig_on: 'timer', timer_dig_off: 'timer', timer_twin: 'timer',
  iso3: 'isolator', iso4: 'isolator', panel_main: 'isolator',
};

export const kindOf = (type: string): string => KIND_OF[type] ?? type;
