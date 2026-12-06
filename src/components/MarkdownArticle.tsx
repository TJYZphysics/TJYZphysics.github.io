import { Check, Copy, X, ZoomIn } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ComponentPropsWithoutRef, type ReactNode } from 'react'
import ReactMarkdown, { type ExtraProps } from 'react-markdown'
import rehypeHighlight from 'rehype-highlight'
import rehypeKatex from 'rehype-katex'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import 'highlight.js/styles/github-dark.css'
import 'katex/dist/katex.min.css'
import LoadingImage from './LoadingImage'

export interface ArticleHeading {
  depth: number
  id: string
  text: string
}

const stripInlineMarkdown = (value: string) => value
  .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
  .replace(/[`*_~]/g, '')
  .trim()

const slugBase = (value: string) => stripInlineMarkdown(value)
  .toLowerCase()
  .replace(/<[^>]+>/g, '')
  .replace(/[^\p{Letter}\p{Number}\u4e00-\u9fff-]+/gu, '-')
  .replace(/^-+|-+$/g, '') || 'section'

function getArticleHeadingLines(body: string) {
  const counts = new Map<string, number>()
  let openFence = ''
  return body.split(/\r?\n/).flatMap((line, index) => {
    const fence = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/)
    if (openFence) {
      if (fence?.[1].startsWith(openFence) && !fence[2].trim()) openFence = ''
      return []
    }
    if (fence && (fence[1][0] === '~' || !fence[2].includes('`'))) {
      openFence = fence[1]
      return []
    }
    const match = line.match(/^(#{1,3})\s+(.+?)\s*#*\s*$/)
    if (!match) return []
    const text = stripInlineMarkdown(match[2])
    const base = slugBase(text)
    const count = counts.get(base) ?? 0
    counts.set(base, count + 1)
    return [{ line: index + 1, depth: match[1].length, id: count ? `${base}-${count}` : base, text }]
  })
}

export function getArticleHeadings(body: string): ArticleHeading[] {
  return getArticleHeadingLines(body).map(({ depth, id, text }) => ({ depth, id, text }))
}

const nodeText = (node: ReactNode): string => {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(nodeText).join('')
  if (node && typeof node === 'object' && 'props' in node) {
    return nodeText((node as { props?: { children?: ReactNode } }).props?.children)
  }
  return ''
}

const copyLabels = { idle: '复制代码', copied: '已复制', error: '复制失败' }
const copyIcons = { idle: Copy, copied: Check, error: X }

function MarkdownCodeBlock({ node: _node, ...props }: ComponentPropsWithoutRef<'pre'> & ExtraProps) {
  const pre = useRef<HTMLPreElement>(null)
  const [status, setStatus] = useState<keyof typeof copyLabels>('idle')
  const CopyIcon = copyIcons[status]

  useEffect(() => {
    if (status === 'idle') return
    const timeout = window.setTimeout(() => setStatus('idle'), 2500)
    return () => window.clearTimeout(timeout)
  }, [status])

  const copyCode = async () => {
    // Markdown appends one newline when rendering a block.
    const text = pre.current?.textContent?.replace(/\n$/, '') ?? ''
    try {
      await navigator.clipboard.writeText(text)
      setStatus('copied')
    } catch {
      setStatus('error')
    }
  }

  return (
    <div className="markdown-code-block">
      <pre {...props} ref={pre} />
      <button
        className="markdown-code-copy"
        type="button"
        aria-label={copyLabels[status]}
        title={copyLabels[status]}
        onClick={copyCode}
      >
        <CopyIcon aria-hidden="true" />
      </button>
      <span className="sr-only" role="status">{status === 'idle' ? '' : copyLabels[status]}</span>
    </div>
  )
}

export default function MarkdownArticle({ body, className = '' }: { body: string; className?: string }) {
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null)
  const headingIdsByLine = useMemo(
    () => new Map(getArticleHeadingLines(body).map(({ line, id }) => [line, id])),
    [body],
  )

  useEffect(() => {
    if (!lightbox) return
    const close = (event: KeyboardEvent) => event.key === 'Escape' && setLightbox(null)
    document.body.classList.add('lightbox-open')
    window.addEventListener('keydown', close)
    return () => {
      document.body.classList.remove('lightbox-open')
      window.removeEventListener('keydown', close)
    }
  }, [lightbox])

  const heading = (level: 1 | 2 | 3) => ({ children, node, ...props }: { children?: ReactNode; node?: { position?: { start?: { line?: number } } } }) => {
    const text = nodeText(children)
    const id = headingIdsByLine.get(node?.position?.start?.line ?? -1) ?? slugBase(text)
    const Tag = `h${level}` as const
    return <Tag id={id} {...props}>{children}<a className="heading-anchor" href={`#${id}`} aria-hidden="true" tabIndex={-1}>#</a></Tag>
  }

  return (
    <>
      <article className={`markdown-body ${className}`}>
        <ReactMarkdown
          remarkPlugins={[remarkGfm, remarkMath]}
          rehypePlugins={[rehypeKatex, rehypeHighlight]}
          components={{
            h1: heading(1),
            h2: heading(2),
            h3: heading(3),
            pre: MarkdownCodeBlock,
            a: ({ href, children, ...props }) => {
              const external = href?.startsWith('http')
              return <a href={href} target={external ? '_blank' : undefined} rel={external ? 'noreferrer' : undefined} {...props}>{children}</a>
            },
            table: ({ children, node: _node, ...props }) => (
              <div className="markdown-table">
                <table {...props}>{children}</table>
              </div>
            ),
            img: ({ src, alt = '', ...props }) => src ? (
              <button className="markdown-image" type="button" onClick={() => setLightbox({ src, alt })} aria-label={`放大图片${alt ? `：${alt}` : ''}`}>
                <LoadingImage src={src} alt={alt} loading="lazy" {...props} />
                <span aria-hidden="true"><ZoomIn /></span>
              </button>
            ) : null,
          }}
        >{body}</ReactMarkdown>
      </article>
      {lightbox && (
        <div className="image-lightbox" role="dialog" aria-modal="true" aria-label="图片预览" onClick={() => setLightbox(null)}>
          <button type="button" onClick={() => setLightbox(null)} aria-label="关闭图片预览"><X /></button>
          <figure onClick={(event) => event.stopPropagation()}>
            <LoadingImage src={lightbox.src} alt={lightbox.alt} />
            {lightbox.alt && <figcaption>{lightbox.alt}</figcaption>}
          </figure>
        </div>
      )}
    </>
  )
}
