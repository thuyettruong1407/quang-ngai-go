import { useState, type CSSProperties } from 'react'
import { useLocale } from '../../lib/locale'
import { alignments, colors, fonts, https, localized, sizes, videoUrl, youtube, type Block, type Draft } from './model'
import './blog.css'

function Media({ block, lang }: { block: Block; lang: string }) {
  const [failed, fail] = useState(false)
  const caption = localized(block.captionVi, block.captionEn, lang)
  const url = block.type === 'video' ? videoUrl(block.url) : https(block.url)
  const embed = youtube(url)
  return <figure className={`blog-media blog-width-${block.width}`}>
    {!url || failed ? <p role="status">{lang === 'vi' ? 'Không tải được media. Kiểm tra kết nối hoặc đường dẫn.' : 'Media unavailable. Check the connection or URL.'}</p> :
      block.type === 'image' ? <img src={url} alt={caption} loading="lazy" onError={() => fail(true)} /> : embed ?
        <iframe src={embed} title={caption || (lang === 'vi' ? 'Video bài viết' : 'Article video')} loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen
          sandbox="allow-scripts allow-same-origin allow-presentation" /> :
        <video src={url} controls playsInline preload="metadata" onError={() => fail(true)} />}
    {caption && <figcaption>{caption}</figcaption>}
  </figure>
}

export function BlogContent({ draft }: { draft: Draft }) {
  const { lang } = useLocale()
  return <article className="blog-prose">
    <h1>{localized(draft.titleVi, draft.titleEn, lang)}</h1>
    <p className="blog-lead">{localized(draft.summaryVi, draft.summaryEn, lang)}</p>
    <p className="blog-byline">{draft.authorName}</p>
    {draft.contentBlocks.map(b => {
      if (b.type === 'image' || b.type === 'video') return <Media key={`${b.id}:${b.url}`} block={b} lang={lang} />
      const style: CSSProperties = {
        fontFamily: fonts[b.font] ?? fonts.sans, fontSize: sizes[b.size] ?? sizes.normal,
        color: colors[b.color] ?? colors.ink, textAlign: alignments.includes(b.align) ? b.align : 'left',
        fontWeight: b.bold ? 800 : b.type === 'heading' ? 700 : 400, fontStyle: b.italic ? 'italic' : 'normal',
        textDecoration: b.underline ? 'underline' : 'none',
      }
      const text = localized(b.textVi, b.textEn, lang)
      return b.type === 'heading' ? <h2 key={b.id} style={style}>{text}</h2> :
        b.type === 'quote' ? <blockquote key={b.id} style={style}>{text}</blockquote> :
          b.type === 'bullet' ? <ul key={b.id} style={style}>{text.split('\n').filter(Boolean).map((line, i) => <li key={i}>{line}</li>)}</ul> :
            <p key={b.id} style={style}>{text}</p>
    })}
  </article>
}