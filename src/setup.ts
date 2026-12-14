import { REVISION } from 'three'

const context = document.createElement('canvas').getContext('webgl2')
document.querySelector('#status')!.textContent =
  `Three.js r${REVISION} · WebGL 2 ${context ? 'available' : 'unavailable'} · Setup only`
context?.getExtension('WEBGL_lose_context')?.loseContext()
