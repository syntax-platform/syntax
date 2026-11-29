import { DOCS_BUILD_META } from '@/lib/buildMeta'

export function StoryEmbed({ story, title }: { story: string; title: string }) {
  const url = new URL('iframe.html', DOCS_BUILD_META.storybookUrl)
  url.searchParams.set('id', story)
  url.searchParams.set('viewMode', 'story')
  url.searchParams.set('globals', 'surface:embed')
  return (
    <figure className="syntax-story">
      <iframe src={url.href} title={title} loading="lazy" allow="fullscreen" />
      <figcaption><a href={url.href}>Open {title.toLowerCase()} in Storybook</a></figcaption>
    </figure>
  )
}
