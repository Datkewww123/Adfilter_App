export type TvFocusDirection = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT' | 'SELECT' | 'BACK';

export type TvDirectionalMove = Exclude<TvFocusDirection, 'SELECT' | 'BACK'>;

export interface TvFocusNode {
  id: string;
  row: number;
  col: number;
  disabled?: boolean;
}

export interface TvVirtualCursorState {
  x: number;
  y: number;
  stepPx: number;
  viewportWidth: number;
  viewportHeight: number;
  active: boolean;
}

export const TV_YOUTUBE_URL = 'https://www.youtube.com/tv' as const;

const TV_VIDEO_HOSTS = [
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'twitch.tv',
  'www.twitch.tv',
  'm.twitch.tv',
  'vimeo.com',
  'player.vimeo.com',
] as const;

/**
 * Tìm node focusable tiếp theo trên lưới 10-foot UI theo hướng bấm Remote D-Pad.
 * Ưu tiên node cùng hàng (LEFT/RIGHT) hoặc cùng cột (UP/DOWN), fallback khoảng cách Manhattan gần nhất.
 * Giữ nguyên currentId nếu đang ở biên và không còn node hợp lệ theo hướng đó.
 */
export function resolveNextTvFocus(
  nodes: readonly TvFocusNode[],
  currentId: string,
  direction: TvDirectionalMove,
): string {
  const current = nodes.find((n) => n.id === currentId);
  if (!current) {
    return nodes.find((n) => !n.disabled)?.id ?? currentId;
  }

  const candidates = nodes.filter((node) => {
    if (node.disabled || node.id === current.id) return false;
    switch (direction) {
      case 'UP':
        return node.row < current.row;
      case 'DOWN':
        return node.row > current.row;
      case 'LEFT':
        return node.col < current.col;
      case 'RIGHT':
        return node.col > current.col;
    }
  });

  if (candidates.length === 0) {
    return current.id;
  }

  const scored = candidates.map((node) => {
    const dRow = Math.abs(node.row - current.row);
    const dCol = Math.abs(node.col - current.col);
    const sameAxis =
      direction === 'UP' || direction === 'DOWN' ? dCol === 0 : dRow === 0;
    const primary = direction === 'UP' || direction === 'DOWN' ? dRow : dCol;
    const secondary = direction === 'UP' || direction === 'DOWN' ? dCol : dRow;
    const score = (sameAxis ? 0 : 100) + primary * 10 + secondary * 3;
    return { node, score };
  });

  scored.sort((a, b) => a.score - b.score || a.node.id.localeCompare(b.node.id));
  return scored[0]?.node.id ?? current.id;
}

export function createTvVirtualCursor(
  viewportWidth: number = 1280,
  viewportHeight: number = 720,
  stepPx: number = 48,
): TvVirtualCursorState {
  const width = Math.max(100, Math.round(viewportWidth));
  const height = Math.max(100, Math.round(viewportHeight));
  return {
    x: Math.round(width / 2),
    y: Math.round(height / 2),
    stepPx: Math.max(4, Math.round(stepPx)),
    viewportWidth: width,
    viewportHeight: height,
    active: false,
  };
}

/**
 * Di chuyển con trỏ ảo trên trình duyệt TV bằng phím mũi tên Remote D-Pad,
 * tự động kẹp tọa độ an toàn trong phạm vi [0, viewport].
 */
export function moveTvVirtualCursor(
  state: TvVirtualCursorState,
  direction: TvDirectionalMove,
): TvVirtualCursorState {
  let nextX = state.x;
  let nextY = state.y;

  switch (direction) {
    case 'UP':
      nextY = Math.max(0, state.y - state.stepPx);
      break;
    case 'DOWN':
      nextY = Math.min(state.viewportHeight, state.y + state.stepPx);
      break;
    case 'LEFT':
      nextX = Math.max(0, state.x - state.stepPx);
      break;
    case 'RIGHT':
      nextX = Math.min(state.viewportWidth, state.x + state.stepPx);
      break;
  }

  return {
    ...state,
    x: nextX,
    y: nextY,
  };
}

/**
 * Nhận diện URL phát video trên Smart TV để tự động bật KeepAwake (giữ màn hình sáng khi xem).
 */
export function isTvVideoPlaybackUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  let parsed: URL;
  try {
    parsed = new URL(trimmed.includes('://') ? trimmed : `https://${trimmed}`);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return false;
  }

  const host = parsed.hostname.toLowerCase();
  if (!TV_VIDEO_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) {
    return false;
  }

  if (host.includes('youtube.com')) {
    const path = parsed.pathname.toLowerCase();
    return (
      path.startsWith('/tv') ||
      path.startsWith('/watch') ||
      path.startsWith('/shorts') ||
      path === '/' ||
      path === ''
    );
  }

  return true;
}
