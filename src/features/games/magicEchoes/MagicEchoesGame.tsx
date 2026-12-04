import type { SyntheticEvent } from 'react'
import embedStyles from './embed.css?raw'

export function MagicEchoesGame() {
  const prepareFrame = (event: SyntheticEvent<HTMLIFrameElement>) => {
    const doc = event.currentTarget.contentDocument
    if (!doc || doc.getElementById('magic-echoes-embed-styles')) return
    const style = doc.createElement('style')
    style.id = 'magic-echoes-embed-styles'
    style.textContent = embedStyles
    doc.head.appendChild(style)
  }

  return (
    <div className="magic-echoes-viewport">
      <iframe
        className="magic-echoes-frame"
        src={`${import.meta.env.BASE_URL}games/magic-echoes/index.html`}
        title="魔法回响"
        onLoad={prepareFrame}
        allowFullScreen
      />
    </div>
  )
}
