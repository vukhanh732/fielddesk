'use client'
import { useRef, useEffect } from 'react'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export default function LaptopScene({ status }: { status: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
    if (!context) return
    const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true })
    const scene = new T.Scene(),
      laptop = new T.Group()
    scene.add(laptop, new T.HemisphereLight(0xffffff, 0x9faafa, 2))
    const light = new T.DirectionalLight(0xfffaff, 2.2)
    light.position.set(-4, 7, 4)
    scene.add(light)
    const camera = new T.OrthographicCamera(-3, 3, 2.2, -2.2, 0.1, 50)
    camera.position.set(0, 5.2, 10)
    camera.lookAt(0, 1, 0)
    const silver = new T.MeshStandardMaterial({ color: 0xd0daef, metalness: 0.32, roughness: 0.4 })
    const dark = new T.MeshStandardMaterial({ color: 0x182139 })
    const blue = new T.MeshStandardMaterial({ color: 0x345df5 })
    function block(
      group: T.Group,
      mat: T.Material,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      r = 0.025,
    ) {
      const mesh = new T.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), mat)
      mesh.position.set(x, y, z)
      group.add(mesh)
      return mesh
    }
    block(laptop, silver, 0, 0, 0, 4, 0.16, 2.62, 0.075)
    block(laptop, dark, 0, 0.081, -0.38, 3.69, 0.02, 1.56)
    const key = new T.BoxGeometry(0.208, 0.043, 0.206)
    for (let row = 0; row < 6; row++)
      for (let col = 0; col < 15; col++) {
        if (row === 5 && col >= 4 && col <= 10) continue
        const k = new T.Mesh(key, row === 3 && col === 14 ? blue : dark)
        k.position.set((col - 7) * 0.243, 0.113, row * 0.25 - 1)
        laptop.add(k)
      }
    block(laptop, dark, 0, 0.113, 0.25, 1.66, 0.043, 0.21)
    block(laptop, new T.MeshStandardMaterial({ color: 0xabbad6 }), 0, 0.081, 0.84, 1.4, 0.01, 0.76)
    const lid = new T.Group()
    laptop.add(lid)
    lid.position.set(0, 0.07, -1.24)
    lid.rotation.x = -0.22
    block(lid, silver, 0, 1.22, 0, 4, 2.45, 0.11, 0.054)
    block(lid, dark, 0, 1.22, 0.053, 3.96, 2.41, 0.021)
    const panel = document.createElement('canvas')
    panel.width = 960
    panel.height = 540
    const ctx = panel.getContext('2d')!
    ctx.fillStyle = '#203ccb'
    ctx.fillRect(0, 0, 960, 540)
    ctx.strokeStyle = '#5271ed'
    ctx.lineWidth = 2
    for (let i = 0; i < 17; i++) {
      ctx.beginPath()
      ctx.arc(900, 270, 120 + 19 * i, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.fillStyle = '#fff'
    ctx.font = '32px monospace'
    ctx.fillText('SB-LT-014', 56, 84)
    ctx.font = 'bold 68px Arial'
    ctx.fillText('Endpoint', 56, 225)
    ctx.fillText('security', 56, 299)
    ctx.font = '38px monospace'
    ctx.fillText(status, 56, 460)
    ctx.fillStyle = status.endsWith('Verified') ? '#88ffcd' : '#ffb653'
    ctx.fill(new Path2D('M733 134L848 173V270Q848 359 733 417Q618 359 618 270V173Z'))
    ctx.fillStyle = '#152047'
    ctx.font = 'bold 152px Arial'
    ctx.textAlign = 'center'
    ctx.fillText(status.endsWith('Verified') ? '✓' : status.endsWith('Open') ? '!' : 'i', 733, 326)
    const texture = new T.CanvasTexture(panel)
    texture.colorSpace = T.SRGBColorSpace
    const screen = new T.Mesh(
      new T.PlaneGeometry(3.8, 2.14),
      new T.MeshBasicMaterial({ map: texture }),
    )
    screen.position.set(0, 1.23, 0.066)
    lid.add(screen)
    const shadow = new T.Mesh(
      new T.PlaneGeometry(4.06, 2.7),
      new T.MeshBasicMaterial({ transparent: true, opacity: 0.17, color: 0x253d99 }),
    )
    shadow.rotation.x = -Math.PI / 2
    shadow.position.set(0.1, -0.2, 0.07)
    laptop.add(shadow)
    const draw = (angle = 0.52) => {
      laptop.rotation.y = angle
      renderer.render(scene, camera)
    }
    const resize = new ResizeObserver(() => {
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
      renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
      draw()
    })
    resize.observe(canvas)
    draw()
    canvas.style.opacity = '1'
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && !matchMedia('(prefers-reduced-motion: reduce)').matches)
        draw(0.52 + (e.offsetX / canvas.clientWidth - 0.5) * 0.65)
    }
    const reset = () => draw()
    const hide = () => {
      canvas.style.opacity = '0'
    }
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerleave', reset)
    canvas.addEventListener('webglcontextlost', hide)
    return () => {
      resize.disconnect()
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerleave', reset)
      canvas.removeEventListener('webglcontextlost', hide)
      hide()
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose()
          o.material.dispose()
        }
      })
      texture.dispose()
      renderer.dispose()
    }
  }, [status])
  return <canvas ref={ref} aria-hidden="true" />
}
