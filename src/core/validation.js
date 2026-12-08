export const isRoomCode = (code) => typeof code === 'string' && /^[A-Z0-9]{4,8}$/.test(code);

export const isUserName = (name) =>
  typeof name === 'string' && name.trim().length > 0 && name.length <= 20;

export const isCursor = ({ x, y }) =>
  [x, y].every((n) => Number.isFinite(n) && n >= 0 && n <= 5000);