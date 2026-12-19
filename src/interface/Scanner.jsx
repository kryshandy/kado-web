import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { lireQr } from '../coeur/signature'
import { Champ, Formulaire } from './communs'

/** Caméra et lecture en JavaScript : iPhone n'a pas de lecteur de QR intégré au navigateur. */
export function Scanner({ types, lu, consigne }) {
  const video = useRef(null)
  const [message, setMessage] = useState('')
  const dernier = useRef(lu)
  useEffect(() => { dernier.current = lu })
  const attendus = types.join()

  useEffect(() => {
    let flux, minuterie, fini = false
    const toile = document.createElement('canvas')
    const image = toile.getContext('2d', { willReadFrequently: true })
    const regarder = () => {
      const v = video.current
      if (fini || !v) return
      if (v.videoWidth) {
        const echelle = Math.min(1, 640 / v.videoWidth)
        toile.width = v.videoWidth * echelle
        toile.height = v.videoHeight * echelle
        image.drawImage(v, 0, 0, toile.width, toile.height)
        const { data, width, height } = image.getImageData(0, 0, toile.width, toile.height)
        const trouve = jsQR(data, width, height, { inversionAttempts: 'dontInvert' })
        const qr = trouve && lireQr(trouve.data)
        if (qr && attendus.split(',').includes(qr.type)) {
          fini = true
          navigator.vibrate?.(60)
          dernier.current(qr)
          return
        }
        if (trouve) setMessage('Ce n’est pas le bon code Kado.')
      }
      minuterie = setTimeout(regarder, 150)
    }
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'environment' } }).then((f) => {
      if (fini) return f.getTracks().forEach((t) => t.stop())
      flux = f
      video.current.srcObject = f
      return video.current.play().then(regarder)
    }).catch(() => setMessage('La caméra n’est pas disponible. Autorisez-la, ou collez le code ci-dessous.'))
    if (!navigator.mediaDevices) setMessage('Cet appareil n’a pas de caméra utilisable. Collez le code ci-dessous.')
    return () => { fini = true; clearTimeout(minuterie); flux?.getTracks().forEach((t) => t.stop()) }
  }, [attendus])

  return (
    <div className="pile">
      <div className="camera"><video ref={video} muted playsInline /><div className="cadre" /></div>
      <p className="centre" role="status">{message || consigne}</p>
      <details>
        <summary>Saisir le code à la main ou avec une douchette</summary>
        <Formulaire libelle="Continuer" genre="second plein" envoyer={({ code }) => {
          const qr = lireQr(code)
          if (!qr || !types.includes(qr.type)) throw new Error('Ce n’est pas le bon code Kado.')
          return dernier.current(qr)
        }}>
          <Champ nom="code" libelle="Code" autoComplete="off" required />
        </Formulaire>
      </details>
    </div>
  )
}
