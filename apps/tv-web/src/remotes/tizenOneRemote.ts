export type TvRemoteAction =
  | 'BACK'
  | 'PLAY_PAUSE'
  | 'PLAY'
  | 'PAUSE'
  | 'REWIND'
  | 'FAST_FORWARD'
  | 'UP'
  | 'DOWN'
  | 'LEFT'
  | 'RIGHT'
  | 'SELECT'
  | 'UNKNOWN';

/**
 * Bảng mã phím chính thức của Samsung One Remote trên Tizen OS TV.
 * (Tham khảo kiến trúc `jellyfin/jellyfin-tizen`, GPL-2.0 — viết lại sạch).
 */
export const TIZEN_ONE_REMOTE_KEYS = {
  RETURN: 10009,
  MEDIA_PLAY_PAUSE: 10252,
  MEDIA_PLAY: 415,
  MEDIA_PAUSE: 19,
  MEDIA_REWIND: 412,
  MEDIA_FAST_FORWARD: 417,
  ARROW_UP: 38,
  ARROW_DOWN: 40,
  ARROW_LEFT: 37,
  ARROW_RIGHT: 39,
  ENTER: 13,
} as const;

export const TIZEN_REGISTER_KEY_NAMES: readonly string[] = [
  'MediaPlayPause',
  'MediaPlay',
  'MediaPause',
  'MediaRewind',
  'MediaFastForward',
] as const;

export interface TizenGlobalApi {
  tvinputdevice?: {
    registerKey?: (keyName: string) => void;
  };
  application?: {
    getCurrentApplication?: () => {
      exit?: () => void;
    };
  };
}

/**
 * Đăng ký các phím media của Samsung One Remote an toàn (bỏ qua êm khi chạy ngoài Tizen TV).
 */
export function registerTizenRemoteKeys(tizenApi?: TizenGlobalApi): string[] {
  const registerFn = tizenApi?.tvinputdevice?.registerKey;
  if (typeof registerFn !== 'function') {
    return [];
  }
  const registered: string[] = [];
  for (const name of TIZEN_REGISTER_KEY_NAMES) {
    try {
      registerFn(name);
      registered.push(name);
    } catch {
      // Một số model Samsung TV cũ có thể từ chối đăng ký phím không có trên remote
    }
  }
  return registered;
}

export function mapTizenKeyToAction(keyCode: number): TvRemoteAction {
  switch (keyCode) {
    case TIZEN_ONE_REMOTE_KEYS.RETURN:
      return 'BACK';
    case TIZEN_ONE_REMOTE_KEYS.MEDIA_PLAY_PAUSE:
      return 'PLAY_PAUSE';
    case TIZEN_ONE_REMOTE_KEYS.MEDIA_PLAY:
      return 'PLAY';
    case TIZEN_ONE_REMOTE_KEYS.MEDIA_PAUSE:
      return 'PAUSE';
    case TIZEN_ONE_REMOTE_KEYS.MEDIA_REWIND:
      return 'REWIND';
    case TIZEN_ONE_REMOTE_KEYS.MEDIA_FAST_FORWARD:
      return 'FAST_FORWARD';
    case TIZEN_ONE_REMOTE_KEYS.ARROW_UP:
      return 'UP';
    case TIZEN_ONE_REMOTE_KEYS.ARROW_DOWN:
      return 'DOWN';
    case TIZEN_ONE_REMOTE_KEYS.ARROW_LEFT:
      return 'LEFT';
    case TIZEN_ONE_REMOTE_KEYS.ARROW_RIGHT:
      return 'RIGHT';
    case TIZEN_ONE_REMOTE_KEYS.ENTER:
      return 'SELECT';
    default:
      return 'UNKNOWN';
  }
}

export function exitTizenAppSafely(tizenApi?: TizenGlobalApi): boolean {
  try {
    const app = tizenApi?.application?.getCurrentApplication?.();
    if (app && typeof app.exit === 'function') {
      app.exit();
      return true;
    }
  } catch {
    // Bỏ qua an toàn khi không chạy trong Tizen shell
  }
  return false;
}
