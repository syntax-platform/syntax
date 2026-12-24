// The physics comes by itself, a little before the hill is seen. Until it is there the place is a finished picture.
const world = document.querySelector<HTMLElement>('.world')!
if (document.documentElement.classList.contains('plays')) {
  new IntersectionObserver((entries, watch) => {
    if (!entries.some(entry => entry.isIntersecting)) return
    watch.disconnect()
    void import('./play').then(({ play }) => play(world))
  }, { rootMargin: '0px 0px -45% 0px' }).observe(world)
}
