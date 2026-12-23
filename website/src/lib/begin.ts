// The physics comes by itself, after the first picture. Until it is there the page is a finished picture of the start.
if (document.documentElement.classList.contains('plays')) {
  const begin = () => void import('./play').then(({ play }) => play(document.querySelector<HTMLElement>('.world')!))
  if (document.readyState === 'complete') begin()
  else addEventListener('load', begin, { once: true })
}
