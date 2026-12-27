import type { TvRemoteAction } from './tizenOneRemote';

/**
 * Bảng mã phím LG Magic Remote trên webOS TV (nổi bật phím Back = 461).
 * (Tham khảo kiến trúc `jellyfin/jellyfin-webos`, MPL-2.0 — viết lại sạch).
 */
export const WEBOS_MAGIC_REMOTE_KEYS = {
  BACK: 461,
  PLAY: 415,
  PAUSE: 19,
  REWIND: 412,
  FAST_FORWARD: 417,
  ARROW_UP: 38,
  ARROW_DOWN: 40,
  ARROW_LEFT: 37,
  ARROW_RIGHT: 39,
  ENTER: 13,
} as const;

export interface WebOsGlobalApi {
  platformBack?: () => void;
}

export interface MagicRemotePointerState {
  cursorVisible: boolean;
  inputMode: 'pointer' | 'dpad';
}

export interface MagicRemotePointerController {
  handleCursorStateChange: (visibility: boolean) => MagicRemotePointerState;
  handleDpadInput: () => MagicRemotePointerState;
  getState: () => MagicRemotePointerState;
}

export function mapWebOsKeyToAction(keyCode: number): TvRemoteAction {
  switch (keyCode) {
    case WEBOS_MAGIC_REMOTE_KEYS.BACK:
      return 'BACK';
    case WEBOS_MAGIC_REMOTE_KEYS.PLAY:
      return 'PLAY';
    case WEBOS_MAGIC_REMOTE_KEYS.PAUSE:
      return 'PAUSE';
    case WEBOS_MAGIC_REMOTE_KEYS.REWIND:
      return 'REWIND';
    case WEBOS_MAGIC_REMOTE_KEYS.FAST_FORWARD:
      return 'FAST_FORWARD';
    case WEBOS_MAGIC_REMOTE_KEYS.ARROW_UP:
      return 'UP';
    case WEBOS_MAGIC_REMOTE_KEYS.ARROW_DOWN:
      return 'DOWN';
    case WEBOS_MAGIC_REMOTE_KEYS.ARROW_LEFT:
      return 'LEFT';
    case WEBOS_MAGIC_REMOTE_KEYS.ARROW_RIGHT:
      return 'RIGHT';
    case WEBOS_MAGIC_REMOTE_KEYS.ENTER:
      return 'SELECT';
    default:
      return 'UNKNOWN';
  }
}

/**
 * Chuyển đổi mượt giữa chế độ con trỏ chuột bay LG Magic Remote (`cursorStateChange`)
 * và chế độ focus ring 10-foot (D-Pad).
 */
export function createMagicRemotePointerController(): MagicRemotePointerController {
  let state: MagicRemotePointerState = {
    cursorVisible: false,
    inputMode: 'dpad',
  };

  return {
    handleCursorStateChange(visibility: boolean): MagicRemotePointerState {
      state = {
        cursorVisible: Boolean(visibility),
        inputMode: visibility ? 'pointer' : 'dpad',
      };
      return { ...state };
    },
    handleDpadInput(): MagicRemotePointerState {
      state = {
        cursorVisible: false,
        inputMode: 'dpad',
      };
      return { ...state };
    },
    getState(): MagicRemotePointerState {
      return { ...state };
    },
  };
}

export function triggerWebOsBack(webOsApi?: WebOsGlobalApi): boolean {
  try {
    if (typeof webOsApi?.platformBack === 'function') {
      webOsApi.platformBack();
      return true;
    }
  } catch {
    // Bỏ qua an toàn khi chạy ngoài webOS TV
  }
  return false;
}
