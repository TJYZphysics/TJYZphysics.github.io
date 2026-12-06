import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import MarkdownArticle, { getArticleHeadings } from './MarkdownArticle'

describe('MarkdownArticle', () => {
  it('creates stable unique table-of-contents anchors', () => {
    expect(getArticleHeadings('## 运动方程\n### 解法\n## 运动方程')).toEqual([
      { depth: 2, id: '运动方程', text: '运动方程' },
      { depth: 3, id: '解法', text: '解法' },
      { depth: 2, id: '运动方程-1', text: '运动方程' },
    ])
    const { container } = render(<MarkdownArticle body={'## 运动方程\n### 解法\n## 运动方程'} />)
    expect(container.querySelector('[id="运动方程"]')).toBeInTheDocument()
    expect(container.querySelector('[id="运动方程-1"]')).toBeInTheDocument()
  })

  it('skips headings inside code fences when building the table of contents', () => {
    const body = [
      '## 提示词',
      '````md', '## 提示词', '```', '## 示例', '````',
      '~~~text', '## 示例', '~~~',
      '## 提示词',
    ].join('\n')
    const headings = getArticleHeadings(body)
    expect(headings.map(({ id }) => id)).toEqual(['提示词', '提示词-1'])
    const { container } = render(<MarkdownArticle body={body} />)
    expect([...container.querySelectorAll('h2')].map(({ id }) => id)).toEqual(headings.map(({ id }) => id))
  })

  it('renders KaTeX, highlighted code and an accessible image lightbox', () => {
    render(<MarkdownArticle body={'## 方程\n\n$E=mc^2$\n\n```js\nconst c = 3\n```\n\n![实验图](/experiment.png)'} />)
    expect(document.querySelector('.katex')).toBeInTheDocument()
    expect(document.querySelector('code.hljs')).toBeInTheDocument()
    const image = screen.getByRole('img', { name: '实验图' })
    expect(image).toHaveAttribute('data-image-state', 'loading')
    fireEvent.load(image)
    expect(image).toHaveAttribute('data-image-state', 'loaded')
    fireEvent.click(screen.getByRole('button', { name: '放大图片：实验图' }))
    expect(screen.getByRole('dialog', { name: '图片预览' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '关闭图片预览' }))
    expect(screen.queryByRole('dialog', { name: '图片预览' })).not.toBeInTheDocument()
  })

  it('wraps Markdown tables for narrow-screen scrolling', () => {
    const { container } = render(
      <MarkdownArticle body={'| Q | A |\n| --- | --- |\n| 问题 | 回答 |'} />,
    )

    expect(container.querySelector('.markdown-table table')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Q' })).toBeInTheDocument()
  })

  it('copies the original text of a highlighted code block', async () => {
    const user = userEvent.setup()
    const source = ['if (ready) {', '  console.log("<实验> & 数据")', '}', ''].join('\n')
    const body = ['行内 `code`', '', '```js', source, '```'].join('\n')
    render(<MarkdownArticle body={body} />)

    await user.click(screen.getByRole('button', { name: '复制代码' }))

    expect(await navigator.clipboard.readText()).toBe(source)
    expect(screen.getByRole('status')).toHaveTextContent('已复制')
  })
})
