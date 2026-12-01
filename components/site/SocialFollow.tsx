import type { SolutionFollow } from '@/lib/content/solution-social'

/** Full-width follow band used at the end of a solution page. */
export function SocialFollow({ follow }: { follow: SolutionFollow }) {
  return (
    <section className="iho-social-follow" style={{ background: follow.background, color: follow.ink }} aria-labelledby="solution-follow">
      <div className="iho-social-follow__inner">
        <p className="iho-social-follow__eyebrow">{follow.eyebrow}</p>
        <div className="iho-social-follow__main">
          <h2 id="solution-follow">{follow.title}</h2>
          <div className="iho-social-follow__aside">
            {follow.body.map(paragraph => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            <a href={follow.href} target="_blank" rel="noopener noreferrer">
              <span>{follow.button}</span>
              <svg aria-hidden="true" width={17} height={17} viewBox="0 0 17 17" fill="none" stroke="currentColor" strokeWidth={1.4}>
                <path d="M4.2 12.8 12.8 4.2M6.2 4.2h6.6v6.6" />
              </svg>
            </a>
          </div>
        </div>
        {(follow.themes || follow.signature) && (
          <div className="iho-social-follow__foot">
            <div className="iho-social-follow__rule" />
            <div>
              {follow.themes && <span>{follow.themes}</span>}
              {follow.signature && <span>{follow.signature}</span>}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
