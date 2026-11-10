import { Monitor, Smartphone } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Segmented } from '../ui'

// Vitrine de la maquette : montre l'appli au format téléphone ou PC, avec plus ou moins de verre.

type Device = 'phone' | 'pc'
type Verre = 'doux' | 'fort'

const SIZES: Record<Device, { w: number; h: number }> = {
  phone: { w: 390, h: 844 },
  pc: { w: 1360, h: 860 },
}

export default function Harness() {
  const [device, setDevice] = useState<Device>('phone')
  const [verre, setVerre] = useState<Verre>('fort')
  const [scale, setScale] = useState(1)
  const [src, setSrc] = useState(() => `/?cadre=1&verre=fort${location.hash}`)
  const stage = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const size = SIZES[device]

  useEffect(() => {
    const el = stage.current
    if (!el) return
    const fit = () => setScale(Math.min(1, el.clientWidth / size.w, el.clientHeight / size.h))
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(el)
    return () => observer.disconnect()
  }, [size.w, size.h])

  const changeDevice = (next: Device) => {
    const hash = frame.current?.contentWindow?.location.hash ?? ''
    setSrc(`/?cadre=1&verre=${verre}${hash}`)
    setDevice(next)
  }

  const changeVerre = (next: Verre) => {
    setVerre(next)
    frame.current?.contentWindow?.postMessage({ verre: next }, location.origin)
  }

  return (
    <div className="harness">
      <div className="aura" aria-hidden />
      <div className="harness-bar">
        <div className="harness-device">
          <Smartphone size={15} aria-hidden />
          <Segmented
            label="Format"
            value={device}
            onChange={changeDevice}
            options={[
              { value: 'phone', label: 'Téléphone' },
              { value: 'pc', label: 'PC' },
            ]}
          />
          <Monitor size={15} aria-hidden />
        </div>
        <Segmented
          label="Effet verre"
          value={verre}
          onChange={changeVerre}
          options={[
            { value: 'doux', label: 'Verre doux' },
            { value: 'fort', label: 'Verre fort' },
          ]}
        />
      </div>
      <div className="stage" ref={stage}>
        <div className={`device device-${device}`} style={{ width: size.w * scale, height: size.h * scale }}>
          <iframe
            key={device}
            ref={frame}
            title="Maquette Dave Muscu"
            src={src}
            style={{ width: size.w, height: size.h, transform: `scale(${scale})` }}
          />
        </div>
      </div>
    </div>
  )
}
