/**
 * Lưu tệp cho người dùng. Trong trang đăng trên Claude, trình xem chặn tải tệp do trang tự khởi động,
 * nên dùng khả năng `downloads` do trình xem cấp; ngoài môi trường đó dùng liên kết tải thông thường.
 */
interface DownloadsApi {
  save(opts: { filename: string; data: Blob | string | Uint8Array }): Promise<unknown>;
}
interface ClaudeGlobal {
  use?: (name: string) => Promise<unknown>;
}

export type SaveOutcome = 'saved' | 'cancelled' | 'failed';

export async function saveFile(filename: string, blob: Blob): Promise<SaveOutcome> {
  const claude = (globalThis as { claude?: ClaudeGlobal }).claude;
  if (claude?.use) {
    try {
      const dl = (await claude.use('downloads')) as DownloadsApi | null;
      if (dl) {
        await dl.save({ filename, data: blob });
        return 'saved';
      }
    } catch (e) {
      const code = (e as { code?: string })?.code ?? '';
      if (/declin|cancel|denied|not_granted|dismiss/i.test(code + String((e as Error)?.message))) return 'cancelled';
      return 'failed';
    }
  }
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return 'saved';
  } catch {
    return 'failed';
  }
}
