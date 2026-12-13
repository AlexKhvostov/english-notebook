import { ref } from 'vue'

// Pointer events cover touch, pen and mouse. Vertical movement stays native scrolling.
export function useSwipe(onAnswer, disabled = () => false) {
  const offset = ref(0)
  const dragging = ref(false)
  let pointer = null
  let originX = 0
  let originY = 0
  let threshold = 64
  let moved = false

  function down(event) {
    if (disabled() || event.isPrimary === false || event.button !== 0 || pointer !== null) return
    const control = event.target.closest('button,a,input,select')
    if (control && !control.classList.contains('swipe-reveal')) return
    pointer = event.pointerId
    originX = event.clientX
    originY = event.clientY
    threshold = Math.max(48, Math.min(80, event.currentTarget.getBoundingClientRect().width * .23))
    moved = false
  }
  function move(event) {
    if (event.pointerId !== pointer || disabled()) return
    const x = event.clientX - originX
    const y = event.clientY - originY
    if (!dragging.value && Math.abs(y) > 8 && Math.abs(y) > Math.abs(x)) {
      pointer = null
      moved = true
      return
    }
    if (!dragging.value && Math.abs(x) > 8 && Math.abs(x) > Math.abs(y)) {
      dragging.value = true
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    if (dragging.value) {
      moved = true
      offset.value = x
    }
  }
  function end(event) {
    if (event.pointerId !== pointer) return
    const x = event.clientX - originX
    const y = event.clientY - originY
    const accepted = dragging.value && Math.abs(x) >= threshold && Math.abs(x) > Math.abs(y) * 1.2
    cancel(event)
    if (accepted && !disabled()) onAnswer(x > 0)
  }
  function cancel(event) {
    if (event.pointerId !== pointer) return
    pointer = null
    dragging.value = false
    offset.value = 0
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }
  function lostCapture(event) {
    // Touch can transfer implicit capture from a child to the card. The child's
    // bubbling lostpointercapture must not cancel the card's active gesture.
    if (event.target === event.currentTarget) cancel(event)
  }
  function click(event) {
    if (!moved) return
    event.preventDefault()
    event.stopPropagation()
    moved = false
  }
  return {offset,dragging,down,move,end,cancel,lostCapture,click}
}
