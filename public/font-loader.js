// Turns the preloaded font stylesheet into a real stylesheet without blocking first paint.
document.querySelectorAll('link[data-font-css]').forEach(function (l) {
  l.rel = 'stylesheet'
})