type UnauthorizedListener = () => void

let onUnauthorized: UnauthorizedListener | null = null

export function setUnauthorizedHandler(handler: UnauthorizedListener | null) {
  onUnauthorized = handler
}

export function notifyUnauthorized() {
  onUnauthorized?.()
}
