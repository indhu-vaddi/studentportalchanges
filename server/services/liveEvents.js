import { EventEmitter } from "node:events";

export const liveEvents = new EventEmitter();
liveEvents.setMaxListeners(0);
let connectedCount = 0;

export function emitPortalEvent(type, data = {}) {
  liveEvents.emit("portal", { type, data, at: new Date().toISOString() });
}

export function changeConnectedCount(delta) {
  connectedCount = Math.max(0, connectedCount + delta);
}

export function getConnectedCount() {
  return connectedCount;
}
