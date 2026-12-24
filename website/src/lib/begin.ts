// The physics comes by itself, once the page is drawn. Until it is there the place is a finished picture.
const world = document.querySelector<HTMLElement>('.world')!
if (document.documentElement.classList.contains('plays')) void import('./play').then(({ play }) => play(world))
